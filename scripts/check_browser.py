#!/usr/bin/env python3
"""Interaction smoke checks. Run with the atlas server open and Playwright installed."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--url",default="http://127.0.0.1:8126/")
    args.add_argument("--screenshots",type=Path)
    args=args.parse_args()
    if args.screenshots: args.screenshots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        chrome=Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        browser=pw.chromium.launch(executable_path=str(chrome) if chrome.is_file() else None)
        p=browser.new_page(viewport={"width":1440,"height":960})
        errors=[]
        p.on("pageerror",lambda e: errors.append(str(e)))
        p.goto(args.url)
        expect(p.locator(".geniza-map__marker")).to_have_count(9)
        expect(p.locator(".record-line")).to_have_count(4)
        # All pilot markers must be in the actual visible frame.
        assert p.locator(".geniza-map__canvas").evaluate("""svg=>{
          const box=svg.getBoundingClientRect();return [...svg.querySelectorAll('.geniza-map__marker')].every(m=>{
            const r=m.getBoundingClientRect();return r.left>=box.left&&r.right<=box.right&&r.top>=box.top&&r.bottom<=box.bottom});
        }""")
        if args.screenshots:p.screenshot(path=args.screenshots/"atlas-desktop.png",full_page=True)
        p.get_by_role("button",name="Timeline",exact=True).click()
        expect(p.locator(".context-event")).to_contain_text("1099")
        p.locator(".context-event").click()
        expect(p.locator("#reader-panel")).to_contain_text("Gesta Francorum")
        p.get_by_role("button",name="Read the text").click()
        expect(p.locator(".parallel-group")).to_have_count(20)
        p.get_by_label("Reading columns").select_option("he")
        expect(p.locator("#passages [lang=he][dir=rtl]")).to_have_count(20)
        p.goto(args.url+"#atlas?chapter=03")
        expect(p.locator(".record-line")).to_have_count(2)
        p.locator(".geniza-map__marker").first.focus()
        p.keyboard.press("Enter")
        expect(p.locator(".geniza-map__choice .geniza-map__record")).to_have_count(2)
        p.locator(".geniza-map__record").first.click()
        p.get_by_role("button",name="Manuscript images").click()
        expect(p.locator(".facsimile-image")).to_be_visible()
        assert p.locator(".facsimile-image").evaluate("img=>img.naturalWidth>100")
        p.goto(args.url+"#entities/people/Ab%C5%AB%20Zikr%C4%AB%20Kohen")
        expect(p.get_by_text("2 records in the opening chapters.")).to_be_visible()
        p.goto(args.url+"#holdings?set=cambridge&q=T-S%2020.113")
        expect(p.locator(".directory-item a").first).to_have_attribute("href","https://cudl.lib.cam.ac.uk/view/MS-TS-00020-00113",timeout=12000)
        p.goto(args.url+"#holdings?set=oxford&q=Georg")
        expect(p.locator('a[href*="raw.githubusercontent.com/bodleian"]').first).to_be_visible()
        p.goto(args.url+"#authorities?set=people&q=Maimonides")
        expect(p.locator('a[href*="geniza.princeton.edu/people/"]').first).to_be_visible()
        p.goto(args.url+"#catalogue?q=5221")
        expect(p.locator('a[href*="/documents/5221/"]').first).to_be_visible(timeout=20000)
        p.locator(".desk-row").first.locator("summary").click()
        expect(p.locator('.desk-evidence a[href*="PGPID5221_"][href$=".txt"]').first).to_be_visible()
        p.get_by_role("button",name="Reset",exact=True).click()
        p.locator("select[name=available]").select_option("local")
        expect(p.locator(".desk-row")).to_have_count(4)
        p.goto(args.url+"#archive-map")
        expect(p.locator(".archive-map__metrics")).to_contain_text("5,909",timeout=20000)
        expect(p.locator(".geniza-map__marker")).not_to_have_count(0)
        p.get_by_label("Writing date from year CE").fill("2500")
        p.get_by_label("Writing date from year CE").press("Tab")
        expect(p.locator(".geniza-map__marker")).to_have_count(0)
        for width in [390,320]:
            p.set_viewport_size({"width":width,"height":844})
            p.goto(args.url+"#atlas")
            expect(p.locator(".geniza-map__marker")).to_have_count(9)
            assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),f"horizontal overflow: {width}"
            if args.screenshots and width==390:p.screenshot(path=args.screenshots/"atlas-mobile.png",full_page=True)
        p.goto(args.url+"#read/david-to-moses")
        p.get_by_label("Reading columns").select_option("all")
        expect(p.locator(".parallel-group")).to_have_count(12)
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),"mobile parallel reader overflow"
        assert p.request.get(args.url+".research-cache/facsimiles/inventory.json").status==404
        assert not errors,errors
        browser.close()
    print("Passed: atlas geometry/filters, timeline evidence, parallel texts, local facsimile, shared person, both holding indexes, authorities, catalogue link, broader map, mobile layout and cache isolation.")


if __name__=="__main__":
    main()
