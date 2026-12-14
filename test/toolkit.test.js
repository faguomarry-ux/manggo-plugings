import test from "node:test";
import assert from "node:assert/strict";
import * as kit from "../plugins/developer-toolkit/main.js";

const cases = [
  ["formatJson", '{"a":1}', '{\n  "a": 1\n}'],
  ["minifyJson", ' { "a": 1 }', '{"a":1}'],
  ["toCamelCase", "HTTP_response code", "httpResponseCode"],
  ["toSnakeCase", "HTTPResponse code", "http_response_code"],
  ["toKebabCase", "hello_world Test", "hello-world-test"],
  ["copyBase64", "中文🙂", "5Lit5paH8J+Zgg==", "copyToClipboard"],
  ["decodeBase64", "5Lit5paH8J+Zgg==", "中文🙂"],
  ["copyUrlEncoded", "C++", "C%2B%2B", "copyToClipboard"],
  ["decodeUrl", "C++%20API", "C++ API"],
  ["searchGitHub", "a&b", "https://github.com/search?q=a%26b", "openWithDefaultBrowser"],
  ["searchMdn", "a b", "https://developer.mozilla.org/search?q=a%20b", "openWithDefaultBrowser"]
];
for (const [name, input, expected, method = "replaceSelectedText"] of cases) {
  test(name, () => {
    const calls = [];
    kit[name](input, {manggo: {[method]: value => calls.push(value)}});
    assert.deepEqual(calls, [expected]);
  });
}
test("precheck and invalid selections", () => {
  assert.equal(kit.isNonEmpty(" "), false);
  assert.equal(kit.isNonEmpty("x"), true);
  assert.throws(() => kit.decodeUrl("%ZZ", {}), /URL/);
  assert.throws(() => kit.toCamelCase("中文Id", {}), /英文/);
  assert.throws(() => kit.formatJson("{", {}), /JSON/);
});

test("JSON 仅修改结构空白，保留长整数、重复键、转义和指数", () => {
  const input = String.raw`{"id":9007199254740993,"id":1e400,"str":"a , } \" \u0061","nested":[{},[],-0,1.2300]}`;
  let value;
  const o = {manggo:{replaceSelectedText: text => { value = text; }}};
  kit.formatJson(input, o);
  assert.match(value, /\n    \{\},\n    \[\]/);
  kit.minifyJson(value, o);
  assert.equal(value, input);
  assert.throws(() => kit.minifyJson('[1,]', o), /JSON/);
  assert.equal(value, input);
});
test("主程序替换错误保留原始信息", () => {
  const o = {manggo:{replaceSelectedText(){throw Error("只读选区");}}};
  for (const fn of [kit.formatJson, kit.minifyJson, kit.decodeUrl])
    assert.throws(() => fn("123", o), /只读选区/);
});

test("JSON 500 组字符串及嵌套结构往返", () => {
  let value;
  const o = {manggo:{replaceSelectedText: v => { value = v; }}};
  for (let i = 0; i < 500; i++) {
    const sample = [null, i % 2 === 0, {['键'+i]: ['[]{}:,\n\t"\\🙂' + String.fromCharCode(i), i / 3]}];
    const compact = JSON.stringify(sample);
    kit.formatJson(compact, o);
    assert.equal(value,JSON.stringify(sample,null,2));
    kit.minifyJson(value,o);
    assert.equal(value,compact);
  }
  assert.throws(() => kit.formatJson("[".repeat(513)+"]".repeat(513),o),/嵌套/);
});
