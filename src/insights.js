// Partner Pipeline Insights: sales analytics for a university that recruits international students through partners
// (education agents, language schools, sales associates). Same code runs in the n8n Code node and in the tests.
// Plain rules and arithmetic only: every number can be traced back to the rows that produced it.

const STAGES = ['enquiry', 'applied', 'offer', 'deposit', 'enrolled'];
const SILENT_DAYS = 21;        // no contact for longer than this AND open applicants -> call this week
const MIN_OPEN = 3;
const DROP_POINTS = 15;        // conversion fell by at least this many percentage points between the last two intakes
const MIN_APPS = 8;            // smallest sample we judge a conversion rate on

const lower = s => String(s ?? '').trim().toLowerCase();
const validEmail = e => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e);
const stageIdx = s => STAGES.indexOf(lower(s));
const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);   // one decimal
const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

// ---------- 1. data checks (CRM & data) ----------
function checkData(applicants, partners) {
  const known = new Set(partners.map(p => p.partner_id));
  const issues = [], firstByEmail = new Map(), duplicates = new Set();
  const sorted = [...applicants].sort((a, b) => (a.created < b.created ? -1 : a.created > b.created ? 1 : a.applicant_id < b.applicant_id ? -1 : 1));
  for (const a of sorted) {
    const e = lower(a.email);
    if (!e) issues.push({ applicant_id: a.applicant_id, partner_id: a.partner_id, issue: 'missing email', detail: `${a.first_name} ${a.last_name}` });
    else if (!validEmail(e)) issues.push({ applicant_id: a.applicant_id, partner_id: a.partner_id, issue: 'invalid email', detail: a.email });
    if (!String(a.programme ?? '').trim()) issues.push({ applicant_id: a.applicant_id, partner_id: a.partner_id, issue: 'missing programme', detail: `${a.first_name} ${a.last_name}` });
    if (!known.has(a.partner_id)) issues.push({ applicant_id: a.applicant_id, partner_id: a.partner_id, issue: 'unknown partner', detail: a.partner_id });
    if (e && validEmail(e)) {
      const first = firstByEmail.get(e);
      if (first && first.partner_id !== a.partner_id && first.intake === a.intake) {
        duplicates.add(a.applicant_id);
        issues.push({ applicant_id: a.applicant_id, partner_id: a.partner_id, issue: 'claimed by two partners',
          detail: `${a.first_name} ${a.last_name} was first submitted by ${first.partner_id} (${first.applicant_id}) on ${first.created}` });
      } else if (!first) firstByEmail.set(e, a);
    }
  }
  return { issues, duplicates };
}

// ---------- 2. funnel and conversion (sales analytics) ----------
function funnel(rows) {
  const reached = STAGES.map((_, i) => rows.filter(r => stageIdx(r.stage) >= i).length);
  const f = Object.fromEntries(STAGES.map((s, i) => [s, reached[i]]));
  f.application_to_enrolment = pct(f.enrolled, f.applied);
  f.enquiry_to_enrolment = pct(f.enrolled, f.enquiry);
  f.step = STAGES.slice(1).map((s, i) => ({ from: STAGES[i], to: s, rate: pct(reached[i + 1], reached[i]) }));
  f.weakest_step = f.step.filter(x => x.rate !== null).sort((a, b) => a.rate - b.rate)[0] || null;
  return f;
}
// why applicants stopped: counts per reason, biggest first (optionally only those who stopped at one stage)
function lostReasons(rows, stage) {
  const lost = rows.filter(r => lower(r.status) === 'lost' && (!stage || lower(r.stage) === stage));
  const m = {};
  for (const r of lost) { const k = String(r.lost_reason || 'no reason recorded').trim() || 'no reason recorded'; m[k] = (m[k] || 0) + 1; }
  return Object.entries(m).map(([reason, count]) => ({ reason, count, share: pct(count, lost.length) })).sort((x, y) => y.count - x.count);
}
const groupBy = (rows, key) => rows.reduce((m, r) => ((m[r[key]] ||= []).push(r), m), {});

