"""Regenerates the app icons from the SVG below (one-off dev tool; the PNGs are committed).
Needs:  pip install playwright pillow   and a Chrome/Chromium binary.   Usage:  python3 scripts/make_icons.py"""
import io, os, sys
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

def art(rounded):
    clip = '<clipPath id="r"><rect width="1024" height="1024" rx="228"/></clipPath>' if rounded else ""
    open_g = '<g clip-path="url(#r)">' if rounded else "<g>"
    stars = "".join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in
                    [(150, 170, 5), (260, 110, 4), (420, 150, 3), (610, 96, 4), (830, 150, 5), (900, 300, 3), (120, 380, 3), (930, 470, 4), (80, 560, 3), (340, 250, 3)])
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>{clip}
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3f86"/><stop offset=".6" stop-color="#101a3d"/><stop offset="1" stop-color="#070c1c"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy="1.04" r=".72"><stop offset="0" stop-color="#ffb15e" stop-opacity=".6"/><stop offset="1" stop-color="#ffb15e" stop-opacity="0"/></radialGradient>
    <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#7f9bff"/></linearGradient>
    <radialGradient id="orb" cx=".38" cy=".34" r=".85"><stop offset="0" stop-color="#fff6d6"/><stop offset="1" stop-color="#f0b042"/></radialGradient>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26"/></filter>
  </defs>
  {open_g}
    <rect width="1024" height="1024" fill="url(#bg)"/>
    <rect width="1024" height="1024" fill="url(#glow)"/>
    <g fill="#fff" opacity=".75">{stars}</g>
    <path d="M0 806 C170 742 300 800 470 768 S800 704 1024 776 V1024 H0Z" fill="#0c1534"/>
    <path d="M0 880 C200 826 360 884 540 852 S840 822 1024 868 V1024 H0Z" fill="#070d22"/>
    <circle cx="512" cy="492" r="300" fill="#0b1330" fill-opacity=".55"/>
    <circle cx="512" cy="492" r="300" fill="none" stroke="url(#ring)" stroke-width="40"/>
    <g stroke="#fff" stroke-width="16" stroke-linecap="round" opacity=".55"><path d="M512 218v34M512 732v34M238 492h34M752 492h34"/></g>
    <path d="M512 286V492L640 570" fill="none" stroke="#fff" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="512" cy="492" r="26" fill="#fff"/>
    <circle cx="724" cy="280" r="84" fill="#f2b84b" opacity=".55" filter="url(#soft)"/>
    <circle cx="724" cy="280" r="58" fill="url(#orb)"/>
  </g>
</svg>'''

def render(pw_page, svg, size):
    pw_page.set_viewport_size({"width": size, "height": size})
    pw_page.set_content(f'<html><body style="margin:0;background:transparent">{svg.replace(chr(10), "").replace("width=\"1024\" height=\"1024\"", f"width=\"{size}\" height=\"{size}\"")}</body></html>')
    return Image.open(io.BytesIO(pw_page.screenshot(omit_background=True, clip={"x": 0, "y": 0, "width": size, "height": size})))

os.makedirs(f"{ROOT}/public/icons", exist_ok=True); os.makedirs(f"{ROOT}/assets", exist_ok=True)
open(f"{ROOT}/public/icons/icon.svg", "w", encoding="utf-8").write(art(True))
square = art(False)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"]); page = b.new_page()
    for size, path in [(1024, "assets/icon-only.png"), (512, "public/icons/icon-512.png"), (512, "public/icons/icon-maskable-512.png"), (192, "public/icons/icon-192.png"), (180, "public/icons/icon-180.png")]:
        im = render(page, square, size).convert("RGB")      # opaque: the App Store rejects icons with an alpha channel
        im.save(f"{ROOT}/{path}", optimize=False)
        print(path, im.size, im.mode)
    b.close()
