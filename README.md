# Partner Pipeline Insights

**A twice-daily sales status for a university that recruits international students through education partners.**

International sales teams work with a worldwide network of education agents, language schools and sales associates.
Every day they need the same answers: *Which partners and countries bring students who actually enrol? Which partners
need attention? How many students can we expect next intake? Which records in the CRM are wrong?*

This project answers them automatically. **Twice a day (08:00 and 13:00, Monday to Friday)** an **n8n** workflow analyses the partner and
applicant data and sends the sales team one status email. It starts with **what needs attention now**: partners waiting for contact,
missing or wrong data, students claimed by two partners, falling conversion. If nothing is wrong it says *all clear*. The same results are available as an **Excel report** and a **dashboard**.

### [▶ Open the live dashboard](https://partner-pipeline-insights.vercel.app)

Click any partner, country or applicant to see its full history: funnel per intake, conversion, open applicants with the next step,
and **why** students stopped (for example *tuition fee too high* or *visa refused*). Filter and search all 773 applicants.

[![Dashboard](docs/dashboard.png)](https://partner-pipeline-insights.vercel.app)

## What it covers

| Sales task | What the project does |
|---|---|
| **Sales analytics** | Funnel per intake, country and partner (enquiry → application → offer → deposit → enrolment), conversion rates and the weakest step |
| **Sales forecast** | Expected enrolments for the next intake: every open applicant counts with the share of past applicants at the same stage who enrolled |
| **Partner management** | Partner scorecard (A / B / C / New) with conversion trend between the last two intakes |
| **Multi-channel follow-up** | Who to contact this week and why, with a ready message per channel (call + WhatsApp, call notes, email) |
| **CRM & data** | Finds missing or invalid emails, missing programmes and **students submitted by two partners** (double commission risk). Duplicates count once, for the partner who registered first |
| **Why it happened** | Every applicant who stopped has a reason; the dashboard shows the main reasons per stage, country and partner |
| **Process optimisation** | Four recommendations written from the numbers |

## Results on the demo data (report date 2026-11-30)

- **44** students enrolled in the October 2026 intake, **26.5 %** of applications
- **178** open applicants for April 2027, **≈ 47** expected to enrol
- **Vietnam** converts best (61 % of applications enrol). **India** has the most applications but only 10 % enrol, mainly lost between offer and deposit, most often because the tuition fee is too high
- **4** partners with open applicants have not been contacted for 3+ weeks: they hold 50 open applicants
- **6** data issues, including **3** students claimed by two partners

![Status email](docs/email_preview.png)

## Run it

```bash
npm test                                # 10 automated tests (Node 18+)
node scripts/run_local.js 2026-11-30    # output/report.json, email preview, site/assets/data.js
python scripts/make_excel.py            # output/Partner_Pipeline_Report.xlsx (needs openpyxl)
```

Open `site/index.html` for the dashboard. It is deployed on Vercel with `site` as the root directory.

**n8n:** import `n8n/partner_pipeline_insights.json` (Gmail) or `n8n/partner_pipeline_insights_selfhosted.json` (SMTP),
set your email address in the last node and click *Execute workflow*. The workflow reads the CSV files from this repository.

## How it was tested

`data/data_issue_key.csv` lists the planted data problems. The tests check that exactly these are found, that the funnel never
grows from one stage to the next, that partner and country numbers add up to the totals, that the forecast equals the sum over
open applicants, that silent partners are always on the call list, that tiers follow the stated rules and that every
applicant who stopped has a reason.

## Files

```
data/      partners.csv, applicants.csv (synthetic), data_issue_key.csv
src/       insights.js      funnel, conversion, forecast, scorecard, data checks, follow-ups
scripts/   glue.js          n8n Code node: builds the status email
           run_local.js     runs everything without n8n
           make_excel.py    Excel report
           make_data.py     creates the synthetic data
site/      dashboard (static HTML)
n8n/       workflow files (Gmail and SMTP)
tests/     insights.test.js (10 tests)
output/    report.json, Excel report, email preview
```

## In a real setup

The two downloads are replaced by the CRM (for example HubSpot) and the application system, and the status email goes to
the sales team's shared mailbox. The logic is plain JavaScript, so it runs on the university's own n8n server and no
applicant data has to leave it.

*All partners, applicants and numbers are fictional.*