// ---------- 3. main ----------
function analyse(partners, applicants, asOf) {
  const { issues, duplicates } = checkData(applicants, partners);
  const rows = applicants.filter(a => !duplicates.has(a.applicant_id));
  const intakes = [...new Set(rows.map(r => r.intake))].sort();
  const openIntake = intakes.find(i => rows.some(r => r.intake === i && lower(r.status) === 'open'));
  const done = intakes.filter(i => i !== openIntake);
  const hist = rows.filter(r => done.includes(r.intake));
  const open = rows.filter(r => r.intake === openIntake && lower(r.status) === 'open');
  const [prevIntake, lastIntake] = done.slice(-2);

  // forecast: P(enrol | reached stage) from finished intakes, applied to every open applicant at their current stage
  const pEnrol = Object.fromEntries(STAGES.slice(0, 4).map((s, i) => {
    const reachedS = hist.filter(r => stageIdx(r.stage) >= i);
    return [s, reachedS.length ? reachedS.filter(r => lower(r.status) === 'enrolled').length / reachedS.length : 0];
  }));
  const expected = rs => Math.round(rs.reduce((s, r) => s + (pEnrol[lower(r.stage)] || 0), 0) * 10) / 10;

  const byIntake = done.map(i => ({ intake: i, ...funnel(rows.filter(r => r.intake === i)) }));
  const byCountry = Object.entries(groupBy(hist, 'country')).map(([country, rs]) => ({
    country, ...funnel(rs), open: open.filter(r => r.country === country).length, forecast: expected(open.filter(r => r.country === country)),
    lost_reasons: lostReasons(rs).slice(0, 3),
  })).sort((a, b) => b.enrolled - a.enrolled);

  const partnersOut = partners.map(p => {
    const h = hist.filter(r => r.partner_id === p.partner_id), o = open.filter(r => r.partner_id === p.partner_id);
    const f = funnel(h);
    const conv = i => { const rs = rows.filter(r => r.partner_id === p.partner_id && r.intake === i); const ff = funnel(rs); return { apps: ff.applied, rate: ff.application_to_enrolment }; };
    const prev = conv(prevIntake), last = conv(lastIntake);
    let tier = 'B';
    if (f.applied < 5) tier = 'New';
    else if (f.applied >= 10 && f.application_to_enrolment >= 40) tier = 'A';
    else if (f.applied >= 10 && f.application_to_enrolment < 15) tier = 'C';
    return { partner_id: p.partner_id, name: p.name, type: p.type, country: p.country, owner: p.owner, last_contact: p.last_contact,
      days_since_contact: days(p.last_contact, asOf), applications: f.applied, enrolled: f.enrolled, conversion: f.application_to_enrolment,
      conversion_prev: prev.rate, conversion_last: last.rate, apps_prev: prev.apps, apps_last: last.apps,
      open: o.length, forecast: expected(o), tier, lost_reasons: lostReasons(h).slice(0, 3),
      by_intake: done.map(i => ({ intake: i, ...funnel(rows.filter(r => r.partner_id === p.partner_id && r.intake === i)) })),
      duplicate_claims: issues.filter(x => x.issue === 'claimed by two partners' && x.partner_id === p.partner_id).length };
  });

  // ---------- 4. who to contact this week (partner management, multi-channel follow-up) ----------
  const actions = [];
  for (const p of partnersOut) {
    const first = p.name;
    if (p.days_since_contact > SILENT_DAYS && p.open >= MIN_OPEN)
      actions.push({ partner_id: p.partner_id, partner: p.name, owner: p.owner, priority: 1, channel: 'Call + WhatsApp',
        why: `${p.open} open applicants, no contact for ${p.days_since_contact} days`,
        message: `Hi ${first} team, checking in on your ${p.open} applicants for the ${openIntake} intake. Can we have a 15-minute call this week to see who needs help with documents or the deposit?` });
    if (p.apps_prev >= MIN_APPS && p.apps_last >= MIN_APPS && p.conversion_prev - p.conversion_last >= DROP_POINTS)
      actions.push({ partner_id: p.partner_id, partner: p.name, owner: p.owner, priority: 2, channel: 'Call',
        why: `conversion fell from ${p.conversion_prev}% (${prevIntake}) to ${p.conversion_last}% (${lastIntake})`,
        message: `Call notes: ask what changed since ${prevIntake} (student profile, visa delays, competing offers) and agree one fix for ${openIntake}.` });
    if (p.duplicate_claims)
      actions.push({ partner_id: p.partner_id, partner: p.name, owner: p.owner, priority: 2, channel: 'Email',
        why: `${p.duplicate_claims} applicant(s) also submitted by another partner`,
        message: `Dear ${first} team, one of your recent applicants was already registered by another partner. Could you send us your first contact date and the student's confirmation, so we can assign the application correctly?` });
    if (p.tier === 'A')
      actions.push({ partner_id: p.partner_id, partner: p.name, owner: p.owner, priority: 3, channel: 'Email',
        why: `top partner: ${p.conversion}% of applications enrol`,
        message: `Dear ${first} team, thank you for the strong results. Attached is the ${openIntake} intake update with programmes, deadlines and scholarships for your students.` });
  }
  actions.sort((a, b) => a.priority - b.priority || a.partner_id.localeCompare(b.partner_id));

  // ---------- 5. totals and recommendations (sales forecast, process optimisation) ----------
  const forecastTotal = expected(open);
  const lastDone = byIntake[byIntake.length - 1];
  const big = byCountry.filter(c => c.applied >= 15);
  const best = [...big].sort((a, b) => b.application_to_enrolment - a.application_to_enrolment)[0];
  const weakVol = [...big].sort((a, b) => b.applied - a.applied).find(c => c.application_to_enrolment < 20);
  const silent = actions.filter(a => a.priority === 1);
  const recommendations = [];
  if (best) recommendations.push(`Grow ${best.country}: ${best.application_to_enrolment}% of applications enrol (${best.enrolled} of ${best.applied}), the best rate of all countries with 15+ applications. Add one more partner there.`);
  if (weakVol) {
    const why = lostReasons(hist.filter(r => r.country === weakVol.country), weakVol.weakest_step.from)[0];
    recommendations.push(`Fix the ${weakVol.weakest_step.from} → ${weakVol.weakest_step.to} step in ${weakVol.country}: most applications (${weakVol.applied}) but only ${weakVol.application_to_enrolment}% enrol; only ${weakVol.weakest_step.rate}% move from ${weakVol.weakest_step.from} to ${weakVol.weakest_step.to}`
      + (why ? `, most often because of "${why.reason}" (${why.count} applicants).` : '.'));
  }
  if (silent.length) recommendations.push(`Call ${silent.length} silent partner(s) this week: together they hold ${silent.reduce((s, a) => s + partnersOut.find(p => p.partner_id === a.partner_id).open, 0)} open applicants for ${openIntake}.`);
  const dupCount = issues.filter(x => x.issue === 'claimed by two partners').length;
  if (dupCount) recommendations.push(`Agree a "first registration wins" rule with partners: ${dupCount} applicants were submitted by two partners, which risks double commission.`);

  const summary = { as_of: asOf, open_intake: openIntake, last_intake: lastIntake, applicants: applicants.length,
    enrolled_last_intake: lastDone.enrolled, conversion_last_intake: lastDone.application_to_enrolment,
    open_applicants: open.length, forecast_enrolments: forecastTotal, partners: partners.length,
    tier_a: partnersOut.filter(p => p.tier === 'A').length, tier_c: partnersOut.filter(p => p.tier === 'C').length,
    actions: actions.length, data_issues: issues.length, duplicate_claims: dupCount };
  const reasonsByStage = Object.fromEntries(STAGES.slice(0, 4).map(st => [st, lostReasons(hist, st)]));
  return { summary, byIntake, byCountry, partners: partnersOut, actions, issues, recommendations, reasonsByStage,
           pEnrol: Object.fromEntries(Object.entries(pEnrol).map(([k, v]) => [k, Math.round(v * 1000) / 10])) };
}

// every applicant with its status explained, for the dashboard (not needed for the email)
const NEXT = { enquiry: 'send programme information and invite to apply', applied: 'check documents are complete',
               offer: 'remind about the deposit deadline', deposit: 'support the visa appointment' };
function applicantView(applicants, partners, asOf) {
  const { issues, duplicates } = checkData(applicants, partners);
  const issueOf = Object.fromEntries(issues.map(i => [i.applicant_id, i.issue]));
  return applicants.map(a => ({ id: a.applicant_id, partner: a.partner_id, name: `${a.first_name} ${a.last_name}`, email: a.email,
    country: a.country, programme: a.programme, intake: a.intake, stage: a.stage, status: a.status, created: a.created,
    days: days(a.created, asOf), why: lower(a.status) === 'lost' ? a.lost_reason : lower(a.status) === 'open' ? 'next step: ' + NEXT[lower(a.stage)] : 'enrolled',
    issue: issueOf[a.applicant_id] || '', counted: !duplicates.has(a.applicant_id) }));
}

if (typeof module !== 'undefined') module.exports = { analyse, funnel, checkData, lostReasons, applicantView, STAGES };
