import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { translate, validate } from "../plugins/math-ecdict/main.js";

class ServiceError extends Error {
  constructor(type,message) { super(message); this.type=type; }
}
const manifest = JSON.parse(readFileSync("plugins/math-ecdict/manggo.plugin.json"));
function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec(`CREATE TABLE stardict (word TEXT COLLATE NOCASE PRIMARY KEY, phonetic TEXT, translation TEXT, definition TEXT, tag TEXT, exchange TEXT);
    INSERT INTO stardict VALUES ('hello','həloʊ','interj. 喂',NULL,'cet4','s:hellos'),
      ('manifold','mænɪfəʊld','n. 复印本',NULL,'','s:manifolds'),
      ('manifolds','','n. 歧管',NULL,'','1:s3/0:manifold');`);
  const o = {
    config:Object.fromEntries(manifest.services[0].config.map(f=>[f.key,f.default])),
    utils:{readTextFile:name=>readFileSync("plugins/math-reader/"+name,"utf8")},
    manggo:{ServiceError,sqlite:{open:async(name,opts)=>{
      assert.equal(name,"stardict.db");
      assert.equal(opts.mode,"readOnly");
      return {query:(sql,args)=>db.prepare(sql).all(...args),close(){}};
    }}}
  };
  const read=async text=>(await translate(text,"auto","zh",o)).dictionary;
  return {o,read,first:async text=>(await read(text)).meanings[0].translations[0]};
}
test("ECDICT 离线自检、通用词形与数学释义优先",async t=>{
  const {o,read,first}=setup(t);
  assert.deepEqual(manifest.permissions,[]);
  assert.equal(await validate(o),true);
  assert.equal(await first("Hello!"),"喂");
  assert.equal(await first("manifolds"),"流形");
  const d=await read("manifolds");
  assert.deepEqual(d.forms,[{type:"lemma",word:"manifold"}]);
  assert.equal(d.meanings[1].translations[0],"歧管");
  o.config.general=false;
  o.config.forms=false;
  assert.equal((await read("manifold")).meanings.length,1);
  assert.equal(await first("hello"),"喂");
});
test("数学短语、领域消歧、中文反查和个人术语",async t=>{
  const {o,first,read}=setup(t);
  for (const [word,target] of [["Vector\nfields.","向量场"],["Riemannian manifolds","黎曼流形"],["infima","下确界"],["切丛","tangent bundle"],["covariant derivatives","协变导数"],["Levi–Civita connection","列维–奇维塔联络"]])
    assert.equal(await first(word),target);
  assert.equal((await read("field")).meanings.length,2);
  o.config.subject="抽象代数";
  assert.equal(await first("field"),"域");
  o.config.subject="微分几何";
  assert.equal(await first("field"),"场");
  o.glossary={getTerms:()=>[{source:"field",target:"共享义项"}]};
  assert.equal(await first("field"),"共享义项");
  o.config.custom="field=个人义项";
  assert.equal(await first("field"),"个人义项");
  assert.equal(await first("个人义项"),"field");
  assert.equal(await first("Let $M$ be a smooth manifold."),"smooth manifold → 光滑流形");
});
test("区分查询未命中、配置错误和数据库缺失",async t=>{
  const {o,read}=setup(t);
  await assert.rejects(read("zzznotaword"),{type:"notFound"});
  o.config.custom="invalid";
  await assert.rejects(validate(o),{type:"validation"});
  o.manggo.sqlite.open=async()=>{throw Error("db missing")};
  await assert.rejects(validate(o),{type:"api"});
});

test("公式内的变量不参与术语提取，跨公式匹配短语", async t => {
  const {read,first} = setup(t);
  assert.equal(await first("vector $$M$$ field"), "向量场");
  const card = await read("A manifold with $$field + tensor$$.");
  assert(!card.meanings.some(m => /field|tensor/.test(m.translations[0])));
});
