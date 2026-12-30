#!/usr/bin/env python3
"""トリガミ除外の再計算（xlsx）から nar_month100.js と jra_month100.js を作り直す。元の条件を満たすパターンだけを残る買い目で書き出す。
使い方: python3 tools/build_month100_trigami.py トリガミ除外_再計算_南関と中央.xlsx"""
import json, sys, openpyxl

NAR = {"単勝": "tan", "複勝": "fuku", "枠連": "wakuren", "枠単": "wakutan", "馬連": "umaren",
       "馬単": "umatan", "ワイド": "wide", "3連複": "sanrenpuku", "3連単": "sanrentan"}
JRA = {"単勝": "単勝", "枠連": "枠連", "馬連": "馬連", "ワイド": "ワイド", "馬単": "馬単", "3連複": "三連複", "3連単": "三連単"}
book = openpyxl.load_workbook(sys.argv[1], read_only=True)

def build(sheet, path, const, kinds, title):
    rows = book[sheet].iter_rows(values_only=True)
    head = next(rows)
    out = {}
    for row in rows:
        r = dict(zip(head, row))
        if r["元の条件を満たすか"] != "満たす":
            continue
        tickets = [t.strip().replace("→", "-") for t in r["残る買い目"].split(",")]
        assert len(tickets) == r["点数(後)"]
        key = f'{r["会場"]}|{int(r["開催月"])}|{int(r["頭数"])}|{kinds[r["券種"]]}'
        assert key not in out
        d = {"tickets": tickets, "tier": "100", "n": r["レース数"], "points": len(tickets),
             "hit": round(r["的中率(後)"] * 100, 4), "roi": round(r["回収率(後)"] * 100, 4)}
        low = round(r["95%下限(後)"] * 100, 4)
        if const == "NAR_MONTH100":
            d.update(hits=r["的中数(後)"], low=low)
        else:
            d.update(tickets=[[int(x) for x in t.split("-")] for t in tickets], lo=low)
        out[key] = d
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"// {title} 開催月別の評価100、トリガミ除外後（tools/build_month100_trigami.py で生成。手で直さない）\n")
        f.write("// キーは 会場|開催月|頭数|券種。買い目は単勝人気順位（枠券種も馬の人気順位で、その馬の枠を買う）。\n")
        f.write(f"const {const}=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(path, len(out))

build("南関", "nar_month100.js", "NAR_MONTH100", NAR, "南関4場 1998-2026")
build("中央(平地)", "jra_month100.js", "JRA_MONTH100", JRA, "中山・東京・阪神・中京 1986-2026 平地のみ")
