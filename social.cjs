"use strict";
const m = require("./monid.cjs");
const sources = ["Reddit","YouTube","TikTok","X"];
async function searchSocial({term,key=process.env.MONID_API_KEY,platforms=sources,limit=1}={}) {
  if (typeof term!=="string" || !term.trim() || term.length>100 ||
      !Number.isInteger(limit) || limit<0 || limit>4 ||
      !Array.isArray(platforms) || !platforms.length || platforms.some(s=>!sources.includes(s)))
    throw Error("请提供搜索词、平台和 0–4 次的本次上限");
  if (limit && !key) throw Error("请在本机配置 MONID_API_KEY");
  const groups=[];
  let attempted=0,stop="";
  for(const name of new Set(platforms)) {
    const group={name,rows:[]};groups.push(group);
    if(stop || attempted>=limit){group.error=stop||"本次调用预算已用完";continue;}
    const route={provider:"sft",endpoint:"/free/"+name.toLowerCase()+"/search"};
    try {
      const info=await m.gateway(key,"inspect",route);
      if(!m.free(info)||info.endpoint!==route.endpoint||info.provider!==route.provider){
        group.error="未确认固定零价，已跳过";continue;
      }
      const template=m.guess(info,0), raw=JSON.stringify(template);
      if(!raw.includes("{term}")||raw.includes("请填写")){group.error="参数不匹配";continue;}
      attempted++;
      const reply=await m.execute(key,{...route,template},{term:term.trim()});
      group.rows=m.normalize(reply.output,name,term).slice(0,10).map(({src,title,url})=>({src,title,url}));
    } catch(e) {
      group.error=/^(本机|额度记录|Monid HTTP )/.test(e.message)?e.message:"请求失败，未重试";
      stop="前一来源异常，已停止";
    }
  }
  return {term,limit,attempted,groups};
}
module.exports={searchSocial};
if(require.main===module){
  const [term,cap="1",list,...extra]=process.argv.slice(2);
  if(extra.length||!/^([0-4])$/.test(cap)){console.error('node social.cjs "主题" 1 Reddit');process.exitCode=1;}
  else searchSocial({term,limit:Number(cap),platforms:list?.split(",")}).then(result=>{
    console.log(JSON.stringify(result,null,2));
    if(result.groups.some(g=>g.error && g.error!=="本次调用预算已用完"))process.exitCode=2;
  }).catch(e=>{console.error(e.message);process.exitCode=1});
}
