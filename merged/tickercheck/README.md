This section now publishes in [Market Shadows](https://coolcode.ca/marketshadows/tickercheck/). Paths in this guide are relative to `merged/tickercheck/`. Follow the [parent build and publishing steps](../../README.md) for the complete site.

# Ticker Check

By Jeffrey Dyer

[Compare ticker symbols and share classes](https://coolcode.ca/marketshadows/tickercheck/)

<!-- coolcode:guide -->
Compare the Canadian and US records for RY. They have different composite identifiers and the same share class. Try IBM to see a Canadian depositary receipt and a US common share. BCE shows two companies sharing a ticker. Select another pair or request a new symbol using OpenFIGI exchange and currency filters.
<!-- /coolcode:guide -->

## Evidence and scope

The December 19, 2026 [OpenFIGI v3](https://www.openfigi.com/api/documentation) examples use exact TICKER mappings with the exchange and optional currency filters in scripts/examples.py. They show selected Canadian and US composites, Toronto venue records, and the London BCE result. The mapping response does not report the traded currency, so only explicit query filters are labelled. Each identifier links to its source record. Compare instrument, composite and share-class FIGIs separately. A missing identifier is unknown. Unlisted equities are excluded by the provider's default. Identifiers are public under [OpenFIGI terms](https://www.openfigi.com/docs/terms-of-service). Verify current records independently. No price or investment recommendation is supplied.

## Compare with A

The listing selected as A anchors the comparison. The rows below the identifiers show every other returned listing, grouped by whether the reported share-class FIGI matches A, differs or is missing on either side. Counts cover only the displayed data source, including any limits on a live response. Search those records by issuer, ticker, exchange, security type or FIGI. This local filter never makes a request. Choosing a row sets B and returns focus to the comparison. Changing A or loading another result resets the filters.

## Lookup and privacy

The site opens with local examples. Live lookup sends the entered public ticker and optional exchange and currency to the CoolCode reference Worker at /figi and then to OpenFIGI. No shares held, account data or files are requested. The comparison runs in the browser with no local storage. Permalinks contain a preset ticker only. An error preserves the prior labelled result. A valid empty lookup clears it. Truncated responses are flagged. Keys stay in the Worker. The optional OPENFIGI_API_KEY increases rate limits. GitHub Pages does not need a credential.

## Expand or customize

Choose another ticker, exchange and three-letter currency in the form. To add a permanent example, edit TICKERS and MARKETS in scripts/examples.py. From the project root, run `python3 scripts/examples.py` to perform a small unkeyed read. Review the dated module and its source identifiers before selecting it in web/config.mjs. Retain prior dated editions. Change presets there, setting ticker, label and preferred comparison codes that occur in the selected results. That file also configures the timeout and deployed Worker URL. New captures should not silently repoint older evidence or change test expectations.

## Build and publish

Use Python 3.12 and Node 24. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Serve dist/ locally with `python3 -m http.server 8000 --directory dist`. Install the browser test dependencies with `python3 -m pip install -r tests/browser-requirements.txt` and `python3 -m playwright install chromium`. Run `python3 tests/browser_smoke.py`. A tested main push publishes through GitHub Pages. Run Browser tool in Actions to redeploy without recollecting examples. No scheduled job is needed.
