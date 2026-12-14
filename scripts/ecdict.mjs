import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const digest = "2b5b40c2bdba04da0a51c8672e090f166987d5d895f32eb3fbfc5a516455fc75";
const url = "https://github.com/skywind3000/ECDICT/releases/download/1.0.28/ecdict-sqlite-28.zip";

export async function sha256(path) {
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest("hex");
}

export async function packageDictionary(file) {
  const cwd = resolve("build/ecdict");
  mkdirSync(cwd,{recursive:true});
  const db = resolve(cwd,"stardict.db");
  if (!existsSync(db)) {
    execFileSync("curl",["-fsSL","--retry","3","-o","ecdict.zip",url],{cwd,stdio:"inherit"});
    if (await sha256(resolve(cwd,"ecdict.zip")) !== "ea01f76a3b3351021ce47077e89234465cc9441c8793054495320d06c0c3f3f6")
      throw new Error("ECDICT 下载校验失败");
    execFileSync("unzip",["-qo","ecdict.zip","stardict.db"],{cwd});
  }
  if (await sha256(db) !== digest) throw new Error("stardict.db 校验失败，请清除 build/ecdict 中损坏的文件再重试。");
  const cache = resolve(cwd,digest + ".zip");
  if (!existsSync(cache)) {
    const temp = resolve(cwd,"dictionary-" + process.pid + ".zip");
    execFileSync("zip",["-Xq",temp,"stardict.db"],{cwd});
    renameSync(temp,cache);
  }
  execFileSync("zip",["-Xqj",cache,"--out",file,"plugins/math-reader/lexicon.js","plugins/math-reader/terms.txt"]);
}
