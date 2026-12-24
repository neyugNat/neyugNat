import {samplePortrait} from './portrait.mjs'
import {readFile} from 'node:fs/promises'

// Each integer encodes five pixels, most significant bit first.
const small = {
 a:[0,0,14,1,15,17,15],b:[16,16,30,17,17,17,30],c:[0,0,15,16,16,16,15],
 d:[1,1,15,17,17,17,15],e:[0,0,14,17,31,16,14],f:[6,9,8,30,8,8,8],
 g:[0,0,15,17,17,17,15,1,14],h:[16,16,30,17,17,17,17],i:[4,0,12,4,4,4,14],
 j:[2,0,6,2,2,2,2,18,12],k:[16,16,17,18,28,18,17],l:[12,4,4,4,4,4,14],
 m:[0,0,26,21,21,17,17],n:[0,0,30,17,17,17,17],o:[0,0,14,17,17,17,14],
 p:[0,0,30,17,17,17,30,16,16],q:[0,0,15,17,17,17,15,1,1],r:[0,0,22,25,16,16,16],
 s:[0,0,15,16,14,1,30],t:[8,8,30,8,8,9,6],u:[0,0,17,17,17,17,15],
 v:[0,0,17,17,17,10,4],w:[0,0,17,17,21,21,10],x:[0,0,17,10,4,10,17],
 y:[0,0,17,17,17,17,15,1,14],z:[0,0,31,2,4,8,31],
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
 D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
 G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[14,4,4,4,4,4,14],
 J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
 M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
 P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
 S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
 V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
 Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
 0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
 3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
 6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
 9:[14,17,17,15,1,1,14],'-':[0,0,0,14],'.':[0,0,0,0,0,12,12],'_':[0,0,0,0,0,0,31],' ':[]
}
export function wordmark(name) {
  const glyphs=Array.from(name.normalize('NFD').replace(/\p{Mark}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D'))
  if(!glyphs.length || glyphs.length>12 || glyphs.some(c=>!(c in small))) throw Error('Use 1–12 Latin letters or digits for shortName.')
  const w=glyphs.length*6-1
  return {w,lit:(x,y)=> (small[glyphs[Math.floor(x/6)]]?.[y] || 0) & (16 >> (x%6))}
}

// Original 40 × 40 shield with a keyhole. Empty cells stay visible as a faint grid.
function shield(x,y) {
  const dx=Math.abs(19.5-x)
  const top=2+Math.floor(dx*0.38)
  const end=37-Math.round((dx/15)**1.8*14)
  if(dx>15 || y<top || y>end) return 0
  const d=Math.hypot(dx,y-17.5)
  if(d<4 || (y>=19 && y<27 && dx<2+(y-20)*0.22)) return 0
  if(y<=top+1 || y>=end-1 || dx>=13) return (x+y<34)?7:6
  if(y<=top+3 || y>=end-3 || dx>=12) return 1
  return x<=19 ? (x+y<31?6:5) : (x+y<45?4:3)
}
export async function portrait(options) {
  const {file}=options
  if(!file)return {pixel:shield}
  if(!/^[\w. -]+\.(json|jpg|png|webp|jpeg)$/i.test(file)) throw Error('Place the grid or photo directly in profile/')
  const rows=/\.json$/i.test(file)?JSON.parse(await readFile('profile/'+file,'utf8')):await samplePortrait('profile/'+file,options)
  if(!Array.isArray(rows)||rows.length<40||rows.length>240||
     !rows.every(row=>typeof row==='string'&&row.length===rows.length&&/^[0-9A-V]+$/.test(row)))
    throw Error('Expected a square portrait of 40 to 240 rows, with levels 0–9 and A–V.')
  // Older profile versions used a 40 by 40 grid and seven tones.
  if(rows.length===40 && rows.every(row=>/^[0-7]+$/.test(row)))return {pixel:(x,y)=>Number(rows[y][x])}
  return {rows}
}
