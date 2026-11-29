// Runs the same code as the n8n Code node on the CSV files and writes all outputs.
// node scripts/run_local.js 2026-11-30   ->  output/report.json, output/email_preview.html, site/assets/data.js
const fs = require('fs'), path = require('path');
const readCsv = require('../tests/csv');
const { analyse, applicantView } = require('../src/insights');
const root = path.join(__dirname, '..');
const partners = readCsv(path.join(root, 'data/partners.csv')), applicants = readCsv(path.join(root, 'data/applicants.csv'));
const asOf = process.argv[2] || new Date().toISOString().slice(0, 10);
const R = analyse(partners, applicants, asOf);
fs.mkdirSync(path.join(root, 'output'), { recursive: true });
fs.writeFileSync(path.join(root, 'output/report.json'), JSON.stringify(R, null, 2));
fs.writeFileSync(path.join(root, 'site/assets/data.js'), 'window.REPORT = ' + JSON.stringify(R) + ';\nwindow.APPLICANTS = ' + JSON.stringify(applicantView(applicants, partners, asOf)) + ';\nwindow.PARTNERS = ' + JSON.stringify(partners) + ';\n');
const glue = fs.readFileSync(path.join(__dirname, 'glue.js'), 'utf8').replace('const now = new Date();', `const now = new Date('${asOf}T08:00:00');`);
const mail = new Function('analyse', '$', '$input', glue)(analyse, () => ({ all: () => partners.map(json => ({ json })) }), { all: () => applicants.map(json => ({ json })) })[0].json;
fs.writeFileSync(path.join(root, 'output/email_preview.html'), '<!doctype html><meta charset="utf-8"><body style="margin:24px">' + mail.html);
console.log(mail.subject);
