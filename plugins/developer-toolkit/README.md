# Developer Toolkit

[返回插件目录](../../README.md) · [下载最新版](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/developer-toolkit.mplugin)

在 Manggo「插件管理」中安装后，选中文字，在划词助手中点击动作即可。无需配置 API 密钥。

| 动作 | 输入示例 | 结果 |
| --- | --- | --- |
| 格式化、压缩 JSON | `{ "id": 1 }` | 用两空格缩进或压缩成 `{"id":1}` |
| 三种命名转换 | `HTTP response code` | `httpResponseCode`、`http_response_code` 或 `http-response-code` |
| Base64 编码、解码 | `中文` | 与 `5Lit5paH` 互转 |
| URL 组件编码、解码 | `C++` | 与 `C%2B%2B` 互转，普通加号保持原样 |
| GitHub、MDN 搜索 | `fetch API` | 在默认浏览器打开对应搜索页 |

编码动作将结果复制到剪贴板。解码、命名转换和 JSON 动作会替换选区，无法安全替换时 Manggo 可能转为复制。命名转换适用于英文标识符。JSON 使用 JavaScript 解析和序列化，超大整数可能丢失精度，重复键只保留最后一项。

文本转换在本地运行。点击搜索时，选中的文字会发送到相应网站，请勿选中密钥或私有代码进行搜索。
