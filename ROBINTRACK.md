# Robintrack Replay

[Open the replay](https://coolcode.ca/marketshadows/robintrack/). Pick the first milestone to compare Carnival and Amazon on March 20, 2020. On March 25 the other two cruise stocks in the opening comparison also had more Robinhood holders than Amazon.

## What the numbers measure

Casey Primozic’s [Robintrack project](https://github.com/Ameobea/robintrack) recorded aggregate counts from Robinhood. The [download page](https://robintrack.net/data-download) describes the public export, permission to reuse it and its UTC clock. See the [source of the download page](https://github.com/Ameobea/robintrack/blob/40a78108b03bb6a2beb0980a2ac73cf4ff39ff08/frontend/src/screens/DataDownload.js) if the original site is offline. Credit for collection belongs to Robintrack. The replay and daily conversion are by Jeffrey Dyer.

One observation counts Robinhood users reported holding that ticker at the last available timestamp on the UTC date. Observation times can differ between tickers. Weekends may show the same counts. Missing observations stay blank, including entire days without coverage. An observed zero is retained. A user can appear under multiple tickers. These counts cannot tell us the number of shares, money invested, prices, returns, purchases, motives or the number of distinct people across tickers. Symbols can change names or be reused. The series retain the original identifiers without stitching companies together.

## Editions

- The [August export mirror](https://github.com/GonzaloGarciaContreras/P1-Robintrack/tree/b1b3d4e7e0d2907af31ef9bda4c55b4056ffabe6/data/rawdata_robin_all/popularity_export) preserves 8,597 CSV files. Use only the raw popularity export from that revision. No price feeds, analytical notebooks or interpolated time series are imported.
- An earlier Robintrack export from March 26, 2020 contains 8,304 files. The [daily supplement](data/robintrack-march.json) keeps 17 symbols absent from the August files. It ends on March 25 because the March 26 collection is partial. A missing later value does not identify a delisting date. The 11 overlapping series checked against the earlier edition (including all six opening tickers, AAPL, ACB, F, OUT and TSLA) agreed on every daily value and gap through March 25. Only the later edition supplies those overlapping series.
- The combined edition has 5,902,933 observations across 8,614 symbols. The calendar runs from May 2, 2018 to August 13, 2020 inclusive. Each series can start later or end earlier. No scheduled collection is required.

## Rebuild and verify

Python 3.10 or newer can reproduce the output from the pinned ZIP and checked-in daily supplement. Run from the project root. Keep the 509 MiB download outside the website.

```sh
mkdir -p .cache
curl -fL https://codeload.github.com/GonzaloGarciaContreras/P1-Robintrack/zip/b1b3d4e7e0d2907af31ef9bda4c55b4056ffabe6 -o .cache/robintrack.zip
python3 scripts/import_robintrack.py .cache/robintrack.zip
python3 -m unittest discover -s tests
node --test tests/*.test.mjs
git diff --exit-code -- web/robintrack/data
```

The downloaded ZIP had SHA-256 `8fc9ef3b1e70ec90eeb33a4e7a52b6f4b31cd9e84f6272d2c389eb776580535f`. GitHub may regenerate the container. Compare the output at the pinned revision. The importer reads only the named CSV columns, removes the exporter’s filename escape for OUT and PRN, accepts integer counts written with a trailing decimal zero, and selects the greatest timestamp on each date regardless of row order. To regenerate the supplement from original files, add `--march /path/to/march/popularity_export`. No originals are served.

The [index](web/robintrack/data/index.json) pairs each ticker with a numbered JSON file. Read its array against the index dates, position for position. The six opening tickers share a small file. Other files group at most 64 tickers to bound transfers. The independent [opening comparison](web/robintrack/starter.json) contains 36 dates and is checked against the complete edition. It supports the opening comparison if the larger archive is unavailable.

For a corrected edition, review the source revision, date limits, duplicate symbols, supplement membership and fixed totals in the importer and tests. Update the opening data and presets only after inspecting discrepancies. Run the commands above, review any intended changes, then follow the [build, browser test and Pages instructions](README.md). After publishing, check the opening milestone, a ticker outside the six and a March-only ticker in the full date range. The hourly CoolCode page check uses the existing Market Shadows measurement owner.
