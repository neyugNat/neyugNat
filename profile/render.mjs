import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { portrait,wordmark } from './grid.mjs'
import { drawPortrait } from './portrait.mjs'
import { canvas,esc,seq,rect,anim,icon,palette } from './svg.mjs'
import { publish } from './publish.mjs'
import { readReports,reportLimit,releaseNotes,fixedLabel,scoreLabel } from './reports.mjs'

const json=async file=>JSON.parse(await readFile('profile/'+file,'utf8'))
const cfg=await json('config.json')
cfg.reports=await readReports()
cfg.projects=cfg.reports.slice(0,reportLimit)
cfg.about.splice(1,0,...releaseNotes(cfg.reports))
const data=await json('data/github.json').catch(e=>{if(e.code!=='ENOENT')throw e;return null})
if(data && cfg.username!==data.username)throw Error('Refresh data for the new username before rendering.')
const face=await portrait(cfg.avatar), word=wordmark(cfg.shortName)
const sample=data?'':' · Dữ liệu mẫu'
const stats=data?.stats??[28,6,2,10,5]
const sizes=data?.languages??[['Python',60],['HTML',30],['CSS',10]]
const days=data?.days??Array.from({length:365},(_,i)=>[new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10),i%9<3?i%4:0])
const date=s=>s.split('-').reverse().join('/')
const rows=[]
const files=new Map()
await mkdir('profile/cards/still',{recursive:true})
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,7)
const tile=(x,y,s,color)=>rect(x,y,s,s,color,Math.max(1,Math.floor(s/5)))
const grid=(x,y,cols,lines,step,s,color,id)=>{
  const block=tile(0,0,s,color)
  return `<defs><pattern id="${id}" x="${x}" y="${y}" width="${step}" height="${step}" patternUnits="userSpaceOnUse">${block}</pattern></defs>`+
  rect(x,y,cols*step,lines*step,'url(#'+id+')',0)
}
function languages(items){
  if(!items.length)return []
  const sum=items.reduce((n,a)=>n+a[1],0)
  const groups=items.length>6?[...items.slice(0,5),['Khác',items.slice(5).reduce((n,a)=>n+a[1],0)]]:items
  const parts=groups.map(([name,bytes])=>({name,portion:bytes*100/sum,n:Math.floor(bytes*100/sum)}))
  const ordered=[...parts].sort((a,b)=>(b.portion-b.n)-(a.portion-a.n))
  const left=100-parts.reduce((n,p)=>n+p.n,0)
  for(let i=0;i<left;i++)ordered[i].n++
  return parts
}
function calendar(days){
  const first=new Date(days[0][0]).getUTCDay()
  let length=0,longest=0,end=-1
  const counts=days.map(d=>d[1])
  counts.forEach((n,i)=>{
    length=n?length+1:0
    if(length>longest){longest=length;end=i}
  })
  return {first,longest,length,end,start:end-longest+1,total:counts.reduce((s,n)=>s+n,0),
    weeks:Math.ceil((days.length+first)/7),max:Math.max(1,...counts)}
}
const cal=calendar(days),langs=languages(sizes)
for(const mode of ['dark','light']){
  const p=palette(mode==='dark',cfg.accent)
  const {fg,bg,faint,edge,red,hot,levels:L}=p
  let line
  function row(){line=[]; if(p.dark)rows.push(line)}
  async function card(id,w,h,label,draw,href){
    const c=canvas(p)
    const svg=await c.svg(w,h,draw(c),label)
    const path='profile/cards/'+id+'-'+mode+'.svg'
    await writeFile(path,svg)
    // Some browsers do not pass the page motion setting to an embedded SVG.
    const still=svg.replace(/@media \(prefers-reduced-motion:no-preference\)\{[\s\S]*?\n\}\n<\/style>/,'</style>')
      .replace(/ class="\w+" style="animation-delay:[^"]+"/g,'')
    await writeFile(path.replace('/cards/','/cards/still/'),still)
    files.set(path,svg)
    if(p.dark)line.push({id,label,href})
  }
  row()
  const headerLabel=[cfg.shortName,cfg.name,cfg.role,cfg.location,cfg.avatar.file?'Chân dung pixel':'Khiên pixel'].filter(Boolean).join(' · ')
  await card('header',1280,420,headerLabel,({text})=>{
    let s
    if(face.rows){
      s=drawPortrait(face.rows,p)
    }else{
      s=grid(31,31,40,40,9,7,L[0],'portrait')
      const rays=new Map()
      const tones=cfg.avatar.file?p.portrait:p.face
      for(let y=0;y<40;y++)for(let x=0;x<40;x++){
        const v=face.pixel(x,y)
        if(!v)continue
        const wave=Math.floor((x+y)*.45)
        rays.set(wave,(rays.get(wave)||'')+tile(31+x*9,31+y*9,7,tones[v]))
      }
      for(const [key,layer] of rays)s+=anim(layer,key,'pop')
    }
    const cx=828,step=Math.min(16,Math.floor(795/(word.w+2)))
    const left=Math.round(cx-(word.w*step)/2),top=133-Math.round(4.5*step)
    s+=grid(left-step,top-step,word.w+2,11,step,step-2,L[0],'name')
    for(let x=0;x<word.w;x++){
      let col=''
      for(let y=0;y<9;y++){
        if(word.lit(x,y))col+=rect(left+x*step,top+y*step,step-2,step-2,'inherit',3)
        else if((x*3+y*7+x*y*7)%11<2)s+=rect(left+x*step,top+y*step,step-2,step-2,L[1],3,'opacity=".36"')
      }
      if(col)s+='<g fill="'+red+'">'+anim(col,x/word.w*33,'spark')+'</g>'
    }
    s+=anim(text(cx,285,cfg.name+'  /  '+cfg.role,34,fg,'middle',790),19)
    s+=anim(text(cx,345,cfg.location,26,faint,'middle',790),25)
    return s
  })
  row()
  await card('about',1280,102+cfg.about.length*54,'Giới thiệu. '+cfg.about.map(([d,s])=>d+' '+s).join('. '),({text,title})=>{
    let s=title('git log --graph','Giới thiệu')
    s+=anim(rect(48,110,4,(cfg.about.length-1)*54,L[2],2),0,'draw')
    cfg.about.forEach(([d,msg],i)=>{
      const y=118+i*54
      let line=tile(41,y-17,18,i===0?hot:red)+text(88,y,hash(msg),24,hot)
      if(!i)line+=text(216,y,'HEAD',23,hot)
      line+=text(i?216:302,y,msg,25,fg,'start',i?818:735)+text(1245,y,d,23,faint,'end',186)
      s+=anim(line,i*7)
    })
    return s
  })
  row()
  await card('stack',1280,98+Math.ceil(cfg.stack.length/8)*158,'Công nghệ đã dùng. '+cfg.stack.join(', '),({text,title})=>{
    let s=title('ls stack/','Công nghệ')
    cfg.stack.forEach((label,i)=>{
      let x=30+(i%8)*154,y=82+Math.floor(i/8)*158
      s+=anim(rect(x,y,142,142,L[0],13)+icon(label,x+42,y+23,58,fg)+text(x+71,y+120,label,21,fg,'middle',128),i*2.6,'flip')
    })
    return s
  })
  row()
  const statKeys=['commit','PR','issue','sao','repo']
  await card('stats',630,378,'GitHub. '+stats.map((v,i)=>v+' '+statKeys[i]).join(', ')+sample,({text,title})=>{
    let s=title('git stats',sample?'Dữ liệu mẫu':'GitHub',630)
    const max=Math.max(1,...stats)
    stats.forEach((n,i)=>{
      const x=86+i*115, blocks=n===0?0:Math.max(1,Math.round(9*Math.log1p(n)/Math.log1p(max)))
      s+=text(x,341,statKeys[i],23,faint,'middle')
      for(let j=0;j<blocks;j++){
        const color=L[Math.min(4,1+Math.floor(j*4/Math.max(1,blocks)))]
        s+=anim(seq(3,k=>tile(x-29+k*20,283-j*20,17,color)),i*3+j*1.8,'drop')
      }
      s+=anim(text(x,282-blocks*20,n,29,fg,'middle',104),i*3+blocks*1.8)
    })
    return s
  })
  await card('languages',630,378,'Tỷ lệ mã nguồn theo dung lượng. '+langs.map(l=>l.name+' '+l.portion.toFixed(1)+'%').join(', ')+sample,({text,title})=>{
    let s=title('cloc --languages',sample?'Dữ liệu mẫu':'',630)
    if(!langs.length)return s+text(30,180,'Chưa có mã nguồn công khai.',24)
    const colors=[p.dark?'#ff6064':'#9a0b10',red,p.dark?'#b61e31':'#fa8176',p.dark?'#8a434b':'#dfad9c',p.dark?'#bc938d':'#a0827a',p.dark?'#6a5c60':'#755853']
    let k=0
    langs.forEach((l,i)=>{
      for(let j=0;j<l.n;j++,k++)s+=anim(tile(28+k%10*26,88+Math.floor(k/10)*26,22,colors[i]),k*.31,'pop')
      const y=117+i*43
      const pct=(l.portion<.1?'<0,1':l.portion.toFixed(1).replace('.0','').replace('.',','))+'%'
      s+=anim(tile(318,y-18,19,colors[i])+text(351,y,l.name,21,fg,'start',160)+text(603,y,pct,20,faint,'end',84),i*3)
    })
    return s
  })
  row()
  await card('activity',1280,346,'Lịch đóng góp từ '+date(days[0][0])+' đến '+date(days.at(-1)[0])+'. '+cal.total+' lượt, chuỗi hiện tại '+cal.length+' ngày, dài nhất '+cal.longest+' ngày.'+sample,({text,title})=>{
    let s=title('git log --since="1 year ago"',sample?'Dữ liệu mẫu':'Lịch đóng góp')
    const step=Math.floor(865/cal.weeks), size=step-2
    let last=-5
    days.forEach(([d,n],i)=>{
      const week=Math.floor((i+cal.first)/7),x=31+week*step,y=122+(i+cal.first)%7*step
      if(d.endsWith('-01')&&week-last>2 && week<cal.weeks-1){
        last=week
        s+=text(x,105,'T'+Number(d.slice(5,7)),17,faint)
      }
      const lv=n>0?Math.ceil(n/cal.max*4):0
      s+=tile(x,y,size,L[0])
      if(n){
        const best=i>=cal.start && i<=cal.end
        const hill=best?rect(x,y,size,size,hot,3,'stroke="'+fg+'" stroke-width="1.6"'):tile(x,y,size,L[lv])
        s+=anim(hill,best?18+(i-cal.start)*15/cal.longest:week*.28,'pop')
      }
    })
    s+=rect(31,271,14,14,hot,3,'stroke="'+fg+'" stroke-width="1.6"')+text(58,285,'Chuỗi dài nhất',20,faint)
    s+=text(861,285,date(days[0][0])+' – '+date(days.at(-1)[0]),20,faint,'end')
    s+=rect(897,90,2,213,edge,1)
    const span=cal.longest?date(days[cal.start][0])+' – '+date(days[cal.end][0]):'Chưa có đóng góp'
    s+=text(932,116,'Tổng đóng góp',22,faint)+text(1246,116,cal.total.toLocaleString('vi-VN'),30,hot,'end')
    s+=text(932,181,'Hiện tại',22,faint)+text(1246,181,cal.length+' ngày',28,hot,'end',174)
    s+=text(932,246,'Dài nhất',22,faint)+text(1246,246,cal.longest+' ngày',28,hot,'end',174)
    return s+text(932,286,span,19,faint,'start',318)
  })
  row()
  await card('research',1280,100,'Báo cáo CVE đã công bố trên Patchstack',({text})=>
    text(30,61,'$',30,hot)+text(65,61,'ls CVE/',30)+text(292,60,'Báo cáo đã công bố trên Patchstack',26,faint)+
    seq(21,i=>anim(tile(894+i*17,43,13,L[1+i%4]),i*1.1,'pop')))
  for(const [i,project] of cfg.projects.entries()){
    if(i%2===0)row()
    const {id,name,type,date,url}=project
    const label=id+' · '+name+' · '+type+'. '+scoreLabel(project)+'. '+fixedLabel(project)+'. Patchstack, '+date
    await card('cve-'+(i+1),630,257,label,({text})=>{
      let s=anim(tile(29,34,17,red)+text(60,52,id,28,fg,'start',360),i*3)
      s+=rect(442,20,158,44,L[0],9)+text(521,50,scoreLabel(project),23,hot,'middle',148)
      s+=anim(text(29,104,name,26,fg,'start',574)+text(29,145,type,23,faint,'start',570),4+i*3)
      s+=rect(29,171,570,2,edge,1)
      s+=anim(text(29,220,fixedLabel(project),21,hot,'start',357)+text(540,220,date,20,faint,'end'),8+i*3)
      s+='<path d="M570 221l21-21m-17 0h17v17" stroke="'+hot+'" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
      return s
    },url)
  }
  row()
  for(const [i,[name,url,kind]] of cfg.links.entries()){
    await card('link-'+(i+1),300,88,name,({text})=>{
      const w=Math.min(204,name.length*15.6)
      const left=Math.floor((300-w-49)/2)
      return anim(icon(kind,left,27,34,hot)+text(left+49,53,name,26,fg,'start',208),i*3,'flip')
    },url)
  }
  row()
  await card('footer',1280,156,'git push origin main · Everything up-to-date',({text,title})=>{
    let s=title('git push origin main')
    for(let i=0;i<72;i++){
      s+=tile(30+i*17,76,14,L[0])+anim(tile(30+i*17,76,14,L[1+Math.floor(i/18)]),i*.39,'pop')
    }
    return s+anim(text(30,131,'Everything up-to-date',22,faint),29)+text(1248,131,sample?'Dữ liệu mẫu':'Dữ liệu GitHub · '+date(days.at(-1)[0]),20,faint,'end')
  })
}
await publish(cfg,rows,files)
console.log(files.size+' SVGs · '+cfg.username+' · '+(sample||'GitHub '+days.at(-1)[0]))
