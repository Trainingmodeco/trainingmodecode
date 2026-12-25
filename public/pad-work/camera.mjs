import {recoverHands} from './tracking.mjs?v=15'
// One foreground camera lease per round. Nothing in this file records or sends frames.
const VISION='/pad-work/vendor/mediapipe/0.10.22-rc.20250304'
const problem=(kind,cause)=>Object.assign(new Error(kind),{kind,cause})
const cancel=()=>problem('cancelled')
function release(stream){for(const t of stream?.getTracks()||[])t.stop()}
function dispose(detector){try{detector?.close()}catch{}}

export function availability(env=globalThis){
  const policy=env.document?.permissionsPolicy || env.document?.featurePolicy
  if(!env.isSecureContext)return 'insecure'
  try{if(policy?.allowsFeature('camera')===false)return 'embedded'}catch{}
  if(!env.navigator?.mediaDevices?.getUserMedia)return 'unsupported'
  return ''
}
export function explain(code){
  return ({
    embedded:['Camera blocked in this view','The app can’t show the camera prompt. Open the game in a browser to allow access.'],
    insecure:['Secure connection required','Open the HTTPS game link in your browser.'],
    unsupported:['Camera access unavailable','This view cannot request the camera. Open the game in your device browser.'],
    denied:['Camera permission needed','Allow camera access for this site and your browser in device settings, then try again. If you saw no prompt, open the game in your device browser.'],
    devices:['No camera found','Check that your camera is connected and enabled. In-app browsers may hide the camera.'],
    busy:['Camera busy','Close other camera apps or video calls, then try again.'],
    permission:['Still waiting for permission','No prompt? Open this game in your device browser and allow camera access.'],
    playback:['Camera did not start','The camera opened but no video arrived. Close other camera apps, then try again in your browser.'],
    stopped:['Camera stopped','Bring the game to the foreground, then start the camera again.'],
    tracker:['Tracker could not load','Check your connection and try again. Use Test tracker below to check the model separately.'],
    inference:['Tracking interrupted','Restart the camera. If the problem continues, use Test tracker in your browser.'],
    camera:['Camera unavailable','Check your camera settings or open this game in your device browser.']
  })[code]||['Camera unavailable','Try again in your browser.']
}
function classify(e){
  const kind=({NotAllowedError:'denied',SecurityError:'denied',NotFoundError:'devices',DevicesNotFoundError:'devices',NotReadableError:'busy',TrackStartError:'busy',AbortError:'busy',OverconstrainedError:'devices'})[e?.name]
  return problem(kind||'camera',e)
}
// Do not retry denials. Some devices only accept a basic video request.
export async function requestVideo(devices,signal){
  const portrait=globalThis.matchMedia?.('(orientation:portrait)').matches
  const ideal={facingMode:{ideal:'user'},width:{ideal:portrait?720:960},height:{ideal:portrait?960:720},frameRate:{ideal:30}}
  for(const video of [ideal,true]){
    if(signal.aborted)throw cancel()
    let media
    try{media=await devices.getUserMedia({video,audio:false})}
    catch(e){
      if(video!==true&&['OverconstrainedError','ConstraintNotSatisfiedError','NotFoundError','TypeError'].includes(e.name))continue
      throw classify(e)
    }
    if(signal.aborted){release(media);throw cancel()}
    return media
  }
}
// Both a pending permission dialog and a slow model download can outlive End round.
export function bounded(task,ms,kind,signal,onLate=()=>{}){
  return new Promise((resolve,reject)=>{
    let settled=false
    const finish=(fn,v)=>{
      if(settled)return
      settled=true;clearTimeout(clock);signal.removeEventListener('abort',aborted);fn(v)
    }
    const aborted=()=>finish(reject,cancel())
    const clock=setTimeout(()=>finish(reject,problem(kind)),ms)
    signal.addEventListener('abort',aborted,{once:true})
    if(signal.aborted)aborted()
    Promise.resolve(task).then(v=>settled?onLate(v):finish(resolve,v),e=>finish(reject,e))
  })
}
let library
async function openModel(signal,tier,delegate){
  const [{PoseLandmarker},files]=await (library??=(async()=>{
    const mod=await import(VISION+'/vision_bundle.mjs')
    return [mod,await mod.FilesetResolver.forVisionTasks(VISION+'/wasm')]
  })().catch(e=>{library=null;throw e}))
  if(signal.aborted)throw cancel()
  const res=await fetch('/pad-work/models/pose_landmarker_'+tier+'.task',{signal})
  if(!res.ok)throw Error('Tracking model HTTP '+res.status)
  const modelAssetBuffer=new Uint8Array(await res.arrayBuffer())
  // Avoid feeding redirects, fallback HTML or partial transfers into the WASM runtime.
  if(modelAssetBuffer.length<5000000||!((modelAssetBuffer[0]===80&&modelAssetBuffer[1]===75)||(modelAssetBuffer[2]===80&&modelAssetBuffer[3]===75)))throw Error('Invalid pose data')
  if(signal.aborted)throw cancel()
  return PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetBuffer,delegate},runningMode:'VIDEO',numPoses:1,
    minPoseDetectionConfidence:.55,minPosePresenceConfidence:.45,
    minTrackingConfidence:.5,outputSegmentationMasks:false
  })
}
// Do not load the slow GPU graph first on WebViews/software-rendered browsers.
// The 33 landmark layout and world coordinates are the same for both models.
export async function loadDetector(signal,onPhase=()=>{},make=openModel,first='lite'){
  let cause
  for(const [size,device] of [[first,'CPU'],[first==='lite'?'full':'lite','CPU'],['lite','GPU']]){
    if(signal.aborted)throw cancel()
    try{
      if(cause)onPhase('fallback')
      return await bounded(make(signal,size,device),35000,'tracker',signal,dispose)
    }catch(e){
      if(signal.aborted||e.kind==='tracker')throw e
      cause=e
    }
  }
  throw problem('tracker',cause)
}
export const startup={
  request:['Allow camera access','Choose Allow when your browser asks.'],
  waiting:['No camera prompt?','Tap Camera help to open this game in your device browser.'],
  video:['Opening camera','Waiting for the first video frame…'],
  tracker:['Camera live','Loading body tracking on your device…'],
  fallback:['Camera live','Trying another tracking model…']
}
async function firstFrame(video,signal){
  try{
    await bounded(video.play(),8000,'playback',signal)
    if(video.readyState>=2&&video.videoWidth&&video.videoHeight)return
    await bounded(new Promise((resolve,reject)=>{
      const check=()=>{
        if(signal.aborted){reject(cancel());return}
        if(video.readyState>=2&&video.videoWidth&&video.videoHeight)resolve()
        else requestAnimationFrame(check)
      }
      check()
    }),8000,'playback',signal)
  }catch(e){throw signal.aborted?cancel():problem('playback',e)}
}
// Use the full model while the phone sustains the frame budget. If
// inference alone consumes >58 ms, switch once without stopping video.
const phoneTier=()=>{try{const [t,at]=String(localStorage.getItem('tm-pose-tier')).split(':');return t==='lite'&&Date.now()-at<2592e6?'lite':'full'}catch{return 'full'}}
export async function liveDetector(signal,phase,make=openModel){
 let size,closed=false,count=0,total=0
 const open=async(s,t,d)=>{size=t;return make(s,t,d)}
 let pose=await loadDetector(signal,phase,open,phoneTier())
 function faster(){
  bounded(make(signal,'lite','CPU'),35000,'tracker',signal,dispose).then(next=>{
   if(closed||signal.aborted){dispose(next);return}
   const old=pose;pose=next;dispose(old);try{localStorage.setItem('tm-pose-tier','lite:'+Date.now())}catch{}
  }).catch(()=>{}) // The full tracker remains usable if lite fails.
 }
 return {
  detectForVideo(video,t){
   const start=performance.now(),r=pose.detectForVideo(video,t)
   if(size==='full'&&++count>1&&count<=9){
    total+=performance.now()-start
    if((count===9&&total/8>58)||(count===3&&total>220)){count=10;faster()}
   }
   return recoverHands(r,video.videoWidth/video.videoHeight||1)
  },
  close(){closed=true;dispose(pose);pose=null}
 }
}

