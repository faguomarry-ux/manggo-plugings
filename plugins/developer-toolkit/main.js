// Developer Toolkit for Manggo. Uses only standard Web APIs and SelectionActions.

function cleanText(value) { return String(value ?? "").trim(); }
function fail(message) { throw new Error(message); }

function words(value) {
  return cleanText(value)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim().split(/\s+/).filter(Boolean).map((word) => word.toLowerCase());
}
function upperFirst(word) { return word ? word[0].toUpperCase() + word.slice(1) : ""; }
function replace(text, manggo) { manggo.replaceSelectedText(text); }
function copy(text, manggo) { manggo.copyToClipboard(text); }

function base64Encode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64Decode(value) {
  const compact = cleanText(value).replace(/\s/g, "");
  if (!compact) fail("请选择要解码的 Base64 文本。");
  try {
    const binary = atob(compact);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (_error) {
    fail("选中的内容不是有效的 UTF-8 Base64 文本。");
  }
}

/** Show all actions only when there is a usable selection. */
export function isNonEmpty(selectedText) { return cleanText(selectedText).length > 0; }

// Validate syntax but retain the original tokens (including duplicate keys and numeric literals).
function renderJson(text, pretty) {
  try { JSON.parse(text); }
  catch { fail("选中的内容不是有效 JSON。"); }
  const tokens = text.match(/"(?:\\.|[^"\\])*"|[^\s"{}\[\],:]+|[{}\[\],:]/g);
  if (!pretty) return tokens.join("");
  const output = [];
  let depth = 0;
  function newline() {
    output.push("\n", "  ".repeat(depth));
  }
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === "}" || token === "]") {
      depth--;
      if (tokens[i-1] !== "{" && tokens[i-1] !== "[") newline();
    }
    output.push(token);
    if (token === "{" || token === "[") {
      if (++depth > 512) fail("JSON 嵌套过深，请缩小选区。");
      if (tokens[i+1] !== "}" && tokens[i+1] !== "]") newline();
    } else if (token === ",") newline();
    else if (token === ":") output.push(" ");
  }
  return output.join("");
}

export function formatJson(selectedText, { manggo }) {
  replace(renderJson(selectedText, true), manggo);
}
export function minifyJson(selectedText, { manggo }) {
  replace(renderJson(selectedText, false), manggo);
}
export function toCamelCase(selectedText, { manggo }) {
  const parts = words(selectedText); if (!parts.length || /[^\x00-\x7f]/.test(selectedText)) fail("请选择英文标识符，支持数字和分隔符。");
  replace(parts[0] + parts.slice(1).map(upperFirst).join(""), manggo);
}
export function toSnakeCase(selectedText, { manggo }) {
  const parts = words(selectedText); if (!parts.length || /[^\x00-\x7f]/.test(selectedText)) fail("请选择英文标识符，支持数字和分隔符。");
  replace(parts.join("_"), manggo);
}
export function toKebabCase(selectedText, { manggo }) {
  const parts = words(selectedText); if (!parts.length || /[^\x00-\x7f]/.test(selectedText)) fail("请选择英文标识符，支持数字和分隔符。");
  replace(parts.join("-"), manggo);
}
/** Encoding copies, while decoding replaces the selected input. */
export function copyBase64(selectedText, { manggo }) { copy(base64Encode(selectedText), manggo); }
export function decodeBase64(selectedText, { manggo }) { replace(base64Decode(selectedText), manggo); }
export function copyUrlEncoded(selectedText, { manggo }) { copy(encodeURIComponent(selectedText), manggo); }
export function decodeUrl(selectedText, { manggo }) {
  let decoded;
  try { decoded = decodeURIComponent(selectedText); }
  catch (_error) { fail("选中的内容不是有效的 URL 编码文本。"); }
  replace(decoded, manggo);
}
export function searchGitHub(selectedText, { manggo }) {
  manggo.openWithDefaultBrowser(`https://github.com/search?q=${encodeURIComponent(cleanText(selectedText))}`);
}
export function searchMdn(selectedText, { manggo }) {
  manggo.openWithDefaultBrowser(`https://developer.mozilla.org/search?q=${encodeURIComponent(cleanText(selectedText))}`);
}
