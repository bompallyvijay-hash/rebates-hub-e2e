"""
Builds a TEST workbook in the Rx Navigator "Rebate Distribution Summary by Rebate ID"
layout whose totals reproduce the CTE dashboard screenshots of 20 Dec 2026
(Central States H&W FU, all 6 rebate IDs, as of Nov 2026, Q1-Q3 2026).

What is exact (taken from the screenshots, to the cent):
  * per quarter: Original, Adjustments, Adjusted invoices, Collected, Rebate guarantee,
    Amount due, Previously paid, This payment, Distributed, Undistributed
  * per rebate ID over Q1-Q3: Guarantee, Invoiced, Collected (Rebate ID scorecard)
  * QoQ / YoY % in the Invoiced detail table (2025 quarters back-calculated)
  * Guarantee by category per quarter, to the $0.1M shown on the chart
What is ESTIMATED (not visible on any screen):
  * how each quarter splits across rebate IDs (proportional), Amount due / paid per ID,
    2025 rows other than their adjusted invoice total, Rebate Credit (set to 0),
    tier rate / count (left blank)

Usage:  python3 scripts/build_cte_fixture.py [output.xlsx]
"""
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

OUT = sys.argv[1] if len(sys.argv) > 1 else (
    "data/source/Central States Nov2026 SCREENSHOT-REBUILD Rebates Distribution Summary "
    "by Rebate ID - Excel Format - Historical Data.xlsx")

C = lambda x: round(x * 100)          # dollars -> integer cents
D = lambda c: c / 100                 # cents -> dollars

# ---------------------------------------------------------------- screenshot values
Q = ["2026Q1", "2026Q2", "2026Q3"]
q_orig = [110410617.76, 115320702.00, 112620000.06]
q_adj = [-2305788.54, -2510121.18, -405298.27]
q_inv = [108104829.22, 112810580.82, 112214701.79]
q_coll = [104910745.26, 104117444.54, 15787529.74]
q_guar = [110332351.67, 112388978.52, 109404668.96]
q_due = [111014484.76, 112499611.78, 109405861.96]
q_prev = [110462834.93, 112856946.35, 0.00]
q_pay = [-129628.89, -465371.34, 109448976.69]
# Rebate ID scorecard (Q1-Q3 totals): guarantee, invoiced, collected
IDS = {
    "131344": (-684.00, 2929.91, 2471.51),
    "107879": (115435.84, 40921.54, 25698.35),
    "132681": (243204134.61, 234045938.32, 161912233.54),
    "131320": (15979949.10, 17086605.02, 11221920.47),
    "131054": (72568525.42, 81496077.74, 51349259.03),
    "132233": (258638.18, 457639.30, 304136.64),
}
# Guarantee by category ($M as labelled on the chart): Retail, Specialty, Other
CATS = ["Retail", "Specialty", "Other"]
q_cat = [[31.1, 43.4, 35.8], [32.3, 46.2, 33.9], [33.7, 43.4, 32.4]]
# Invoiced detail: QoQ for 2026Q1 = -1.2%, YoY = 8.5% / 6.7% / 4.9%, total YoY 6.6%
qoq_2026q1 = -0.012
yoy = [0.08451, 0.06651, 0.04851]     # inside the rounding window so the total shows 6.6%

ids = list(IDS)

def assert_sum(cells, total, what):
    assert sum(cells) == total, f"{what}: {sum(cells)} != {total}"

def matrix(row_tot, col_tot):
    """Integer-cent matrix with exact row and column totals (proportional fill)."""
    n, m, g = len(row_tot), len(col_tot), sum(col_tot)
    assert sum(row_tot) == g, (sum(row_tot), g)
    M = [[0] * m for _ in range(n)]
    for i in range(n - 1):
        for j in range(m - 1):
            M[i][j] = round(row_tot[i] * col_tot[j] / g)
        M[i][m - 1] = row_tot[i] - sum(M[i][: m - 1])
    for j in range(m):
        M[n - 1][j] = col_tot[j] - sum(M[i][j] for i in range(n - 1))
    for i in range(n): assert_sum(M[i], row_tot[i], f"row {i}")
    for j in range(m): assert_sum([M[i][j] for i in range(n)], col_tot[j], f"col {j}")
    return M

def split(total, weights):
    """Split integer cents by weights; the largest weight takes the rounding."""
    s = sum(weights)
    out = [round(total * w / s) for w in weights]
    k = max(range(len(weights)), key=lambda i: abs(weights[i]))
    out[k] += total - sum(out)
    return out

