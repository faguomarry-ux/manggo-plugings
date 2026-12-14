export function hasText(text) { return !!text.trim(); }
export function multiline(text) { return /[\r\n]/.test(text.trim()); }
export function shortText(text, { config }) {
  return hasText(text) && Array.from(text.trim()).length <= config.limit;
}

function open(text, template, manggo) {
  const url = template.replaceAll("{text}", encodeURIComponent(text.trim()));
  if (url.length > 8000) throw new manggo.ServiceError("validation", "网址过长，请缩短选区。");
  manggo.openWithDefaultBrowser(url);
}

export function web(text, { config, manggo }) {
  const target = config.target === "smart" ? (/[\u3400-\u9fff]/.test(text) ? "en" : "zh-CN") : config.target;
  open(text, "https://translate.google.com/?sl=auto&tl=" + encodeURIComponent(target) + "&text={text}&op=translate", manggo);
}

export function validateLookup({ config, manggo }) {
  const template = config.url?.trim() || "";
  let url;
  try { url = new URL(template); } catch {}
  if (!url || url.protocol !== "https:" || url.username || url.password ||
      !/^https:\/\/[^/?#{}]+[/?#].*\{text\}/i.test(template)) {
    throw new manggo.ServiceError("validation", "请在 HTTPS 网址的路径或查询参数中加入 {text}。");
  }
  if (!Number.isInteger(config.limit) || config.limit < 1 || config.limit > 2000)
    throw new manggo.ServiceError("validation", "字符数应为 1–2000 的整数。");
  return true;
}

export function lookup(text, options) {
  validateLookup(options);
  if (!shortText(text, options))
    throw new options.manggo.ServiceError("validation", "请选中不超过 " + options.config.limit + " 个字符的词语。");
  open(text, options.config.url.trim(), options.manggo);
}

function deliver(value, { config, manggo }) {
  if (config.output === "replace") manggo.replaceSelectedText(value);
  else manggo.copyToClipboard(value);
}

export function repair(text, options) {
  const { join, paragraphs } = options.config;
  let value = text.trim().replace(/\r\n?/g, "\n").replace(/[ \t]*\n[ \t]*/g, "\n");
  value = value.replace(/\u00ad\n(?=[a-z])/gi, "");
  if (join) value = value.replace(/([a-zA-Z]+)-\n(?=[a-z])/g, (_, word) =>
    /^(well|self|non|semi|finite|infinite|first|second|high|low|real|time|one|two|multi)$/i.test(word)
      ? word + "-" : word);
  value = value.replace(/\n+/g, (breaks, index, input) => {
    if (paragraphs && breaks.length > 1) return "\n\n";
    const left = input[index - 1], right = input[index + breaks.length];
    if (/[\u3000-\u9fff，。！？；：、]/.test(left + right) || /[（(\[\-]/.test(left) || /[,.!?;:)\]]/.test(right)) return "";
    return " ";
  });
  deliver(value, options);
}

export function validateNote({ config, manggo }) {
  if (!/\{(text|quote)\}/.test(config.template)) throw new manggo.ServiceError("validation", "模板需包含 {text} 或 {quote}。");
  return true;
}

export function note(text, options) {
  validateNote(options);
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const values = { text, date, quote: text.replace(/\r\n?/g, "\n").replace(/^/gm, "> ") };
  deliver(options.config.template.replace(/\{(text|quote|date)\}/g, (_, key) => values[key]), options);
}
