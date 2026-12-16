"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");

// Reserve before /run. A timeout can still have consumed a call on the server.
function reserve(dir = path.join(os.homedir(), ".topicradar"), now = Date.now()) {
  const file = path.join(dir, "social-usage.json"), lock = file + ".lock";
  fs.mkdirSync(dir, {recursive:true, mode:0o700});
  try { fs.mkdirSync(lock, {mode:0o700}); }
  catch { throw Error("本机额度记录正在使用或不可写，已停止"); }
  try {
    let times;
    try { times = JSON.parse(fs.readFileSync(file, "utf8")); }
    catch (e) { if(e.code !== "ENOENT") throw Error("额度记录读取失败"); times = []; }
    if(!Array.isArray(times) || times.some(t=>!Number.isSafeInteger(t)||t>now||t<0))
      throw Error("额度记录或系统时间异常");
    times = times.filter(t=>now-t<86400000);
    if(times.length>=200 || times.filter(t=>now-t<3600000).length>=50)
      throw Error("本机免费搜索上限已到");
    times.push(now);
    fs.writeFileSync(file+".tmp", JSON.stringify(times), {mode:0o600,flag:"wx"});
    fs.renameSync(file+".tmp",file);
  } finally { fs.rmdirSync(lock); }
}
module.exports = { reserve };
