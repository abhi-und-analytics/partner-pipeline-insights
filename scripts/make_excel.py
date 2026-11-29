"""Builds the Excel report for the sales team from output/report.json.  python scripts/make_excel.py"""
import json, pathlib
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.chart import BarChart, Reference
from openpyxl.utils import get_column_letter

root = pathlib.Path(__file__).resolve().parents[1]
R = json.loads((root / "output/report.json").read_text(encoding="utf-8"))
S = R["summary"]
HEAD = PatternFill("solid", fgColor="1F5C99"); WHITE = Font(color="FFFFFF", bold=True)
TIER = {"A": "D4EDDA", "B": "FFF3CD", "C": "F8D7DA", "New": "E2E8F0"}

def sheet(wb, title, head, rows, widths):
    ws = wb.create_sheet(title)
    ws.append(head)
    for c in ws[1]: c.fill, c.font = HEAD, WHITE
    for r in rows: ws.append(r)
    for i, w in enumerate(widths, 1): ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"; ws.auto_filter.ref = ws.dimensions
    for row in ws.iter_rows(min_row=2):
        for c in row: c.alignment = Alignment(vertical="top", wrap_text=True)
    return ws

wb = Workbook(); ws = wb.active; ws.title = "Summary"
ws["A1"] = "Partner Pipeline Insights"; ws["A1"].font = Font(size=16, bold=True)
ws["A2"] = f"Report date {S['as_of']} · synthetic data"
kpis = [("Enrolled in " + S["last_intake"], S["enrolled_last_intake"]), ("Conversion application → enrolment", f"{S['conversion_last_intake']}%"),
        ("Open applicants " + S["open_intake"], S["open_applicants"]), ("Expected enrolments " + S["open_intake"], round(S["forecast_enrolments"])),
        ("Partners A / C tier", f"{S['tier_a']} / {S['tier_c']}"), ("Partner actions this week", S["actions"]), ("Data issues", S["data_issues"])]
for i, (k, v) in enumerate(kpis, 4): ws.cell(i, 1, k); ws.cell(i, 2, v).font = Font(bold=True)
ws.cell(12, 1, "Recommendations").font = Font(bold=True, size=12)
for i, r in enumerate(R["recommendations"], 13): ws.cell(i, 1, f"{i-12}. {r}")
ws.column_dimensions["A"].width = 44; ws.column_dimensions["B"].width = 14

p = sheet(wb, "Partners", ["ID", "Partner", "Type", "Country", "Owner", "Tier", "Applications", "Enrolled", "Conversion %",
          "Conv. prev %", "Conv. last %", "Open", "Expected", "Days since contact"],
          [[x["partner_id"], x["name"], x["type"], x["country"], x["owner"], x["tier"], x["applications"], x["enrolled"], x["conversion"],
            x["conversion_prev"], x["conversion_last"], x["open"], x["forecast"], x["days_since_contact"]] for x in R["partners"]],
          [6, 28, 15, 8, 8, 6, 12, 9, 12, 12, 12, 7, 9, 12])
for row in p.iter_rows(min_row=2):
    row[5].fill = PatternFill("solid", fgColor=TIER.get(row[5].value, "FFFFFF"))
    if (row[13].value or 0) > 21: row[13].font = Font(color="C83232", bold=True)

c = sheet(wb, "Countries", ["Country", "Enquiries", "Applications", "Offers", "Deposits", "Enrolled", "Conversion %", "Weakest step", "Step rate %", "Open", "Expected"],
          [[x["country"], x["enquiry"], x["applied"], x["offer"], x["deposit"], x["enrolled"], x["application_to_enrolment"],
            f"{x['weakest_step']['from']} → {x['weakest_step']['to']}" if x["weakest_step"] else "", x["weakest_step"]["rate"] if x["weakest_step"] else None,
            x["open"], x["forecast"]] for x in R["byCountry"]], [9, 10, 12, 8, 9, 9, 12, 18, 11, 7, 9])
ch = BarChart(); ch.type = "bar"; ch.title = "Conversion % by country (application → enrolment)"; ch.height, ch.width = 9, 16
ch.add_data(Reference(c, min_col=7, min_row=1, max_row=c.max_row), titles_from_data=True); ch.set_categories(Reference(c, min_col=1, min_row=2, max_row=c.max_row))
ch.legend = None; c.add_chart(ch, "M2")

sheet(wb, "Contact this week", ["Priority", "Partner", "Owner", "Channel", "Why", "Suggested message"],
      [[{1: "This week", 2: "Soon", 3: "Relationship"}[a["priority"]], f"{a['partner']} ({a['partner_id']})", a["owner"], a["channel"], a["why"], a["message"]] for a in R["actions"]],
      [12, 32, 8, 16, 40, 70])
sheet(wb, "Data issues", ["Applicant", "Partner", "Issue", "Detail"], [[i["applicant_id"], i["partner_id"], i["issue"], i["detail"]] for i in R["issues"]], [11, 9, 24, 70])
f = sheet(wb, "Intakes", ["Intake", "Enquiries", "Applications", "Offers", "Deposits", "Enrolled", "Conversion %"],
          [[x["intake"], x["enquiry"], x["applied"], x["offer"], x["deposit"], x["enrolled"], x["application_to_enrolment"]] for x in R["byIntake"]], [10, 10, 12, 8, 9, 9, 12])
f.cell(f.max_row + 2, 1, "Forecast method: each open applicant counts with the share of past applicants at the same stage who enrolled")
for i, (k, v) in enumerate(R["pEnrol"].items(), f.max_row + 1): f.cell(i, 1, k); f.cell(i, 2, f"{v}%")
sheet(wb, "Why applicants stopped", ["Stopped after", "Reason", "Applicants", "Share %"],
      [[st, r["reason"], r["count"], r["share"]] for st, lst in R["reasonsByStage"].items() for r in lst], [14, 36, 12, 10])
out = root / "output/Partner_Pipeline_Report.xlsx"; wb.save(out); print("wrote", out)
