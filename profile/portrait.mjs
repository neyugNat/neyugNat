import sharp from 'sharp'

// 0 = background. Quantize only after sampling and enhancing local contrast.
export const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUV'
const bound=(x,a,b)=>Math.min(b,Math.max(a,x))
const ramp=(stops,t)=>{
  let i=1
  while(i<stops.length-1 && t>stops[i][0])i++
  const [a,v]=stops[i-1], [b,w]=stops[i]
  return v+(w-v)*bound((t-a)/(b-a),0,1)
}
const curve=[[0,0],[8,.035],[15,.105],[25,.167],[40,.244],[90,.355],[130,.485],[167,.615],[193,.742],[220,.865],[255,1]]
export async function samplePortrait(source,{size=180,crop=1,background='auto',shiftX=0,frame,inside,contrast=.72}={}){
  const {data,info}=await sharp(source).rotate().toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const {width:w,height:h}=info
  const side=Math.min(w,h)*bound(crop,.25,1)
  const [left,top,span]=frame??[(w-side)/2,(h-side)/2,side]
  const step=span/size
  const lum=new Float32Array(size*size).fill(-1)
  const coverage=new Float32Array(size*size)
  const idx=(x,y)=>y*size+x
  const get=(x,y)=>x<0||x>=size||y<0||y>=size?-1:lum[idx(x,y)]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const startX=left+(x-shiftX)*step, startY=top+y*step
    let total=0,weight=0,area=0
    for(let py=Math.max(0,Math.floor(startY));py<Math.min(h,startY+step);py++)
    for(let px=Math.max(0,Math.floor(startX));px<Math.min(w,startX+step);px++){
      const fraction=(Math.min(py+1,startY+step)-Math.max(py,startY))*(Math.min(px+1,startX+step)-Math.max(px,startX))
      area+=fraction
      if(inside && !inside(px+.5,py+.5))continue
      const k=(py*w+px)*4
      const r=data[k],g=data[k+1],b=data[k+2],a=data[k+3]/255
      const value=.25*r+.62*g+.13*b
      if(!inside && ((background==='auto'&&value>241)||(background==='cyan'&&g>1.45*r&&b>1.45*r)))continue
      weight+=fraction*a
      total+=value*fraction*a
    }
    if(area>0&&weight>=area*.43){
      lum[idx(x,y)]=total/weight
      coverage[idx(x,y)]=weight/area
    }
  }
  function level(x,y){
    const l=get(x,y)
    if(l<0)return '0'
    let neighbors=0,smooth=0
    let broad=0,sum=0,edge=0
    const radius=Math.max(3,Math.round(size/24))
    for(let v=-radius;v<=radius;v++)for(let u=-radius;u<=radius;u++){
      const d=u*u+v*v
      if(!d||d>radius*radius)continue
      const other=get(x+u,y+v)
      if(other<0){if(d<2)edge++;continue}
      const diff=other-l
      if(d<=2){neighbors++;smooth+=bound(diff,-54,54)}
      const wt=1/(1+Math.pow(diff/48,2))
      broad+=wt;sum+=wt*diff
    }
    const local=.62*smooth/Math.max(1,neighbors)+1.18*sum/Math.max(1,broad)
    let v=ramp(curve,l)-contrast*bound(local*(l<50?.004:.0036),-.145,.145)
    if(l<64 && edge && y<size*.92)v+=.048*(2-coverage[idx(x,y)])
    return alphabet[1+Math.round(30*bound(v,0,1))]
  }
  return Array.from({length:size},(_,y)=>Array.from({length:size},(_,x)=>level(x,y)).join(''))
}

const colors=hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16))
function shades(p){
  const swatches=p.dark
    ? ['#270a13','#510c19','#820f20','#ac1222','#d62633','#ff574f','#ff9682','#ffc4a9','#fff1da']
    : ['#2b0711','#580b17','#871320','#b51625','#d92530','#f75b4f','#ff8973','#ffb197','#ffe2cb']
  if(p.red.toLowerCase()!=='#e1141a')swatches.splice(0,swatches.length,'#170b18',p.red,'#fff1e7')
  const stops=swatches.map(colors)
  return [p.levels[0],...Array.from({length:31},(_,i)=>{
    const t=i/30*(stops.length-1),lo=Math.floor(t),hi=Math.ceil(t)
    return '#'+stops[lo].map((n,c)=>Math.round(n+(t-lo)*(stops[hi][c]-n)).toString(16).padStart(2,'0')).join('')
  })]
}

// Group contiguous cells of one tone and one wave in a single path.
export function drawPortrait(rows,p,{line=.235,strength=p.dark ? .46 : .24,spacing=rows.length>=168 ? 3 : 2}={}){
  const n=rows.length,colors=shades(p),layers=new Map()
  for(let y=0;y<n;y++){
    for(let x=0;x<n;){
      const ink=rows[y][x]
      if(ink==='0'){x++;continue}
      const wave=Math.floor(16*(x+y)/n)
      let end=x+1
      while(end<n && rows[y][end]===ink && Math.floor(16*(end+y)/n)===wave)end++
      const group=layers.get(wave)??new Map()
      group.set(ink,(group.get(ink)??'')+'M'+x+' '+y+'h'+(end-x)+'v1H'+x+'Z')
      layers.set(wave,group)
      x=end
    }
  }
  const groups=[...layers].map(([wave,group])=>{
    const paths=[...group].map(([ink,d])=>'<path fill="'+colors[alphabet.indexOf(ink)]+'" stroke="'+colors[alphabet.indexOf(ink)]+'" d="'+d+'"/>').join('')
    return '<g class="portraitWave" style="animation-delay:'+(-9.5+wave*.04).toFixed(2)+'s">'+paths+'</g>'
  }).join('')
  const grid=Array.from({length:Math.floor(n/spacing)+1},(_,i)=>'M'+i*spacing+' 0V'+n+'M0 '+i*spacing+'H'+n).join('')
  return `<svg x="30" y="30" width="360" height="360" viewBox="0 0 ${n} ${n}" overflow="hidden">
<rect width="${n}" height="${n}" fill="${p.levels[0]}"/><g stroke-width=".19" stroke-linejoin="round">${groups}</g>
<path d="${grid}" opacity="${strength}" stroke="${p.bg}" stroke-width="${line}"/></svg>`
}
