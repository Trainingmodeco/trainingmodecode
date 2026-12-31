// The app's camera wording for the packaged Motion Arcade. scripts/package-motion-arcade.mjs puts each block below into
// camera.mjs in place of V17's, which was written for its own website ("open the game in your browser", "copy the game
// link"). Inside the app those lead away from it, and a round played there would not be logged.
// Not imported anywhere: the blocks use names that only exist inside camera.mjs.
/* eslint-disable no-undef */

// <explain>
export function explain(code){
  return ({
    embedded:['Camera blocked in this view','This view cannot ask for the camera.'],
    insecure:['Secure connection required','The camera only works on the secure (HTTPS) version of Training Mode.'],
    unsupported:['Camera access unavailable','This phone or browser cannot give the app its camera.'],
    denied:['Camera permission needed','Allow the camera for Training Mode in your phone or browser settings, then try again.'],
    devices:['No camera found','Check that your camera is turned on for this phone.'],
    busy:['Camera busy','Close other camera apps or video calls, then try again.'],
    permission:['Still waiting for permission','No prompt? Allow the camera for Training Mode in your phone or browser settings.'],
    playback:['Camera did not start','The camera opened but no video arrived. Close other camera apps, then try again.'],
    stopped:['Camera stopped','Come back to the app, then start the camera again.'],
    tracker:['Tracker could not load','Check your connection and try again. Test tracker below checks it without the camera.'],
    inference:['Tracking interrupted','Start the camera again.'],
    camera:['Camera unavailable','Check your camera settings, then try again.']
  })[code]||['Camera unavailable','Try again.']
}
// </explain>

// <startup>
export const startup={
  request:['Allow camera access','Choose Allow when your phone asks.'],
  waiting:['No camera prompt?','Tap Camera help to check the camera permission.'],
  video:['Opening camera','Waiting for the first video frame…'],
  tracker:['Camera live','Loading body tracking on your device…'],
  fallback:['Camera live','Trying another tracking model…']
}
// </startup>

// <help>
export function cameraHelp(panel){
  panel.innerHTML=`<summary>Camera help</summary>
    <div class="camBody">
      <strong role="alert"></strong>
      <p class="camInfo"></p>
      <p class="camTip">Test tracker checks body tracking with a sample picture. It does not use your camera.</p>
      <div class="camActions"><button type="button" class="camCheck">Test tracker</button></div>
      <div class="camResult" role="status"></div>
    </div>`
  const el=q=>panel.querySelector(q),title=el('strong'),msg=el('.camInfo'),report=el('.camResult'),test=el('.camCheck')
  let check=null
  const hide=()=>{
    check?.abort();check=null
    test.disabled=false;panel.open=false;report.textContent=''
    panel.removeAttribute('data-issue')
    const code=availability()
    title.textContent=code?explain(code)[0]:'Camera setup'
    msg.textContent=code?explain(code)[1]:'Start the camera and choose Allow. If no prompt appears, allow the camera for Training Mode in your phone or browser settings.'
  }
  function show(kind){
    hide()
    const [header,detail]=explain(kind)
    title.textContent=header;msg.textContent=detail
    panel.dataset.issue='true';panel.open=true
    requestAnimationFrame(()=>{if(panel.open)panel.scrollIntoView({block:'center'})})
  }
  test.onclick=async()=>{
    const pending=check=new AbortController()
    test.disabled=true;report.textContent='Checking the tracker with a sample image…'
    try{
      const n=await testTracker(pending.signal)
      if(check===pending)report.textContent=n?'Tracker OK · '+n+' of 33 points visible on the sample. Camera access is separate.':'Model loaded. No body found on the sample.'
    }catch{
      if(check===pending)report.textContent='Tracker could not run. Check your connection and try again.'
    }finally{if(check===pending){check=null;test.disabled=false}}
  }
  hide()
  // Open by itself only when this view cannot use the camera at all. (V17 also opened it inside any frame, which in
  // the app is every time, and pushed the game down the screen.)
  if(availability())panel.open=true
  return {hide,show}
}
// </help>
