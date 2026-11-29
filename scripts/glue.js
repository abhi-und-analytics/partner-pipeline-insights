// ---- n8n glue: inputs from the two "Read" nodes, output = the status email (runs twice a day, 08:00 and 13:00) ----
const partners = $('Read partners').all().map(i => i.json);
const applicants = $input.all().map(i => i.json);
const now = new Date();
const asOf = now.toISOString().slice(0, 10);
const greeting = now.getHours() < 12 ? 'Good morning team' : 'Good afternoon team';
const R = analyse(partners, applicants, asOf);
const S = R.summary;

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const td = 'padding:6px 9px;border-bottom:1px solid #e3e6eb;vertical-align:top;';
const th = 'text-align:left;padding:6px 9px;background:#f5f7fa;color:#5b6472;font-size:12px;';
const tile = (n, label, c) => `<td style="${td}"><b style="font-size:20px;color:${c || '#14181f'}">${n}</b><br>${label}</td>`;
const table = (head, rows) => `<table style="border-collapse:collapse;width:100%;font-size:13px"><tr>${head.map(h => `<th style="${th}">${h}</th>`).join('')}</tr>${rows}</table>`;
const prio = { 1: ['THIS WEEK', '#c83232'], 2: ['SOON', '#b87800'], 3: ['RELATIONSHIP', '#228b54'] };

const actions = R.actions.map(a => `<tr><td style="${td}"><b>${esc(a.partner)}</b><br><span style="color:#5b6472">${esc(a.partner_id)} · ${esc(a.owner)}</span></td>
  <td style="${td}"><span style="white-space:nowrap;background:${prio[a.priority][1]};color:#fff;border-radius:10px;padding:2px 8px;font-size:12px;font-weight:bold">${prio[a.priority][0]}</span><br>${esc(a.channel)}</td>
  <td style="${td}">${esc(a.why)}</td><td style="${td}color:#5b6472">${esc(a.message)}</td></tr>`).join('');
const countries = R.byCountry.map(c => `<tr><td style="${td}"><b>${esc(c.country)}</b></td><td style="${td}text-align:right">${c.applied}</td>
  <td style="${td}text-align:right">${c.enrolled}</td><td style="${td}text-align:right"><b>${c.application_to_enrolment ?? '–'}%</b></td>
  <td style="${td}">${c.weakest_step ? `${esc(c.weakest_step.from)} → ${esc(c.weakest_step.to)} (${c.weakest_step.rate}%)` : '–'}</td>
  <td style="${td}text-align:right">${c.open}</td><td style="${td}text-align:right">${c.forecast}</td></tr>`).join('');
const issues = R.issues.map(i => `<tr><td style="${td}">${esc(i.applicant_id)}</td><td style="${td}">${esc(i.partner_id)}</td><td style="${td}"><b>${esc(i.issue)}</b></td><td style="${td}">${esc(i.detail)}</td></tr>`).join('');

// what is missing or challenging right now (shown first, and in the subject line)
const callNow = R.actions.filter(a => a.priority === 1);
const drops = R.actions.filter(a => a.why.startsWith('conversion fell'));
const alerts = [];
if (callNow.length) alerts.push(`${callNow.length} partner(s) with open applicants have not been contacted for 3+ weeks: ${callNow.map(a => esc(a.partner)).join(', ')}`);
if (S.duplicate_claims) alerts.push(`${S.duplicate_claims} student(s) submitted by two partners (commission risk)`);
const missing = S.data_issues - S.duplicate_claims;
if (missing) alerts.push(`${missing} applicant record(s) with missing or wrong data`);
if (drops.length) alerts.push(`conversion dropped at ${drops.map(a => esc(a.partner)).join(', ')}`);
const attention = alerts.length
  ? `<div style="border-left:4px solid #c83232;background:#fdf2f2;padding:10px 14px;margin:10px 0"><b>Needs attention now</b><ul style="margin:6px 0 0 18px;padding:0">${alerts.map(a => `<li>${a}</li>`).join('')}</ul></div>`
  : `<div style="border-left:4px solid #228b54;background:#f0f9f4;padding:10px 14px;margin:10px 0"><b>All clear:</b> no missing data and no partner waiting for contact.</div>`;

const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#14181f;max-width:980px">
<p>${greeting},</p>
<p>Here is the current partner and pipeline status for the <b>${esc(S.open_intake)}</b> intake.</p>
${attention}
<table style="border-collapse:collapse;font-size:14px;margin-bottom:6px"><tr>
${tile(S.enrolled_last_intake, `enrolled in ${esc(S.last_intake)} (${S.conversion_last_intake}% of applications)`)}
${tile(S.open_applicants, `open applicants for ${esc(S.open_intake)}`, '#1f5c99')}
${tile(Math.round(S.forecast_enrolments), `expected enrolments for ${esc(S.open_intake)}`, '#228b54')}
${tile(R.actions.filter(a => a.priority === 1).length, 'partners to call this week', '#c83232')}
${tile(S.data_issues, 'data issues to fix', '#b87800')}</tr></table>
<h3 style="margin:18px 0 6px">What the numbers say</h3>
<ol style="margin:0 0 0 18px;padding:0">${R.recommendations.map(r => `<li style="margin-bottom:4px">${esc(r)}</li>`).join('')}</ol>
<h3 style="margin:18px 0 6px">Partners to contact (${R.actions.length})</h3>
${table(['Partner', 'When / channel', 'Why', 'Suggested message'], actions)}
<h3 style="margin:18px 0 6px">Countries: last two intakes</h3>
${table(['Country', 'Applications', 'Enrolled', 'Conversion', 'Weakest step', `Open ${esc(S.open_intake)}`, 'Expected'], countries)}
<h3 style="margin:18px 0 6px">Data to fix in the CRM (${R.issues.length})</h3>
${table(['Applicant', 'Partner', 'Issue', 'Detail'], issues)}
<p style="color:#5b6472">Forecast: each open applicant counts with the share of past applicants at the same stage who enrolled
(enquiry ${R.pEnrol.enquiry}%, applied ${R.pEnrol.applied}%, offer ${R.pEnrol.offer}%, deposit ${R.pEnrol.deposit}%). Nothing was sent to partners automatically.</p>
<p style="color:#5b6472;font-size:12px">Partner Pipeline Insights (n8n). Portfolio demo with synthetic data.</p></div>`;

const status = alerts.length ? `${alerts.length} item(s) need attention` : 'all clear';
return [{ json: { subject: `Sales status ${asOf} ${now.toTimeString().slice(0, 5)}: ${status} · ${Math.round(S.forecast_enrolments)} expected for ${S.open_intake}`, html, summary: S } }];
