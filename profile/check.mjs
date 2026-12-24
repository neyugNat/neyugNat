import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {XMLValidator} from 'fast-xml-parser'
import sharp from 'sharp'
import {readReports,reportLimit} from './reports.mjs'
const r=await readFile('README.md','utf8')
const files=[...r.matchAll(/(?:src|srcset)="(profile\/cards\/(?:still\/)?[a-z0-9-]+\.svg)"/g)].map(a=>a[1])
const cfg=JSON.parse(await readFile('profile/config.json','utf8'))
const reports=await readReports()
const featured=reports.slice(0,reportLimit)
assert.equal(new Set(reports.map(c=>c.id)).size,reports.length)
for(const c of reports){
  assert.match(c.id,/^CVE-20\d{2}-\d{4,12}$/)
  assert.equal(new URL(c.url).origin,'https://patchstack.com')
  assert(r.includes('>'+c.id+'</a>'))
}
const expected=2*(8+cfg.links.length+featured.length)
assert.equal(files.length,2*expected)
assert.equal(new Set(files).size,2*expected)
assert.equal([...r.matchAll(/ alt="[^"]+"/g)].length,expected/2)
assert.equal([...r.matchAll(/<a href="https?:|<a href="mailto:/g)].length,cfg.links.length+featured.length+reports.length)
for(const file of files){
  const svg=await readFile(file,'utf8')
  const check=XMLValidator.validate(svg)
  if(check!==true) throw Error(file+': '+JSON.stringify(check))
  const markup=svg.replace(/base64,[A-Za-z0-9+/=]+/g,'')
  assert(!/(<script|foreignObject|onload=|https?:\/\/(?!www\.w3\.org)|NaN|undefined|Infinity)/i.test(markup),file)
  assert(svg.includes('data:font/woff2;base64,'),file)
  assert.equal(svg.includes('@keyframes'),!file.includes('/still/'),file)
  const {width,height}=await sharp(Buffer.from(svg)).metadata()
  assert([1280,630,300].includes(width) && height>60,file)
}
console.log(files.length+' valid self-contained SVGs, dark/light variants, alt text and links checked.')
