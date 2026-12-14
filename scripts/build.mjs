import { packageDictionary, sha256 as checksum } from "./ecdict.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync, mkdtempSync, renameSync, rmdirSync } from "node:fs";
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
    if (service.validate) assert.equal(typeof plugin[service.validate], "function");
  }
  const file = slug + ".mplugin";
  assert.equal(manifest.icon, "icon.png");
  const files = ["manggo.plugin.json", "main.js", "README.md", manifest.icon];
  if (slug === "math-ecdict") {
    await packageDictionary(resolve(stage,file));
    files.push("LICENSE.plugin","LICENSE.ecdict");
  }
  if (slug === "math-reader") files.push("ocr.js", "client.js", "probe.png", "layout.js", "lexicon.js", "terms.txt");
  execFileSync("zip", ["-Xq", stage + "/" + file, ...files], {cwd});
  if (slug === "smart-translate") execFileSync("zip", ["-Xqj", stage + "/" + file, "plugins/math-reader/client.js"]);
  const sha256 = await checksum(stage + "/" + file);
  const url = base + "download/" + tag + "/" + file;
  const updates = {id, versions: [{version, url, sha256, requires}]};
  writeFileSync(stage + "/" + feed, JSON.stringify(updates, null, 2) + "\n");
  console.log(slug, version, sha256);
}
assert(ids.size);
const packages = readdirSync(stage).filter(name => name.endsWith(".mplugin"));
const companion = ["README.md", "requirements.txt", "server.py", "start.sh"].map(name => "local-ocr/" + name);
for (const archive of ["local-ocr.zip", "manggo-plugins.zip"]) {
  const target = resolve(stage, archive);
  execFileSync("zip", ["-Xq", target, ...companion]);
  if (archive === "manggo-plugins.zip") {
    execFileSync("zip", ["-Xq0", target, ...packages], {cwd:stage});
  }
}
for (const name of readdirSync(stage)) renameSync(stage + "/" + name, "dist/" + name);
rmdirSync(stage);
