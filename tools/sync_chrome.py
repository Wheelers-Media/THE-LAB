"""Stamp the shared header, footer and search overlay into every page.

Source of truth: src/components/site-header.html, site-footer.html, site-search.html
Run from the repo root:  python tools/sync_chrome.py
Safe to re-run: it replaces whatever sits between <body> and <main>, the <footer>, and the search overlay.
Conditional blocks in the header use <!--if:store--> ... <!--/if:store--> and <!--if:price--> ... <!--/if:price-->.
"""
import glob
import hashlib
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = os.path.join(ROOT, "src", "pages")
COMP = os.path.join(ROOT, "src", "components")
CHROME_JS = '<script src="/assets/js/chrome.js"></script>'
REVEAL_JS = '<script src="/assets/js/reveal.js" defer></script>'
DRAWERS_JS = '<script src="/assets/js/drawers.js" defer></script>'
TAILWIND_LINK = '<link rel="stylesheet" href="/assets/css/tailwind.css">'
FONTS = "https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700;800&family=Barlow+Condensed:wght@700;800&display=swap"


def read(path):
    with open(path, encoding="utf8", newline="") as f:
        return f.read().replace("\r\n", "\n")


ASSET_REF = re.compile(r'((?:href|src)=")(/assets/(?:css|js)/[^"?#]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")')
_versions = {}


def asset_version(web_path):
    """Short content hash of a site CSS or JS file, so a changed file gets a new URL and browsers never pair new HTML with an old cached copy."""
    if web_path not in _versions:
        fs = os.path.join(ROOT, "src", web_path[1:])
        if os.path.exists(fs):
            with open(fs, "rb") as f:
                data = f.read().replace(b"\r\n", b"\n")
            _versions[web_path] = hashlib.sha1(data).hexdigest()[:8]
        else:
            _versions[web_path] = None
    return _versions[web_path]


def stamp_assets(s):
    def one(m):
        v = asset_version(m.group(2))
        return m.group(1) + m.group(2) + ("?v=" + v if v else "") + m.group(3)
    return ASSET_REF.sub(one, s)


def render(template, flags):
    def block(m):
        return m.group(2) if flags.get(m.group(1)) else ""
    template = re.sub(r"\A<!--.*?-->\n", "", template, count=1, flags=re.S)  # the file's own note is not page content
    out = re.sub(r"<!--if:(\w+)-->(.*?)<!--/if:\1-->\n?", block, template, flags=re.S)
    return out.strip("\n") + "\n"


