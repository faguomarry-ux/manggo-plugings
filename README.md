# Manggo 插件集

为 Windows、macOS 和 Linux 上的 Manggo 提供数学文献阅读、截图识别、划词翻译、生词复习和开发工具。六个插件可以单独安装。

**[下载全套插件与本地 OCR 工具](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/manggo-plugins.zip)** · [最新发布说明](https://github.com/faguomarry-ux/manggo-plugings/releases/latest) · [安装与更新](#install) · [离线数学词典](#ecdict) · [截图转 LaTeX](#ocr) · [常见问题](#faq)

[DeepSeek 接入教程与其他 API 格式](#api) · [安装与更新](#install)

## 快速下载

点击插件名查看配置说明，点击右侧链接直接下载最新版。

| 插件 | 适用场景 | 快捷下载 |
| --- | --- | --- |
| [ECDICT 数学专业版](plugins/math-ecdict/) | 340 万通用词条、数学优先、中文反查及分科查词 | [下载 math-ecdict.mplugin，约 217 MiB](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/math-ecdict.mplugin) |
| [数学文献助手](plugins/math-reader/) | 截图转 LaTeX、公式保护、英文数学论文翻译、724 条分科术语 | [下载 math-reader.mplugin](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/math-reader.mplugin) |
| [随心译](plugins/smart-translate/) | 流式翻译、原文对照、句法精读、写作润色 | [下载 smart-translate.mplugin](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/smart-translate.mplugin) |
| [划词阅读工具](plugins/reading-tools/) | 网页快译、切换词典、合并 PDF 断行、模板摘录 | [下载 reading-tools.mplugin](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/reading-tools.mplugin) |
| [随身词本](plugins/local-wordbook/) | 离线收藏、分组回查、复制复习卡 | [下载 local-wordbook.mplugin](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/local-wordbook.mplugin) |
| [Developer Toolkit](plugins/developer-toolkit/) | JSON、标识符转换、编码解码、文档搜索 | [下载 developer-toolkit.mplugin](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/developer-toolkit.mplugin) |
| [本地公式 OCR 配套工具](local-ocr/) | 配合数学文献助手使用，在本机识别单个印刷体公式 | [下载 local-ocr.zip](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/local-ocr.zip) |

<a id="install"></a>
## 安装与更新

1. 下载所需的 `.mplugin`，或解压全套 ZIP。使用本地单公式识别时请保留解压后的 `local-ocr` 目录。压缩包不含模型权重。
2. 在 Manggo 的「插件管理 → 安装插件」中逐个选择 `.mplugin`。使用插件功能需要 Manggo Pro 授权。
3. 翻译、OCR 和单词本服务需分别添加。文本操作在「划词助手」中启用、排序或编辑。
4. 更新时打开「插件管理」，点击「可更新」查看并确认。旧版若没有更新地址，可下载同名插件覆盖安装。`.updates.json` 供 Manggo 检查版本和 SHA-256，无需手动安装。独立的本地 OCR 工具需另行更新。

<a id="api"></a>
## 接入 AI 翻译与截图 OCR

### 用 DeepSeek 跑通第一次翻译

1. 到 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys)创建 API Key，确认账号有可用额度。密钥只填在 Manggo 的密码框里，无需改源码或配置环境变量。
2. 打开「设置 → 服务设置」，按下表添加需要的服务。三个入口分别保存地址、模型和密钥。只做普通划词翻译时，添加第一项即可。

| 需求 | 设置位置 | 添加的服务 |
| --- | --- | --- |
| 划词翻译、精读或润色 | 翻译服务 | 随心译 · AI 翻译与精读 |
| 翻译英文数学论文，保留公式 | 翻译服务 | 数学文献 · 保公式英译中 |
| 识别截图中的文字和公式 | OCR 服务 | 数学截图 · 图文与 LaTeX |

3. 填写以下参数。若已有旧版服务，请先清空旧密钥，再切换地址。

| 配置项 | 推荐填写 |
| --- | --- |
| API 格式 | Chat Completions（DeepSeek / OpenAI 兼容） |
| API 完整地址 | `https://api.deepseek.com/chat/completions` |
| 模型名称 | `deepseek-flash` |
| API Key | 粘贴 DeepSeek 密钥本身，不加引号或 `Bearer` |
| 流式显示 | 随心译可开启，首次排错时可关闭 |

4. 点击「测试连接」，通过后保存、启用。翻译测试发送短文本，视觉 OCR 测试发送[积分样图](plugins/math-reader/probe.png)，均可能计费。再选中 `Every compact metric space is complete.` 试译，或用截图 OCR 框选样图，核对积分上下限和结果 1/3。

[DeepSeek 模型说明](https://api-docs.deepseek.com/quick_start/pricing/)中，`deepseek-flash` 同时支持文本和[图片输入](https://api-docs.deepseek.com/guides/vision/)，`deepseek-v4-pro` 仅用于文本。插件对 DeepSeek 官方 Chat 接口默认[关闭思考模式](https://api-docs.deepseek.com/guides/thinking_mode/)，以减少等待。使用截图翻译时，截图发往 OCR 服务，识别结果还会发往翻译服务。只需提取 LaTeX 时使用截图 OCR 即可。

### 其他 API 格式和服务

随心译 1.1.0、数学文献助手 1.2.0 起提供格式选择。旧配置默认为 Chat Completions。若只看到「Chat Completions 完整地址」，旧版也可以直接使用上面的 DeepSeek 完整地址和模型名。其他协议需要更新相应插件。

| 服务及官方说明 | API 格式 | API 完整地址 | 模型示例或选择方法 |
| --- | --- | --- | --- |
| [DeepSeek](https://api-docs.deepseek.com/) | Chat Completions | `https://api.deepseek.com/chat/completions` | `deepseek-flash` |
| [OpenAI](https://developers.openai.com/api/docs/models/gpt-4.1-mini) | Chat Completions | `https://api.openai.com/v1/chat/completions` | `gpt-4.1-mini` |
| [OpenAI Responses](https://developers.openai.com/api/docs/guides/images-vision) | OpenAI Responses | `https://api.openai.com/v1/responses` | `gpt-4.1-mini` |
| [Google Gemini 兼容接口](https://ai.google.dev/gemini-api/docs/openai) | Chat Completions | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` | 填 Google AI Studio 中可用的模型 ID |
| [阿里云百炼 / 通义千问](https://www.alibabacloud.com/help/en/model-studio/what-is-model-studio) | Chat Completions | 在控制台给出的兼容地址 `…/compatible-mode/v1` 后加 `/chat/completions` | 按地域和工作空间选择已开通的模型 |
| [Anthropic Claude](https://platform.claude.com/docs/en/build-with-claude/vision) | Anthropic Messages | `https://api.anthropic.com/v1/messages` | 使用控制台可用的 Claude 模型 ID 和工作空间密钥 |
| [Ollama 本地模型](https://docs.ollama.com/capabilities/vision) | Ollama 原生 Chat | `http://127.0.0.1:11434/api/chat` | 填 `ollama list` 中已安装的模型名，如 `gemma4`，默认本地服务可留空密钥 |

- 视觉 OCR 必须使用支持 **图片输入** 的模型，且服务端要接受相应格式的 Base64 PNG。普通文字模型可搭配[本地单公式识别](#ocr)使用。
- 仅随心译的 Chat Completions 支持 SSE 流式显示。其他格式一次返回完整结果。Anthropic Messages 每次最多请求 4096 个输出 token，长论文请分段。
- 插件按格式生成鉴权头，Anthropic 使用 `x-api-key`，其他格式使用 `Authorization: Bearer`。不要把密钥拼到 URL 中。远程接口必须使用 HTTPS，HTTP 仅限本机。不会自动换站重试。

**连接失败时**，401/403 请核对密钥归属、权限和模型名，404 请检查是否漏填或重复填写接口路径，429 请检查限流和额度。翻译可用但 OCR 失败时，先用积分样图测试视觉模型，再缩小截图。若返回格式解析失败，请核对格式与地址是否匹配，并关闭流式重试。

<a id="ecdict"></a>
## ECDICT 数学专业版

安装后在翻译服务添加「ECDICT 数学专业版 · 离线查词」，点测试连接验证 SQLite 与术语表。查单词先列专业义项，再显示通用释义、音标和词形。选中段落可提取数学短语，划选中文数学术语可反查英文。与数学文献助手共享同一份内置词表，两个插件分别安装和配置。安装包已含数据库，请预留至少 1 GB 安装空间。详见[使用说明](plugins/math-ecdict/)。

<a id="ocr"></a>
## 数学文献助手

### 截图转 LaTeX

| 需求 | 在 OCR 服务中选择 | 配置 |
| --- | --- | --- |
| 将单个公式粘贴到论文或笔记 | 本地单公式 → LaTeX | 启动本地工具，无需 API Key。首次安装依赖、下载权重需要联网 |
| 识别含定理、证明和公式的整段截图 | 数学截图 · 图文与 LaTeX | 按 [API 教程](#api)配置视觉模型，选择「论文段落」 |
| 识别后直接翻译英文论文 | 图文模式配合「数学文献 · 保公式英译中」 | 分别配置 OCR 和翻译服务，目标语言选简体中文，使用 Manggo 截图翻译 |

**本地启动**　解压 [local-ocr.zip](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/local-ocr.zip)，在包含 `local-ocr` 文件夹的目录打开终端。Linux 和 macOS 安装 [uv](https://docs.astral.sh/uv/) 后执行以下命令。

```bash
bash local-ocr/start.sh
```

Windows 可按[本地服务说明](local-ocr/)使用 Python 3.12 启动。保持终端打开，看到就绪提示后在 Manggo 测试连接，再用截图 OCR 框选公式。本地服务只监听 `127.0.0.1:18764`，失败时不会自动上传截图。

**输出示例**　框选下方积分，选「纯源码」可将结果直接粘贴进已有的数学环境。

![用于测试本地识别的积分公式](plugins/math-reader/probe.png)

```latex
\int_{0}^{1}x^{2}\,d x={\frac{1}{3}}
```

单公式还可输出 `$…$`、`$$…$$` 或 `\[…\]`。多尺寸交叉识别最多比较三次结果，关闭后可加快识别。图文模式支持 Markdown 或 LaTeX 定界符，保留正文和公式的阅读顺序。请核对正负号、上下标、矩阵行列与编号，实际渲染取决于目标编辑器或宿主。

### 论文翻译与专业词典

- **保护公式**　翻译前提取可识别的公式及引用，译后校验标记的数量和顺序，检测到遗漏、重复、乱序会提示重试。默认不向翻译模型附加已提取的公式原文。需要上下文时可手动开启。
- **整理排版**　合并 PDF 正文断行，分隔定理、证明、独立算式。默认复制结果，也可替换可编辑选区。若想保留截图识别后的原始分行，可关闭断行合并。
- **分科查词**　[724 条英中术语](plugins/math-reader/terms.txt)覆盖微分几何、拓扑、线性代数、抽象代数、数学分析、测度与泛函分析、微分方程、概率与随机过程、优化与计算数学、数论、逻辑与证明。优先匹配完整短语，例如 `vector field` 为「向量场」，抽象代数中的 `field` 为「域」。
- **个人术语**　在共享配置中每行填写一条 `英文=中文`，例如 `section=截面`。个人词条优先。可启用「复制数学术语表」导出选区命中的英文、中文和所属领域。

## 随心译

在翻译服务中添加「随心译 · AI 翻译与精读」。按 [API 教程](#api)选择格式并填写完整地址、模型名和密钥。可使用本地模型，免鉴权的本机接口可留空密钥。

- **四种模式**　只看译文、原文与译文对照、精读、原语言润色。精读可讲解句法、词组和例句，润色保留原语言。
- **六种风格**　自然流畅、忠实直译、学术论文、技术文档、轻松口语、商务正式。
- **个性化**　支持流式显示、匹配 Manggo 术语和补充要求。例如填写「保留原有段落，术语首次出现时附英文」。服务不支持 SSE 时关闭流式显示。

## 划词阅读工具

| 划词动作 | 用法 |
| --- | --- |
| 网页快译 | 打开 Google 翻译，默认按选区是否含汉字切换中英方向，也可固定目标语言 |
| 自定义查词 | 默认打开有道。用 `{text}` 设置 HTTPS 查询地址，可让动作只在选中短词时显示 |
| 修复 PDF 断行 | 多行选区才显示。可选择拼接英文断词、保留自然段、复制或替换 |
| 模板摘录 | 默认关闭。启用后可用 `{quote}` 逐行引用，`{text}` 插入原文，`{date}` 添加日期 |

## 随身词本

在单词本服务添加「收藏」，在翻译服务添加「回查」。原文和译文保存在本地 SQLite 中，可按课程或论文切换分组。相同分组和语言对下重复收藏时可选择更新或保留原译文。

启用「复制最近收藏」后，划选任意文字即可复制当前分组最近 1–100 条。TSV 适合表格或 Anki，Markdown 适合笔记，JSON 可保留原始换行。复制范围有限，卸载前请检查重要记录是否已备份。

## Developer Toolkit

提供 11 个划词动作。格式化或压缩 JSON（保留长整数和重复键），将英文标识符转换为 `camelCase`、`snake_case` 或 `kebab-case`，进行 UTF-8 Base64 和 URL 编解码，或在 GitHub、MDN 搜索选区。编码结果复制到剪贴板，解码、JSON 和命名转换会尝试替换选区。

<a id="faq"></a>
## 常见问题

**哪些内容会离开本机？** 本地词典、词本、文本整理和本地公式推理无需上传内容。网页搜索会把选区放入网址。视觉 OCR 会把截图发到配置的模型接口，AI 翻译会发送正文、匹配术语及补充要求。请使用可信服务，切换地址时同步更换密钥。模型请求及测试连接可能产生费用。

**PDF 复制出来的分数线已经丢了怎么办？** 文本整理无法可靠恢复丢失的空间信息。请放大原文，单栏截图识别。只有一个公式时尽量避开正文和页码。

**安装后为什么没看到按钮？** 检查对应服务是否已添加，或在「划词助手」中启用动作。部分动作只在多行或短词选区出现。

## 开发与发布

本仓库是独立维护的社区项目，接口参考 [Manggo 官方插件仓库](https://github.com/Pylogmon/manggo-plugin)。在仓库根目录使用 Node.js 22.13+、curl、unzip 和 zip 构建。

```bash
npm test
npm run build -- v1.4.0
node scripts/verify-packages.mjs
```

验证脚本会解压合集，校验独立包与更新清单的 SHA-256，再对解包后的插件运行测试与离线查词。已启动本地公式服务时，使用 `MANGGO_TEST_LOCAL_OCR=1 node scripts/verify-packages.mjs` 额外测试真实积分识别。

[打包脚本](scripts/build.mjs)按清单验证入口，生成安装包、更新清单和 ZIP。新增资源时同步更新打包列表。发布时保留插件 ID，递增变更插件的版本，推送主分支与新的合集版本标签。`v*.*.*` 标签会触发[发布工作流](.github/workflows/release.yml)。

[回到快速下载](#快速下载) · [查看所有版本](https://github.com/faguomarry-ux/manggo-plugings/releases)