# put the big rebate ID last so it absorbs rounding in matrix()
order = sorted(ids, key=lambda i: abs(IDS[i][1]))
inv = matrix([C(IDS[i][1]) for i in order], [C(x) for x in q_inv])
coll = matrix([C(IDS[i][2]) for i in order], [C(x) for x in q_coll])
guar = matrix([C(IDS[i][0]) for i in order], [C(x) for x in q_guar])

rows = []  # Report Summary rows (values in cents)
for j, q in enumerate(Q):
    adj = split(C(q_adj[j]), [inv[i][j] for i in range(len(order))])
    due = split(C(q_due[j]), [guar[i][j] for i in range(len(order))])
    prev = split(C(q_prev[j]), [guar[i][j] for i in range(len(order))]) if q_prev[j] else [0] * len(order)
    pay = split(C(q_pay[j]), [guar[i][j] for i in range(len(order))])
    for i, rid in enumerate(order):
        rows.append(dict(rid=rid, q=q, orig=inv[i][j] - adj[i], adj=adj[i], coll=coll[i][j],
                         guar=guar[i][j], credit=0, due=due[i], prev=prev[i], dist=pay[i]))
    assert sum(r["orig"] for r in rows if r["q"] == q) == C(q_orig[j]), f"orig {q}"

# 2025 quarters: adjusted invoice back-calculated from QoQ / YoY; fully collected and paid
inv_share = [sum(inv[i]) for i in range(len(order))]
prior_q = {"2025Q1": q_inv[0] / (1 + yoy[0]), "2025Q2": q_inv[1] / (1 + yoy[1]),
           "2025Q3": q_inv[2] / (1 + yoy[2]), "2025Q4": q_inv[0] / (1 + qoq_2026q1)}
for q, total in prior_q.items():
    parts = split(C(total), inv_share)
    for i, rid in enumerate(order):
        rows.append(dict(rid=rid, q=q, orig=parts[i], adj=0, coll=parts[i], guar=parts[i],
                         credit=0, due=parts[i], prev=parts[i], dist=0))
rows.sort(key=lambda r: (r["q"], ids.index(r["rid"])))

# Guarantee Summary: per quarter, rebate ID x category with exact ID totals
gs_rows = []
for q in sorted({r["q"] for r in rows}):
    qrows = [r for r in rows if r["q"] == q]
    qtot = sum(r["guar"] for r in qrows)
    mix = q_cat[Q.index(q)] if q in Q else q_cat[0]
    cat_tot = split(qtot, [C(x * 1e6) for x in mix])
    big_last = sorted(qrows, key=lambda r: abs(r["guar"]))
    M = matrix([r["guar"] for r in big_last], cat_tot)
    for i, r in enumerate(big_last):
        for k, cat in enumerate(CATS):
            gs_rows.append(dict(rid=r["rid"], q=q, type=cat, guar=M[i][k]))
gs_rows.sort(key=lambda r: (r["q"], ids.index(r["rid"]), CATS.index(r["type"])))

# ---------------------------------------------------------------- workbook
F = Font(name="Arial", size=10)
B = Font(name="Arial", size=10, bold=True)
T = Font(name="Arial", size=12, bold=True)
RED = Font(name="Arial", size=10, bold=True, color="C00000")
HEAD = PatternFill("solid", start_color="D9E1F2")
MONEY = '#,##0.00;(#,##0.00);"-"'
CLIENT = "CENTRAL STATES HEALTH & WELFARE FUND"

wb = Workbook()
rs = wb.active
rs.title = "Report Summary"
title = ["Rebate Distribution Summary", "CENTRAL STATES H&W FU",
         "As of: Nov 2026",
         "TEST DATA - rebuilt from CTE dashboard screenshots (20 Dec 2026). Not an Rx Navigator export."]
for k, t in enumerate(title):
    c = rs.cell(row=2 + k, column=5, value=t)
    c.font = RED if k == 3 else (T if k == 0 else B)

H = ["Rebate ID", "Client Name", "Company", "", "Vendor", "Inv Qtr", "Orig Invoice", "", "",
     "Adjustment", "Adjusted Invoice", "Share", "Invoice", "Collected to Date", "Share", "Collection",
     "Guarantee", "Rebate Credit", "Total Guarantee", "Amount Due", "Prior Distribution",
     "Distribution", "Undistributed"]
