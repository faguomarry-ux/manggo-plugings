"""Loopback companion for Manggo. No images or recognition results are saved."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from io import BytesIO
import json

from PIL import Image, ImageOps
from rapid_latex_ocr import LaTeXOCR

HOST = "127.0.0.1"
PORT = 18764


class Handler(BaseHTTPRequestHandler):
    timeout = 15

    def log_message(self, *_):
        pass

    def reply(self, status, payload):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def recognize(self, gray):
        # Different input scales can change the model's predicted symbol sequence.
        # Fall back to the original if no two transcriptions agree.
        scales = [1.0]
        if self.headers.get("X-Manggo-Verify") == "1":
            scales.extend([0.8, 0.65] if gray.height >= 22 else [1.25, 1.5])
        candidates = {}
        for scale in scales:
            size = tuple(max(1, round(x * scale)) for x in gray.size)
            sample = gray.resize(size, Image.Resampling.LANCZOS)
            buf = BytesIO()
            ImageOps.expand(sample.convert("RGB"), border=10, fill="white").save(buf, "PNG")
            try:
                latex, _ = self.server.model(buf.getvalue())
            except Exception:
                continue
            if latex.strip():
                if latex in candidates:
                    return latex
                candidates[latex] = None
        return next(iter(candidates), "")

    def do_POST(self):
        if (self.path != "/formula" or self.headers.get("Host") != f"{HOST}:{PORT}"
                or self.headers.get("Content-Type") != "image/png"
                or self.headers.get("X-Manggo-OCR") != "1"):
            return self.reply(403, {})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 12 * 1024 * 1024:
                return self.reply(413, {})
            data = self.rfile.read(size)
            with Image.open(BytesIO(data), formats=["PNG"]) as image:
                if image.width * image.height > 12000000:
                    return self.reply(413, {})
                rgba = image.convert("RGBA")
                gray = Image.new("L", image.size, "white")
                gray.paste(rgba.convert("L"), mask=rgba.getchannel("A"))
                if gray.getextrema()[1] - gray.getextrema()[0] < 20:
                    return self.reply(422, {})
                if gray.resize((1, 1)).getpixel((0, 0)) < 128:
                    gray = ImageOps.invert(gray)
                latex = self.recognize(gray)
            if not latex.strip():
                return self.reply(422, {})
        except Exception:
            return self.reply(422, {})
        self.reply(200, {"latex": latex})


if __name__ == "__main__":
    with HTTPServer((HOST, PORT), Handler) as server:
        print("正在加载本地公式模型，首次启动需下载权重…", flush=True)
        server.model = LaTeXOCR()
        print(f"本地公式识别已就绪 http://{HOST}:{PORT}，按 Ctrl+C 退出。", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
