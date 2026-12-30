"""Check the published section using its own builder and packaged assets."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SECTION = ROOT / "merged/tickercheck"


class SectionTests(unittest.TestCase):
    def test_section_navigation_and_analytics(self):
        with tempfile.TemporaryDirectory() as temp:
            site = Path(temp)
            for name in ("scripts", "web"):
                shutil.copytree(SECTION / name, site / name)
            for name in ("tool.json", "README.md"):
                shutil.copyfile(SECTION / name, site / name)
            subprocess.run([sys.executable, "scripts/build.py"], cwd=site, check=True)
            dist = site / "dist"
            page = (dist / "index.html").read_text()
            self.assertIn('rel="canonical" href="https://coolcode.ca/marketshadows/tickercheck/"', page)
            self.assertIn('id="parent-tool" href="/marketshadows/"', page)
            self.assertIn('data-tool-id="tickercheck"', page)
            self.assertEqual(page.count("/assets/tool-metrics.js"), 1)
            self.assertIn("github.com/jsdyer/marketshadows/tree/main/merged/tickercheck", page)
            for asset in (SECTION / "web").rglob("*"):
                if asset.is_file() and asset.name != "index.html":
                    copy = dist / asset.relative_to(SECTION / "web")
                    self.assertEqual(copy.read_bytes(), asset.read_bytes(), asset.name)

    def test_featured_ticker_has_two_distinct_issuers(self):
        text = (SECTION / "web/example-2026-12-19.mjs").read_text()
        sample = json.loads(text.split("=", 1)[1].strip().rstrip(";"))
        records = {r["exchCode"]: r["name"] for r in sample["results"] if r["ticker"] == "BCE"}
        self.assertEqual(records["CN"], "BCE INC")
        self.assertEqual(records["LN"], "BEACON ENERGY PLC")
