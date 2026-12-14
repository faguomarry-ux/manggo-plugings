export function hasText(text) { return !!text.trim(); }

async function withBook({ config, manggo }, work) {
  const book = config.book?.trim() || "默认";
  const db = await manggo.sqlite.open("/data/cards.db", { mode: "readWrite" });
  try {
    await db.execute(`CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY, book TEXT NOT NULL, source TEXT NOT NULL, target TEXT NOT NULL,
      word TEXT NOT NULL, translation TEXT NOT NULL, saved INTEGER NOT NULL,
      UNIQUE(book, source, target, word))`);
    // Existing books gain the indexes on first use without rewriting any cards.
    await db.execute("CREATE INDEX IF NOT EXISTS cards_lookup ON cards(book,word COLLATE NOCASE,saved DESC,id DESC)");
    await db.execute("CREATE INDEX IF NOT EXISTS cards_recent ON cards(book,saved DESC,id DESC)");
    return await work(db, book);
  } finally {
    await db.close();
  }
}

export async function save(request, options) {
  const word = request.sourceText.trim();
  const translation = request.translatedText.trim();
  if (!word || !translation) throw new options.manggo.ServiceError("validation", "原文和译文不能为空。");
  return withBook(options, async (db, book) => {
    const conflict = options.config.overwrite
      ? "DO UPDATE SET translation=excluded.translation, saved=excluded.saved" : "DO NOTHING";
    const result = await db.execute(`INSERT INTO cards (book,source,target,word,translation,saved)
      VALUES (?,?,?,?,?,?) ON CONFLICT(book,source,target,word) ${conflict}`,
      [book, request.sourceLanguage, request.targetLanguage, word, translation, Date.now()]);
    return result.changes ? "已保存到「" + book + "」" : "已收藏，保留原译文。";
  });
}

// Wordbook requests use Manggo tags, while translation requests normally use mapped codes.
// Look up across languages and label each match so automatic detection never hides a card.
export async function recall(text, _from, _to, options) {
  return withBook(options, async (db, book) => {
    const word = text.trim();
    const exact = options.config.ignoreCase ? "" : " AND word=? COLLATE BINARY";
    const rows = await db.query(`SELECT source,target,translation FROM cards
      WHERE book=? AND word=? COLLATE NOCASE${exact} ORDER BY saved DESC,id DESC LIMIT 20`,
      exact ? [book, word, word] : [book, word]);
    if (!rows.length) throw new options.manggo.ServiceError("notFound", "「" + book + "」中尚未收藏此词。");
    return { kind: "dictionary", dictionary: {
      word: text.trim(), tags: [book],
      meanings: rows.map(row => ({ translations: [row.translation], tags: [row.source + " → " + row.target] }))
    }};
  });
}

function cell(text) {
  const line = text.replace(/[\t\r\n]+/g, " ");
  return /^\s*[=+@-]/.test(line) ? "'" + line : line;
}

export async function exportCards(_text, options) {
  const { config, manggo } = options;
  if (!Number.isInteger(config.count) || config.count < 1 || config.count > 100)
    throw new manggo.ServiceError("validation", "复制条数应为 1–100 的整数。");
  const rows = await withBook(options, (db, book) => db.query(
    "SELECT word,translation,source,target FROM cards WHERE book=? ORDER BY saved DESC,id DESC LIMIT ?", [book, config.count]));
  if (!rows.length) throw new manggo.ServiceError("notFound", "当前分组还没有收藏。");
  const value = config.format === "json" ? JSON.stringify(rows, null, 2) : rows.map(row =>
    config.format === "md" ? "- **" + row.word + "** — " + row.translation.replace(/\n/g, "\n  ")
      : cell(row.word) + "\t" + cell(row.translation)).join("\n");
  manggo.copyToClipboard(value);
}