def sync(path):
    rel = os.path.relpath(path, PAGES).replace("\\", "/")
    raw = open(path, encoding="utf8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")

    # asset versions are re-stamped at the end; strip them here so the exact-string checks below still match
    s = re.sub(r'(/assets/(?:css|js)/[^"?#]+\.(?:css|js))\?v=[0-9a-f]+', r"\1", s)

    # drop explanatory notes that earlier runs copied in from the component files
    s = re.sub(r"<!-- (?:Site (?:header|footer|search overlay)|Truck selector modal): single source of truth[^\n]*-->\n", "", s)

    # 0. head: prebuilt Tailwind (tools/tailwind) instead of the in-browser CDN compiler, and only the fonts the site uses.
    #    tailwind.css goes right after lab.css, the same place the CDN's generated styles used to land in the cascade.
    had_cdn = "cdn.tailwindcss.com" in s
    s = re.sub(r'[ \t]*<script src="https://cdn\.tailwindcss\.com"></script>\n', "", s)
    s = re.sub(r"[ \t]*<script>\s*tailwind\.config\s*=.*?</script>\n", "", s, flags=re.S)
    s = re.sub(r'https://fonts\.googleapis\.com/css2\?[^"]*', FONTS, s)
    if (had_cdn or TAILWIND_LINK in s) and TAILWIND_LINK not in s:
        s = re.sub(r'([ \t]*<link rel="stylesheet" href="/assets/css/lab\.css">\n)', lambda m: m.group(1) + "    " + TAILWIND_LINK + "\n", s, count=1)

    store = rel.startswith("store/")
    # The CAD/USD switch only shows where parts are sold. Boutique services and the shipping rates are CAD-only.
    cad_only = rel.startswith(("boutique", "shipping/", "contact/"))
    price = (store or rel.startswith(("diesel/", "gridiron/")) or "data-price-cad" in s or "data-price-from-cad" in s) and not cad_only
    flags = {"store": store, "price": price}
    header = render(read(os.path.join(COMP, "site-header.html")), flags)
    footer = render(read(os.path.join(COMP, "site-footer.html")), flags)
    search = render(read(os.path.join(COMP, "site-search.html")), flags)

    # 1. header region: everything between <body ...> and <main
    b = re.search(r"<body[^>]*>", s)
    m = s.find("<main")
    if not b or m < 0 or m < b.end():
        raise SystemExit("cannot find <body> and <main> in " + rel)
    s = s[:b.end()] + "\n\n" + header + "\n    " + s[m:]

    # 2. <main id="main"> so the skip link has a target
    s = re.sub(r"<main(?![^>]*\bid=)", '<main id="main"', s, count=1)

    # 3. footer
    # only the site footer: pages also use <footer> inside review quotes, so match on the site footer classes
    f = re.search(r'<footer\b[^>]*class="[^"]*\b(?:bg-void|site-footer)\b[^"]*"[^>]*>.*?</footer>', s, flags=re.S)
    if not f:
        raise SystemExit("no <footer> in " + rel)
    s = s[:f.start()] + footer.rstrip("\n") + s[f.end():]

    # 4. search overlay, ahead of global-search.js
    sj = s.find('<script src="/assets/js/global-search.js"')
    if sj < 0:
        raise SystemExit("no global-search.js include in " + rel)
    ov = s.find("<!-- GLOBAL SEARCH OVERLAY -->")
    if ov < 0:
        ov = s.find('<div id="global-search-overlay"')
    gs = s.rfind("<!-- GLOBAL SEARCH -->", 0, sj)
    end = gs if gs > ov >= 0 else sj
    if ov >= 0 and ov < end:
        s = s[:ov] + search + "\n" + s[end:]
    else:
        s = s[:sj] + search + "\n" + s[sj:]

    # 5. truck selector modal (store pages only): replaces the old copy, or goes in before products.js on the product page
    if store:
        modal = render(read(os.path.join(COMP, "site-truck-modal.html")), dict(flags, tuning=(rel == "store/tuning/index.html")))
        start = s.find("<!-- Vehicle Selector Modal -->")
        vs = s.find('<script src="/assets/js/vehicle-selector.js"')
        if start >= 0 and vs > start:
            s = s[:start] + modal + "\n    " + s[vs:]
        else:
            pj = s.find('<script src="/assets/js/products.js"')
            if pj < 0:
                raise SystemExit("no products.js include in " + rel)
            s = s[:pj] + modal + '\n    <script src="/assets/js/vehicle-selector.js"></script>\n    ' + s[pj:]

    # 6. chrome.js in <head>, once; reveal.js (scroll reveals) deferred right after it
    if "/assets/js/chrome.js" not in s:
        s = s.replace("</head>", "    " + CHROME_JS + "\n</head>", 1)
    if "/assets/js/reveal.js" not in s:
        s = s.replace("</head>", "    " + REVEAL_JS + "\n</head>", 1)
    # 6b. drawers.js (tap to view on phones and iPads), deferred, ahead of reveal.js so reveals measure the closed page
    if "/assets/js/drawers.js" not in s:
        s = s.replace(REVEAL_JS, DRAWERS_JS + "\n    " + REVEAL_JS, 1)

    # 7. version every local stylesheet and script by content hash
    s = stamp_assets(s)

    open(path, "w", encoding="utf8", newline="").write(s.replace("\n", nl))
    return rel, flags


if __name__ == "__main__":
    for p in sorted(glob.glob(os.path.join(PAGES, "**", "index.html"), recursive=True)):
        rel, flags = sync(p)
        print("synced", rel, "store" if flags["store"] else "", "price" if flags["price"] else "")
