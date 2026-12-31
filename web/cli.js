#!/usr/bin/env node
// Command-line face of the JavaScript port (the code the browser verifier runs).
//   node web/cli.js RECORD.json              the report as JSON (the conformance runner's input)
//   node web/cli.js --chain LATEST.json EARLIER.json ...   chain verification, as the page does it
// Public verifier edition, 2026-12-31. Use the same module as the interactive demo.
const fs = require('fs');
const wm = require('../docs/witmark.js');
(async () => {
  const args = process.argv.slice(2);
  if (!args.length || (args[0] === '--chain' ? args.length < 2 : args.length !== 1)) {
    console.error('Usage: node web/cli.js RECORD.json | --chain LATEST.json EARLIER.json ...');
    process.exitCode = 2;
    return;
  }
  const read = p => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(p));
  if (args[0] === '--chain') {
    const recs = [];
    for (const p of args.slice(1)) {
      try { recs.push([p, wm.loads(read(p))]); }
      catch (e) { console.log(p + ': cannot be read as a record: ' + e.message); process.exit(2); }
    }
    const rep = await wm.verifyChain(recs);
    for (const c of rep.chain) console.log('version ' + c.version + '  ' + c.digest + '  ' + c.file);
    for (const e of rep.errors) console.log('ERROR    ' + e.at + '  ' + e.message);
    for (const w of rep.warnings) console.log('warning  ' + w.at + '  ' + w.message);
    console.log(rep.errors.length ? 'chain NOT verified (' + rep.errors.length + ' errors)' : 'chain verified (0 errors, ' + rep.warnings.length + ' warnings)');
    process.exit(rep.errors.length ? 1 : 0);
  }
  const text = read(args[0]);
  let rec; try { rec = wm.loads(text); } catch (e) { console.log(JSON.stringify({ conforms: false, readable: false, message: e.message })); process.exit(2); }
  const rep = await wm.validate(rec);
  const out = { conforms: rep.ok, readable: true, errors: rep.errors, warnings: rep.warnings };
  if (rec && typeof rec === 'object' && !Array.isArray(rec)) out.digest = await wm.digest(rec); // defined for an object record only (T1)
  console.log(JSON.stringify(out));
  process.exitCode = rep.ok ? 0 : 1;
})().catch(error => {
  console.log(JSON.stringify({ conforms: false, readable: false, message: error.message }));
  process.exitCode = 2;
});
