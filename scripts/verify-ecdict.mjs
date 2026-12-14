// Run after unpacking the actual release artifact. Exercise the host's database contract.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const root=resolve(process.argv[2] || "build/check-ecdict");
const {translate,validate}=await import(pathToFileURL(resolve(root,"main.js")));
const readTextFile=name=>readFileSync(resolve(root,name),"utf8");
const service=JSON.parse(readTextFile("manggo.plugin.json")).services[0];
const options={
  config:Object.fromEntries(service.config.map(f=>[f.key,f.default])),
  manggo:{
    ServiceError:class extends Error { constructor(type,msg){ super(msg); this.type=type; } },
    sqlite:{open:async(name,{mode})=>{
      assert.equal(mode,"readOnly");
      const db=new DatabaseSync(resolve(root,name),{readOnly:true});
      return {query:(sql,args)=>db.prepare(sql).all(...args),close:()=>db.close()};
    }}
  },utils:{readTextFile}
};
await validate(options);
for (const [word,wanted] of [["hello","喂"],["manifolds","流形"],["Vector\nfields.","向量场"],["Riemannian manifolds","黎曼流形"],["infima","下确界"],["切丛","tangent bundle"],["covariant derivatives","协变导数"],["Levi–Civita connection","列维–奇维塔联络"],["Let $M$ be a smooth manifold.","smooth manifold → 光滑流形"],["connection","联络"],["Christoffel symbols","克里斯托费尔符号"]]){
  const d=await translate(word,"auto","zh",options);
  const actual=d.dictionary.meanings[0].translations[0];
  console.log(word,actual);
  assert(actual.includes(wanted));
}
