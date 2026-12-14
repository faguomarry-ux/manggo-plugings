# 随心译

[返回插件目录](../../README.md) · [下载最新版](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/smart-translate.mplugin)

**[API 接入教程和参数表](https://github.com/faguomarry-ux/manggo-plugings#api)**　DeepSeek 选 Chat Completions，地址填 `https://api.deepseek.com/chat/completions`，模型填 `deepseek-flash`，API Key 只填密钥本身。也可选 OpenAI Responses、Anthropic Messages 或 Ollama 原生 Chat。

在 Manggo 翻译服务中添加「随心译 · AI 翻译与精读」，填写所选格式的完整接口地址、模型名和密钥。点击测试连接会向该地址发送一次简短请求，可能计费。默认示例使用 OpenAI，按你的账号可用模型修改。本机服务可用类似 `http://127.0.0.1:1234/v1/chat/completions` 的地址，无需鉴权时密钥留空。

- 快速阅读选「仅译文」。想对照原句就选「原文与译文」，复制结果时也会包含原文。
- 读论文可选「精读」和「学术论文」，补充要求填写「保留所有数学符号，首次出现的术语附英文」。精读使用 Markdown，渲染取决于 Manggo 设置。
- 修改外语邮件可用「原语言润色」和「商务正式」，此模式忽略目标语言和术语表。
- 流式显示仅适用于 Chat Completions。其余格式一次返回完整结果。

每次翻译会把所选文本、补充要求和匹配的术语发送到所填服务。英文术语按不区分大小写的单词边界筛选，模型可能未完全遵循。仅使用可信地址，更换服务前清空原密钥。远程接口需 HTTPS。
