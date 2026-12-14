# ECDICT 数学专业版

[返回插件目录](../../README.md) · [下载最新版，约 217 MiB](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/math-ecdict.mplugin)

独立的 Manggo 离线翻译服务，内含 ECDICT 1.0.28 的 3,402,564 条通用词条，以及 11 个数学分支的 724 条专业词义。无需 API Key，不申请网络权限。不会读取或覆盖原 ECDICT 插件的私有数据。

## 安装与检查

1. 使用支持原生 SQLite 的 Manggo 1.3.7 及以上版本，预留至少 1 GB 安装空间。在「插件管理 → 安装插件」选择 math-ecdict.mplugin。
2. 在**翻译服务**里添加并启用「ECDICT 数学专业版 · 离线查词」，点「测试连接」检查内置数据库与专业词库。划词后使用翻译入口查看词典卡片。无需额外安装原版 ECDICT。
3. 测试 hello（普通释义）、manifolds（流形）、vector fields（向量场）和切丛（tangent bundle）。若没有卡片，确认当前翻译分组已启用本服务。

## 使用

- 优先领域默认自动列出多种义项。阅读微分几何时可选「微分几何」，field 优先显示「场」，切换「抽象代数」则显示「域」。短语优先，例如 finite field 为有限域。
- 在个人术语区每行填写一个英文=中文，例如 connection=联络。正向查询依次采用个人设置、Manggo 当前语言对术语和内置数学义项。中文精确反查限内置及个人数学词表。
- 可单独隐藏通用释义或音标、词形与考试标签。英文精确词条不存在时可从选区提取数学短语，整段翻译请使用数学文献助手。两个插件的个人设置分别保存。
- 通用词义来自历史版本的 ECDICT。数学词表为自编辅助材料，未经过全面学术审定。

## 数据和授权

查词逻辑改编自 [LeonYew-Ley/manggo-plugin-ecdict](https://github.com/LeonYew-Ley/manggo-plugin-ecdict/tree/a6acafae545f7b6f31ea62570bc9dd752843ea8d)（见 LICENSE.plugin）。数据库取自 [skywind3000/ECDICT 1.0.28](https://github.com/skywind3000/ECDICT/releases/tag/1.0.28)（见 LICENSE.ecdict）。构建时注入数学文献助手的 terms.txt 和 lexicon.js，随包独立运行。

## 从安装包复测

在仓库根目录执行以下命令，使用只读 SQLite 打开安装包内的真实数据库。

```bash
npm run build -- v1.2.0
unzip -oq dist/math-ecdict.mplugin -d build/check-ecdict
node scripts/verify-ecdict.mjs
```
