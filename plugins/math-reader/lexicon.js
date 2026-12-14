function key(s) {
  return s.trim().toLowerCase().replace(/[‐‑‒–—−-]/g, " ").replace(/\bsemi definite\b/g, "semidefinite").replace(/’/g, "'").replace(/\s+/g, " ");
}

const irregular = new Map(Object.entries({
  hypothesis:"hypotheses", extremum:"extrema", maximum:"maxima", minimum:"minima",
  infimum:"infima", supremum:"suprema", spectrum:"spectra", leaf:"leaves", radius:"radii",
  lemma:"lemmata"
}));

function forms(s) {
  const last = s.slice(s.lastIndexOf(" ") + 1);
  if (irregular.has(last)) return [s.slice(0, -last.length) + irregular.get(last), s + "s"];
  if (last === "derivative") return [s + "s"];
  if (/matrix$/.test(s)) return [s.slice(0,-1) + "ces"];
  if (/basis$/.test(s)) return [s.slice(0,-2) + "es"];
  if (last === "ideal" || last === "functional") return [s + "s"];
  if (last === "process" || last === "class") return [s + "es"];
  if (/[^a-z]$/.test(s) || /(?:ly|ed|s|ous|able|ible|ive|ary|ful|[aeiou]al)$/.test(s)) return [];
  if (/[^aeiou]y$/.test(s)) return [s.slice(0,-1) + "ies"];
  return [s + "s"];
}

export async function matchTerms(text, options, hostTerms = [], data) {
  const { config, manggo, utils } = options;
  const index = new Map();
  function add(source, target, subject, priority) {
    const normalized = key(source);
    if (!normalized || !target?.trim()) return;
    const hit = { source, target, subject, priority };
    for (const variant of [normalized, ...forms(normalized)]) {
      const rows = index.get(variant) || [];
      if (rows.length && rows[0].priority > priority) continue;
      if (!rows.length || priority > rows[0].priority || priority >= 2) rows.length = 0;
      rows.push(hit);
      index.set(variant, rows);
    }
  }
  function parse(data, custom) {
    let subject = "个人词库";
    for (const raw of data.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith("#")) {
        if (!custom) subject = line.slice(1);
        continue;
      }
      const split = line.indexOf("=");
      if (split <= 0 || !line.slice(split + 1).trim())
        throw new manggo.ServiceError("validation", "词库格式应为每行一条 英文=中文。");
      add(line.slice(0, split).trim(), line.slice(split + 1).trim(), subject, custom ? 3 : Number(subject === config.subject));
    }
  }
  parse(data ?? await utils.readTextFile("terms.txt"), false);
  for (const {source, target} of hostTerms) add(source, target, "Manggo", 2);
  parse(config.custom || "", true);
  const input = key(text);
  if (index.has(input)) return { exact: true, rows: index.get(input) };
  const rows = [];
  const seen = new Set();
  const trie = new Map();
  for (const [term, hits] of index) {
    let node = trie;
    for (let i = 0; i < term.length; i++) {
      if (!node.has(term[i])) node.set(term[i], new Map());
      node = node.get(term[i]);
    }
    node.set(null, hits);
  }
  // Match complete phrases, longest first. Never consume a substring of a larger word.
  for (let start = 0; start < input.length; start++) {
    if (start && /[a-z0-9_]/.test(input[start - 1])) continue;
    let node = trie, best, last;
    for (let i = start; i < input.length; i++) {
      node = node.get(input[i]);
      if (!node) break;
      if (node.has(null) && !/[a-z0-9_]/.test(input[i + 1] || "")) {
        best = node.get(null);
        last = i;
      }
    }
    if (!best) continue;
    for (const hit of best) if (!seen.has(hit)) {
      rows.push(hit);
      seen.add(hit);
    }
    start = last;
  }
  return { exact: false, rows };
}
