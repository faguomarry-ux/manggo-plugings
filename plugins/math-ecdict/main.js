import { matchTerms } from "./lexicon.js";

// SQLite lookup and dictionary mapping adapted from LeonYew-Ley/manggo-plugin-ecdict (MIT).
const sql = "SELECT word, phonetic, translation, definition, tag, exchange FROM stardict WHERE word = ? COLLATE NOCASE LIMIT 1";
const formTypes = { p:"past", d:"past_participle", i:"present_participle", 3:"third_person_singular",
  r:"comparative", t:"superlative", s:"plural", 0:"lemma" };
function clean(text) {
  return text.replace(/\u00ad\s*/g, "").replace(/[ﬀﬁﬂﬃﬄ]/g, c => c.normalize("NFKC"))
    .replace(/’/g,"'").replace(/[‐‑‒–—]/g,"-").replace(/\s+/g," ").trim()
    .replace(/^[“"'‘(【\[]+|[”"'’),;:!?，。；：！？】\]]+$/g,"").replace(/([^.\s]{2,})\.$/,"$1").trim();
}

function stripFormulas(text) {
  return text.replace(/\$\$[^]*?\$\$|\$[^$]*\$|\\\([^]*?\\\)|\\\[[^]*?\\\]/g, " ");
}

function stripPossessives(text) {
  return text.replace(/\b([a-z]+)'s\b/gi, (all, word) => /^(stokes|fatou|fubini|itô)$/i.test(word) ? all : word);
}

async function lookup(word, { manggo }) {
  let db;
  try {
    db = await manggo.sqlite.open("stardict.db", {mode:"readOnly"});
    const [row] = await db.query(sql,[word]);
    return row;
  } catch {
    throw new manggo.ServiceError("api", "无法读取 stardict.db。请确认 Manggo 支持 SQLite，并重新安装含完整数据库的数学版。");
  } finally {
    if (db) await db.close();
  }
}

function appendGeneral(card, row, config) {
  if (config.general || !card.meanings.length) {
    for (const line of (row.translation || "").split(/\r?\n/)) {
      const pos = line.match(/^([a-z]{1,7})\.\s*/i);
      const text = line.slice(pos?.[0].length || 0).trim();
      if (!text) continue;
      const meaning = {translations:[text],tags:["ECDICT"]};
      if (pos) meaning.partOfSpeech = pos[1];
      card.meanings.push(meaning);
    }
    if (!row.translation?.trim() && row.definition?.trim())
      card.meanings.push({definitions:[row.definition.trim()],tags:["ECDICT"]});
  }
  if (!config.forms) return;
  if (row.phonetic?.trim()) card.pronunciations = [{phonetic:"/" + row.phonetic.trim().replace(/^\/|\/$/g,"") + "/"}];
  const forms = [];
  for (const item of (row.exchange || "").split("/")) {
    const [code,word] = item.split(":");
    if (formTypes[code] && word?.trim()) forms.push({type:formTypes[code], word:word.trim()});
  }
  if (forms.length) card.forms = forms;
  if (row.tag?.trim()) card.tags = row.tag.trim().split(/\s+/);
}

function reverse(text, data, config) {
  const matches = [];
  let subject;
  for (const line of (data + "\n#个人词库\n" + (config.custom || "")).split(/\r?\n/)) {
    if (line.startsWith("#")) { subject = line.slice(1); continue; }
    const split = line.indexOf("=");
    if (split > 0 && line.slice(split+1).trim() === text) {
      matches.push({translations:[line.slice(0,split).trim()],tags:[subject]});
    }
  }
  const score = m => m.tags[0] === "个人词库" ? 2 : Number(m.tags[0] === config.subject);
  return matches.sort((a,b) => score(b)-score(a));
}

export async function translate(text, _from, _to, options) {
  const { config, manggo } = options;
  const word = clean(text);
  if (!word) throw new manggo.ServiceError("validation", "请选中一个英文单词、短语或数学术语。");
  const data = await options.utils.readTextFile("terms.txt");
  const chinese = /[\u3400-\u9fff]/.test(word) && (_from === "zh" || !/[a-z]{2,}/i.test(word));
  const card = { word:word.length > 80 ? "选区数学术语" : word, language:chinese ? "zh-Hans" : "en-US", meanings:[] };
  if (chinese) {
    card.meanings = reverse(word, data, config);
  } else {
    const glossary = options.glossary?.getTerms() || [];
    const prose = stripFormulas(word);
    let hits = await matchTerms(prose, options, glossary, data);
    if (!hits.exact && prose.includes("'s")) {
      const normalized = stripPossessives(prose);
      if (normalized !== prose) hits = await matchTerms(normalized, options, glossary, data);
    }
    for (const {source,target,subject} of hits.rows) {
      card.meanings.push({translations:[hits.exact ? target : source + " → " + target],tags:[subject]});
    }
    if (word.length <= 128 && !/[$\\]/.test(word) && (!hits.exact || config.general || config.forms)) {
      const row = await lookup(word, options);
      if (row) {
        // A full ECDICT phrase takes precedence over incidental mathematical subwords.
        if (!hits.exact && row.translation?.trim()) card.meanings = [];
        appendGeneral(card,row,config);
      }
    }
  }
  if (!card.meanings.length) throw new manggo.ServiceError("notFound",
    chinese ? "中文反查仅覆盖数学词条，请选中完整术语。" : "未找到词条。可在个人术语中补充 英文=中文。");
  return {kind:"dictionary",dictionary:card};
}

export async function validate(options) {
  const row = await lookup("hello", options);
  if (!row?.translation) throw new options.manggo.ServiceError("validation","ECDICT 数据库自检失败，请重新安装。");
  await translate("manifold","en","zh",options);
  return true;
}
