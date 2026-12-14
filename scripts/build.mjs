import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync, mkdtempSync, renameSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const repo = process.env.GITHUB_REPOSITORY || "faguomarry-ux/manggo-plugings";
const tag = process.argv[2];
assert.match(tag || "", /^v\d+\.\d+\.\d+$/, "请指定发布标签，例如 v1.0.0");
const base = "https://github.com/" + repo + "/releases/";
mkdirSync("dist", {recursive:true});
const stage = mkdtempSync(resolve("dist", ".stage-"));
const ids = new Set();
for (const dir of readdirSync("plugins", {withFileTypes:true})) {
  if (!dir.isDirectory()) continue;
  const slug = dir.name;
  assert.match(slug, /^[a-z0-9-]+$/);
  const cwd = resolve("plugins", slug);
  const manifest = JSON.parse(readFileSync(cwd + "/manggo.plugin.json", "utf8"));
  const {id, version, requires, updateUrl, runtime, services} = manifest;
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert(id && !ids.has(id));
  ids.add(id);
  const feed = slug + ".updates.json";
  assert.equal(updateUrl, base + "latest/download/" + feed);
  assert.equal(runtime.main, "main.js");
  const plugin = await import("../plugins/" + slug + "/main.js");
  assert(services.length && new Set(services.map(s => s.id)).size === services.length);
  for (const service of services) {
    assert.equal(typeof plugin[service.entry], "function");
    if (service.precheck) assert.equal(typeof plugin[service.precheck], "function");
  }
  const file = slug + ".mplugin";
  execFileSync("zip", ["-Xq", stage + "/" + file, "manggo.plugin.json", "main.js", "README.md"], {cwd});
  const sha256 = createHash("sha256").update(readFileSync(stage + "/" + file)).digest("hex");
  const url = base + "download/" + tag + "/" + file;
  const updates = {id, versions: [{version, url, sha256, requires}]};
  writeFileSync(stage + "/" + feed, JSON.stringify(updates, null, 2) + "\n");
  console.log(slug, version, sha256);
}
assert(ids.size);
for (const name of readdirSync(stage)) renameSync(stage + "/" + name, "dist/" + name);
