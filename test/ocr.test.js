import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as plugin from "../plugins/math-reader/main.js";

const readBinaryFile = path => [...readFileSync("plugins/math-reader/" + path)];
const manifest = JSON.parse(readFileSync("plugins/math-reader/manggo.plugin.json"));
const image = Buffer.from(readBinaryFile("probe.png")).toString("base64");
class ServiceError extends Error {
  constructor(type, message) { super(message); this.type = type; }
}
function options(id, fetch) {
  const service = manifest.services.find(s => s.id === id);
  const config = Object.fromEntries([...manifest.config,...service.config].map(f => [f.key,f.default]));
  return {config, manggo:{ServiceError}, utils:{fetch, readBinaryFile, readTextFile:path=>readFileSync("plugins/math-reader/"+path,"utf8")}, signal:new AbortController().signal};
}
function response(content) {
  return Response.json({choices:[{finish_reason:"stop",message:{content}}]});
}

test("本地图片不发送密钥，测试连接采用打包样图，支持四种 LaTeX 输出", async () => {
  const o = options("formula-local", async (url, init) => {
    assert.equal(url, "http://127.0.0.1:18764/formula");
    assert.equal(init.redirect,"error");
    assert.equal(init.headers.Authorization,undefined);
    assert.equal(init.signal,o.signal);
    assert.equal(Buffer.from(init.body).toString("base64"), image);
    return Response.json({latex:"\\int_0^1 x^2 dx"});
  });
  assert.equal(await plugin.validateLocal(o),true);
  for (const [style,open,close] of [["display","$$\n","\n$$"],["bracket","\\[\n","\n\\]"],["inline","$","$"],["raw","",""]]) {
    o.config.latexStyle=style;
    const formula=await plugin.recognizeLocal(image,"auto",o);
    assert.equal(formula, open + "\\int_0^1 x^2 dx" + close);
  }
});

test("视觉识别后保留段落、行内变量、带编号的对齐式与矩阵", async () => {
  const eq = "\\begin{aligned}\nA &= \\begin{pmatrix}1&2\\\\3&4\\end{pmatrix} \\\\\nB &= A^2\n\\end{aligned}\\tag{3.2}";
  const o = options("paper-ocr",async (_,init) => {
    const { messages } = JSON.parse(init.body);
    assert.equal(messages[1].content[1].image_url.url,"data:image/png;base64," + image);
    return response("\x60\x60\x60latex\nLet $A$ be a matrix.\n$$" + eq + "$$\nProof. Clear.\n\x60\x60\x60");
  });
  o.config.apiKey="test";
  for (const style of ["tex","dollar"]) {
    o.config.mixedStyle=style;
    const text=await plugin.recognizeVision(image,"auto",o);
    const inline=style==="tex"?"\\(A\\)":"$A$";
    const block=(style==="tex"?"\\[":"$$")+"\n"+eq+"\n"+(style==="tex"?"\\]":"$$");
    assert.equal(text,"Let "+inline+" be a matrix.\n\n"+block+"\n\nProof. Clear.");
    const paper=options("paper",async (_,init)=>{
      assert(!init.body.includes("pmatrix"));
      return response("设 [[M0]] 为矩阵。[[M1]]证明。显然。");
    });
    Object.assign(paper.config,{apiKey:"test",showTerms:false});
    paper.glossary={getTerms:()=>[]};
    const result=await plugin.translate(text,"en","zh",paper);
    assert.equal(result.text,"设 "+inline+" 为矩阵。\n\n"+block+"\n\n证明。显然。");
  }
});

test("单公式识别避免重复定界，保留嵌套矩阵并拒绝不完整输出", async () => {
  let value = "\\[\\frac{a}{b}\\]";
  const o = options("paper-ocr",async ()=>response(value));
  Object.assign(o.config,{apiKey:"test",ocrMode:"formula",latexStyle:"raw"});
  const run=()=>plugin.recognizeVision(image,"auto",o);
  assert.equal(await run(),"\\frac{a}{b}");
  value="A=\\begin{bmatrix}a&b\\\\c&d\\end{bmatrix}";
  assert.equal(await run(),value);
  for (value of ["NO_CONTENT","\\frac{a}{b","\\begin{cases}x\\end{matrix}","$x","$$x$$ extra"]) {
    await assert.rejects(run(),{type:"api"});
  }
});

test("本地服务失败时不回退远端",async () => {
  const calls=[];
  const o=options("formula-local",async url=>{ calls.push(url); throw new Error(); });
  await assert.rejects(plugin.recognizeLocal(image,"auto",o),{type:"network"});
  assert.deepEqual(calls,["http://127.0.0.1:18764/formula"]);
});

if (process.env.MANGGO_TEST_LOCAL_OCR === "1") {
  test("通过本地 OCR 模型识别安装包中的积分", async () => {
    const o = options("formula-local", fetch);
    o.config.latexStyle = "raw";
    const result = await plugin.recognizeLocal(image,"auto",o);
    assert.match(result, /\\int_\{?0\}?\^\{?1\}?/);
    assert.match(result, /x\^\{?2\}?/);
    assert.match(result, /\\frac\{1\}\{3\}/);
  });
}
