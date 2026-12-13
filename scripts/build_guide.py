#!/usr/bin/env python3
"""Render the research guide's limited Markdown vocabulary to a standalone HTML article."""
from html import escape
from pathlib import Path
import re
from urllib.parse import urlparse

ROOT=Path(__file__).resolve().parents[1]
REPORT=ROOT/"reports"/"Cairo Geniza archive guide.md"
OUTPUT=ROOT/"reports"/"guide.html"
TOKEN=re.compile(r"(\[[^\]\n]+\]\((?:https?://|\.\./)[^\s()]+(?:\([^\s()]*\)[^\s()]*)*\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)")


def inline(text):
    out=[]
    for token in TOKEN.split(text):
        if token.startswith("[") and "](" in token and token.endswith(")"):
            label,url=token[1:-1].split("](",1)
            if urlparse(url).scheme in {"http","https"} or url.startswith("../"):
                out.append(f'<a href="{escape(url,quote=True)}">{escape(label)}</a>')
                continue
        if token.startswith("**") and token.endswith("**"):out.append("<strong>"+escape(token[2:-2])+"</strong>")
        elif token.startswith("*") and token.endswith("*"):out.append("<em>"+escape(token[1:-1])+"</em>")
        elif token.startswith("`") and token.endswith("`"):out.append("<code>"+escape(token[1:-1])+"</code>")
        else:out.append(escape(token))
    return "".join(out)


if __name__=="__main__":
    blocks=REPORT.read_text().strip().split("\n\n")
    title=blocks.pop(0).lstrip("# ")
    contents=[]
    parts=[]
    for b in blocks:
        if b.startswith("## "):
            name=b[3:]
            section=f"s{len(contents)+1}"
            contents.append(f'<a href="#{section}">{escape(name)}</a>')
            parts.append(f'<h2 id="{section}">{escape(name)}</h2>')
        else:parts.append(f'<p>{inline(b)}</p>')
    html=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cairo Geniza archive guide · The Geniza Atlas</title><link rel="icon" href="../assets/mark.svg"><link rel="stylesheet" href="../style.css"><style>
    article{{max-width:780px;margin:36px auto 80px}}article h1{{font-size:clamp(42px,5vw,68px)}}article h2{{font-size:32px;line-height:1.15;letter-spacing:-.05em;margin:40px 0 16px}}article p{{font:18px/1.65 var(--body);margin:14px 0;overflow-wrap:anywhere}}article a{{color:var(--red)}}.contents{{display:grid;gap:6px;border-block:1px solid var(--faint);padding:16px 0;margin:20px 0;font:14px/1.5 var(--sans)}}
    </style></head><body><header class="masthead"><div class="shell mast-inner"><a class="wordmark" href="../index.html#sources"><img src="../assets/mark.svg" alt=""> Geniza Atlas</a></div></header><main class="shell"><article><span class="eyebrow">Sources / Research guide</span><h1>{escape(title)}</h1><nav aria-label="In this guide" class="contents">{"".join(contents)}</nav>{"".join(parts)}<a href="../index.html#sources">← Back to the source directory</a></article></main></body></html>'''
    links=''.join(f'<link rel="stylesheet" href="../{name}.css">' for name in ('atlas','interiors'))
    social = f'''
<meta property="og:type" content="article">
<meta property="og:site_name" content="The Geniza Atlas">
<meta property="og:url" content="https://cairo-geniza.vercel.app/reports/guide.html">
<meta property="og:title" content="{escape(title)} · The Geniza Atlas">
<meta property="og:description" content="Where to find Cairo Geniza manuscripts, compare scholarly editions and trace the evidence behind the atlas.">
<meta property="og:image" content="https://cairo-geniza.vercel.app/assets/geniza-atlas.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Geniza Atlas — an illustrated map of Alexandria, Fustat and Jerusalem with a sailing ship in the Mediterranean.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://cairo-geniza.vercel.app/assets/geniza-atlas.jpg">
'''
    OUTPUT.write_text(html.replace('</head>',links+social+'</head>'),encoding="utf-8")
