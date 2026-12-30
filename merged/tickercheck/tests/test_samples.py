import unittest
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from examples import select, FIELDS

class SourceTests(unittest.TestCase):
    def setUp(self):
        self.job = dict(idType='TICKER', idValue='TEST', exchCode='XX',currency='CAD')
        self.row = dict.fromkeys(FIELDS, 'example')
        self.row.update(ticker='TEST',exchCode='XX')
    def test_extra_record_must_be_resolved(self):
        self.assertEqual(select([self.job],[dict(data=[self.row])])[0]['currencyFilter'],'CAD')
        for result in [[],[self.row,self.row],[dict(self.row,ticker='BAD')],[dict(self.row,shareClassFIGI=None)]]:
            with self.assertRaises(ValueError): select([self.job],[dict(data=result)])
    def test_dropped_response_or_duplicate_fails(self):
        with self.assertRaises(ValueError): select([self.job],[])
        with self.assertRaises(ValueError): select([self.job]*2,[dict(data=[self.row])]*2)
