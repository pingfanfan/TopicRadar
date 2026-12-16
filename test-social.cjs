"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"social-test-"));
process.env.HOME=process.env.USERPROFILE=temp;
const {reserve}=require("./quota.cjs"),{searchSocial}=require("./social.cjs");
(async()=>{
 const {free}=require("./monid.cjs");
 for(const type of ["metered","unknown",undefined]) assert(!free({tags:["free"],price:{type,amount:{currency:"USD",value:0}}}));
 const dir=path.join(temp,"budget");
 for(let h=0;h<4;h++){
   for(let n=0;n<50;n++)reserve(dir,h*3600000);
   assert.throws(()=>reserve(dir,h*3600000),/上限/);
 }
 assert.throws(()=>reserve(dir,5*3600000),/上限/);
 reserve(dir,86400000);
 const opts={term:"DeepSeek",key:"test-only"};
 let hits=0, runs=0, mode="ok";
 global.fetch=async(url,o)=>{
   hits++;
   const r=JSON.parse(o.body);
   assert.equal(o.headers.Authorization,"Bearer test-only");
   if(url.endsWith("/inspect"))return Response.json({...r,tags:["free"],price:{type:"fixed",amount:{currency:"USD",value:mode==="paid"||(mode==="change"&&hits%2===0)?1:0}},input:{queryParams:{properties:{q:{}}}}});
   assert.equal(r.maxCost,0);assert.match(r.endpoint,/^\/free\//);runs++;
   if(mode==="quota")return Response.json({errorCode:"limit"},{status:429});
   return Response.json({status:"COMPLETED",output:[]});
 };
 await searchSocial({...opts,limit:0});assert.equal(hits,0);
 await searchSocial(opts);assert.equal(runs,1);
 await assert.rejects(searchSocial({...opts,limit:5}));
 await assert.rejects(searchSocial({...opts,platforms:["Other"]}));
 mode="paid";await searchSocial({...opts,limit:4});assert.equal(runs,1);
 hits=0;mode="change";await searchSocial({...opts,limit:4});assert.equal(runs,1);
 mode="quota";const result=await searchSocial({...opts,limit:4});
 assert.equal(runs,2);assert.match(result.groups[0].error,/429/);assert(!JSON.stringify(result).includes(opts.key));
 assert.equal(JSON.parse(fs.readFileSync(path.join(temp,'.topicradar/social-usage.json'))).length,2);
 console.log("PASS zero budget, caps, paid, price change, HTTP 429, no key in output");
})().finally(()=>fs.rmSync(temp,{recursive:true,force:true}));
