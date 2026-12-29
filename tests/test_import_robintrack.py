from unittest import TestCase
from scripts.import_robintrack import daily, key, DATES, OFFSET, MARCH_END, SUPPLEMENT
import json


class Archive(TestCase):
    def test_last_utc_observation_reordered_zeros_and_gap(self):
        result = daily(b'timestamp,users_holding\n"2018-05-02 23:59:59",0.0\n'
                       b'"2018-05-04 00:00:00",23\n"2018-05-02 09:00:00",7')
        self.assertEqual(result[:3], [0, None, 23])
        self.assertEqual(len(result), len(DATES))

    def test_corruption_and_conflicts(self):
        base = b'timestamp,users_holding\n"2020-01-01 03:15:00",2\n'
        for bad in (b'', b'timestamp,price\n', base + b'"2020-01-01 03:15:00",3',
                    base + b'"2019-02-29 12:00:00",3', base + b'"2020-03-04 24:01:00",3',
                    base + b'"2020-03-04 12:00:00",1.2'):
            with self.subTest(bad=bad), self.assertRaises((KeyError, ValueError)):
                daily(bad)

    def test_march_cutoff_and_escaped_symbols(self):
        self.assertEqual(key('example/_OUT.csv'), 'OUT')
        self.assertEqual(key('_PRN.csv'), 'PRN')
        self.assertEqual(key('PKD~.csv'), 'PKD~')
        data = json.loads(SUPPLEMENT.read_text())
        self.assertEqual(len(data), 17)
        self.assertEqual(MARCH_END, OFFSET['2020-03-26'])
        self.assertEqual(data['JCP'][-1], 43363)
        self.assertTrue(all(len(v) == MARCH_END for v in data.values()))
