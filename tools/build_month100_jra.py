#!/usr/bin/env python3
"""中央の開催月別「評価100」の抽出結果（xlsx の「抽出」シート）を jra_month100.js にする。集計値と人気順の組だけを書き出し、元のレースデータは含めない。
使い方: python3 tools/build_month100_jra.py 中央_開催月別_抽出結果_1986-2026.xlsx"""
import json, sys, openpyxl

KINDS = {"単勝": "単勝", "枠連": "枠連", "馬連": "馬連", "ワイド": "ワイド", "馬単": "馬単", "3連複": "三連複", "3連単": "三連単"}
rows = openpyxl.load_workbook(sys.argv[1], read_only=True)["抽出"].iter_rows(values_only=True)
head = next(rows)
out = {}
for row in rows:
    r = dict(zip(head, row))
    tickets = [[int(x) for x in t.strip().replace("→", "-").split("-")] for t in str(r["買い目(単勝人気順位)"]).split(",")]
    assert len(tickets) == r["点数"]
    key = f'{r["会場"]}|{r["開催月"]}|{r["頭数"]}|{KINDS[r["券種"]]}'
    assert key not in out
    out[key] = {"tickets": tickets, "tier": "100", "n": r["レース数"], "points": r["点数"], "hit": round(r["的中率"] * 100, 4),
                "roi": round(r["回収率(再計算後)"] * 100, 4), "lo": round(r["95%下限(再計算後)"] * 100, 4)}
with open("jra_month100.js", "w", encoding="utf-8") as f:
    f.write("// 中山・東京・阪神・中京 1986-2026 平地のみ 開催月別の評価100（tools/build_month100_jra.py で生成。手で直さない）\n")
    f.write("// キーは 会場|開催月|頭数|券種。買い目は単勝人気順位（枠連も馬の人気順位で、その馬の枠を買う）。\n")
    f.write("const JRA_MONTH100=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
print(len(out), "max roi", max(v["roi"] for v in out.values()))
