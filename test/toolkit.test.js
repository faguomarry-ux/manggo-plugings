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
