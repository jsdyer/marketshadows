"""Verify the local CIRO importer and the nested public holder-count replay."""
import csv
import os
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

header = "Reporting Period when trade occurred, Security, Change in Short Volume Traded  (+/-)\r\n"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 390, "height": 850})
    page.goto(sys.argv[1])
    def upload(name, text):
        page.locator("#file").set_input_files({"name": name, "mimeType": "text/csv", "buffer": text.encode()})
    upload("20261101-20261115_ShortSaleTradingCorrectionsReport.csv",
           header + "1-15 November 2026,SAMPLE,+300\r\n16-30 April 2025,SAMPLE,-100\r\n")
    expect(page.locator("#results-status")).to_have_text("2 of 2 rows")
    page.locator("#exchange").select_option("16-30 April 2025")
    expect(page.locator("#rows")).to_contain_text("-100")
    expect(page.locator("#movers-title")).to_be_hidden()
    with page.expect_download() as result:
        page.locator("#export").click()
    with Path(result.value.path()).open(encoding="utf-8-sig", newline="") as source:
        assert list(csv.reader(source))[1][1:] == ["2026-11-01", "2026-11-15", "16-30 April 2025", "SAMPLE", "-100"]
    upload("20261001-20261015_ShortSaleTradingCorrectionsReport.csv", header)
    expect(page.locator("#empty")).to_contain_text("no corrections")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator(".replay-entry").click()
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
    page.route("**/robintrack/data/index.json", lambda route: route.abort())
    page.goto(sys.argv[1].rstrip("/") + "/robintrack/")
    expect(page.locator("#notice")).to_contain_text("Six historical tickers")
    expect(page.locator("#bars")).to_contain_text("119,633")
    browser.close()
