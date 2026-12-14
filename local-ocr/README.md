# 本地单公式识别

配套数学文献助手 1.1.0 及以上版本。运行时只监听 127.0.0.1:18764，使用 [RapidLaTeXOCR](https://github.com/RapidAI/RapidLaTeXOCR) 做 CPU 推理。首次运行安装依赖和下载模型需要网络。识别过程不保存截图，不调用云端，不需要 API Key。模型不包含在 .mplugin 内。

Linux 或 macOS 安装 uv 后，在仓库根目录运行 ./local-ocr/start.sh 并保持终端打开。脚本在 build/latex-venv 创建 Python 3.12 环境。Windows 可在 Python 3.12 虚拟环境中先执行 python -m pip install -r local-ocr/requirements.txt，再执行 python local-ocr/server.py。看到就绪提示后在 Manggo 的 OCR 服务中添加「本地单公式 → LaTeX」，测试连接，再使用截图 OCR。按 Ctrl+C 停止。

每次仅截一道清晰的印刷体公式，尽量不要带正文或页码。PNG 上限 12 MiB、1200 万像素。默认比较最多三个尺寸的输出，两次完全相同时采用该结果，无法达成一致时返回首个非空结果。需要自行核对上下标、符号与行列。单个公式优先使用独立公式模式；在已有数学环境里粘贴请切换至纯源码。不要直接编译未经检查的识别结果。
