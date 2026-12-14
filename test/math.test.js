import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as reader from "../plugins/math-reader/main.js";
import { prepare } from "../plugins/math-reader/layout.js";
import { matchTerms } from "../plugins/math-reader/lexicon.js";

const root = "plugins/math-reader/";
const manifest = JSON.parse(readFileSync(root + "manggo.plugin.json"));
const terms = readFileSync(root + "terms.txt", "utf8");
class ServiceError extends Error {
  constructor(type, message) { super(message); this.type = type; }
}
function setup(values = {}) {
  const fields = [...manifest.config, ...manifest.services.flatMap(s => s.config || [])];
  return {
    config: { ...Object.fromEntries(fields.map(f => [f.key, f.default])), ...values },
    signal: new AbortController().signal,
    manggo: { ServiceError }, glossary: { getTerms: () => [] },
    utils: { readTextFile: async path => readFileSync(root + path, "utf8") }
  };
}

test("所有词条可直接查询，领域与配置一致", async () => {
  const o = setup();
  const subjects = manifest.config[0].options.map(x => x.value);
  let subject;
  const keys = new Set();
  for (const line of terms.trim().split("\n")) {
    if (line.startsWith("#")) {
      subject = line.slice(1);
      assert(subjects.includes(subject));
    } else {
      const [source, target] = line.split("=");
      assert(!keys.has(subject + source));
      keys.add(subject + source);
      const match = await matchTerms(source, o);
      assert(match.exact && match.rows.some(r => r.target === target && r.subject === subject), line);
    }
  }
  assert(keys.size >= 724);
});

test("领域、复数、最长短语、完整单词和个人术语优先级", async () => {
  const o = setup({subject:"抽象代数"});
  const matches = await matchTerms("Vector fields, field, positive semi-definite matrices, Riemannian manifolds and battlefield.", o);
  assert.deepEqual(matches.rows.map(r => r.target), ["向量场","域","半正定矩阵","黎曼流形"]);
  assert.equal((await matchTerms("field", setup())).rows.length, 2);
  assert.equal((await matchTerms("distribution", setup({subject:"测度与泛函分析"}))).rows[0].target, "广义函数");
  o.config.custom = "field=个人译法";
  assert.equal((await matchTerms("field", o, [{source:"field",target:"用户词库"}])).rows[0].target, "个人译法");
  o.config.custom = "broken";
  await assert.rejects(reader.validateTerms(o), {type:"validation"});
});

test("公式、环境、引用、转义美元与多行公式原样往返", () => {
  const text = "Let $x_i$ and \\(y\\) satisfy \\[x=y\\].\n$$a+b$$\n\\begin{align*}\n x &= \\frac{1}{2} \\\\\n y &= 3\\tag{2}\n\\end{align*}\nSee \\eqref{a} (2.1). Cost \\$5.";
  const doc = prepare(text, setup({reflow:false}));
  assert.equal(doc.pieces.length, 7);
  assert.equal(doc.restore(doc.masked), text);
  for (const broken of ["$x", "\\[x", "\\begin{align}x", "[[M3]]"]) {
    assert.throws(() => prepare(broken, setup()), {type:"validation"});
  }
});

test("复制排版时保留 PDF 数学斜体、连续算式、定理和证明", () => {
  const o = setup({dehyphen:true});
  let copied;
  o.manggo.copyToClipboard = value => { copied = value; };
  const block = "  ∫ f(x) dx = 1\n  x ∈ ℝ";
  const input = "Theorem 1. Let 𝑢 ∈ 𝑉 be differen-\ntiable.\n" + block + "\nProof. By (2.3),\nwe have $x=1$.";
  reader.layout(input, o);
  assert.equal(copied, "Theorem 1. Let 𝑢 ∈ 𝑉 be differentiable.\n\n" + block + "\n\nProof. By (2.3), we have $x=1$.");
  assert.equal(prepare(input,o).pieces[0].value, "𝑢 ∈ 𝑉");
  assert.equal(prepare("Suppose f : X → Y is continuous.",o).pieces[0].value, "f : X → Y");
});

test("词典、术语复制、单词和纯公式翻译无需密钥或网络", async () => {
  const o = setup();
  assert.equal((await reader.dictionary("field","auto","zh",o)).dictionary.meanings.length, 2);
  assert.equal((await reader.translate("tangent bundle","en","zh",o)).text, "切丛");
  assert.equal((await reader.translate("$$x^2$$","en","zh",o)).text, "$$x^2$$");
  o.manggo.copyToClipboard = value => assert.equal(value, "vector field\t向量场\t微分几何");
  await reader.extract("vector field $x$", o);
  await assert.rejects(reader.translate("x","zh","en",o), {type:"unsupportedLanguage"});
});

test("使用预处理前原文，不发送公式内容，校验遗漏、重复、乱序和截断", async () => {
  const o = setup({apiKey:"test",showTerms:false});
  o.query = {originalText:"Let $X$ be a vector field on $M$."};
  let answer = "设 [[M0]] 是 [[M1]] 上的向量场。";
  let reason = "stop";
  o.utils.fetch = async (_, init) => {
    assert.equal(init.signal, o.signal);
    assert(!init.body.includes("$X$"));
    assert.match(init.body,/向量场/);
    return Response.json({choices:[{message:{content:answer},finish_reason:reason}]});
  };
  const run = () => reader.translate("damaged", "auto","zh",o);
  assert.equal((await run()).text,"设 $X$ 是 $M$ 上的向量场。");
  for (answer of ["[[M1]]", "[[M0]][[M0]]", "[[M1]][[M0]]", "[[M0]][[M1]][[M2]]"]) {
    await assert.rejects(run(),{type:"api"});
  }
  answer = "[[M0]][[M1]]";
  reason = "length";
  await assert.rejects(run(),{type:"api"});
});

test("同一段落单复数去重并识别等价类、泛函和理想的复数", async () => {
  const o = setup();
  const hits = await matchTerms("vector fields and a vector field", o);
  assert.equal(hits.rows.filter(r => r.target === "向量场").length, 1);
  for (const term of ["equivalence classes", "linear functionals", "ideals"])
    assert((await matchTerms(term, o)).exact, term);
});
