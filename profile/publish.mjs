import { writeFile } from 'node:fs/promises'
import { esc } from './svg.mjs'
import {fixedLabel,scoreLabel} from './reports.mjs'

export async function publish(cfg,rows,files){
  const path=(id,mode)=>'profile/cards/'+id+'-'+mode+'.svg'
  function markup(preview){
    const src=(file)=>preview?'data:image/svg+xml;base64,'+Buffer.from(files.get(file)).toString('base64'):file
    return rows.map(row=>{
      const width=({1:100,2:49,3:32,4:23})[row.length]
      if(!width) throw Error('At most four items in a row')
      const images=row.map(({id,label,href})=>{
        if(href && !/^(https:\/\/|mailto:)/i.test(href))throw Error('Invalid link '+id)
        const dark=src(path(id,'dark')), light=src(path(id,'light'))
        const pic=preview?
          `<img data-name="${id}" src="${dark}" data-light="${light}" alt="${esc(label)}">`:
          `<picture><source media="(prefers-color-scheme: dark) and (prefers-reduced-motion: reduce)" srcset="${dark.replace('/cards/','/cards/still/')}"><source media="(prefers-reduced-motion: reduce)" srcset="${light.replace('/cards/','/cards/still/')}"><source media="(prefers-color-scheme: dark)" srcset="${dark}"><img src="${light}" width="${width}%" alt="${esc(label)}"></picture>`
        return href?`<a href="${esc(href)}"${preview?' target="_blank" rel="noreferrer"':''}>${pic}</a>`:pic
      })
      return preview?`<section class="n${row.length}">${images.join('')}</section>`:
      '<p align="center">\n  '+images.join('\n  ')+'\n</p>'
    }).join('\n\n')
  }
  const detail='Commit, PR và issue tính theo lịch đóng góp trong năm qua. Số sao và số kho mã tính trên các repo công khai do tôi sở hữu, trừ bản fork. Tỷ lệ ngôn ngữ dựa trên dung lượng mã, không tính repo hồ sơ.'
  const reports=cfg.reports.map(c=>`<li><a href="${esc(c.url)}">${esc(c.id)}</a> · ${esc(c.date)} · ${esc(c.name)} · ${esc(c.type)} · ${esc(scoreLabel(c))} · ${esc(fixedLabel(c))}.</li>`).join('\n')
  const more=`<details><summary>Tất cả báo cáo CVE trên Patchstack (${cfg.reports.length})</summary>\n<ul>\n${reports}\n</ul>\n</details>\n\n<details><summary>Cách tính số liệu</summary>\n<p>${detail}</p>\n</details>`
  const readme='<!-- Tạo từ profile/config.json bằng npm run render. -->\n\n'+markup(false)+'\n\n'+more+'\n'
  await writeFile('README.md',readme)
  const html=`<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(cfg.shortName)} · GitHub Profile README</title>
<style>
*{box-sizing:border-box}body{--page:#0d1117;--text:#f0f3f6;--muted:#a1adb9;--edge:#30363d;--accent:#ff666b;--on:#291113;
margin:0;background:var(--page);color:var(--text);font:14px system-ui,sans-serif}
body.light{--page:white;--text:#1f2328;--muted:#59636e;--edge:#d1d9e0;--accent:#bf1524;--on:white}
nav{margin:auto;display:flex;align-items:center;justify-content:space-between;max-width:898px;padding:24px 4px 17px;gap:10px}
nav span{display:flex;gap:6px;align-items:center}button{background:transparent;border:1px solid var(--edge);color:inherit;cursor:pointer;border-radius:8px;padding:8px 13px;font:inherit;font-weight:600}
button[aria-pressed=true]{color:var(--on);background:var(--accent);border-color:transparent}button:hover{border-color:var(--accent)}
main{max-width:898px;margin:0 auto 32px;padding:24px;border-radius:8px;border:1px solid var(--edge)}
header{font:600 13px ui-monospace,monospace;margin:2px 0 20px}header span{color:var(--muted);font-weight:400}
section{display:flex;justify-content:center;align-items:center;gap:1%;margin:0 auto 18px}
img,a{min-width:0;display:block}section>img,a img{width:100%;height:auto}
.n2>*{width:49%}.n4>*{width:23%}.n4{gap:.7%}
a:focus-visible{outline:2px solid var(--accent);border-radius:12px}a:hover{filter:brightness(1.055)}
details{color:var(--muted);line-height:1.8;font-size:13px}summary{cursor:pointer}details a{display:inline;color:var(--accent)}
@media(max-width:700px){nav{padding:12px}main{border:0;padding:9px}section{margin-bottom:10px}button{padding:6px 9px}nav strong{font-size:13px}}
</style></head><body>
<nav><strong>Xem trước README</strong><span><button id="motion">Tắt hiệu ứng</button><button id="dark" aria-pressed="true">Tối</button><button id="light" aria-pressed="false">Sáng</button></span></nav>
<main><header>${esc(cfg.username)} <span>/ README.md</span></header>
${markup(true)}
${more}</main>
<script>
const images=Array.from(document.images)
images.forEach(img=>img.dataset.dark=img.src)
const motion=document.getElementById('motion')
let still=matchMedia('(prefers-reduced-motion: reduce)').matches
const change=(theme)=>{
 document.body.className=theme
 for(const mode of ['dark','light']) document.getElementById(mode).setAttribute('aria-pressed',mode===theme)
 motion.textContent=still?'Bật hiệu ứng':'Tắt hiệu ứng'
 images.forEach(img=>{
   const src=img.dataset[theme]
   if(!still){img.src=src;return}
   const [prefix,content]=src.split(',')
   const original=atob(content)
   img.src=prefix+','+btoa(original.slice(0,original.indexOf('@media'))+original.slice(original.indexOf('</style>')))
 })
}
document.getElementById('light').onclick=()=>change('light')
document.getElementById('dark').onclick=()=>change('dark')
motion.onclick=()=>{still=!still;change(document.body.className)}
change('dark')
</script></body></html>`
  await writeFile('preview.html',html)
}
