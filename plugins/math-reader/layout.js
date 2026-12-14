// Delimiters are scanned before whitespace changes. Never normalize the inside of a formula.
function escaped(text, at) {
  let count = 0;
  while (at > 0 && text[--at] === "\\") count++;
  return count % 2 !== 0;
}

export function maskLatex(text, keep, fail) {
  const open = /\$\$?|\\[([]|\\begin\{(equation\*?|align\*?|alignat\*?|gather\*?|multline\*?|displaymath|math|cases|[bpvBV]?matrix|aligned|split)\}|\\[)\]]/g;
  let output = "", start = 0, hit;
  while ((hit = open.exec(text))) {
    if (escaped(text, hit.index)) continue;
    const marker = hit[0];
    if (marker === "\\)" || marker === "\\]") fail();
    const close = hit[1] ? "\\end{" + hit[1] + "}" :
      marker === "\\(" ? "\\)" : marker === "\\[" ? "\\]" : marker;
    let end = open.lastIndex;
    do {
      end = text.indexOf(close, end);
      if (end < 0) fail();
      if (!escaped(text, end)) break;
      end++;
    } while (true);
    const block = !["$", "\\(", "\\begin{math}"].includes(marker);
    const inner = text.slice(open.lastIndex, end);
    if (marker === "$" && (!inner.trim() || /\n\s*\n/.test(inner))) fail();
    end += close.length;
    output += text.slice(start, hit.index) + keep(text.slice(hit.index, end), block);
    start = open.lastIndex = end;
  }
  return output + text.slice(start);
}

function cleanLines(text, config) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const result = [];
  let pending = "";
  function flush() {
    if (pending) result.push(pending);
    pending = "";
  }
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (/^(?:Theorem|Lemma|Corollary|Definition|Proposition|Proof|Remark|Example|Assumption|定理|证明|引理|推论|定义|命题)(?:\s|[.:：。]|$)|^(?:\d+\.|\([a-z0-9ivx]+\)|[-*#]+)\s/i.test(line)) flush();
    if (config.dehyphen && /[A-Za-z]{3,}-$/.test(pending) && /^[a-z]/.test(line) &&
        !/\b(?:non|semi|self|well|finite|infinite|positive|negative|first|second|one|two|multi|quasi|pre|post|left|right|time|real|complex|high|low|zero|Levi|Banach|Cauchy)-$/i.test(pending)) {
      pending = pending.slice(0, -1) + line;
    } else {
      const join = !pending || /[-\u00ad\u3400-\u9fff，。；：（]$/.test(pending) || /^[,.;:，。：；\u3400-\u9fff]/.test(line);
      pending = pending.replace(/\u00ad$/, "") + (join ? "" : " ") + line;
    }
    if (/^(?:QED|□|∎)$/i.test(line)) flush();
  }
  flush();
  return result.join("\n\n");
}

export function prepare(text, { config, manggo }) {
  const pieces = [];
  const fail = message => { throw new manggo.ServiceError("validation", message); };
  if (!text.trim()) fail("请选择数学文本。");
  if (text.includes("[[M")) fail("原文包含保留标记 [[M，请调整选区。");
  function keep(value, block = false) {
    const token = "[[M" + pieces.length + "]]";
    pieces.push({ token, value, block });
    return token;
  }
  let masked = maskLatex(text, keep, () => fail("公式定界符不完整，请选中完整公式并检查 $、括号或环境。"));
  masked = masked.replace(/\\(?:eqref|ref|cite|label)\{[^{}\n[\]]+\}/g, value => keep(value));
  // PDF text has no reliable baseline information. Keep mathematical lines verbatim.
  if (config.pdfMath) {
    const mathLines = [];
    const output = [];
    function flushMath() {
      if (mathLines.length) output.push(keep(mathLines.splice(0).join("\n"), true));
    }
    for (const line of masked.split("\n")) {
      const symbols = /[=∫∑∏√≤≥≠≈∝∈∉⊂⊆→↦∀∃∇∂∞∥∧∨⊕⊗∪∩±×÷^_⁰-⁹₀-₉]|\\(?:frac|sum|int|sqrt|lim|prod|nabla|mathbb|begin)\b/;
      const prose = line.replace(/\\[a-zA-Z]+|(?:sin|cos|tan|log|exp|lim|max|min|sup|inf|det|dim|ker|rank|mod|arg|tr|for|all)\b/gi, "");
      if (!line.includes("[[M") && symbols.test(line) && !/[a-zA-Z]{3,}|[\u3400-\u9fff]/.test(prose)) {
        mathLines.push(line);
      } else {
        flushMath();
        output.push(line);
      }
    }
    flushMath();
    masked = output.join("\n");
    // Never nest tokens. Plain PDF text often has no LaTeX delimiters.
    const atom = String.raw`(?:[a-zA-Zα-ωΑ-Ωℂℕℚℝℤ∞∇∂]|[\u{1D400}-\u{1D7FF}]|\d+(?:\.\d+)?)(?:[₀-₉⁰-⁹²³′]|[_^](?:\{[\w+-]+\}|\w)|\([A-Za-z0-9α-ω,+− -]{1,24}\))*`;
    const relation = new RegExp(String.raw`(?<![\w])(?:[A-Za-z][ \t]*:[ \t]*)?` + atom +
      "(?:[ \\t]*[=<>≤≥≠≈∈∉⊂⊆→↦+−×±∪∩][ \\t]*" + atom + ")+(?![\\w])", "gu");
    masked = masked.replace(relation, value => keep(value));
    masked = masked.replace(/\\(?:d?frac|tfrac)\{[^{}\n[\]]+\}\{[^{}\n[\]]+\}|\\(?:sqrt|mathbb|mathcal|mathbf|mathrm)\{[^{}\n[\]]+\}|(?<!\w)[a-zA-Z](?:[_^](?:\{[\w+-]+\}|\w)|[₀-₉⁰-⁹²³′]|\([a-zA-Zα-ω0-9,]+\))+|[α-ωΑ-Ωℂℕℚℝℤ\u{1D400}-\u{1D7FF}][₀-₉⁰-⁹²³′]*/gu, value => keep(value));
  }
  masked = masked.replace(/\(\d+(?:[.-]\d+)*[a-z]?\)/g, value => keep(value));
  if (config.reflow) {
    masked = masked.replace(/\[\[M(\d+)\]\]/g, (token, i) => pieces[i].block ? "\n\n" + token + "\n\n" : token);
    masked = cleanLines(masked, config);
  }
  const tokens = /\[\[M(\d+)\]\]/g;
  // Pass sequential identifiers to the model regardless of the masking pass.
  const ordered = [];
  masked = masked.replace(tokens, (_, i) => {
    const token = "[[M" + ordered.length + "]]";
    ordered.push({ ...pieces[i], token });
    return token;
  });
  const order = ordered.map(p => p.token);
  const prose = masked.replace(tokens, " ");
  function restore(value) {
    const found = value.match(tokens) || [];
    if (found.length !== order.length || found.some((token, i) => token !== order[i]) ||
        value.replace(tokens, "").includes("[[M")) {
      throw new manggo.ServiceError("api", "模型遗漏、重复或移动了公式。为避免误译，请缩短选区后重试。");
    }
    if (config.reflow && value !== masked) {
      value = value.replace(tokens, (token, i) => ordered[i].block ? "\n\n" + token + "\n\n" : token)
        .replace(/\n{3,}/g, "\n\n").trim();
    }
    return value.replace(tokens, (_, i) => ordered[i].value);
  }
  return { masked, prose, restore, pieces: ordered };
}
