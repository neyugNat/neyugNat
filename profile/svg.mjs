import { readFile } from 'node:fs/promises'
import subset from 'subset-font'
import * as logos from 'simple-icons'

const font=await readFile('node_modules/@expo-google-fonts/jetbrains-mono/600SemiBold/JetBrainsMono_600SemiBold.ttf')
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
export const rect=(x,y,w,h,fill,r=3,attr='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${attr}/>`
// Start on a complete frame so a paused offscreen image stays readable.
export const anim=(s,i=0,k='in')=>`<g class="${k}" style="animation-delay:${(-9.5+i*.04).toFixed(2)}s">${s}</g>`
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')
export function palette(dark,red){
  if(!/^#[0-9a-f]{6}$/i.test(red))throw Error('Expected accent in #RRGGBB format')
  const standard=red.toLowerCase()==='#e1141a'
  const bg=dark?'#140A0B':'#FBF3EC',fg=dark?'#FBF3EC':'#1E0B0C',edge=dark?'#2E1A1C':'#EAD3CC'
  const faint=dark?'#BDA5A3':'#755854'
  const levels=standard?(dark?['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E']:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10']):[.07,.30,.60,1,1].map((v,i)=>i<4?mix(bg,red,v):mix(red,dark?'#ffffff':'#000000',.3))
  const hot=dark?levels[4]:mix(red,'#540000',.28)
  const face=[levels[0],levels[1],mix(levels[1],levels[2],.5),levels[2],mix(levels[2],red,.55),red,mix(red,levels[4],.52),levels[4]]
  const portrait=standard?(dark
    ? [levels[0],'#610d14','#910f18','#ba0e1a','#e1141a','#ff3e44','#ff6b67','#ffa496']
    : [levels[0],'#780a12','#9a0b10','#b91118','#e1141a','#ff615d','#ff9185','#ffc2b8'])
    : dark?face:[levels[0],...face.slice(1).reverse()]
  return {bg,fg,edge,faint,levels,red,hot,face,portrait,dark}
}

const custom={
  powershell:'M3 3H22L19 21H0Z M7 8L11 12L5 16 M12 16H16',
  book:'M5 3H20V21H5Q2 21 2 18V6Q2 3 5 3Z M2 18Q2 15 5 15H20 M7 3V11L10 9L13 11V3',
  shield:'M12 2L21 6V12Q20 19 12 22Q4 19 3 12V6Z M8 12L11 15L16 9',
  star:'M12 2L15 8L22 10L17 15L18 22L12 19L6 22L7 15L2 10L9 8Z',
  email:'M2 5H22V19H2Z M2 5L12 13L22 5',
  fallback:'M4 5H20V19H4Z M8 9L11 12L8 15 M13 15H16'
}
export function icon(name,x,y,size,color){
  const id=name.toLowerCase().replaceAll('+','plus').replace(/[^a-z0-9]/g,'')
  const logo=logos['si'+id.charAt(0).toUpperCase()+id.slice(1)]
  const shape=logo?`<path fill="${color}" d="${logo.path}"/>`:`<path d="${custom[id]||custom.fallback}" stroke="${color}" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`
  return `<g transform="translate(${x} ${y}) scale(${size/24})">${shape}</g>`
}
const cache=new Map()
export function canvas(p){
  const letters=new Set()
  function text(x,y,label,size=26,color=p.fg,align='start',width=2000){
    const str=String(label).normalize('NFC')
    for (const ch of str) letters.add(ch)
    const fs=Math.min(size,Math.floor(width/(Math.max(1,str.length)*.608)))
    return `<text x="${x}" y="${y}" fill="${color}" font-size="${fs}" text-anchor="${align}">${esc(str)}</text>`
  }
  function title(label,suffix='',width=1280){
    return text(30,54,'$',30,p.hot)+text(63,54,label,30,p.fg,'start',suffix?width*.58:width-90)+
      (suffix?text(width-30,53,suffix,21,p.faint,'end',width*.34):'')
  }
  async function svg(w,h,body,label){
    const chars=[...letters].sort().join('')
    if (!cache.has(chars)) cache.set(chars,(await subset(font,chars,{targetFormat:'woff2'})).toString('base64'))
    return `<svg xmlns="http://www.w3.org/2000/svg" id="still" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title><style>
@font-face{font-family:JB;src:url(data:font/woff2;base64,${cache.get(chars)}) format("woff2")}
text{font-family:JB,"DejaVu Sans Mono",monospace}
#still:target *{animation:none!important}
@media (prefers-reduced-motion:no-preference){${body.includes('portraitWave')?'\n.portraitWave{animation:scanIn 12s ease-in-out infinite both}@keyframes scanIn{0%,94%,100%{opacity:0}4%,88%{opacity:1}}':''}
.in,.flip,.drop,.spark,.draw,.pop{transform-box:fill-box;transform-origin:center;animation:appear 12s ease-in-out infinite both}
.flip{animation-name:flip}.drop{animation-name:drop}.spark{animation-name:spark}.draw{animation-name:draw;transform-origin:top}.pop{animation-name:pop}
@keyframes appear{0%,94%,100%{opacity:0;transform:translateY(6px)}5%,88%{opacity:1;transform:none}}
@keyframes flip{0%,94%,100%{opacity:0;transform:scaleX(0)}6%,88%{opacity:1;transform:scaleX(1)}}
@keyframes drop{0%,94%,100%{opacity:0;transform:translateY(-18px)}4%,88%{opacity:1;transform:none}}
@keyframes spark{0%,94%,100%{opacity:0;fill:${p.hot}}3%,18%{opacity:1;fill:${p.red}}23%{opacity:1;fill:${p.dark?'#ffb8ad':'#ff7166'}}29%,88%{opacity:1;fill:${p.red}}}
@keyframes draw{0%,95%,100%{transform:scaleY(0)}14%,88%{transform:scaleY(1)}}
@keyframes pop{0%,94%,100%{opacity:0;transform:scale(.32)}4%,88%{opacity:1;transform:scale(1)}}
}
</style>${rect(1,1,w-2,h-2,p.bg,19,'stroke="'+p.edge+'" stroke-width="2"')}${body}</svg>`
  }
  return {text,title,svg}
}
