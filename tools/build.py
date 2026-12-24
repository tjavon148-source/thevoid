#!/usr/bin/env python3
"""Stamps src/pages/*.html with the shared head, header and footer and writes the site into ./site.
Run: python3 tools/build.py   (then commit ./site). Cloudflare serves ./site as-is, no build step there."""
import re, shutil, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
src, out = root / "src", root / "site"
BASE = "https://gethevoid.com"
# Always UTF-8 with plain line endings, so the build gives the same files on Windows, Mac and Linux.
read = lambda p: p.read_text(encoding="utf-8")
write = lambda p, text: p.write_bytes(text.encode("utf-8"))
if out.exists(): shutil.rmtree(out)
shutil.copytree(root / "public", out)
header, footer, cinema = (read(src / "partials" / n) for n in ("header.html", "footer.html", "cinema.html"))
BUY = '<a class="btn primary js-buy" href="/journal/#get">Get Journal &middot; $15</a>'
PREVIEW = '<span class="state">Terminal is in preview</span>'   # nothing to buy on the Terminal page
sitemap = []
for f in sorted((src / "pages").glob("*.html")):
    raw = read(f)
    meta = dict(re.findall(r"<!--\s*(\w+):\s*(.*?)\s*-->", raw.split("-->\n\n", 1)[0] + "-->"))
    body = re.sub(r"^(<!--.*?-->\s*)+", "", raw, flags=re.S)
    name, path = f.stem, meta.get("path", "/")
    h = header.replace("{{buy}}", PREVIEW if meta.get("nav") == "terminal" else BUY)
    for k in ("journal", "terminal", "demo", "setup", "changelog"):
        h = h.replace("{{cur:%s}}" % k, 'aria-current="page"' if meta.get("nav") == k else "")
    canon = BASE + path
    head = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{meta["title"]}</title>
<meta name="description" content="{meta["desc"]}">
<link rel="canonical" href="{canon}">
<meta name="theme-color" content="#08090b">
<meta property="og:type" content="website"><meta property="og:site_name" content="The Void">
<meta property="og:title" content="{meta["title"]}"><meta property="og:description" content="{meta["desc"]}">
<meta property="og:url" content="{canon}"><meta property="og:image" content="{BASE}/og.png">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{BASE}/og.png">
{'<meta name="robots" content="noindex">' if meta.get("noindex") else ''}
<link rel="icon" href="/mark.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/icon-512.png">
<link rel="preload" href="/fonts/instrument-sans-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/instrument-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">
<script>document.documentElement.classList.add("js")</script>
{meta.get("head","")}
</head>
<body>
'''
    body = body.replace("{{header}}", h).replace("{{footer}}", footer).replace("{{cinema}}", cinema)
    page = head + body + "\n</body>\n</html>\n"
    dest = out / ("index.html" if path == "/" else path.strip("/") if path.endswith(".html") else path.strip("/") + "/index.html")
    dest.parent.mkdir(parents=True, exist_ok=True); write(dest, page)
    if not meta.get("noindex"): sitemap.append(canon)
write(out / "sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{u}</loc></url>\n" for u in sitemap) + "</urlset>\n")
write(out / "robots.txt", f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n")
print("built", len(sitemap), "pages into", out)