HR = 8
for col, h in enumerate(H, 1):
    c = rs.cell(row=HR, column=col, value=h or None)
    c.font, c.fill, c.alignment = B, HEAD, Alignment(wrap_text=True, horizontal="center")
first = HR + 1
for n, r in enumerate(rows):
    x = first + n
    vals = {1: r["rid"], 2: CLIENT, 6: r["q"], 7: D(r["orig"]), 10: D(r["adj"]), 12: 1,
            14: D(r["coll"]), 15: 1, 17: D(r["guar"]), 18: D(r["credit"]), 20: D(r["due"]),
            21: D(r["prev"]), 22: D(r["dist"])}
    for col, v in vals.items():
        rs.cell(row=x, column=col, value=v)
    rs.cell(row=x, column=11, value=f"=G{x}+J{x}")      # Adjusted Invoice
    rs.cell(row=x, column=13, value=f"=K{x}*L{x}")      # Invoice (client share)
    rs.cell(row=x, column=16, value=f"=N{x}*O{x}")      # Collection
    rs.cell(row=x, column=19, value=f"=Q{x}+R{x}")      # Total Guarantee
    rs.cell(row=x, column=23, value=f"=T{x}-U{x}-V{x}") # Undistributed
last = first + len(rows) - 1
for row in rs.iter_rows(min_row=first, max_row=last):
    for c in row:
        c.font = F
        if c.column in (12, 15): c.number_format = "0%"
        elif c.column >= 7: c.number_format = MONEY
widths = {1: 10, 2: 34, 3: 9, 4: 2, 5: 9, 6: 9}
for col in range(1, 24):
    rs.column_dimensions[rs.cell(row=1, column=col).column_letter].width = widths.get(col, 17 if col >= 7 else 4)
rs.freeze_panes = rs.cell(row=first, column=3)

gs = wb.create_sheet("Guarantee Summary")
gs.cell(row=2, column=5, value="Rebate Distribution Summary - Guarantee detail").font = T
gs.cell(row=4, column=5, value="As of: Nov 2026").font = B
gs.cell(row=5, column=5, value=title[3]).font = RED
GH = ["Rebate ID", "Client Name", "Company", "", "Vendor", "Inv Qtr", "Type", "Basis", "", "rate",
      "Tier", "", "Count", "Guarantee", "Rebate Credit", "Total Guarantee"]
for col, h in enumerate(GH, 1):
    c = gs.cell(row=HR, column=col, value=h or None)
    c.font, c.fill, c.alignment = B, HEAD, Alignment(wrap_text=True, horizontal="center")
for n, r in enumerate(gs_rows):
    x = first + n
    for col, v in {1: r["rid"], 2: CLIENT, 6: r["q"], 7: r["type"], 8: "SUBMITTED",
                   14: D(r["guar"]), 15: 0}.items():
        gs.cell(row=x, column=col, value=v)
    gs.cell(row=x, column=16, value=f"=N{x}+O{x}")
    for c in gs[x]:
        c.font = F
        if c.column >= 14: c.number_format = MONEY
gs.cell(row=6, column=5, value="Rate and Count are not shown on the dashboard, so they are left blank (row check RC-07 is skipped).").font = F
glast = first + len(gs_rows) - 1
for col in range(1, 17):
    gs.column_dimensions[gs.cell(row=1, column=col).column_letter].width = {1: 10, 2: 34, 6: 9, 7: 11, 8: 12}.get(col, 17 if col >= 14 else 4)
gs.freeze_panes = gs.cell(row=first, column=3)

# ---------------------------------------------------------------- check sheet
ck = wb.create_sheet("Screenshot check")
ck["A1"] = "Totals of this workbook vs. the CTE screenshots (20 Dec 2026) - Difference must be 0"
ck["A1"].font = T
ck["A2"] = "Screenshot values are typed in (blue). Workbook totals are SUMIFS formulas over Report Summary / Guarantee Summary."
ck["A2"].font = F
hdr = ["Item", "Quarter / ID", "Screenshot", "This workbook", "Difference", "Where on the dashboard"]
for col, h in enumerate(hdr, 1):
    c = ck.cell(row=4, column=col, value=h); c.font, c.fill = B, HEAD
