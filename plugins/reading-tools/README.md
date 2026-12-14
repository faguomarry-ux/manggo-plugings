# 划词阅读工具

[返回插件目录](../../README.md) · [下载最新版](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/reading-tools.mplugin)

在「划词助手」中编辑各动作，可独立排序和停用。

- **网页快译**在默认浏览器打开 Google 翻译。默认选区有汉字时译成英文，其余译成简体中文。日语和混合文本建议固定目标语言。
- **自定义查词**默认打开有道，超过 60 字符隐藏。可改为 `https://www.merriam-webster.com/dictionary/{text}` 等 HTTPS 模板。网址参数自动编码。
- **修复 PDF 断行**仅在选中多行时出现。英文行间补空格、中文行间拼接，默认保留段落。遇到 well-known 一类带连字符的词可关闭断词拼接。排版复杂的表格请先检查复制结果。
- **模板摘录**默认关闭。启用后可用 {quote} 生成逐行引用，{text} 插入原文，{date} 插入本地日期。例如：

```markdown
### 阅读笔记 · {date}
{quote}

我的理解：
```

网页动作点击后会把选区放入网址，可能留在浏览器历史中。断行修复和摘录均在本地完成，默认复制，可分别改成替换可编辑选区。
