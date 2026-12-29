"""Make the fixed Robintrack edition from two exports. See ROBINTRACK.md."""
import argparse
from concurrent.futures import ProcessPoolExecutor
from datetime import date, timedelta
import json
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'web/robintrack/data'
SUPPLEMENT = ROOT / 'data/robintrack-march.json'
INITIAL = ('NCLH', 'CCL', 'RCL', 'AMZN', 'ZM', 'NFLX')
START, END = date(2018, 5, 2), date(2020, 8, 13)
DATES = [(START + timedelta(days=i)).isoformat() for i in range((END - START).days + 1)]
OFFSET = {d: i for i, d in enumerate(DATES)}
MARCH_END = OFFSET['2020-03-25'] + 1  # The previous snapshot stops partway through March 26.
ROW = re.compile(rb'"(\d{4}-\d\d-\d\d) ((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)",(\d+)(?:\.0+)?')
TICKER = re.compile('[A-Z0-9][A-Z0-9.~-]*')


def daily(raw):
    """Select the last timestamp, including after-hours observations. Keep holes."""
    lines = raw.splitlines()
    if not lines or lines[0] != b'timestamp,users_holding':
        raise ValueError('Unexpected Robintrack columns')
    seen = {}
    for row in lines[1:]:
        m = ROW.fullmatch(row)
        if not m:
            raise ValueError(f'Unexpected observation {row[:55]!r}')
        day, clock, count = m.groups()
        old = seen.get(day)
        if not old or clock > old[0]:
            seen[day] = clock, count
        elif clock == old[0] and int(count) != int(old[1]):
            raise ValueError(f'Conflicting observation at {day} {clock}')
    out = [None] * len(DATES)
    for day, (_, count) in seen.items():
        out[OFFSET[day.decode('ascii')]] = int(count)
    if not seen:
        raise ValueError('Empty series')
    return out


def key(path):
    # The Robintrack exporter escapes Windows reserved device names.
    symbol = Path(path).stem
    if symbol in ('_PRN', '_OUT'):
        symbol = symbol[1:]
    if not TICKER.fullmatch(symbol):
        raise ValueError(f'Check symbol {symbol}')
    return symbol


def load_zip(path):
    global archive
    archive = ZipFile(path)


def read_one(name):
    try:
        return key(name), daily(archive.read(name)), None
    except Exception as exc:
        return key(name), None, str(exc)


def write(path, obj):
    path.write_text(json.dumps(obj, separators=(',', ':')) + '\n', encoding='utf-8')


def build(path, march, workers):
    with ZipFile(path) as source:
        files = [n for n in source.namelist() if 'popularity_export' in Path(n).parts and n.endswith('.csv')]
    keys = {key(n) for n in files}
    if len(keys) != len(files) or len(files) != 8597:
        raise ValueError('Unexpected August edition size or duplicate symbol')
    if march:
        earlier = {key(p): daily(p.read_bytes())[:MARCH_END] for p in march.glob('*.csv') if key(p) not in keys}
        if len(earlier) != 17:
            raise ValueError('Missing March-only symbols')
        write(SUPPLEMENT, dict(sorted(earlier.items())))
    earlier = json.loads(SUPPLEMENT.read_text())
    if (len(earlier) != 17 or keys.intersection(earlier)
            or any(not TICKER.fullmatch(k) or len(v) != MARCH_END or
                   any(i is not None and (type(i) is not int or i < 0) for i in v) for k,v in earlier.items())):
        raise ValueError('Review the March supplement')
    values = {k: v + [None] * (len(DATES) - MARCH_END) for k, v in earlier.items()}
    errors = {}
    with ProcessPoolExecutor(max_workers=workers, initializer=load_zip, initargs=(path,)) as pool:
        for symbol, data, error in pool.map(read_one, files, chunksize=30):
            if error:
                errors[symbol] = error
            else:
                values[symbol] = data
    if errors:
        raise ValueError(f'{len(errors)} invalid exports: {list(errors.items())[:12]}')
    for row in json.loads((DEST.parent / 'starter.json').read_text()):
        day = OFFSET[row['date']]
        if any(values[k][day] != row[k] for k in INITIAL):
            raise ValueError(f'Starter and archive differ on {DATES[day]}')
    other = sorted(set(values) - set(INITIAL))
    groups = [INITIAL] + [other[i:i+64] for i in range(0, len(other), 64)]
    symbols = {}
    with TemporaryDirectory(dir=ROOT) as temp:
        stage = Path(temp) / 'data'
        stage.mkdir()
        for i, group in enumerate(groups):
            label = f'{i:03}'
            symbols.update(dict.fromkeys(group, label))
            write(stage / (label + '.json'), {k: values[k] for k in group})
        write(stage / 'index.json', {
            'dates': DATES, 'symbols': dict(sorted(symbols.items())),
            'sourceUrl': 'https://robintrack.net/data-download',
            'edition': 'May 2018 to August 2020, including 17 tickers through March 25, 2020'
        })
        if DEST.exists():
            if any(p.name != 'index.json' and not re.fullmatch(r'\d{3}\.json', p.name) for p in DEST.iterdir()):
                raise ValueError('Unexpected file in output directory')
            shutil.rmtree(DEST)
        stage.replace(DEST)
    print(len(symbols), 'symbols,', len(DATES), 'days,', sum(len(v) - v.count(None) for v in values.values()), 'observations')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path, help='August archive ZIP containing popularity_export/')
    parser.add_argument('--march', type=Path, help='Rebuild the supplement from an earlier export folder')
    parser.add_argument('--workers', type=int, default=4)
    args = parser.parse_args()
    build(args.zip, args.march, args.workers)
