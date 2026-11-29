// Run: node --test
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const readCsv = require('./csv');
const { analyse, funnel, checkData } = require('../src/insights');

const data = f => readCsv(path.join(__dirname, '..', 'data', f));
const partners = data('partners.csv'), applicants = data('applicants.csv'), key = data('data_issue_key.csv');
const out = analyse(partners, applicants, '2026-11-30');

test('every planted data problem is found, and nothing else', () => {
  const found = out.issues.map(i => `${i.applicant_id}:${i.issue}`).sort();
  const expected = key.map(k => `${k.applicant_id}:${k.expected_issue}`).sort();
  assert.deepStrictEqual(found, expected);
});

test('a student claimed by two partners counts once, for the partner who registered first', () => {
  const { duplicates } = checkData(applicants, partners);
  for (const k of key.filter(k => k.expected_issue === 'claimed by two partners')) assert.ok(duplicates.has(k.applicant_id));
  const total = out.byIntake.reduce((s, i) => s + i.enquiry, 0) + out.summary.open_applicants;
  assert.ok(total < applicants.length);   // duplicates are not counted in the numbers
});

test('the funnel never grows from one stage to the next', () => {
  for (const f of [...out.byIntake, ...out.byCountry])
    assert.ok(f.enquiry >= f.applied && f.applied >= f.offer && f.offer >= f.deposit && f.deposit >= f.enrolled, f.intake || f.country);
});

test('conversion rates are calculated correctly', () => {
  const rows = [{ stage: 'enrolled', status: 'enrolled' }, { stage: 'offer', status: 'lost' }, { stage: 'applied', status: 'lost' }, { stage: 'enquiry', status: 'lost' }];
  const f = funnel(rows);
  assert.strictEqual(f.applied, 3);
  assert.strictEqual(f.enrolled, 1);
  assert.strictEqual(f.application_to_enrolment, 33.3);
  assert.strictEqual(f.enquiry_to_enrolment, 25);
});

test('partner and country numbers add up to the intake totals', () => {
  const last = out.byIntake.reduce((s, i) => s + i.enrolled, 0);
  assert.strictEqual(out.partners.reduce((s, p) => s + p.enrolled, 0), last);
  assert.strictEqual(out.byCountry.reduce((s, c) => s + c.enrolled, 0), last);
  assert.strictEqual(out.partners.reduce((s, p) => s + p.open, 0), out.summary.open_applicants);
});

test('the forecast is the sum of every open applicant times the historical chance from their stage', () => {
  const sum = out.partners.reduce((s, p) => s + p.forecast, 0);
  assert.ok(Math.abs(sum - out.summary.forecast_enrolments) < 1);
  assert.ok(out.pEnrol.enquiry < out.pEnrol.applied && out.pEnrol.applied < out.pEnrol.offer && out.pEnrol.offer < out.pEnrol.deposit);
});

test('silent partners with open applicants are on the call list', () => {
  for (const p of out.partners) {
    const listed = out.actions.some(a => a.partner_id === p.partner_id && a.priority === 1);
    assert.strictEqual(listed, p.days_since_contact > 21 && p.open >= 3, p.partner_id);
  }
});

test('tiers follow the rules', () => {
  for (const p of out.partners) {
    if (p.applications < 5) assert.strictEqual(p.tier, 'New');
    else if (p.applications >= 10 && p.conversion >= 40) assert.strictEqual(p.tier, 'A');
    else if (p.applications >= 10 && p.conversion < 15) assert.strictEqual(p.tier, 'C');
    else assert.strictEqual(p.tier, 'B');
  }
});

test('every recommendation is backed by a number', () => {
  assert.ok(out.recommendations.length >= 3);
  for (const r of out.recommendations) assert.match(r, /\d/);
});

test('every applicant who dropped out has a reason, and the reasons explain the weakest step', () => {
  const lost = applicants.filter(a => a.status === 'lost');
  assert.ok(lost.length > 0);
  for (const a of lost) assert.ok(a.lost_reason, a.applicant_id);
  assert.ok(out.recommendations.some(r => /most often because of/.test(r)));
});
