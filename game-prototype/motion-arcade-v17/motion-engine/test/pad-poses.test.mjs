import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {actions,attack,cell,defense,durations,layout,neutral,palette,place,sequence} from '../../dist/padwork/choreography.mjs'
const people=['male','female'], disciplines=['boxing','kickboxing','muay-thai','mma']
const copies=new Map()
// Decode this project's RGBA8 sheets without a native graphics dependency.
// Test against visible pixels, including trim and outlines, not nominal cell bounds.
function art(id){
  if(copies.has(id))return copies.get(id)
  const file=id==='holders'?'holders':'poses/'+id
  const b=readFileSync(new URL('../../dist/padwork/'+file+'.png',import.meta.url))
  const width=b.readUInt32BE(16), height=b.readUInt32BE(20),stride=4*width
  assert.deepEqual([...b.subarray(24,29)],[8,6,0,0,0])
  let data=[]
  for(let s=8;s<b.length;){
    const len=b.readUInt32BE(s)
    if(b.toString('ascii',s+4,s+8)==='IDAT')data.push(b.subarray(s+8,s+8+len))
    s+=len+12
  }
  const raw=inflateSync(Buffer.concat(data)),pixels=Buffer.alloc(stride*height)
  let off=0,ptr=0
  for(let y=0;y<height;y++){
    const type=raw[off++]
    for(let x=0;x<stride;x++){
      const a=x>=4?pixels[ptr-4]:0,up=y?pixels[ptr-stride]:0,c=x>=4&&y?pixels[ptr-stride-4]:0
      const da=Math.abs(up-c),db=Math.abs(a-c),dc=Math.abs(a+up-c-c)
      const paeth=da<=db&&da<=dc?a:db<=dc?up:c
      pixels[ptr++]=raw[off++]+(type===0?0:type===1?a:type===2?up:type===3?Math.floor((a+up)/2):paeth)
    }
  }
  const pic={width,height,read:(x,y)=>pixels.subarray((y*width+x)*4,(y*width+x+1)*4)}
  copies.set(id,pic)
  return pic
}
function bounds(c){
  const im=art(c.sheet)
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  assert.ok(c.x>=0&&c.y>=0&&c.x+c.w<=im.width&&c.y+c.h<=im.height)
  for(let y=c.y;y<c.y+c.h;y++)for(let x=c.x;x<c.x+c.w;x++){
    if(im.read(x,y)[3]<118)continue
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  return {l,r,t,b}
}
test('All 48 action drawings and four original guards include their shoes and fit small and large viewports',()=>{
  for(const avatar of people)for(const name of ['guard',...actions,'goldGuard']){
    const c=cell(name==='goldGuard'?'guard':name,avatar,name==='goldGuard'?'muay-thai':'boxing')
    const {l,r,t,b}=bounds(c),hint=avatar+'/'+name
    assert.ok(t>c.y&&b<c.y+c.h-1&&l>c.x&&r<c.x+c.w-1,hint)
    assert.ok(Math.abs(b+1-c.foot)<2,hint+' baseline')
    assert.ok((b-t)/c.unit>.83&&(b-t)/c.unit<1.03,hint+' proportions')
    for(const [w,h] of [[280,560],[320,360],[390,665],[594,595],[800,400]])for(const preview of [false,true])for(const flip of [false,true]){
      const box=layout(w,h,preview)
      const p=place({name:c.name,flip},avatar,name==='goldGuard'?'muay-thai':'boxing',box)
      assert.ok(Math.min(...[l,r].map(x=>p.pivot+p.dir*(x-c.cx)*p.k))>0,hint+' left')
      assert.ok(Math.max(...[l,r].map(x=>p.pivot+p.dir*(x-c.cx)*p.k))<w,hint+' right')
      assert.ok(box.foot+(t-c.foot)*p.k>(preview?0:59),hint+' headroom')
      assert.ok(box.foot<=h-(preview?0:54),hint+' clearance')
    }
  }
})
const strikes=['JAB','CROSS','HOOK','REAR HOOK','LEAD UPPERCUT','REAR UPPERCUT','BODY','OVERHAND','LEAD BODY HOOK']
const other=['LEAD TEEP','REAR TEEP','LEAD LOW KICK','REAR LOW KICK','LEAD BODY KICK','REAR BODY KICK','LEAD HIGH KICK','REAR HIGH KICK','SWITCH KICK','HOOK KICK','QUESTION MARK KICK','LEAD KNEE','REAR KNEE','FLYING KNEE','LEAD ELBOW','REAR ELBOW','SPINNING BACK ELBOW','SPINNING BACKFIST','SUPERMAN PUNCH']
test('Every catch has an opaque pad center, nearby leather, and a mirrored scoring point',()=>{
  for(const d of disciplines)for(const a of people)for(const name of d==='boxing'?strikes:strikes.concat(other)){
    const box=layout(376,590)
    const coords=['L','R'].map(side=>{
      const f=attack(d,{name,side,pad:'k-test-'+side})
      const p=place(f,a,d,box),c=p.cel,img=art(c.sheet)
      assert.ok(img.read(c.tx,c.ty)[3]>180,name)
      let leather=0
      for(let y=c.ty-22;y<c.ty+22;y++)for(let x=c.tx-22;x<c.tx+22;x++){
        const [r,g,b,alpha]=img.read(x,y)
        if(alpha>150&&(d==='boxing'?r>2*g&&r>2*b:b>1.33*r&&b>1.15*g))leather++
      }
      assert.ok(leather>140,[name,a,d])
      assert.ok(Math.abs(p.x-(p.pivot+p.dir*(p.dx+(c.tx-c.x)*p.k)))<.001)
      assert.ok(Math.abs(p.y-(p.foot+p.dy+(c.ty-c.y)*p.k))<.001)
      return p
    })
    assert.equal(coords[0].y,coords[1].y)
    assert.ok(Math.abs(coords[0].x+coords[1].x-2*box.x)<.01||name.includes('TEEP'))
  }
})
test('Both planted shoes are mirrored correctly across chamber, extension and retraction',()=>{
  for(const a of people)for(const d of disciplines.slice(1))for(const checkLeg of ['L','R']){
    const call={name:'check',checkLeg,contacts:[1110],at:10}
    const box=layout(390,610)
    const positions=[900,1120,1300].map(t=>{
      const frame=defense(d,call,t),p=place(frame,a,d,box),c=p.cel,img=art(c.sheet)
      assert.equal(frame.name,t===1120?'kick':'chamber')
      const feet=[]
      for(let x=c.x;x<c.x+c.w;x++)if(img.read(x,c.foot-Math.round(c.unit*.022))[3]>125)feet.push(x)
      const center=(feet[0]+feet.at(-1))/2
      return p.pivot+p.dir*(center-c.cx)*p.k
    })
    assert.ok(Math.max(...positions)-Math.min(...positions)<1.5)
    assert.equal(positions[0]>box.x,checkLeg==='L')
    assert.deepEqual(defense(d,call,1900),neutral())
  }
})
test('Warm-up, release and turn use full drawings, without a moving floor or a sideways exit slide',()=>{
  for(const d of disciplines)for(const a of people){
    const box=layout(350,640)
    assert.deepEqual(sequence('starter',d,a,durations.starter-1),neutral())
    for(const kind of ['fail','glass']){
      const frames=[2380,2880,3180,3499].map(t=>place(sequence(kind,d,a,t),a,d,box))
      for(const f of frames){assert.equal(f.foot,box.foot);assert.equal(f.pivot,box.x)}
      assert.equal(sequence(kind,d,a,1750).name,d==='boxing'?'toss':'release')
    }
  }
})
test('Pad colors keep the gold uniform trim and skin independent of leather',()=>{
  for(const a of people)for(const d of disciplines){
    const p=new Uint8ClampedArray([14,42,184,255,204,106,66,255,250,186,21,255])
    palette(p,cell('catch',a,d),d,a)
    const [r,g,b]=p
    assert.deepEqual([...p.slice(4)],[204,106,66,255,250,186,21,255])
    if(d==='kickboxing')assert.ok(b>150&&r<20)
    if(d==='muay-thai')assert.ok(r>g&&g>70&&b<30)
    if(d==='mma')assert.ok(Math.max(r,g,b)<50)
    if(d==='boxing'){
      const red=new Uint8ClampedArray([215,20,40,255])
      palette(red,cell('straight',a,d),d,a)
      assert.deepEqual([...red],[215,20,40,255])
    }
  }
})