export function createCamera({video,onPhase=()=>{},onFailure=()=>{},env=globalThis,load=liveDetector}){
  const controller=new AbortController(),signal=controller.signal
  let detector,stream,monitor=0,help=0,started=false
  let previousTime=-1,lastAdvance=0,resumed=false,current=''
  const phase=k=>{if(!signal.aborted){current=k;onPhase(k)}}
  const stop=()=>{
    if(signal.aborted)return
    controller.abort();clearInterval(monitor);clearTimeout(help)
    const own=video.srcObject===stream
    release(stream);stream=null
    if(own){video.pause();video.srcObject=null}
    dispose(detector);detector=null
  }
  const fail=code=>{if(!signal.aborted){stop();onFailure(code)}}
  async function start(){
    if(started||signal.aborted)throw cancel()
    started=true
    try{
      const block=availability(env)
      if(block)throw problem(block)
      phase('request')
      help=setTimeout(()=>phase('waiting'),4500)
      // Trigger directly in the original tap, before any imports or permission queries.
      stream=await bounded(requestVideo(env.navigator.mediaDevices,signal),22000,'permission',signal,release)
      clearTimeout(help)
      if(signal.aborted){release(stream);throw cancel()}
      const track=stream.getVideoTracks()[0]
      if(!track||track.readyState==='ended')throw problem('devices')
      track.addEventListener('ended',()=>fail('stopped'),{once:true,signal})
      if(env.document?.hidden)throw problem('stopped')
      phase('video')
      video.muted=true;video.defaultMuted=true;video.autoplay=true;video.playsInline=true
      video.hidden=false;video.srcObject=stream
      await firstFrame(video,signal)
      if(signal.aborted)throw cancel()
      phase('tracker')
      detector=await load(signal,phase)
      if(signal.aborted){dispose(detector);throw cancel()}
      lastAdvance=performance.now()
      monitor=setInterval(()=>{
        if(signal.aborted)return
        const now=performance.now()
        if(video.readyState>=2&&video.currentTime!==previousTime){
          previousTime=video.currentTime;lastAdvance=now;resumed=false
        }else if(now-lastAdvance>8000)fail('playback')
        else if(now-lastAdvance>1500&&!resumed){
          resumed=true
          try{video.play()?.catch(()=>{})}catch{}
        }
      },800)
      return {stream,detector}
    }catch(e){
      stop()
      throw e.kind?e:problem('tracker',e)
    }
  }
  // Decouple inference from gym rendering. Video frame callbacks follow
  // the camera. On throttled displays the watchdog consumes a fresh video
  // frame as soon as one is available, without queuing old frames.
  function observe(next){
    if(signal.aborted||!stream)return
    let token,last=-Infinity,videoTime=-1
    const sample=()=>{
      const now=performance.now()
      if(signal.aborted||env.document?.hidden||video.readyState<2||!video.videoWidth||!video.videoHeight||
         video.currentTime===videoTime||now-last<18)return
      videoTime=video.currentTime;last=now;next(now)
    }
    const frame=()=>{
      if(signal.aborted)return
      token=video.requestVideoFrameCallback(frame)
      sample()
    }
    if(video.requestVideoFrameCallback)token=video.requestVideoFrameCallback(frame)
    const watch=setInterval(()=>{
      if(!video.requestVideoFrameCallback||performance.now()-last>52)sample()
    },32)
    signal.addEventListener('abort',()=>{
      clearInterval(watch)
      if(token!=null)video.cancelVideoFrameCallback?.(token)
    },{once:true})
  }
  return {start,stop,fail,observe,get stream(){return stream},get waiting(){return current==='waiting'},get stopped(){return signal.aborted}}
}

