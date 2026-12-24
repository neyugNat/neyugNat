import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

const { username } = JSON.parse(await readFile('profile/config.json', 'utf8'))
const token = process.env.GITHUB_TOKEN
const local = process.argv.includes('--gh')
if (!local && !token) {
  console.log('No GITHUB_TOKEN. Keeping any cached data. To refresh locally, use npm run fetch -- --gh.')
  process.exit(0)
}

const identity = `followers{totalCount}
  contributionsCollection {
    contributionCalendar { weeks { contributionDays { date contributionCount } } }
    totalCommitContributions
    commitContributionsByRepository(maxRepositories:100){repository{isPrivate} contributions(first:100){nodes{commitCount} pageInfo{hasNextPage}}}
    pullRequestContributionsByRepository(maxRepositories:100){repository{isPrivate} contributions{totalCount}}
    issueContributionsByRepository(maxRepositories:100){repository{isPrivate} contributions{totalCount}}
  }`
async function query(page) {
  const q = `query($login:String!, $cursor:String){
    user(login:$login) {
      ${page ? '' : identity}
      repositories(ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false, first:50, after:$cursor) {
        pageInfo{hasNextPage endCursor}
        nodes {name stargazerCount languages(first:100, orderBy:{field:SIZE, direction:DESC}) {
          edges{size node{name}} totalSize
        }}
      }
    }
  }`
  const body = JSON.stringify({query:q,variables:{login:username,cursor:page}})
  let response
  if (local) {
    response = JSON.parse(execFileSync('gh',['api','graphql','--input','-'],{input:body,encoding:'utf8',maxBuffer:4e6}))
  } else {
    const r = await fetch('https://api.github.com/graphql',{
      method:'POST', headers:{Authorization:'Bearer '+token, 'Content-Type':'application/json'}, body,
      signal:AbortSignal.timeout(35000)
    })
    if (!r.ok) throw Error('GitHub API status '+r.status)
    response = await r.json()
  }
  if(response.errors || !response.data?.user) throw Error(response.errors?.[0]?.message || 'GitHub user not found')
  return response.data.user
}

let cursor=null, account
const projects=[]
do {
  const user=await query(cursor)
  account ??= user
  const {nodes,pageInfo}=user.repositories
  projects.push(...nodes)
  cursor=pageInfo.hasNextPage ? pageInfo.endCursor : null
} while (cursor)
const activity=account.contributionsCollection
const days=activity.contributionCalendar.weeks.flatMap(week=>week.contributionDays.map(d=>[d.date,d.contributionCount]))
if(days.length<350) throw Error('Incomplete contribution calendar')
const count=kind=>activity[kind+'ContributionsByRepository']
  .filter(item=>item.repository?.isPrivate===false).reduce((n,item)=>n+item.contributions.totalCount,0)

const sizes=new Map()
for (const repo of projects) {
  if (repo.name.toLowerCase()===username.toLowerCase()) continue
  let rest=repo.languages.totalSize
  for(const {size,node} of repo.languages.edges){
    sizes.set(node.name,(sizes.get(node.name)||0)+size)
    rest-=size
  }
  if(rest>0) sizes.set('Other',(sizes.get('Other')||0)+rest)
}
const commitGroups=activity.commitContributionsByRepository
const publicGroups=commitGroups.filter(g=>g.repository?.isPrivate===false)
if(publicGroups.length!==commitGroups.length && publicGroups.some(g=>g.contributions.pageInfo.hasNextPage))
  throw Error('Please refresh with the public profile workflow to avoid including private commits.')
const commits=publicGroups.length===commitGroups.length ? activity.totalCommitContributions :
  publicGroups.reduce((sum,g)=>sum+g.contributions.nodes.reduce((n,d)=>n+d.commitCount,0),0)
const data={
  username, followers:account.followers.totalCount,
  stats:[commits,count('pullRequest'),count('issue'),projects.reduce((sum,p)=>sum+p.stargazerCount,0),projects.length],
  languages:[...sizes.entries()].sort((a,b)=>b[1]-a[1]), days
}
await mkdir('profile/data',{recursive:true})
await writeFile('profile/data/github.json',JSON.stringify(data)+'\n')
console.log('Fetched '+username+' through '+days.at(-1)[0]+' ('+days.length+' days).')
