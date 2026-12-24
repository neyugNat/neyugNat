import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {XMLValidator} from 'fast-xml-parser'
import sharp from 'sharp'
const r=await readFile('README.md','utf8')
const files=[...r.matchAll(/(?:src|srcset)="(profile\/cards\/(?:still\/)?[a-z0-9-]+\.svg)"/g)].map(a=>a[1])
const cfg=JSON.parse(await readFile('profile/config.json','utf8'))
const expected=2*(8+cfg.links.length+cfg.projects.length)
assert.equal(files.length,2*expected)
assert.equal(new Set(files).size,2*expected)
assert.equal([...r.matchAll(/ alt="[^"]+"/g)].length,expected/2)
assert.equal([...r.matchAll(/<a href="https?:|<a href="mailto:/g)].length,cfg.links.length+2*cfg.projects.length)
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
