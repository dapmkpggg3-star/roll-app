import unittest

from openpyxl import Workbook

from annual_purchase_audit import audit


class PurchaseAuditTest(unittest.TestCase):
    def setUp(self):
        self.sheet = Workbook().active
        for address, value in {'B5':'購入', 'AB3':'見直し計画', 'AE3':'当初計画',
                               'C5':'#2', 'C6':'上期計', 'AE5':2}.items():
            self.sheet[address] = value
        for i, month in enumerate([*range(4, 13), 1, 2, 3]):
            self.sheet.cell(4, 4 + 2*i, f'{month}月')

    def test_multiline_count(self):
        self.sheet['D5'] = '#2-101\n#2-102（予）'
        row = audit(self.sheet)[0]
        self.assertEqual((row['pieces'], row['delta_from_initial']), (4, 2))
        self.assertEqual(row['identities'], ['101', '102'])
        self.assertIsNone(row['accounting_month'])

    def test_ambiguous_identity(self):
        self.sheet['D5'] = '#2-101'
        for ambiguous in ['#2-101', '#3-102', '=D5', ' ']:
            with self.subTest(ambiguous=ambiguous):
                self.sheet['F5'] = ambiguous
                self.assertIsNone(audit(self.sheet)[0]['pieces'])

    def test_unidentified_amount(self):
        self.sheet['G5'] = 0
        self.assertEqual(audit(self.sheet)[0]['unresolved'], ['F5'])

    def test_wrong_template(self):
        self.sheet['D4'] = '5月'
        with self.assertRaises(ValueError):
            audit(self.sheet)


if __name__ == '__main__':
    unittest.main()
