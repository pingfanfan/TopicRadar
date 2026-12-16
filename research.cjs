'use strict'
// Public metadata only. A failed source must not hide other results.
async function research(job) {
 const term=String(job.term||'').trim()
 if(!term||term.length>80||term.startsWith('-'))throw Error('请输入 1–80 个字符，不能以横线开头')
 const key=term.split(/\s+/)[0].toLowerCase()
 const tasks=[]
 const source=(name,fn)=>tasks.push(Promise.resolve().then(fn).then(rows=>({name,rows:[...new Map(rows.filter(r=>r.title&&/^https:\/\//.test(r.url)).map(r=>[r.url,r])).values()]})).catch(e=>({name,rows:[],error:e.name==='TimeoutError'?'请求超时':e.message})))
 async function json(url){
  const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(16000),headers:{'User-Agent':'TopicRadar/4.2'}})
  if(!r.ok)throw Error('HTTP '+r.status+'，请检查网络或接口限额')
  return r.json()
 }
 const query=encodeURIComponent(term)
 if(job.web!==false){
 source('Hacker News',async()=> (await json('https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=8&query='+query)).hits.map(h=>({title:h.title,url:'https://news.ycombinator.com/item?id='+encodeURIComponent(h.objectID),desc:[h.created_at?.slice(0,10),h.num_comments+' 条评论',h.url].filter(Boolean).join(' · ')})))
 source('GitHub',async()=> (await json('https://api.github.com/search/repositories?per_page=8&q='+query)).items.map(i=>({title:i.full_name,url:i.html_url,desc:(i.description||'').slice(0,160)})))
 }
 if(job.zh!==false){
 const load=async q=>{
 if(typeof getZhihu==='function')return (await getZhihu({term:q})).rows
 const {execFile}=require('node:child_process'),cli=process.env.ZHIHU_CLI||require('node:path').join(require('node:os').homedir(),'Library/Application Support/zhihu-cli/current/zhihu-cli')
 const {stdout}=await require('node:util').promisify(execFile)(cli,q?['search','zhihu','--query',q,'--count','10']:['hot','--limit','20'],{timeout:35000,maxBuffer:5000000}).catch(()=>{throw Error('请安装并授权知乎 CLI，或设置 ZHIHU_CLI 路径')})
 const j=JSON.parse(stdout)
 if(j.Code!==0||!Array.isArray(j.Data?.Items))throw Error('请检查知乎授权或额度')
 return j.Data.Items.map((a,i)=>({title:a.Title,url:a.Url?.split('/answer/')[0],pos:i+1,kind:a.ContentType})).filter(r=>/^https:\/\/(www\.|zhuanlan\.)?zhihu\.com\//.test(r.url))
 }
 source('知乎站内',()=>load(term))
 source('知乎热榜 · 前 20',async()=> (await load('')).filter(r=>r.title.toLowerCase().includes(key)))
 }
 return {term,groups:await Promise.all(tasks)}
}
if(typeof module!=='undefined') module.exports.research=research
if(typeof module!=='undefined'&&require.main===module&&require('node:path').basename(__filename)==='research.cjs'){
 research({term:process.argv.slice(2).filter(x=>x!=='--web-only').join(' '),zh:!process.argv.includes('--web-only')}).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e.message);process.exitCode=1})
}
