#!/usr/bin/env python3
"""Build the single-file game: src/shell.html + src/*.js -> index.html"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PARTS = [
    "game.core.js",
    "game.logic.js",
    "game.scene.js",
    "game.ui.js",
    "game.boot.js",
]

shell = (ROOT / "src" / "shell.html").read_text(encoding="utf-8")
js = "\n\n".join((ROOT / "src" / p).read_text(encoding="utf-8") for p in PARTS)
bundle = "/* 朝圣者之路 · CYBER PILGRIMAGE — built bundle */\n(function(){\n'use strict';\n" + js + "\n})();\n"
html = shell.replace("<!--@@GAME_JS@@-->", "<script>\n" + bundle + "</script>")
(ROOT / "index.html").write_text(html, encoding="utf-8")
(ROOT / "src" / "bundle.js").write_text(bundle, encoding="utf-8")
print(f"built index.html: {len(html):,} bytes")
