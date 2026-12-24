import {readFile} from 'node:fs/promises'

export const reportFile='profile/reports.json'
export const reportLimit=4
export function sortedReports(list){
  const stamp=s=>s.split('/').reverse().join('-')
  return [...list].sort((a,b)=>stamp(b.date).localeCompare(stamp(a.date)) || b.id.localeCompare(a.id,'en',{numeric:true}))
}
export async function readReports(){
  return sortedReports(JSON.parse(await readFile(reportFile,'utf8')))
}
export function releaseNotes(reports){
  const dates=new Map()
  for(const report of sortedReports(reports)){
    if(!dates.has(report.date))dates.set(report.date,[])
    dates.get(report.date).push(report)
  }
  return [...dates.entries()].slice(0,3).map(([date,list])=>{
    const {id,name}=list[0]
    let message='Công bố '+id+' cho '+name
    if(list.length>1){
      message='Công bố '+list.length+' CVE cho '+list.map(c=>c.name.split(' ')[0]).join(' và ')
      if(list.length>2 || message.length>51)message='Patchstack công bố '+list.length+' CVE'
    }else if(message.length>51)message='Patchstack công bố '+id
    return [date,message]
  })
}
export const fixedLabel=c=>c.fix?'Đã vá ở '+c.fix:'Chưa có thông tin bản vá'
export const scoreLabel=c=>c.score?'CVSS '+c.score:'CVSS —'
