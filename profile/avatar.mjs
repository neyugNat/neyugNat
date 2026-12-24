import { writeFile } from 'node:fs/promises'
import { samplePortrait } from './portrait.mjs'

const [source,shift='0'] = process.argv.slice(2)
const shiftX=Number(shift)
if(!source || !Number.isInteger(shiftX) || Math.abs(shiftX)>10)
  throw Error('Usage: node profile/avatar.mjs path-to-photo [horizontal-shift-in-cells]')
const grid=await samplePortrait(source,{shiftX})
await writeFile('profile/avatar.json',JSON.stringify(grid,null,2)+'\n')
console.log('Saved a '+grid.length+' x '+grid.length+' portrait grid to profile/avatar.json.')
