import test from 'node:test'
import assert from 'node:assert/strict'
import {sync,publicLinks,metadata} from './patchstack.mjs'
import {releaseNotes,reportLimit} from './reports.mjs'

const researcher='https://patchstack.com/database/researchers/00000000-0000-0000-0000-000000000001'
const profile=new URL(researcher)
const url='https://patchstack.com/database/wordpress/plugin/example/vulnerability/test'
const today=new Date('2026-06-15T12:00:00Z')
const table=links=>'<table><tr>'+links.map(link=>'<td><a href="'+link+'">Test</a></td>').join('')+'</tr></table>'
const previous=['04','03','02','01'].map(day=>({id:'CVE-2025-100'+day,date:day+'/06/2025',url:url+day,name:'Example',score:'5.0',fix:'2'}))
const entry=(patch={})=>Object.entries({
  Software:'Example',Classification:'Content Injection','CVE ID':'CVE-2026-10001',Published:'12 Jun, 2026',
  'CVSS severity':'5.5','Patched in':'2.1',Credits:researcher,...patch
}).map(([key,value])=>'<div><div><span data-testid="title">'+key+'</span></div>'+
 (key==='Credits'?'<a data-testid="value-link" href="'+value+'">Test</a>':'<span data-testid="value">'+value+'</span>')+'</div>').join('')

test('New report leads cards and log. Older records stay available. Duplicates do not trigger more reads.',async()=>{
  let visits=0
  const read=async link=>{visits++;return link===researcher?table([url,url,url+'?ref=test',previous[0].url]):entry()}
  const first=await sync({researcher,previous,today,read})
  assert.equal(visits,2)
  assert.equal(first.reports.length,5)
  assert.equal(first.reports.slice(0,reportLimit).length,4)
  assert.equal(first.reports[0].id,'CVE-2026-10001')
  assert.equal(first.reports[0].date,'12/06/2026')
  assert.equal(first.reports.at(-1).id,previous.at(-1).id)
  assert.match(releaseNotes(first.reports)[0][1],/CVE-2026-10001/)
  const next=await sync({researcher,previous:first.reports,today,read})
  assert.equal(next.checked,0)
  assert.deepEqual(next.reports,first.reports)
})
test('Only the credited researcher and a published primary CVE qualify',()=>{
  for(const change of [{Credits:researcher+'9'},{Published:'Pending'},{Published:'20 Jun, 2026'},{'CVE ID':'Reserved'},{'CVE ID':''}]){
    assert.equal(metadata(entry(change),url,profile,today),null)
  }
  assert.equal(metadata(entry()+'<p>Also tracked as CVE-2026-10002</p>',url,profile,today).id,'CVE-2026-10001')
  const missing=metadata(entry({'Patched in':'Not patched','CVSS severity':'N/A'}),url,profile,today)
  assert.equal(missing.fix,'')
  assert.equal(missing.score,'')
})
test('Unexpected pages and network errors preserve the last good data',async()=>{
  for(const read of [async()=>'<html></html>',async()=>{throw Error('offline')},async link=>link===researcher?table([url]):'bad']){
    const result=await sync({researcher,previous,today,read})
    assert.deepEqual(result.reports,previous)
    assert.equal(result.warnings.length,1)
  }
})
test('Reject unrelated hosts and follow only the same public profile',()=>{
  const links=publicLinks(table([url,url.replace('patchstack.com','example.org'),'/database'])+
    '<a rel="next" href="'+researcher+'?page=2">Next</a>',profile)
  assert.deepEqual(links,{links:[url],nextPage:researcher+'?page=2'})
})
test('A second page can add a report even if the first page is cached',async()=>{
  const read=async link=>link===researcher?table([previous[0].url])+'<a rel="next" href="'+researcher+'?page=2">Next</a>':link===url?entry():table([url])
  const result=await sync({researcher,previous,today,read})
  assert.equal(result.reports.length,5)
})
