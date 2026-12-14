// Run the same tests against the archives, without resolving imports from the source tree.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { sha256 } from "./ecdict.mjs";

const root = mkdtempSync(resolve(tmpdir(), "manggo-check-"));
const json = file => JSON.parse(readFileSync(file, "utf8"));
const unpack = (zip, dir) => execFileSync("unzip", ["-q", zip, "-d", dir]);
try {
  unpack("dist/manggo-plugins.zip", root);
  cpSync("test", resolve(root,"test"), {recursive:true});
  cpSync("package.json", resolve(root,"package.json"));
  for (const entry of readdirSync("plugins", {withFileTypes:true})) {
    if (!entry.isDirectory()) continue;
    const name = entry.name;
    const file = name + ".mplugin";
    const target = resolve(root,"plugins",name);
    const feed = json("dist/" + name + ".updates.json");
    const release = feed.versions[0];
    assert.equal(await sha256(resolve(root,file)), release.sha256);
    assert.equal(await sha256("dist/" + file), release.sha256);
    assert(release.url.endsWith("/" + file));
    mkdirSync(target, {recursive:true});
    unpack(resolve(root,file), target);
    const manifest = json(resolve(target, "manggo.plugin.json"));
    assert.deepEqual(manifest, json("plugins/" + name + "/manggo.plugin.json"));
    assert.equal(manifest.id, feed.id);
    assert.equal(manifest.version, release.version);
    assert.deepEqual(manifest.requires, release.requires);
  }
  execFileSync(process.execPath, ["--test"], {cwd:root, stdio:"inherit"});
  execFileSync(process.execPath, ["scripts/verify-ecdict.mjs", resolve(root,"plugins/math-ecdict")], {stdio:"inherit"});
} finally {
  rmSync(root, {recursive:true, force:true});
}
