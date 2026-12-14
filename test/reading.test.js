import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import * as ai from "../plugins/smart-translate/main.js";
import * as tools from "../plugins/reading-tools/main.js";
import * as cards from "../plugins/local-wordbook/main.js";

class ServiceError extends Error {
  constructor(type, message) { super(message); this.type = type; }
}
function options(slug, id) {
  const manifest = JSON.parse(readFileSync("plugins/" + slug + "/manggo.plugin.json"));
  const fields = [...(manifest.config || []), ...manifest.services.find(s => s.id === id).config];
  const results = [];
  const record = value => results.push(value);
  return {
    config: Object.fromEntries(fields.map(f => [f.key, f.default])),
    manggo: { ServiceError, copyToClipboard: record, openWithDefaultBrowser: record },
    results, setResult: record, signal: new AbortController().signal,
    glossary: { getTerms: () => [{source:"cat", target:"猫"}, {source:"dog", target:"狗"}] }
  };
}

test("修复断行与多行摘录不改写占位符", () => {
  const pdf = options("reading-tools", "pdf");
  tools.repair("inter-\r\nnational\nwork\n \n中\n文", pdf);
  assert.deepEqual(pdf.results, ["international work\n\n中文"]);
  pdf.config.join = false;
  pdf.config.output = "replace";
  pdf.manggo.replaceSelectedText = value => assert.equal(value, "well-known");
  tools.repair("well-\nknown", pdf);
  const note = options("reading-tools", "note");
  tools.note("a\r\n{date}", note);
  assert.match(note.results[0], /^> a\n> \{date\}\n\n— \d{4}-\d\d-\d\d$/);
  assert.equal(tools.multiline("abc\n"), false);
});

test("短词过滤、浏览器参数编码和网址校验", () => {
  const o = options("reading-tools", "lookup");
  assert.equal(tools.shortText("字".repeat(61), o), false);
  tools.lookup("C++ & #", o);
  assert.equal(new URL(o.results[0]).searchParams.get("word"), "C++ & #");
  for (const url of ["file:///{text}", "https://{text}.com", "https://example.com"]) {
    o.config.url = url;
    assert.throws(() => tools.lookup("test", o), { type: "validation" });
  }
  const web = options("reading-tools", "web");
  tools.web("你好", web);
  assert.equal(new URL(web.results[0]).searchParams.get("tl"), "en");
});

test("跨 UTF-8 分块的 SSE 保持双语快照，只发送匹配的术语", async () => {
  const o = options("smart-translate", "translate");
  Object.assign(o.config, { apiKey: "test", mode: "parallel" });
  o.utils = { fetch: async (_, init) => {
    assert.equal(init.signal, o.signal);
    assert.equal(init.headers.Authorization, "Bearer test");
    assert.match(init.body, /猫/);
    assert.doesNotMatch(init.body, /狗/);
    const bytes = new TextEncoder().encode(["小", "猫"].map(content =>
      "data: " + JSON.stringify({ choices: [{delta: {content}}] }) + "\r\n\r\n").join("") + "data: [DONE]");
    const stream = new ReadableStream({ start(c) {
      for (const byte of bytes) c.enqueue(Uint8Array.of(byte));
      c.close();
    }});
    return new Response(stream, { headers: { "content-type": "text/event-stream" } });
  }};
  const result = await ai.translate("cat", "auto", "zh", o);
  assert.deepEqual(o.results.map(r => r.text), ["cat\n\n小", "cat\n\n小猫"]);
  assert.deepEqual(result, o.results[1]);
});

test("本地免密、精读、鉴权失败与无效响应", async () => {
  const o = options("smart-translate", "translate");
  await assert.rejects(ai.validate(o), { type: "secretKey" });
  o.config.endpoint = "http://example.com";
  await assert.rejects(ai.validate(o), { type: "validation" });
  Object.assign(o.config, {endpoint:"http://localhost:1234/v1/chat/completions", mode:"study", stream:false});
  o.utils = {fetch: async () => Response.json({choices:[{message:{content:"**猫**"}}]})};
  assert.equal((await ai.translate("cat","en","zh",o)).format, "markdown");
  o.utils.fetch = async () => new Response("private", {status:401});
  await assert.rejects(ai.validate(o), { type:"secretKey" });
  o.utils.fetch = async () => Response.json({});
  await assert.rejects(ai.validate(o), { type:"api" });
});

test("SQLite 收藏去重、更新、分组隔离、回查和复制", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const o = options("local-wordbook", "save");
  o.manggo.sqlite = { open: async () => ({
    execute: (sql, args = []) => db.prepare(sql).run(...args),
    query: (sql, args) => db.prepare(sql).all(...args),
    close() {}
  }) };
  const request = { sourceText:"It's", translatedText:"它是", sourceLanguage:"en-US", targetLanguage:"zh-Hans" };
  await cards.save(request, o);
  request.translatedText = "这是";
  o.config.overwrite = false;
  await cards.save(request, o);
  o.config.ignoreCase = true;
  const read = async () => (await cards.recall("it's", "auto", "zh", o)).dictionary.meanings[0].translations[0];
  assert.equal(await read(), "它是");
  o.config.overwrite = true;
  await cards.save(request, o);
  assert.equal(await read(), "这是");
  Object.assign(o.config, options("local-wordbook", "export").config);
  await cards.exportCards("ignored", o);
  assert.deepEqual(o.results, ["It's\t这是"]);
  o.config.book = "其他";
  await assert.rejects(read(), { type:"notFound" });
  o.config.count = -1;
  await assert.rejects(cards.exportCards("", o), { type:"validation" });
});
