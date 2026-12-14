import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

test("插件使用独立 PNG 图标，同一插件的划词动作可区分", () => {
  const icons = new Set();
  for (const dir of readdirSync("plugins", { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const root = "plugins/" + dir.name + "/";
    const manifest = JSON.parse(readFileSync(root + "manggo.plugin.json", "utf8"));
    const png = readFileSync(root + manifest.icon);
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", dir.name);
    assert.equal(png.readUInt32BE(16), png.readUInt32BE(20), dir.name);
    const data = png.toString("base64");
    assert(!icons.has(data), dir.name);
    icons.add(data);
    const actions = manifest.services.filter(s => s.kind === "action");
    const symbols = actions.map(s => s.iconName);
    assert(symbols.every(Boolean), dir.name);
    assert.equal(new Set(symbols).size, symbols.length, dir.name);
  }
});
