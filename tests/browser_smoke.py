"""Verify the local CIRO importer and the nested public holder-count replay."""
import csv
from hashlib import sha256
import os
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

header = "Reporting Period when trade occurred, Security, Change in Short Volume Traded  (+/-)\r\n"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 390, "height": 850})
    page.goto(sys.argv[1])
    expect(page.locator("#ticker-example")).to_have_attribute("href", "./tickercheck/#example=BCE")
    for width in (320, 390, 1240):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.locator("h1").bounding_box()["height"] < 54
        assert page.locator("#pick").bounding_box()["y"] < 295
        assert page.locator(".replay-answer").bounding_box()["y"] < 580
        expect(page.locator(".replay-answer")).to_contain_text("119,633")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.set_viewport_size({"width": 390, "height": 844})
    def upload(name, text):
        page.locator("#file").set_input_files({"name": name, "mimeType": "text/csv", "buffer": text.encode()})
    upload("20261101-20261115_ShortSaleTradingCorrectionsReport.csv",
           header + "1-15 November 2026,SAMPLE,+300\r\n16-30 April 2025,SAMPLE,-100\r\n")
    expect(page.locator("#results-status")).to_have_text("2 of 2 rows")
    for width in (390, 320):
        page.set_viewport_size({"width": width, "height": 844})
        box = page.locator("#rows .num").first.bounding_box()
        assert box["x"] + box["width"] <= width and 0 < box["y"] < 580
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#options summary").click()
    page.locator("#exchange").select_option("16-30 April 2025")
    page.locator("#options summary").click()
    expect(page.locator("#active-filters")).to_contain_text("16-30 April 2025")
    expect(page.locator("#rows")).to_contain_text("-100")
    expect(page.locator("#movers-title")).to_be_hidden()
    with page.expect_download() as result:
        page.locator("#export").click()
    with Path(result.value.path()).open(encoding="utf-8-sig", newline="") as source:
        assert list(csv.reader(source))[1][1:] == ["2026-11-01", "2026-11-15", "16-30 April 2025", "SAMPLE", "-100"]
    upload("20261001-20261015_ShortSaleTradingCorrectionsReport.csv", header)
    expect(page.locator("#empty")).to_contain_text("no corrections")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator(".paste-panel summary").click()
    page.locator("#paste-date").fill("2026-10-15")
    page.locator("#paste-table").fill("Security Issue Name,Security Symbol,Exchange Code,No.Shares,Net Change\nHarbour,SYN.A,TSX,54000,-5000\nSecond,SYN.B,TSX,100,10")
    page.locator("#paste-open").click()
    expect(page.locator("#results-status")).to_have_text("2 of 2 rows")
    page.locator("#search").fill("SYN.A")
    page.locator("#search").press("Enter")
    expect(page.locator("#compare-symbol")).to_have_text("SYN.A · TSX")
    expect(page.locator("#chart")).to_contain_text("54,000")
    # Unrecognised rows must never pass pasted values to the ticker tool.
    expect(page.locator("#check-listing")).to_have_attribute("href", "./tickercheck/")
    expect(page.locator("#ticker-example")).to_have_attribute("target", "_blank")
    expect(page.locator("#compare-title")).to_be_focused()
    page.locator("#back-results").click()
    expect(page.locator("#rows .symbol").first).to_be_focused()
    page.locator("#reset").click()
    expect(page.locator("#results-status")).to_have_text("2 of 2 rows")
    page.locator("#clear").click()
    expect(page.locator("#ticker-example")).to_have_attribute("target", "_self")
    page.locator("#ticker-example").click()
    expect(page.locator("#company")).to_contain_text("BEACON ENERGY")
    expect(page.locator("#conclusion")).to_contain_text("Different share classes")
    page.goto(sys.argv[1])
    expect(page.locator("#workspace")).to_be_hidden()
    page.locator(".replay-entry").click()
    for filename, selector, attr in [
        ("replay.mjs", 'script[type="module"][src*="replay.mjs"]', "src"),
        ("replay.css", 'link[rel="stylesheet"][href*="replay.css"]', "href"),
    ]:
        asset = Path(__file__).resolve().parents[1] / "web" / "robintrack" / filename
        version = sha256(asset.read_bytes()).hexdigest()[:16]
        expect(page.locator(selector)).to_have_attribute(attr, f"./{filename}?v={version}")
    expect(page.locator("#day")).to_have_text("Mar 25, 2020")
    expect(page.locator("#bars")).to_contain_text("153,397")
    expect(page.locator("#coverage")).to_contain_text("8,614")
    page.locator("#milestones button").first.click()
    expect(page.locator("#day")).to_have_text("Mar 20, 2020")
    expect(page.locator("#moment")).to_contain_text("1,994")
    page.locator("#prev").click()
    expect(page.locator("#day")).to_have_text("Mar 19, 2020")
    page.locator("#scrub").press("End")
    expect(page.locator("#day")).to_have_text("Mar 25, 2020")
    page.locator("#play").click()
    expect(page.locator("#play")).to_contain_text("Pause")
    page.locator("#play").click()
    page.locator("#symbols").fill("AMZN, NCLH, ZM")
    page.locator("#apply").click()
    expect(page.locator("#bars li")).to_have_count(3)
    with page.expect_download() as result:
        page.locator("#csv").click()
    with Path(result.value.path()).open(encoding="utf-8", newline="") as source:
        data = list(csv.reader(source))
        assert len(data) == 37 and data[1] == ["2020-02-19", "106670", "1004", "20545"]
    page.locator("#row-link").click()
    expect(page.locator("#rows [aria-current]")).to_contain_text("119,633")
    page.locator("#symbols").fill("PKD~, JCP")
    page.locator("#full").click()
    page.locator("#apply").click()
    expect(page.locator("#day")).to_have_text("Aug 13, 2020")
    expect(page.locator("#bars li")).to_have_count(2)
    expect(page.locator("#bars .missing")).to_contain_text("JCP")
    expect(page.locator("#rows tr")).to_have_count(835)
    page.locator("#prev").click()
    page.reload()
    expect(page.locator("#day")).to_have_text("Aug 12, 2020")
    expect(page.locator("#symbols")).to_have_value("PKD~, JCP")
    page.locator("#symbols").fill("UNKNOWNTESTTICKER")
    page.locator("#apply").click()
    expect(page.locator("#errors")).to_contain_text("No archived ticker")
    expect(page.locator("#bars li")).to_have_count(2)
    page.locator("#presets button").filter(has_text="Tesla vs. Ford").click()
    expect(page.locator("#bars")).to_contain_text("911,470")
    for width in [320, 390, 1240]:
        page.set_viewport_size({"width":width,"height":844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(sys.argv[1].rstrip("/") + "/robintrack/?symbols=NCLH,AMZN&from=2020-02-19&to=2020-03-25&date=2020-03-25")
    expect(page.locator("#headline")).to_have_text("Norwegian vs. Amazon")
    expect(page.locator("#moment")).to_contain_text("8,472")
    for width in (320, 390, 1240):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.locator("#bars strong").first.bounding_box()["y"] < 500
        assert page.locator("#share").bounding_box()["y"] < 400
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#row-link").click()
    expect(page.locator("#selected-day")).to_contain_text("NCLH 119,633")
    page.route("**/robintrack/data/index.json", lambda route: route.abort())
    page.goto(sys.argv[1].rstrip("/") + "/robintrack/")
    expect(page.locator("#notice")).to_contain_text("Six historical tickers")
    expect(page.locator("#bars")).to_contain_text("119,633")
    browser.close()
