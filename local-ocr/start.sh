#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python=build/latex-venv/bin/python
if [[ ! -x "$python" ]]; then
  uv venv --python 3.12 build/latex-venv
fi
if ! "$python" -c 'from rapid_latex_ocr import LaTeXOCR' 2>/dev/null; then
  uv pip install --python "$python" -r local-ocr/requirements.txt
fi
exec "$python" local-ocr/server.py
