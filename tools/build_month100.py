#!/usr/bin/env python3
"""南関の開催月別「評価100」の抽出結果（xlsx の「抽出」シート）を nar_month100.js にする。
使い方: python3 tools/build_month100.py 南関_開催月別_抽出結果_1998-2026.xlsx"""
import json, sys, openpyxl

KINDS = {"単勝": "tan", "複勝": "fuku", "枠連": "wakuren", "枠単": "wakutan", "馬連": "umaren",
         "馬単": "umatan", "ワイド": "wide", "3連複": "sanrenpuku", "3連単": "sanrentan"}
rows = openpyxl.load_workbook(sys.argv[1], read_only=True)["抽出"].iter_rows(values_only=True)
head = next(rows)
out = {}
for row in rows:
    r = dict(zip(head, row))
    tickets = [t.strip().replace("→", "-") for t in str(r["買い目(単勝人気順位)"]).split(",")]
    assert len(tickets) == r["点数"]
    key = f'{r["会場"]}|{r["開催月"]}|{r["頭数"]}|{KINDS[r["券種"]]}'
    assert key not in out
    out[key] = {"tickets": tickets, "tier": "100", "n": r["レース数"], "hits": r["的中数"], "points": r["点数"],
                "hit": round(r["的中率"] * 100, 4), "roi": round(r["回収率(再計算後)"] * 100, 4),
                "low": round(r["95%下限(再計算後)"] * 100, 4)}
with open("nar_month100.js", "w", encoding="utf-8") as f:
    f.write("// 南関4場 1998-2026 開催月別の評価100（tools/build_month100.py で生成。手で直さない）\n")
    f.write("// キーは 会場|開催月|頭数|券種。買い目は単勝人気順位（枠券種も馬の人気順位で、その馬の枠を買う）。\n")
    f.write("const NAR_MONTH100=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(len(out))
