# Market Shadows

[Robintrack Replay](https://coolcode.ca/marketshadows/robintrack/) compares historical counts of Robinhood users holding each symbol. Try the cruise lines crossing Amazon in March 2020, or compare any of the archived symbols. The Canadian short-sale reader below remains a separate local tool.

[Open Market Shadows on CoolCode.ca](https://coolcode.ca/marketshadows/) to explore Canadian short sale trading summaries and consolidated short position reports. On the [ciro.ca](https://www.ciro.ca/) home page, choose Markets → Reports, Statistics and Other Information → Short Sale Trading Statistics and Reports. Download the Summary CSV, Corrections CSV or Consolidated Short Position workbook for the dates you want. Choose the original files or paste column headings and rows from a report, with its reporting end date. Pasted CSV and spreadsheet selections stay in the tab and use the same parser as the file import.

<!-- coolcode:guide -->
Open a CIRO corrections CSV to see the signed change in shares for the original trade period. In Robintrack Replay, watch Norwegian Cruise Line climb from 1,004 to 119,633 holders in 35 days. These are historical user counts.
Open Ticker Check to see how BCE can refer to two different companies. Select RY to compare Royal Bank listings in Canada and the US.
<!-- /coolcode:guide -->

## Canadian short-sale reports

Choose or drop a file, or expand **Paste rows from a report**. The reader opens the results directly. Search by symbol and press Enter on a single trading or position match to see its dated values. **Back to results** returns to that security. On phones each value has a label, including the signed correction for its original trade period. **Reports & filters** holds file selection, report type, market or trade period and sorting. The active filters stay visible when closed. **Reset** keeps your files.


Market Shadows recognizes the standard English CIRO summary CSV and position XLS files, and XLSX exports of the same tables. It opens up to 24 files (12 MiB each), including reports from several dates. For files, the report date comes from the filename when available, and the files panel lets you enter the end date manually. Duplicate files are detected by SHA-256. Only files and values you supply are represented.

Search by security symbol or company name, filter by listing market, and select a row to compare dates. Short sale trading includes volume and the reported share of trading volume. Consolidated positions show reported shares short at a date and the net change in the source. Comparisons match symbol and listing market. Check issuer identities and corporate actions in the original records. A blank observation means the corresponding value or unambiguous record was unavailable. Exports retain the report filename and date. Trading corrections have a dedicated view. Each signed share adjustment belongs to the original trade period on its row. The filename dates identify the period of submission. Search by symbol, filter by trade period, and export both periods. A recognized header with no entries opens as an empty report. [CIRO report downloads](https://www.ciro.ca/markets/reports-statistics-and-other-information/short-sale-trading-statistics-and-reports)

Inputs are read locally in a browser worker and stay in tab memory. No CIRO data is bundled, harvested, or served by this repo. Users can export the current analysis locally. The workbook parser uses a same-origin copy of SheetJS Community Edition under Apache 2.0. CoolCode counts page opens by tool ID. Uploaded file contents and names stay in the browser.

## Robintrack Replay

The ship illustration opens the historical archive without loading a CIRO file. The home preview compares Norwegian and Amazon for March 25, 2020 from `web/robintrack/starter.json`. Keep the displayed counts in sync with the replay fallback and its tests when changing the featured date. Saved comparisons name the selected pair, show their counts and provide a copy link beside the date controls. The evidence table also lists the selected day’s values in a line that wraps on small screens.

[Watch the cruise lines](https://coolcode.ca/marketshadows/robintrack/) or [compare Norwegian and Amazon on March 24](https://coolcode.ca/marketshadows/robintrack/?symbols=NCLH,AMZN&from=2020-02-19&to=2020-03-25&date=2020-03-24). Click Replay or move the date slider. Each bar shows the last observation for one UTC date. The line chart uses the same values. Selecting a bar label opens its dated row. A CSV download includes the whole selected date range. Copy link keeps the selected symbols, range and day. Changing filters or moving the slider does not record another page open.

The public archive covers 8,614 symbols and 835 calendar dates from May 2, 2018 to August 13, 2020. The 5,902,933 available observations include weekends. Some series start later or end earlier. Seventeen symbols come from a March snapshot and end by March 25, 2020. The application uses Robintrack’s UTC timestamps and aggregate `users_holding` field. A missing observation stays blank. A zero counts as a reported observation. Changes use the exact endpoints and require both counts. A peak uses the earliest day with that maximum in the window. Ranks apply only to the selected tickers. Tickers can be reassigned. Users can hold more than one symbol. These counts reveal neither the size of an investment nor a return.

See [ROBINTRACK.md](ROBINTRACK.md) for the original exports, archival credits, import command, data checks and edition update procedure. This is a fixed historical archive with no scheduled updates. Search runs locally. The page fetches the compact index, then only the groups of historical series that a comparison needs. The six-series `web/robintrack/starter.json` keeps the opening replay available if the larger archive is unreachable. Each UTC day in the starter must agree with the indexed series. Edit the starter only with verified UTC observations and run the full tests after any data change.

Set the display labels, presets, comparison limit and opening dates in `web/robintrack/config.mjs`. To add a preset, append an object with a short `title`, uppercase `symbols`, and ISO dates `from` and `to` within the index. Test its observation coverage and generated URL. Adjust the opening copy and dated tests together if the featured example changes. The URL takes `symbols` separated by commas, an inclusive `from` and `to`, plus an optional `date`. Sources and daily exports remain linked beside the table.

## Build and test

```sh
python3 scripts/build.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 -m http.server 8000 --directory dist
```

Open `http://localhost:8000/`. The build downloads the versioned, hash-pinned SheetJS 0.20.3 full browser script and its licence from the official project CDN. An offline build accepts these exact files with `python3 scripts/build.py --vendor-dir /path/to/asset-copies`. GitHub Pages serves `dist/` using relative URLs. Keep the two replay asset links unversioned in `web/robintrack/index.html`. The build appends the first 16 hex characters of each file’s SHA-256 digest to its URL in `dist/` so cache versions follow the files and the catalogue monitor can check the module path.

Changes between reports ranks matching securities by absolute movement, increase or decrease for a chosen pair of dated reports. The workspace keeps trading and position measures separate and shows percentage-point movements for share-of-trading measures. It excludes absent, ambiguous and unchanged observations. The visible list caps at 15 and the ranked CSV includes every filtered movement with both source filenames and dates.


With the server running, open `http://localhost:8000/robintrack/`. Run `CHROMIUM_PATH=/path/to/chrome python3 tests/browser_smoke.py http://localhost:8000/` with Playwright installed. It exercises the CIRO import, nested route, date navigation, missing data, export, shareable comparison and compact replay fallback. After tests pass, push to `main` to run the Pages build (or manually dispatch the Pages workflow). Check both public URLs and a saved comparison after publication.

## Ticker Check

Try [BCE in Canada and London](https://coolcode.ca/marketshadows/tickercheck/#example=BCE). Check the exchange, issuer and share-class identifiers before comparing a pair of symbols. The saved example describes records returned on the displayed date. It does not establish which company used a symbol in an older CIRO or Robintrack report.

CIRO report details can open a saved example in a separate tab for a matching symbol. Only the example ID travels in the link. No report is transmitted. Ticker Check sends the entered ticker, exchange and currency to OpenFIGI through CoolCode only when you request a live lookup.

Edit presets and the dated sample reference in `merged/tickercheck/web/config.mjs`. Follow the [section guide](merged/tickercheck/README.md) for collecting additional examples and retaining previous editions. Keep the public ticker list in `web/app.mjs` limited to the saved examples. Check the BCE comparison and the starter links from reports after any change.

Run `python3 scripts/build.py` from the repository root to build the parent and the section together. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 tests/browser_smoke.py` from `merged/tickercheck/` with Playwright and Chromium installed after building. Push to main to publish. Check the parent and `/marketshadows/tickercheck/` after deployment. CoolCode redirects the original `/tickercheck/` paths, including nested files. Keep the `tickercheck` counter ID so visits appear under Market Shadows with their own section totals.
