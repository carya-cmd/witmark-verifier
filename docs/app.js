'use strict';
const byId = id => document.getElementById(id);
const choices = [...document.querySelectorAll('button[data-mode]')];
let sequence = 0;
let localSequence = 0;
let currentUrl;

function showQuote(target, text) {
  const node = byId(target);
  node.replaceChildren();
  const match = text.match(/\b(time|costs)\b/);
  if (!match) {
    node.textContent = text;
    return;
  }
  const word = document.createElement('mark');
  word.textContent = match[0];
  word.classList.toggle('bad', match[0] === 'costs');
  node.append(text.slice(0, match.index), word, text.slice(match.index + match[0].length));
}

function reportLines(report) {
  return [...report.errors, ...report.warnings].slice(0, 10)
    .map(issue => [issue.rule, issue.at, issue.message].filter(Boolean).join(' · ')).join('\n');
}

async function select(mode) {
  const selected = ++sequence;
  choices.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
  const json = JSON.stringify(window.examples[mode], null, 2) + '\n';
  const record = witmark.loads(json);
  showQuote('source', record.passages[0].quote);
  showQuote('claim', record.subject.claim_text);
  const limit = record.findings[0].not_supported;
  byId('limit').textContent = limit || 'This finding no longer states a limit.';
  byId('limit').classList.toggle('missing', !limit);
  byId('revised').hidden = mode !== 'pilot.v2';
  byId('revised').textContent = record.passages[1]?.quote || '';
  byId('record').textContent = json;
  if (currentUrl) URL.revokeObjectURL(currentUrl);
  currentUrl = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  byId('download').href = currentUrl;
  byId('download').download = mode + '.json';
  byId('verdict').textContent = 'Checking…';
  byId('explain').textContent = '';
  byId('detail').textContent = '';
  const report = await witmark.validate(record);
  const chain = mode === 'pilot.v2' ? await witmark.verifyChain([
    ['pilot.v2.json', record], ['pilot.v1.json', witmark.loads(JSON.stringify(window.examples['pilot.v1']))]
  ]) : null;
  if (selected !== sequence) return;
  const ok = report.ok && (!chain || chain.errors.length === 0);
  const failures = [...report.errors, ...(chain?.errors || [])];
  document.querySelector('.result').classList.toggle('bad', !ok);
  let heading = 'Record conforms';
  let note = 'The quoted claim matches the passage. The supplier reported time saved. The record makes clear why the same percentage cannot be claimed for costs.';
  if (failures.some(e => e.rule === 'T8')) {
    heading = 'Quotation mismatch';
    note = 'The source says time. The claim says costs. A valid file digest cannot make those words agree.';
  } else if (failures.some(e => e.rule === 'T6')) {
    heading = 'Missing limit';
    note = 'The quotation is exact. The finding still fails because it no longer tells the reader what the evidence leaves open.';
  } else if (!ok) {
    heading = 'Verification failed';
    note = reportLines(report) + (chain ? reportLines(chain) : '');
  } else if (chain) {
    heading = 'Revision verified';
    note = 'Version 2 points to the exact first record. The added figures support the time calculation. Payroll could still be unchanged.';
  }
  byId('verdict').textContent = heading;
  byId('explain').textContent = note;
  const details = [];
  if (chain && ok) details.push('Version 2 → Version 1 · Both records checked');
  for (const failure of failures) details.push([failure.rule, failure.at].filter(Boolean).join(' · '));
  for (const warning of report.warnings) details.push(warning.rule + ' warning · ' + warning.message);
  byId('detail').textContent = details.join('\n');
}

function run(mode) {
  select(mode).catch(() => {
    byId('verdict').textContent = 'Check unavailable';
    byId('explain').textContent = 'Use an up-to-date browser with Web Crypto or try the Python verifier.';
  });
}
choices.forEach(button => button.addEventListener('click', () => run(button.dataset.mode)));
byId('file').addEventListener('change', async event => {
  const selected = ++localSequence;
  const file = event.target.files[0];
  const status = byId('local');
  status.textContent = '';
  if (!file) return;
  if (file.size > 2000000) {
    status.textContent = 'This example accepts up to 2 MB. For larger records use the Python verifier.';
    return;
  }
  status.textContent = 'Checking…';
  try {
    const input = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(await file.arrayBuffer());
    const report = await witmark.validate(witmark.loads(input));
    if (selected !== localSequence) return;
    const title = report.ok ? 'Record conforms' : 'Record does not conform';
    status.textContent = [title, report.errors.length + ' errors · ' + report.warnings.length + ' warnings',
      reportLines(report), report.errors.length + report.warnings.length > 10 ? 'Showing the first 10 issues.' : ''].filter(Boolean).join('\n');
  } catch (error) {
    if (selected === localSequence) status.textContent = 'Could not check this record. ' + error.message;
  }
});
run('pilot.v1');
