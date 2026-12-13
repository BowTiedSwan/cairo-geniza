"""Rebuild the static social preview: uv run --with playwright --with pillow python scripts/build_share_card.py"""
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

with sync_playwright() as pw:
    chrome = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    browser = pw.chromium.launch(executable_path=str(chrome) if chrome.is_file() else None)
    page = browser.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=2)
    page.goto((ROOT / "scripts/share-card.html").as_uri())
    page.evaluate("document.fonts.ready")
    page.evaluate("Promise.all(Array.from(document.images, image => image.decode()))")
    artwork = Image.open(BytesIO(page.screenshot())).convert("RGB")
    browser.close()

artwork.resize((1200, 630), Image.Resampling.LANCZOS).save(
    ROOT / "assets/geniza-atlas.jpg", quality=91, optimize=True, subsampling=0
)
