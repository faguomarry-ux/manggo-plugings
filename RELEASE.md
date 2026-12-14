## Manggo 插件集 v1.4.0

[DeepSeek 配置教程与其他 API 参数表](https://github.com/faguomarry-ux/manggo-plugings/blob/v1.4.0/README.md#api) · [下载随心译](https://github.com/faguomarry-ux/manggo-plugings/releases/download/v1.4.0/smart-translate.mplugin) · [下载数学文献助手](https://github.com/faguomarry-ux/manggo-plugings/releases/download/v1.4.0/math-reader.mplugin)

**随心译 1.1.0** 和 **数学文献助手 1.2.0** 新增 API 格式选择，覆盖划词翻译、保公式英译中和截图 OCR。其他四款插件版本不变。

- DeepSeek 选 Chat Completions，填 `https://api.deepseek.com/chat/completions` 和模型 `deepseek-flash`，再填自己的 API Key。该模型支持图片，`deepseek-v4-pro` 仅用于文字。DeepSeek 官方 Chat 接口默认关闭思考模式。
- 新增 OpenAI Responses、Anthropic Messages 和 Ollama 原生 Chat。Google Gemini 和阿里云百炼可通过 Chat Completions 兼容地址接入。
- 旧配置默认沿用 Chat Completions。随心译的该格式可流式显示，其他格式一次返回完整结果。更换服务前请先清空原密钥。

在「插件管理」检查更新，或覆盖安装以上两个插件。各服务需分别配置。云端接口通过模拟响应测试，未调用付费模型。点击测试连接可能产生费用。
