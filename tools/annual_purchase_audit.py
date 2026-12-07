"""Audit an annual workbook's purchase quantities without modifying the workbook.

Run: python tools/annual_purchase_audit.py workbook.xlsx --sheet SHEET_NAME
"""
import argparse
import json
import re

from openpyxl import load_workbook


def audit(sheet):
    start = next((cell.row for (cell,) in sheet.iter_rows(min_col=2, max_col=2) if cell.value == '購入'), None)
    if start is None or start < 2:
        raise ValueError('購入欄を特定できません')
    months = list(range(4, 13)) + [1, 2, 3]
    for index, month in enumerate(months):
        value = str(sheet.cell(start - 1, 4 + 2 * index).value).replace(' ', '')
        if not re.fullmatch(r'(?:[0-9]{4}/)?' + str(month) + '月', value):
            raise ValueError('購入欄の月列が想定と異なります')
    header = sheet.cell(start - 2, 28).value
    if header != '見直し計画' or sheet.cell(start - 2, 31).value != '当初計画':
        raise ValueError('年度数量の列を特定できません')

    rows = []
    seen_stands = set()
    for number in range(start, sheet.max_row + 1):
        stand = sheet.cell(number, 3).value
        if stand == '上期計':
            break
        if not re.fullmatch(r'#[0-9]+', str(stand)) or stand in seen_stands:
            raise ValueError('購入スタンド行が重複または未確定')
        seen_stands.add(stand)
        references = []
        unresolved = []
        identities = set()
        for index in range(12):
            cell = sheet.cell(number, 4 + 2 * index)
            amount = sheet.cell(number, cell.column + 1)
            if cell.value is None and amount.value is None:
                continue
            if cell.data_type == 'f' or not isinstance(cell.value, str):
                unresolved.append(cell.coordinate)
                continue
            if not cell.value.strip():
                unresolved.append(cell.coordinate)
                continue
            for value in cell.value.splitlines():
                match = re.fullmatch(re.escape(stand) + r'-([0-9]+)(?:（予）)?', value.strip())
                if not match or match[1] in identities:
                    unresolved.append(cell.coordinate)
                    continue
                identities.add(match[1])
                references.append(cell.coordinate)
        stated = sheet.cell(number, 28).value
        initial = sheet.cell(number, 31).value
        # Unresolved identities keep pieces=None (never coerce unknown to 0).
        pieces = None if unresolved else 2 * len(references)
        initial_number = type(initial) in (int, float)
        rows.append(dict(stand=stand, sources=references, unresolved=unresolved,
                         identities=sorted(identities, key=int),
                         pieces=pieces, stated=stated, initial=initial,
                         delta_from_initial=pieces-initial if pieces is not None and initial_number else None,
                         source_delta=sheet.cell(number, 34).value,
                         accounting_month=None))
    else:
        raise ValueError('購入欄の集計行がありません')
    if not rows:
        raise ValueError('購入スタンド行がありません')
    return rows


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('workbook')
    parser.add_argument('--sheet', required=True)
    args = parser.parse_args()
    workbook = load_workbook(args.workbook, read_only=True, data_only=False)
    try:
        print(json.dumps(audit(workbook[args.sheet]), ensure_ascii=False, indent=2))
    finally:
        workbook.close()
