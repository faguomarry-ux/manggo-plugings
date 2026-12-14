# Manggo 插件集

为 Windows、macOS 和 Linux 上的 Manggo 提供划词工具。这里是独立维护的社区项目，开发接口见 [Manggo 官方插件仓库](https://github.com/Pylogmon/manggo-plugin)。

## 插件目录

| 插件与使用说明 | 主要功能 | 安装包 |
| --- | --- | --- |
| [Developer Toolkit](plugins/developer-toolkit/) | JSON、命名转换、Base64、URL、GitHub 和 MDN 搜索 | [下载 .mplugin](https://github.com/faguomarry-ux/manggo-plugings/releases/latest/download/developer-toolkit.mplugin) |

## 安装和更新

1. 下载上表中的安装包，在 Manggo 的「插件管理 → 安装插件」中选择文件。按官方说明，插件功能需要 Pro 授权。
2. 在「划词助手」中启用常用动作并调整顺序。
3. 打开「插件管理」检查更新，点击「可更新」查看并确认安装。早期本地包没有更新地址，请先用 Release 包覆盖安装一次。

## 维护与发布

- [plugins](plugins/) 下每个插件独占一个子目录，包含清单、main.js 和使用说明。[打包脚本](scripts/build.mjs) 只收录这三个文件。新增资源时需同步调整打包列表。
- 用 Node.js 22 和 zip 在仓库根目录运行 `npm test` 和 `npm run build -- v1.0.0`，产物位于 dist/。
- 修改插件时保留 ID，递增对应清单的 version。将修改推送到 main，再为本次合集创建新标签，例如 `git tag v1.0.1` 和 `git push origin v1.0.1`。
- [发布工作流](.github/workflows/release.yml) 为每个标签发布全部插件。每个插件通过 Latest Release 中固定名称的更新清单查找新版，清单指向对应标签下的安装包并提供 SHA-256。
