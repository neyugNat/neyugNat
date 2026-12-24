import {load} from 'cheerio'
import {readFile,writeFile,rename} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {readReports,sortedReports,reportFile} from './reports.mjs'

const base='https://patchstack.com'
const linkPattern=/^\/database\/[\w-]+\/(?:[\w.-]+\/){1,5}vulnerability\/[\w.-]+\/?$/
const clean=s=>s.replace(/&#8211;/g,'–').replace(/\s+/g,' ').trim()
function sameSite(href){
  if(!href)return null
  try{
    const u=new URL(href,base)
    return u.origin===base && !u.username && !u.password ? u : null
  }catch{return null}
}
function advisoryUrl(href){
  const u=sameSite(href)
  if(!u || !linkPattern.test(u.pathname))return null
  return base+u.pathname.replace(/\/$/,'')
}

export function publicLinks(html,profile){
  const $=load(html)
  const links=new Set()
  $('table tr td a[href]').each((_,a)=>{
    const url=advisoryUrl($(a).attr('href'))
    if(url)links.add(url)
  })
  if(!links.size)throw Error('No public reports found. Check the Patchstack page layout.')
  const next=sameSite($('a[rel=next],a[aria-label="Next page"]').first().attr('href'))
  const nextPage=next && next.pathname===profile.pathname && /^\?page=\d+$/.test(next.search) ? next.href : null
  return {links:[...links],nextPage}
}

function publicationDate(value,today){
  const m=/^(\d{1,2}) ([A-Z][a-z]{2}), (\d{4})$/.exec(value)
  if(!m)return null
  const month='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(m[2])
  const day=new Date(Date.UTC(+m[3],month,+m[1]))
  if(month<0 || day.getUTCDate()!==+m[1] || day.getUTCFullYear()!==+m[3] || day>today)return null
  return day.toISOString().slice(0,10).split('-').reverse().join('/')
}
const vietnamese=new Map([
  ['Privilege Escalation','Leo thang đặc quyền'],['Content Injection','Chèn nội dung'],
  ['Cross Site Scripting (XSS)','Cross-site scripting (XSS)'],['Broken Access Control','Lỗi kiểm soát truy cập'],
  ['Sensitive Data Exposure','Lộ dữ liệu nhạy cảm'],['Arbitrary File Upload','Tải tệp tùy ý lên máy chủ']
])
export function metadata(html,url,profile,today=new Date()){
  const $=load(html)
  const fields=new Map()
  let credited=false
  $('[data-testid=title]').each((_,el)=>{
    const key=clean($(el).text())
    const row=$(el).parent().parent()
    const field=row.find('[data-testid=value],[data-testid=value-link]').first()
    fields.set(key,clean(field.text()))
    if(key==='Credits')credited=row.find('a[href]').toArray().some(a=>
      sameSite($(a).attr('href'))?.pathname.replace(/\/$/,'')===profile.pathname)
  })
  if(!fields.has('Published') && !fields.has('Credits'))throw Error('Patchstack detail fields unavailable')
  const id=fields.get('CVE ID')||''
  const date=publicationDate(fields.get('Published')||'',today)
  if(!credited || !date || !/^CVE-20\d{2}-\d{4,12}$/.test(id))return null
  const software=fields.get('Software'), category=fields.get('Classification')
  if(!software || !category || /[<>\r\n]/.test(software+category) || software.length>140 || category.length>140)throw Error('Invalid report metadata')
  const name=software.startsWith('GIFTiT')?'GIFTiT for WooCommerce':software
  const type=vietnamese.get(category)??category
  const patched=fields.get('Patched in')||''
  const rawScore=fields.get('CVSS severity')||''
  const fix=/^v?\d[\w.+-]{0,23}$/i.test(patched)?patched:''
  const score=/^(?:\d(?:\.\d)?|10(?:\.0)?)$/.test(rawScore)?rawScore:''
  return {id,name,type,fix,score,date,url}
}
async function getPage(url){
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(18000),
    headers:{accept:'text/html','user-agent':'Public GitHub portfolio sync (+https://github.com/neyugNat/neyugNat)'}})
  if(!response.ok)throw Error('Patchstack HTTP '+response.status)
  if(!response.headers.get('content-type')?.includes('text/html'))throw Error('Expected HTML')
  const html=await response.text()
  if(html.length>3000000)throw Error('Page too large')
  return html
}
export async function sync({researcher,previous,read=getPage,refresh=false,today=new Date()}){
  const profile=sameSite(researcher)
  if(!profile || !/^\/database\/researchers\/[0-9a-f-]{36}$/.test(profile.pathname) || profile.search || profile.hash)
    throw Error('Invalid Patchstack researcher URL')
  const byId=new Map(previous.map(r=>[r.id,r]))
  const known=new Set(previous.filter(r=>r.fix && r.score).map(r=>advisoryUrl(r.url)))
  const warnings=[],seen=new Set(),visited=new Set()
  let page=profile.href,checked=0,verified=0
  while(page && !visited.has(page) && visited.size<5 && checked<10){
    visited.add(page)
    let result
    try{ result=publicLinks(await read(page),profile) }
    catch(error){ warnings.push(error.message);break }
    for(const url of result.links){
      if(seen.has(url)||(!refresh && known.has(url)))continue
      if(checked>=10)break
      seen.add(url)
      checked++
      try{
        const item=metadata(await read(url),url,profile,today)
        if(!item)continue
        verified++
        const old=byId.get(item.id)
        if(!old || advisoryUrl(old.url)===url){
          if(old){item.fix ||= old.fix; item.score ||= old.score}
          byId.set(item.id,item)
        }
      }catch(error){ warnings.push(error.message) }
    }
    page=result.nextPage
  }
  return {reports:sortedReports([...byId.values()]),warnings,checked,verified}
}
async function main(){
  const cfg=JSON.parse(await readFile('profile/config.json','utf8'))
  const researcher=cfg.links.find(link=>link[0]==='Patchstack')?.[1]
  const previous=await readReports()
  const {reports,warnings,checked,verified}=await sync({researcher,previous,refresh:process.argv.includes('--refresh')})
  for(const warning of warnings)console.warn('::warning::Patchstack: '+warning.replace(/[\r\n]/g,' ')+'; retaining saved reports.')
  if(JSON.stringify(previous)!==JSON.stringify(reports)){
    await writeFile(reportFile+'.tmp',JSON.stringify(reports,null,2)+'\n')
    await rename(reportFile+'.tmp',reportFile)
  }
  console.log('Patchstack: '+reports.length+' public CVEs, '+(reports.length-previous.length)+' new, '+checked+' detail pages checked, '+verified+' verified.')
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)await main()
