import test from 'node:test'
import assert from 'node:assert/strict'
import {games,status,rotate} from '../../dist/night/games.mjs'
import {palette} from '../../dist/night/coach.mjs'
test('Six games and distinct goals',()=>{
 assert.equal(Object.keys(games).length,6)
 const six=Array(6).fill(true)
 assert.equal(status('tempo',six).grade,'SSS')
 assert.equal(status('rush',six).points,600)
 assert.equal(status('practice',six).points,0)
 assert.equal(status('practice',six).done,false)
 assert.equal(status('boss',six).hp,0)
 assert.equal(status('boss',Array(8).fill(false)).failed,true)
 assert.equal(status('survival',[false,true,false,false]).failed,true)
 assert.equal(status('survival',Array(12).fill(true)).done,true)
 for(const first of ['SQUAT','LUNGE','PUSHUP']){
  assert.equal(rotate(first,0),first)
  assert.equal(new Set([0,3,6].map(i=>rotate(first,i))).size,3)
 }
 assert.equal(status('circuit',Array(9).fill(true)).done,true)
})
test('Skin shading leaves gold and violet alone',()=>{
 const a=[210,122,76,255,249,181,12,255,157,40,255,255],m=[...a],f=[...a]
 palette(m,'m');palette(f,'f')
 assert.ok(m[0]<f[0]&&f[0]<a[0])
 assert.deepEqual(m.slice(3),a.slice(3))
})