// A local check runs the same detector on existing artwork. It never opens a
// camera, and there is no sample feed or simulated score in either game.
async function testTracker(signal){
  const sample=new Image()
  sample.src='/pad-work/padwork/holders.webp'
  await bounded(sample.decode(),12000,'tracker',signal)
  const canvas=document.createElement('canvas')
  canvas.width=480;canvas.height=640
  const c=canvas.getContext('2d')
  c.fillStyle='#aaa7a9';c.fillRect(0,0,480,640)
  c.drawImage(sample,110,0,360,700,100,38,280,550)
  const detector=await loadDetector(signal)
  try{
    if(signal.aborted)throw cancel()
    const r=detector.detectForVideo(canvas,performance.now())
    return r.landmarks?.[0]?.filter(p=>p.visibility>=.45).length||0
  }finally{dispose(detector)}
}

export function cameraHelp(panel,getPath){
  const agent=navigator.userAgent
  const android=/Android/i.test(agent),ios=/iPhone|iPad|iPod/i.test(agent)
  const inside=window.self!==window.top||/; wv\)|ChatGPT|FBAN|FBAV|Instagram|Line\//i.test(agent)
  const phone=ios?'Safari':'your camera-enabled browser'
  panel.innerHTML=`<summary>Camera help</summary>
    <div class="camBody">
      <strong role="alert"></strong>
      <p class="camInfo"></p>
      <p class="camTip"></p>
      <div class="camActions">
        <a target="_blank" rel="noopener noreferrer">Open in new tab</a>
        <button type="button" class="camCopy">Copy game link</button>
        <button type="button" class="camCheck">Test tracker</button>
      </div>
      <input readonly aria-label="Direct game link" hidden>
      <div class="camResult" role="status"></div>
    </div>`
  const el=q=>panel.querySelector(q),title=el('strong'),msg=el('.camInfo'),report=el('.camResult')
  const copy=el('.camCopy'),test=el('.camCheck'),link=el('a'),field=el('input')
  if(ios){
    copy.textContent='Copy link for Safari'
    link.before(copy)
  }
  let check=null
  const refresh=()=>{
    const url=new URL(getPath(),location.origin)
    if(url.origin!==location.origin)throw Error('Invalid camera destination')
    field.value=url.href
    if(android&&url.protocol==='https:'){
      link.textContent='Open in browser'
      link.href='intent://'+url.host+url.pathname+url.search+'#Intent;scheme=https;S.browser_fallback_url='+encodeURIComponent(url.href)+';end'
    }else link.href=url.href
    return field.value
  }
  const instructions=()=>{
    const code=availability()
    title.textContent=code?explain(code)[0]:'Camera setup'
    msg.textContent=code?explain(code)[1]:'Start the camera and choose Allow. If the prompt never appears, use a browser outside the app.'
    el('.camTip').textContent='Paste the game link into '+phone+' and start the camera there. Test tracker uses a sample image.'
  }
  const hide=()=>{
    check?.abort();check=null
    test.disabled=false;panel.open=false;field.hidden=true;report.textContent=''
    panel.removeAttribute('data-issue')
    instructions()
  }
  function show(kind){
    hide()
    const [header,detail]=explain(kind)
    title.textContent=header;msg.textContent=detail
    panel.dataset.issue='true';panel.open=true;refresh()
    requestAnimationFrame(()=>{if(panel.open)panel.scrollIntoView({block:'center'})})
  }
  panel.addEventListener('toggle',()=>{if(panel.open)refresh()})
  link.addEventListener('click',refresh)
  copy.onclick=async()=>{
    const address=refresh()
    try{await navigator.clipboard.writeText(address);report.textContent='Link copied. Paste it into '+phone+'.'}
    catch{field.hidden=false;field.focus();field.select();report.textContent='Copy the selected link and paste it into '+phone+'.'}
  }
  test.onclick=async()=>{
    const pending=check=new AbortController()
    test.disabled=true;report.textContent='Checking the tracker with a sample image…'
    try{
      const n=await testTracker(pending.signal)
      if(check===pending)report.textContent=n?'Tracker OK · '+n+' of 33 points visible on the sample. Camera access is separate.':'Model loaded. No body found on the sample.'
    }catch(e){
      if(check===pending)report.textContent='Tracker could not run. Check your connection and try again in '+phone+'.'
    }finally{if(check===pending){check=null;test.disabled=false}}
  }
  hide();refresh()
  if(availability()||inside)panel.open=true
  return {hide,show}
}
