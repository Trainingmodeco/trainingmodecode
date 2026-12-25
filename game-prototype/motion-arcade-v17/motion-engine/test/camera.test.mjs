import {test} from 'node:test'
import assert from 'node:assert/strict'
import {availability,createCamera,loadDetector,requestVideo,bounded} from '../../dist/camera.mjs'

function setup(){
  const track=Object.assign(new EventTarget(),{readyState:'live',stops:0,stop(){this.stops++;this.readyState='ended'}})
  const stream={getVideoTracks:()=>[track],getTracks:()=>[track]}
  const requests=[],events=[],errors=[]
  const devices={async getUserMedia(options){requests.push(options);return stream}}
  const env={navigator:{mediaDevices:devices},isSecureContext:true,document:{hidden:false}}
  const video={readyState:3,videoWidth:640,videoHeight:480,currentTime:0,hidden:true,srcObject:null,
    async play(){assert.equal(this.srcObject,stream);assert.equal(this.muted,true);assert.equal(this.playsInline,true);assert.equal(this.hidden,false);events.push('playing')},pause(){events.push('paused')}}
  const detector={closed:0,close(){this.closed++}}
  const load=async()=>{events.push('model');return detector}
  const session=createCamera({video,env,load,onPhase:p=>events.push(p),onFailure:e=>errors.push(e)})
  return {env,track,stream,video,devices,detector,session,events,errors,requests}
}
test('in-app policy, missing API and insecure contexts explain the problem before requesting video',async()=>{
  for(const code of ['embedded','unsupported','insecure']){
    const {env,session,requests}=setup()
    if(code==='embedded')env.document.featurePolicy={allowsFeature:kind=>kind!=='camera'}
    if(code==='insecure')env.isSecureContext=false
    if(code==='unsupported')env.navigator={}
    assert.equal(availability(env),code)
    await assert.rejects(session.start(),{kind:code});assert.equal(requests.length,0)
  }
})
test('request is immediate, video is visible before the model loads, ending releases both exactly once',async()=>{
  const {requests,track,stream,video,detector,events,session}=setup()
  const ready=session.start()
  assert.equal(requests.length,1);assert.equal(requests[0].audio,false)
  assert.equal(requests[0].video.facingMode.ideal,'user')
  await ready
  assert.deepEqual(events,['request','video','playing','tracker','model'])
  assert.equal(video.srcObject,stream)
  session.stop();session.stop()
  assert.equal(track.stops,1);assert.equal(detector.closed,1);assert.equal(video.srcObject,null)
})
test('device with unsupported camera constraints gets a video-only fallback',async()=>{
  const {devices,stream}=setup()
  let calls=0
  devices.getUserMedia=async opts=>{
    if(++calls===1)throw new DOMException('unsupported','OverconstrainedError')
    assert.deepEqual(opts,{audio:false,video:true})
    return stream
  }
  assert.equal(await requestVideo(devices,new AbortController().signal),stream)
  assert.equal(calls,2)
})
test('permission denial and busy devices are not prompted twice or mistaken for model errors',async()=>{
  for(const [name,kind] of [['NotAllowedError','denied'],['SecurityError','denied'],['NotReadableError','busy'],['NotFoundError','devices']]){
    const {devices,session,video}=setup()
    let count=0
    devices.getUserMedia=async()=>{count++;throw new DOMException('',name)}
    await assert.rejects(session.start(),{kind})
    assert.equal(count,kind==='devices'?2:1);assert.equal(video.srcObject,null)
  }
})
test('end while permission pending disposes late camera without disturbing a newer stream',async()=>{
  const {devices,session,video,track}=setup()
  let grant
  devices.getUserMedia=()=>new Promise(resolve=>grant=resolve)
  const start=session.start()
  session.stop()
  video.srcObject={newer:true}
  grant({getTracks:()=>[track]})
  await assert.rejects(start,{kind:'cancelled'})
  assert.equal(track.stops,1);assert.deepEqual(video.srcObject,{newer:true})
})
test('playback rejection releases video and gives a playback-specific error',async()=>{
  const {video,session,track}=setup()
  video.play=async()=>{throw new DOMException('policy','NotAllowedError')}
  await assert.rejects(session.start(),{kind:'playback'})
  assert.equal(track.stops,1);assert.equal(video.srcObject,null)
})
test('hardware disconnect stops inference and reports one interruption',async()=>{
  const {session,track,video,detector,errors}=setup()
  await session.start()
  track.dispatchEvent(new Event('ended'));track.dispatchEvent(new Event('ended'))
  assert.equal(video.srcObject,null);assert.equal(detector.closed,1);assert.deepEqual(errors,['stopped'])
})
test('lighter on-device model first, full model fallback, cancellation during a slow model load',async()=>{
  const attempts=[],c=new AbortController()
  const model=await loadDetector(c.signal,()=>{},async(sig,tier,device)=>{
    attempts.push([tier,device])
    if(tier==='lite')throw Error('not available')
    return 'ready'
  })
  assert.equal(model,'ready');assert.deepEqual(attempts,[['lite','CPU'],['full','CPU']])
  let resolve,dispose=0
  const pending=loadDetector(c.signal,()=>{},()=>new Promise(done=>resolve=done))
  c.abort();resolve({close(){dispose++}})
  await assert.rejects(pending,{kind:'cancelled'});assert.equal(dispose,1)
})
test('a missing permission response times out and a late result is disposed',async()=>{
  let resolve,late
  const result=bounded(new Promise(done=>resolve=done),10,'permission',new AbortController().signal,r=>late=r)
  await assert.rejects(result,{kind:'permission'})
  resolve('detached');await Promise.resolve();assert.equal(late,'detached')
})
test('a broken model is distinct from a denial and correctly releases hardware',async()=>{
  const {video,env,track}=setup()
  const cam=createCamera({video,env,load:async()=>{throw Error('model missing')}})
  await assert.rejects(cam.start(),{kind:'tracker'})
  assert.equal(track.stops,1);assert.equal(video.srcObject,null)
})

test('camera callbacks survive a slow display and stop with the camera lease',async()=>{
  const {video,session}=setup()
  let callback,removed=0,frames=0
  video.requestVideoFrameCallback=fn=>{callback=fn;return 42}
  video.cancelVideoFrameCallback=n=>{assert.equal(n,42);removed++}
  await session.start()
  session.observe(()=>frames++)
  callback();callback()
  assert.equal(frames,1)
  session.stop();video.currentTime=1;callback()
  assert.equal(frames,1);assert.equal(removed,1)
})