RSr = f"'Report Summary'!$F${first}:$F${last}"
RSid = f"'Report Summary'!$A${first}:$A${last}"
colL = lambda L: f"'Report Summary'!${L}${first}:${L}${last}"
items = []
for j, q in enumerate(Q):
    for name, L, val, where in [
        ("Original", "G", q_orig[j], "Invoiced detail"), ("Adjustments", "J", q_adj[j], "Invoiced detail"),
        ("Adjusted invoices", "K", q_inv[j], "Invoiced detail"), ("Collected", "P", q_coll[j], "Statement by quarter"),
        ("Rebate guarantee", "S", q_guar[j], "Guarantee vs collected chart"), ("Amount due", "T", q_due[j], "Statement by quarter"),
        ("Previously paid", "U", q_prev[j], "This payment event"), ("This payment", "V", q_pay[j], "This payment event"),
        ("Undistributed", "W", round(q_due[j] - q_prev[j] - q_pay[j], 2), "Statement by quarter")]:
        items.append((name, q, val, f"=SUMIFS({colL(L)},{RSr},\"{q}\")", where))
for rid, (g, i_, c_) in IDS.items():
    for name, L, val in [("Guarantee", "S", g), ("Invoiced", "M", i_), ("Collected", "P", c_)]:
        items.append((name, rid, val, "=" + "+".join(f"SUMIFS({colL(L)},{RSid},\"{rid}\",{RSr},\"{q}\")" for q in Q), "Rebate ID scorecard"))
GSq = f"'Guarantee Summary'!$F${first}:$F${glast}"
GSt = f"'Guarantee Summary'!$G${first}:$G${glast}"
GSv = f"'Guarantee Summary'!$P${first}:$P${glast}"
for j, q in enumerate(Q):
    for k, cat in enumerate(CATS):
        items.append((f"Guarantee - {cat} ($M, 1 decimal)", q, q_cat[j][k], f"=ROUND(SUMIFS({GSv},{GSq},\"{q}\",{GSt},\"{cat}\")/1000000,1)", "Guarantee by category chart"))
for n, (name, key, val, f, where) in enumerate(items):
    x = 5 + n
    ck.cell(row=x, column=1, value=name)
    ck.cell(row=x, column=2, value=key)
    ck.cell(row=x, column=3, value=val).font = Font(name="Arial", size=10, color="0000FF")
    ck.cell(row=x, column=4, value=f)
    ck.cell(row=x, column=5, value=f"=ROUND(D{x}-C{x},2)")
    ck.cell(row=x, column=6, value=where)
    for c in ck[x]:
        if c.column != 3: c.font = F
        if c.column in (3, 4, 5): c.number_format = MONEY if "$M" not in name else "0.0"
end = 5 + len(items) - 1
ck.cell(row=end + 2, column=1, value="Rows that differ").font = B
ck.cell(row=end + 2, column=5, value=f"=SUMPRODUCT(--(ABS(E5:E{end})>0.004))").font = B
for col, w in zip("ABCDEF", [34, 13, 20, 20, 13, 30]):
    ck.column_dimensions[col].width = w

nt = wb.create_sheet("About this file")
notes = [
    ("About this file", T),
    ("TEST DATA rebuilt from CTE dashboard screenshots taken 20 Dec 2026 (Central States H&W FU, all 6 rebate IDs, as of Nov 2026, Q1-Q3 2026).", F),
    ("It is NOT an Rx Navigator export. Use it to prove the framework runs end to end; validate the application against the real export.", RED),
    ("", F),
    ("Exact (to the cent): per-quarter Original, Adjustments, Adjusted invoices, Collected, Guarantee, Amount due, Previously paid, This payment, Undistributed;", F),
    ("per-rebate-ID Guarantee, Invoiced, Collected over Q1-Q3; QoQ/YoY % of the Invoiced detail table; Guarantee by category to $0.1M. See 'Screenshot check'.", F),
    ("", F),
    ("Estimated (not visible on any screen): how each quarter splits across rebate IDs (proportional), Amount due / payments per rebate ID,", F),
    ("2025 quarters (only their adjusted invoice totals are derived from QoQ/YoY; they are set fully collected and paid), Rebate Credit = 0, tier rate/count blank.", F),
    ("So a selection of all 6 IDs for Q1-Q3 2026 matches the dashboard; a single rebate ID per quarter, or a partial quarter range, will not.", B),
    ("", F),
    ("Rebuild: python3 scripts/build_cte_fixture.py", F),
]
for k, (t, f) in enumerate(notes, 1):
    nt.cell(row=k, column=1, value=t).font = f
nt.column_dimensions["A"].width = 150

wb.save(OUT)
print(OUT, len(rows), "report rows,", len(gs_rows), "guarantee rows,", len(items), "checks")
