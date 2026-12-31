/* Witmark public verifier, 2026-12-31. Reads formats 0.1 and 0.2.
   Based on the Witness Mark JavaScript validator. This edition omits record creation
   and skips malformed outside lists in the prose check.
   For equivalent cases in both implementations, see conformance/cases.json. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.witmark = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FORMAT = 'witmark/0.2';        // the current version
  const FORMAT_0_1 = 'witmark/0.1';    // still validated, by the rules it had
  const FORMATS = [FORMAT_0_1, FORMAT];
  const CANONICALIZATION = 'witmark/0.1';  // the canonical form has not changed since 0.1
  const OPTIONAL_FIELDS_0_2 = ['inquiry', 'subject_contacted'];
  const STEP_KINDS = ['search', 'read', 'request', 'compare', 'check'];
  const STEP_OUTCOMES = ['found', 'not_found', 'failed', 'answered', 'planned'];
  const DROP_GROUNDS = ['constraint', 'choice', 'answered_elsewhere', 'not_reached'];
  const STEP_FIELDS = ['id', 'at', 'by', 'kind', 'question', 'prompted_by', 'would_separate', 'if_supported', 'if_not', 'result', 'outcome', 'depends_on', 'dropped', 'note'];
  const STEP_TEXT_FIELDS = ['question', 'if_supported', 'if_not', 'depends_on', 'note'];
  const EXTENSIONS_0_1 = [['x_inquiry', 'inquiry'], ['x_subject_contacted', 'subject_contacted'], ['x_elicited_by', 'elicited_by'], ['x_contact_note', 'contact_note']];
  const ENGAGEMENT_FIELDS = ['commissioning_party', 'payer', 'evidence_suppliers', 'scope_set_by', 'agreed_scope_limitations',
    'access_restrictions', 'reporting_restrictions', 'examination_author', 'reviewer', 'review_status'];
  const TOP_FIELDS = ['format', 'record_id', 'version', 'supersedes', 'title', 'as_of', 'subject', 'scope', 'engagement',
    'assistance', 'sources', 'passages', 'absences', 'findings', 'reviews', 'limits', 'integrity'];
  const SOURCE_KINDS = ['archive_capture', 'correspondence', 'dataset', 'document', 'listing', 'observation'];
  const BASIS_TYPES = new Set(['passage', 'absence', 'comparison']);
  const REVIEW_KINDS = new Set(['human', 'automated']);
  const FORBIDDEN_TOKENS = new Set(['score', 'scores', 'scorecard', 'rating', 'ratings', 'grade', 'grades', 'aggregate', 'aggregates', 'verdict', 'verdicts']);
  const PLACEHOLDERS = new Set(['', '-', '--', 'n/a', 'na', 'tbd', 'tbc', 'todo', '?', 'x']);
  const FINDING_TEXT_FIELDS = ['relation', 'controls', 'open', 'conclusion', 'supported', 'not_supported', 'next_check', 'reopen_if'];
  const SINGLE_SPAN = /(?<![A-Za-z0-9])‘([^‘’]+)’(?![A-Za-z])/g;
  const OTHER_MARKS = /[«»„‚‹›]/;
  const ELLIPSIS = /\s*(?:…|\.\.\.)\s*/;
  const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  const DATETIME_RE = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|([+-])(\d{2}):(\d{2})))?$/;
  const CHECK_RESULTS = new Set(['found', 'not_found', 'not_checked']);
  const HEX64 = /^[0-9a-f]{64}$/;
  const ID_RE = /^[A-Za-z0-9_.:-]{1,120}$/;
  const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

  // ------------------------------------------------------------ reading
  class RecordReadError extends Error { constructor(m) { super(m); this.name = 'RecordReadError'; } }

  /* A strict JSON reader: rejects duplicate keys, NaN and Infinity, and remembers which numbers
     were written as integers, since JSON.parse would lose the difference between 1 and 1.0. */
  function loads(text) {
    const floats = new Set();
    let i = 0;
    const n = text.length;
    const ws = () => { while (i < n && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r')) i++; };
    const err = (m) => { throw new RecordReadError('Not valid JSON: ' + m + ' at position ' + i); };
    function value(path) {
      ws();
      if (i >= n) err('unexpected end');
      const c = text[i];
      if (c === '{') return object(path);
      if (c === '[') return array(path);
      if (c === '"') return string();
      if (c === 't' && text.startsWith('true', i)) { i += 4; return true; }
      if (c === 'f' && text.startsWith('false', i)) { i += 5; return false; }
      if (c === 'n' && text.startsWith('null', i)) { i += 4; return null; }
      if (text.startsWith('NaN', i) || text.startsWith('Infinity', i) || text.startsWith('-Infinity', i))
        throw new RecordReadError((text.startsWith('NaN', i) ? 'NaN' : (text[i] === '-' ? '-Infinity' : 'Infinity')) + ' is not JSON. Numbers in a record are integers.');
      return number(path);
    }
    function number(path) {
      const m = /^-?(?:0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i, i + 400));
      if (!m) err('bad number');
      i += m[0].length;
      if (m[1] || m[2]) { floats.add(path); return parseFloat(m[0]); }
      if (m[0].replace('-', '').length > 15) {
        try { const b = BigInt(m[0]); if (b > BigInt(Number.MAX_SAFE_INTEGER) || b < -BigInt(Number.MAX_SAFE_INTEGER)) throw new RecordReadError('Not a readable record: integer too large to read exactly.'); } catch (e) { if (e instanceof RecordReadError) throw e; }
      }
      return parseInt(m[0], 10);
    }
    function string() {
      i++; let out = '';
      while (i < n) {
        const c = text[i];
        if (c === '"') { i++; return out; }
        if (c === '\\') {
          const d = text[i + 1];
          if (d === 'u') { const h = text.slice(i + 2, i + 6); if (!/^[0-9a-fA-F]{4}$/.test(h)) err('bad escape'); out += String.fromCharCode(parseInt(h, 16)); i += 6; continue; }
          const map = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
          if (!(d in map)) err('bad escape');
          out += map[d]; i += 2; continue;
        }
        if (c.charCodeAt(0) < 0x20) err('control character in string');
        out += c; i++;
      }
      err('unterminated string');
    }
    function array(path) {
      i++; const out = []; ws();
      if (text[i] === ']') { i++; return out; }
      for (;;) {
        out.push(value(path + '[' + out.length + ']')); ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === ']') { i++; return out; }
        err('expected , or ]');
      }
    }
    function object(path) {
      i++; const out = {}; ws();
      if (text[i] === '}') { i++; return out; }
      for (;;) {
        ws(); if (text[i] !== '"') err('expected a key');
        const k = string(); ws();
        if (text[i] !== ':') err('expected :'); i++;
        if (Object.prototype.hasOwnProperty.call(out, k)) throw new RecordReadError('Duplicate key ' + pyrepr(k) + ' in one object. A record must have one value per key.');
        out[k] = value(path + '.' + k); ws();
        if (text[i] === ',') { i++; continue; }
        if (text[i] === '}') { i++; return out; }
        err('expected , or }');
      }
    }
    const v = value('$'); ws();
    if (i < n) err('trailing characters');
    if (v && typeof v === 'object') Object.defineProperty(v, '__floats', { value: floats, enumerable: false });
    return v;
  }

  function pyrepr(s) {
    if (typeof s !== 'string') return String(s);
    const q = (s.includes("'") && !s.includes('"')) ? '"' : "'";
    let out = '';
    for (const ch of s) {
      if (ch === '\\') out += '\\\\';
      else if (ch === q) out += '\\' + q;
      else if (ch === '\n') out += '\\n'; else if (ch === '\r') out += '\\r'; else if (ch === '\t') out += '\\t';
      else if (ch.codePointAt(0) < 0x20 || ch.codePointAt(0) === 0x7f) out += '\\x' + ch.codePointAt(0).toString(16).padStart(2, '0');
      else out += ch;
    }
    return q + out + q;
  }

  // ------------------------------------------------------------ canonical form and digest
  function cmpCodePoints(a, b) {
    const A = Array.from(a), B = Array.from(b);
    const m = Math.min(A.length, B.length);
    for (let k = 0; k < m; k++) { const d = A[k].codePointAt(0) - B[k].codePointAt(0); if (d) return d; }
    return A.length - B.length;
  }
  function escapeString(s) {
    let out = '"';
    for (let k = 0; k < s.length; k++) {
      const c = s[k], code = s.charCodeAt(k);
      if (c === '"') out += '\\"'; else if (c === '\\') out += '\\\\';
      else if (code === 8) out += '\\b'; else if (code === 9) out += '\\t'; else if (code === 10) out += '\\n';
      else if (code === 12) out += '\\f'; else if (code === 13) out += '\\r';
      else if (code < 0x20) out += '\\u' + code.toString(16).padStart(4, '0');
      else out += c;
    }
    return out + '"';
  }
  function ser(v) {
    if (v === null) return 'null';
    if (v === true) return 'true';
    if (v === false) return 'false';
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
    if (typeof v === 'string') return escapeString(v);
    if (Array.isArray(v)) return '[' + v.map(ser).join(',') + ']';
    const keys = Object.keys(v).sort(cmpCodePoints);
    return '{' + keys.map(k => escapeString(k) + ':' + ser(v[k])).join(',') + '}';
  }
  function canonical(record) {
    const body = {};
    for (const k of Object.keys(record)) if (k !== 'integrity') body[k] = record[k];
    return ser(body);
  }
  async function sha256hex(text) {
    const bytes = new TextEncoder().encode(text);
    const subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : require('crypto').webcrypto.subtle;
    const buf = await subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function digest(record) { return sha256hex(canonical(record)); }
  // ------------------------------------------------------------ helpers
  class Report {
    constructor() { this.errors = []; this.warnings = []; }
    error(rule, at, message) { this.errors.push({ rule, at, message }); }
    warn(rule, at, message) { this.warnings.push({ rule, at, message }); }
    get ok() { return this.errors.length === 0; }
  }
  const isStr = x => typeof x === 'string';
  const isInt = (x, floats, path) => typeof x === 'number' && Number.isInteger(x) && !(floats && floats.has(path));
  const isDict = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const fold = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/ſ/g, 's');
  const text = x => isStr(x) && x.trim() !== '';
  const alnum = c => /[A-Za-z0-9]/.test(c || '');
  const namesWord = (hay, name) => {  // does hay contain name as a whole word, case folded? (validate._names)
    if (!isStr(hay) || !text(name)) return false;
    const h = fold(hay), n = fold(name);
    for (let i = h.indexOf(n); i >= 0; i = h.indexOf(n, i + 1)) if (!alnum(h[i - 1]) && !alnum(h[i + n.length])) return true;
    return false;
  };
  const placeholder = x => isStr(x) && PLACEHOLDERS.has(fold(x.trim()));
  function pydate(x) {
    if (!isStr(x)) return null;
    const m = DATE_RE.exec(x); if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1 || mo < 1 || mo > 12 || d < 1) return null;
    const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    if (d > dim) return null;
    return x;  // ISO strings compare correctly
  }
  class Instant { constructor(day, at) { this.day = day; this.at = at === undefined ? null : at; }
    laterThan(o) { if (this.at !== null && o.at !== null) return this.at > o.at; return this.day > o.day; } }
  function when(x) {
    if (!isStr(x)) return null;
    const m = DATETIME_RE.exec(x); if (!m) return null;
    const day = pydate(m[1]);
    if (day === null || m[2] === undefined) return day ? new Instant(day) : null;
    const hh = +m[2], mm = +m[3], ss = +(m[4] || 0);
    if (hh > 23 || mm > 59 || ss > 59) return null;
    let offMin = 0;
    if (m[6] !== 'Z') { const oh = +m[8], om = +m[9]; if (oh > 23 || om > 59) return null; offMin = (oh * 60 + om) * (m[7] === '-' ? -1 : 1); }
    const frac = parseInt((m[5] || '0').padEnd(6, '0').slice(0, 6), 10);
    const [y, mo, d] = m[1].split('-').map(Number);
    const micros = (Date.UTC(y, mo - 1, d, hh, mm, ss) - offMin * 60000) * 1000 + frac;
    return new Instant(day, micros);
  }
  function tokens(key) {
    const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
    return new Set(spaced.split(/[^A-Za-z0-9]+/).filter(Boolean).map(fold));
  }
  function walk(node, path, rep, floats) {
    if (isDict(node)) {
      for (const k of Object.keys(node)) {
        for (const t of tokens(k)) if (FORBIDDEN_TOKENS.has(t)) { rep.error('T7', path + '.' + k, 'Records carry findings, not scores, ratings, grades, verdicts or aggregates.'); break; }
        walk(node[k], path + '.' + k, rep, floats);
      }
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, path + '[' + i + ']', rep, floats));
    } else if (typeof node === 'number') {
      if (!Number.isFinite(node)) rep.error('T13', path, 'NaN and Infinity are not JSON.');
      else if (!Number.isInteger(node) || (floats && floats.has(path))) rep.error('T13', path, 'Numbers in a record are integers.');
    } else if (isStr(node)) {
      if (LONE_SURROGATE.test(node)) { rep.error('T13', path, 'Text contains a lone surrogate and cannot be encoded as UTF-8.'); return; }
      if (node.normalize('NFC') !== node) rep.error('T13', path, 'Text must be in Unicode normalization form NFC.');
    }
  }
  function quotes(t) {
    let depth = 0, start = null; const spans = [];
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (ch === '“') { depth++; if (depth > 1) throw new Error('Nested double quotation marks. Use single marks for a quotation inside a quotation.'); start = i + 1; }
      else if (ch === '”') { if (depth === 0) throw new Error('Unbalanced curly quotation marks.'); depth--; spans.push([start - 1, i + 1, t.slice(start, i)]); }
    }
    if (depth) throw new Error('Unbalanced curly quotation marks.');
    if ((t.split('"').length - 1) % 2) throw new Error('Unbalanced straight double quotation marks.');
    for (const m of t.matchAll(/"([^"]*)"/g)) spans.push([m.index, m.index + m[0].length, m[1]]);
    const inside = pos => spans.some(([a, b]) => a < pos && pos < b);
    for (const m of t.matchAll(SINGLE_SPAN)) if (!inside(m.index)) spans.push([m.index, m.index + m[0].length, m[1]]);
    return spans.map(x => x[2]);
  }
  function resolves(span, corpus, doFold) {
    span = span.trim().replace(/[.,;:!?…]+$/, '');
    if (!span.includes('…') && span.endsWith('...')) span = span.slice(0, -3);
    if (span.trim().length < 2) return 'too short to verify';
    const variants = [span];
    if (span.includes('‘')) variants.push(span.replace(/‘/g, '“').replace(/’(?![A-Za-z])/g, '”'));
    for (const v of variants) {
      const parts = v.split(ELLIPSIS).filter(p => p.trim());
      for (const c of corpus) {
        const hay = doFold ? fold(c) : c;
        let pos = 0, ok = true;
        for (const p of parts) {
          const needle = doFold ? fold(p) : p;
          const k = hay.indexOf(needle, pos);
          if (k < 0) { ok = false; break; }
          pos = k + needle.length;
        }
        if (ok && parts.length) return null;
      }
    }
    return 'does not match';
  }
  const pystr = x => x === null ? 'None' : x === true ? 'True' : x === false ? 'False' : (typeof x === 'object' ? JSON.stringify(x) : String(x));

  // ------------------------------------------------------------ the rules
  async function validate(record) {
    const rep = new Report();
    try { await _validate(record, rep); }
    catch (e) { rep.error('T0', '$', 'The validator could not finish (' + (e && e.pyname || (e && e.name) || 'Error') + ': ' + (e && e.message) + '). The record is not well formed.'); }
    return rep;
  }
  function keyError(k) { const e = new Error(pyrepr(k)); e.pyname = 'KeyError'; return e; }
  function need(obj, k) { if (!isDict(obj) || !(k in obj)) throw keyError(k); return obj[k]; }

  async function _validate(record, rep) {
    if (!isDict(record)) { rep.error('T1', '$', 'A record is a JSON object.'); return; }
    const floats = record.__floats || null;
    for (const k of TOP_FIELDS) if (!(k in record)) rep.error('T1', '$.' + k, 'Required field is missing.' + (k === 'supersedes' ? ' Use null for version 1.' : ''));
    const v02 = record.format === FORMAT;
    for (const k of Object.keys(record)) if (!TOP_FIELDS.includes(k) && !k.startsWith('x_') && !(v02 && OPTIONAL_FIELDS_0_2.includes(k))) rep.error('T1', '$.' + k, 'Unknown field. Extensions are named with the prefix x_.');
    if (rep.errors.length) return;
    walk(record, '$', rep, floats);

    if (!FORMATS.includes(record.format)) rep.error('T1', '$.format', 'Expected ' + FORMATS.join(' or ') + '.');
    if (!isStr(record.record_id) || !ID_RE.test(record.record_id)) rep.error('T1', '$.record_id', 'Use 1 to 120 letters, digits, and _ . : - only.');
    let version = record.version;
    if (!isInt(version, floats, '$.version') || version < 1) { rep.error('T1', '$.version', 'Version is a positive integer.'); version = null; }
    if (!text(record.title)) rep.error('T1', '$.title', 'State a title.');
    const as_of = pydate(record.as_of);
    if (!as_of) rep.error('T1', '$.as_of', 'Use an ISO date, YYYY-MM-DD.');
    const scope = record.scope;
    if (!isDict(scope) || !text(scope.inside) || !Array.isArray(scope.outside) || !scope.outside.every(text))
      rep.error('T1', '$.scope', 'Scope states what is inside (text) and lists what is outside (texts).');
    const limits = record.limits;
    if (!Array.isArray(limits) || !limits.length || !limits.every(text)) rep.error('T1', '$.limits', 'Limits is a non-empty list of statements.');

    // T2
    let eng = record.engagement;
    if (!isDict(eng)) { rep.error('T2', '$.engagement', 'Engagement is an object of the ten disclosures.'); eng = {}; }
    else {
      for (const f of ENGAGEMENT_FIELDS) if (!(f in eng)) rep.error('T2', '$.engagement.' + f, 'Disclosure missing. Use null when it is not recorded.');
      for (const f of Object.keys(eng)) if (!ENGAGEMENT_FIELDS.includes(f)) rep.error('T2', '$.engagement.' + f, 'Not one of the ten disclosures.');
      for (const f of ENGAGEMENT_FIELDS) { const v = eng[f]; if (f in eng && v !== null && (!text(v) || placeholder(v))) rep.error('T2', '$.engagement.' + f, 'Write the disclosure out (for example "None.") or use null for not recorded.'); }
      if (Object.keys(eng).length && ENGAGEMENT_FIELDS.every(f => eng[f] === null || eng[f] === undefined)) rep.warn('T2', '$.engagement', 'No disclosure is recorded.');
    }

    const ids = new Map();
    function register(kind, items, path) {
      const out = new Map();
      if (!Array.isArray(items)) { rep.error('T1', path, kind + ' is a list.'); return out; }
      items.forEach((it, i) => {
        const w = path + '[' + i + ']';
        if (!isDict(it) || !isStr(it.id) || !ID_RE.test(it.id)) { rep.error('T1', w + '.id', 'Each ' + kind + ' has an id of letters, digits, and _ . : -.'); return; }
        if (ids.has(it.id)) { rep.error('T11', w + '.id', 'Duplicate id ' + pyrepr(it.id) + ' (also in ' + ids.get(it.id) + ').'); return; }
        ids.set(it.id, path); out.set(it.id, [w, it]);
      });
      return out;
    }
    const sources = register('source', record.sources, '$.sources');
    const passages = register('passage', record.passages, '$.passages');
    const absences = register('absence', record.absences, '$.absences');
    const findings = register('finding', record.findings, '$.findings');
    const ref = (x, pool) => isStr(x) && pool.has(x);
    const unhashable = x => { if (Array.isArray(x) || isDict(x)) { const e = new Error("unhashable type: '" + (Array.isArray(x) ? 'list' : 'dict') + "'"); e.pyname = 'TypeError'; throw e; } return x; };

    // T3
    const retrieved = new Map();
    for (const [sid, [w, s]] of sources) {
      for (const k of ['title', 'kind', 'retrieval_method']) if (!text(s[k])) rep.error('T3', w + '.' + k, 'Sources state title, kind and how they were retrieved.');
      if (isStr(s.kind) && !SOURCE_KINDS.includes(s.kind)) rep.error('T3', w + '.kind', 'Kind is one of ' + SOURCE_KINDS.join(', ') + '.');
      const url = s.url === undefined ? null : s.url;
      if (url !== null && !(isStr(url) && /^https?:\/\/[^\s/]+\.[^\s]+$/.test(url))) rep.error('T3', w + '.url', 'A url is an http or https address.');
      if (url === null && !text(s.locator)) rep.error('T3', w, 'A source needs a url or another locator a reader can follow.');
      const r_on = when(s.retrieved_at);
      if (!r_on) rep.error('T3', w + '.retrieved_at', 'Record when the source was read: an ISO date, or date-time with offset.');
      else { retrieved.set(sid, r_on); if (as_of && r_on.day > as_of) rep.error('T14', w + '.retrieved_at', "Retrieved after the record's as_of date."); }
      if (s.read !== 'in_full' && s.read !== 'passages_used') rep.error('T3', w + '.read', 'State whether the source was read in_full or at passages_used.');
      if (s.kind === 'archive_capture') {
        if (!ref(s.capture_of, sources) || s.capture_of === sid) rep.error('T3', w + '.capture_of', 'An archive capture names another source in the record that it captures.');
        const c_on = when(s.captured_at);
        if (!c_on) rep.error('T3', w + '.captured_at', 'An archive capture states its capture time.');
        else if (r_on && c_on.laterThan(r_on)) rep.error('T14', w + '.captured_at', 'Captured after it was retrieved.');
      }
    }

    // T4
    for (const [, [w, p]] of passages) {
      if (!ref(p.source_ref, sources)) rep.error('T4', w + '.source_ref', 'Passage must cite a source in this record.');
      if (!text(p.quote)) rep.error('T4', w + '.quote', 'Passage needs the exact words.');
      if (!text(p.locator)) rep.warn('T4', w + '.locator', 'A locator (section, paragraph, page) helps a reader find the words.');
      const checks = p.checks;
      if (!Array.isArray(checks) || !checks.length) { rep.error('T4', w + '.checks', 'Record at least one check of the quotation against the source.'); continue; }
      checks.forEach((c, j) => {
        const cw = w + '.checks[' + j + ']';
        const on = isDict(c) ? when(c.checked_at) : null;
        if (!isDict(c) || !text(c.method) || !on) { rep.error('T4', cw, 'A check states its method and when it was made.'); return; }
        if (!CHECK_RESULTS.has(c.result)) rep.error('T4', cw + '.result', 'A check result is found, not_found or not_checked.');
        else if (c.result !== 'found') rep.error('T4', cw + '.result', 'This check recorded ' + c.result + '. A passage is relied on only when every check found it.');
        const src_on = isStr(p.source_ref) ? retrieved.get(p.source_ref) : null;
        if (as_of && on.day > as_of) rep.error('T14', cw + '.checked_at', "Checked after the record's as_of date.");
        if (src_on && src_on.laterThan(on)) rep.error('T14', cw + '.checked_at', 'Checked before the source was retrieved.');
      });
    }

    // T5
    for (const [, [w, a]] of absences) {
      let where = a.searched_in;
      if (!Array.isArray(where) || !where.length || !where.every(x => ref(x, sources))) { rep.error('T5', w + '.searched_in', 'List the sources searched; each must be in this record.'); where = []; }
      if (!text(a.method) || !when(a.checked_at)) rep.error('T5', w, 'An absence states the search method and when it was made.');
      else if (as_of && when(a.checked_at).day > as_of) rep.error('T14', w + '.checked_at', "Checked after the record's as_of date.");
      if (a.result !== 'not_found') rep.error('T5', w + '.result', 'An absence records result not_found.');
      const search = a.search;
      if (search === 'phrase') {
        if (!text(a.phrase)) rep.error('T5', w + '.phrase', 'A phrase search states the exact words searched for.');
        else { const needle = fold(a.phrase);
          for (const [pid, [, p]] of passages) if (where.includes(p.source_ref) && isStr(p.quote) && fold(p.quote).includes(needle)) rep.error('T5', w + '.phrase', 'Passage ' + pid + ', from a source searched, contains these words.'); }
      } else if (search === 'reading') {
        if (!text(a.looked_for)) rep.error('T5', w + '.looked_for', 'A reading states what was looked for.');
      } else rep.error('T5', w + '.search', 'search is phrase (exact words) or reading (what was looked for, by reading).');
    }

    // T6
    if (!findings.size) rep.error('T6', '$.findings', 'A record has at least one finding.');
    const finding_pool = new Map(); const used = new Set();
    for (const [fid, [w, f]] of findings) {
      for (const k of ['relation', 'conclusion', 'supported', 'not_supported']) if (!text(f[k]) || placeholder(f[k])) rep.error('T6', w + '.' + k, 'Every finding states what is supported and what is not (its stop).');
      const sup = f.supported === undefined ? '' : f.supported, nsup = f.not_supported === undefined ? '' : f.not_supported;
      if (text(f.supported) && String(sup).trim() === pystr(nsup).trim()) rep.error('T6', w + '.not_supported', 'What is not supported differs from what is.');
      for (const k of FINDING_TEXT_FIELDS) if (k in f && !isStr(f[k])) rep.error('T6', w + '.' + k, 'Finding text fields are text.');
      if ('version' in f && (!isInt(f.version, floats, w + '.version') || f.version < 1)) rep.error('T6', w + '.version', 'A finding version is a positive integer.');
      const basis = f.basis;
      if (!Array.isArray(basis) || !basis.length) { rep.error('T6', w + '.basis', 'A finding names its own basis; none is borrowed from another finding.'); continue; }
      const pool = []; const types = new Set();
      basis.forEach((b, j) => {
        const bw = w + '.basis[' + j + ']';
        if (!isDict(b) || !BASIS_TYPES.has(b.type)) { rep.error('T6', bw + '.type', 'Basis type is passage, absence or comparison.'); return; }
        const t = b.type; types.add(t); let refs;
        if (t === 'comparison') {
          refs = b.refs;
          if ('ref' in b || !Array.isArray(refs) || refs.length < 2 || new Set(refs.map(pystr)).size !== refs.length) { rep.error('T6', bw + '.refs', 'A comparison names two or more distinct passages under refs, and no ref.'); return; }
          if (!text(b.note)) rep.error('T6', bw + '.note', 'A comparison says what was compared.');
        } else {
          if ('refs' in b || !isStr(b.ref)) { rep.error('T6', bw + '.ref', 'A ' + t + ' basis names one ref, and no refs.'); return; }
          refs = [b.ref];
        }
        const target = t === 'absence' ? absences : passages;
        for (const r of refs) {
          if (!ref(r, target)) rep.error('T6', bw, 'Basis ' + pyrepr(r) + ' does not resolve to a' + (t === 'absence' ? 'n absence' : ' passage') + ' in this record.');
          else if (t !== 'absence') { used.add(r); pool.push(passages.get(r)[1].quote === undefined ? '' : passages.get(r)[1].quote); }
        }
      });
      if (types.size === 1 && types.has('absence')) rep.warn('T6', w + '.basis', 'This finding rests only on absences; it can support only that something was not found.');
      finding_pool.set(fid, pool);
    }

    // subject
    let subj = record.subject;
    if (!isDict(subj) || !text(subj.claim_text) || !text(subj.made_by)) { rep.error('T1', '$.subject', 'State the claim examined and who made it.'); subj = isDict(subj) ? subj : {}; }
    let sp = subj.passage_ref;
    if (!ref(sp, passages)) { rep.error('T4', '$.subject.passage_ref', 'The claim examined is itself a passage in this record.'); sp = null; }
    else {
      used.add(sp);
      const quote = passages.get(sp)[1].quote === undefined ? '' : passages.get(sp)[1].quote;
      const claim = isStr(subj.claim_text) ? subj.claim_text : '';
      const bare = claim.trim().replace(/^[“”"]+|[“”"]+$/g, '').trim();
      if (bare && !String(quote).includes(bare)) rep.error('T8', '$.subject.claim_text', 'The claim text appears exactly in the passage it cites.');
      const src = sources.get(unhashable(passages.get(sp)[1].source_ref));
      if (src && text(src[1].publisher) && text(subj.made_by) && src[1].publisher !== subj.made_by)
        rep.warn('T8', '$.subject.made_by', 'The claim is attributed to ' + pyrepr(subj.made_by) + ' but its passage comes from a source published by ' + pyrepr(src[1].publisher) + '.');
    }
    for (const [pid, [w]] of passages) if (!used.has(pid)) rep.warn('T6', w, 'Passage ' + pyrepr(pid) + ' is not the basis of any finding or the subject.');

    // T8 prose
    const everything = []; for (const [, [, p]] of passages) if (isStr(p.quote)) everything.push(p.quote);
    const prose = [];
    if (isStr(record.title)) prose.push(['$.title', record.title, everything, true]);
    for (const k of ['claim_text', 'about']) if (isStr(subj[k])) prose.push(['$.subject.' + k, subj[k], sp ? [need(passages.get(sp)[1], 'quote')] : [], false]);
    if (isDict(scope)) { prose.push(['$.scope.inside', scope.inside, everything, false]); (Array.isArray(scope.outside) ? scope.outside : []).forEach((x, i) => prose.push(['$.scope.outside[' + i + ']', x, everything, false])); }
    for (const [fid, [w, f]] of findings) {
      const own = finding_pool.get(fid) || [];
      for (const k of FINDING_TEXT_FIELDS) prose.push([w + '.' + k, f[k], own, false]);
      (Array.isArray(f.basis) ? f.basis : []).forEach((b, j) => { if (isDict(b)) prose.push([w + '.basis[' + j + '].note', b.note, own, false]); });
    }
    (Array.isArray(limits) ? limits : []).forEach((x, i) => prose.push(['$.limits[' + i + ']', x, everything, false]));
    for (const k of Object.keys(eng)) prose.push(['$.engagement.' + k, eng[k], everything, false]);
    for (const [, [w, a]] of absences) prose.push([w + '.note', a.note, everything, false]);
    (Array.isArray(record.reviews) ? record.reviews : []).forEach((r, i) => { if (isDict(r)) for (const k of ['scope', 'outcome', 'independence_note', 'reviewed']) prose.push(['$.reviews[' + i + '].' + k, r[k], everything, false]); });
    (Array.isArray(record.assistance) ? record.assistance : []).forEach((a, i) => { if (isDict(a)) for (const k of ['role', 'relation_to_subject']) prose.push(['$.assistance[' + i + '].' + k, a[k], everything, false]); });
    function proseCheck(prose) {
      for (const [where, t, corpus, doFold] of prose) {
        if (!isStr(t)) continue;
        let spans;
        try { spans = quotes(t); } catch (e) { rep.error('T8', where, e.message); continue; }
        if (OTHER_MARKS.test(t)) rep.warn('T8', where, 'Quotation marks other than “”, " " and ‘’ are not checked in this version.');
        if (/\b(score|rating|grade)\s*[:=]|\b\d+\s*\/\s*(5|10|100)\b/i.test(t)) rep.warn('T7', where, 'This text reads like a score or rating. Records state findings.');
        for (const span of spans) {
          const problem = resolves(span, corpus, doFold);
          if (problem) {
            const scopeNote = where.startsWith('$.findings') ? ' in this finding’s basis' : '';
            rep.error('T8', where, 'Quoted words ' + (problem.startsWith('too') ? 'are too short to verify against' : 'do not match') + ' any passage' + scopeNote + ' exactly: “' + span + '”');
          }
        }
      }
    }
    proseCheck(prose);

    // T9
    const asst = record.assistance;
    if (!Array.isArray(asst)) rep.error('T9', '$.assistance', 'Assistance is a list; use [] to state that none was used.');
    else asst.forEach((a, i) => {
      const w = '$.assistance[' + i + ']';
      if (!isDict(a) || !['kind', 'name', 'role', 'relation_to_subject'].every(k => text(a[k]))) { rep.error('T9', w, 'Each assistance entry states kind, name, role and relation to the subject.'); return; }
      const maker = a.provider || a.name;
      if (text(subj.made_by) && isStr(maker) && fold(maker) === fold(subj.made_by) && /^\s*(none|no |not )/i.test(a.relation_to_subject))
        rep.warn('T9', w + '.relation_to_subject', 'The tool’s maker is the party whose claim is examined.');
    });

    // T10
    let revs = record.reviews;
    if (!Array.isArray(revs)) { rep.error('T10', '$.reviews', 'Reviews is a list; use [] when none has been made.'); revs = []; }
    revs.forEach((r, i) => {
      const w = '$.reviews[' + i + ']';
      if (!isDict(r)) { rep.error('T10', w, 'A review is an object.'); return; }
      if (!REVIEW_KINDS.has(r.kind)) rep.error('T10', w + '.kind', 'Review kind is human or automated.');
      if (typeof r.independent_of_subject !== 'boolean') rep.error('T10', w + '.independent_of_subject', 'State true or false.');
      const ioe = r.independent_of_examination;
      if (ioe !== undefined && typeof ioe !== 'boolean') rep.error('T10', w + '.independent_of_examination', 'State true or false.');
      if ((r.independent_of_subject === true || ioe === true) && !text(r.independence_note)) rep.error('T10', w + '.independence_note', 'A review that claims independence says on what basis.');
      if (ioe === true && Array.isArray(asst)) {
        for (const a of asst) {
          const tool = ['name', 'provider'].map(k => isDict(a) ? a[k] : undefined).find(n => namesWord(r.reviewer, n));
          if (tool) { rep.warn('T10', w + '.independent_of_examination', 'The reviewer names “' + tool + '”, a tool listed in assistance, yet the review claims independence from the examination.'); break; }
        }
      }
      for (const k of ['reviewer', 'reviewed', 'scope', 'outcome']) if (!text(r[k])) rep.error('T10', w + '.' + k, 'A review states reviewer, what was reviewed, scope and outcome.');
      const rd = r.reviewed_digest === undefined ? null : r.reviewed_digest;
      if (rd !== null && !(isStr(rd) && HEX64.test(rd))) rep.error('T10', w + '.reviewed_digest', 'A reviewed digest is 64 lower-case hex characters.');
      const on = pydate(r.date);
      if (!on) rep.error('T10', w + '.date', 'A review is dated YYYY-MM-DD.');
      else if (as_of && on > as_of) rep.warn('T14', w + '.date', "Review dated after the record's as_of date.");
    });
    if (!revs.some(r => isDict(r) && r.independent_of_examination === true)) rep.warn('T10', '$.reviews', 'No review independent of the examination is recorded.');
    if (revs.length && 'reviewer' in eng && eng.reviewer === null) rep.warn('T10', '$.engagement.reviewer', 'Reviews are recorded but the reviewer disclosure is null (not recorded).');
    const disclosed = eng.reviewer;
    if (text(disclosed) && !/^\s*none/i.test(disclosed)) {
      if (!revs.length) rep.warn('T10', '$.engagement.reviewer', 'A reviewer is disclosed but no review is recorded.');
      else if (!revs.some(r => isDict(r) && isStr(r.reviewer) && disclosed.includes(r.reviewer))) rep.warn('T10', '$.engagement.reviewer', 'The disclosed reviewer does not match any recorded review.');
    }

    // T15 the inquiry log, T16 evidence the examination itself produced (witmark/0.2)
    if (v02) {
      for (const [k, name] of EXTENSIONS_0_1) if (k in record) rep.warn('T1', '$.' + k, 'In ' + FORMAT + ' this is the field ' + name + '. As an extension it is not checked.');
      for (const [, [w, s]] of sources) for (const [k, name] of EXTENSIONS_0_1) if (k in s) rep.warn('T1', w + '.' + k, 'In ' + FORMAT + ' this is the field ' + name + '. As an extension it is not checked.');
      const has_log = 'inquiry' in record;
      const steps = new Map(), produced_by = new Map();
      const known = x => isStr(x) && (sources.has(x) || passages.has(x) || absences.has(x) || findings.has(x));
      if (has_log) {
        const log = record.inquiry;
        if (Array.isArray(log) && !log.length) rep.error('T15', '$.inquiry', 'The inquiry log is a non-empty list of steps. Leave the field out when no log was kept.');
        const reg = register('step', log, '$.inquiry');
        let prev = null;
        const list = Array.isArray(log) ? log : [];
        for (let i = 0; i < list.length; i++) {
          const s = list[i]; const w = '$.inquiry[' + i + ']';
          if (!isDict(s) || !isStr(s.id) || !reg.has(s.id) || reg.get(s.id)[1] !== s) continue;
          const sid = s.id;
          for (const k of Object.keys(s)) if (!STEP_FIELDS.includes(k) && !k.startsWith('x_')) rep.error('T15', w + '.' + k, 'Unknown step field.');
          if (!(isStr(s.kind) && STEP_KINDS.includes(s.kind))) rep.error('T15', w + '.kind', 'Kind is one of ' + STEP_KINDS.join(', ') + '.');
          if (!text(s.question)) rep.error('T15', w + '.question', 'A step states, in words, the question it was taken to answer.');
          if (!text(s.by)) rep.error('T15', w + '.by', 'A step states who or what took it.');
          const outcome = s.outcome;
          if (!(isStr(outcome) && STEP_OUTCOMES.includes(outcome))) rep.error('T15', w + '.outcome', 'Outcome is one of ' + STEP_OUTCOMES.join(', ') + '.');
          const at = when(s.at);
          if (outcome === 'planned') { if ('at' in s && at === null) rep.error('T15', w + '.at', 'Use an ISO date, or date-time with offset.'); }
          else if (at === null) rep.error('T15', w + '.at', 'A step that was taken states when: an ISO date, or date-time with offset.');
          else {
            if (as_of && at.day > as_of) rep.error('T14', w + '.at', "Taken after the record's as_of date.");
            if (prev !== null && prev.laterThan(at)) rep.warn('T15', w + '.at', 'Earlier than the step before it. Steps are listed in the order taken.');
            prev = at;
          }
          const pb = s.prompted_by;
          if (pb !== 'scope' && !(isStr(pb) && (steps.has(pb) || known(pb)))) {
            if (isStr(pb) && list.slice(i).some(x => isDict(x) && x.id === pb)) rep.error('T15', w + '.prompted_by', 'A step is prompted by an earlier step, not by itself or a later one.');
            else rep.error('T15', w + '.prompted_by', 'Name what led to this step: scope, or the id of an earlier step, a source, a passage, an absence or a finding.');
          }
          const ws = s.would_separate === undefined ? null : s.would_separate;
          if (ws !== null && !(Array.isArray(ws) && ws.length >= 2 && ws.every(text) && new Set(ws).size === ws.length))
            rep.error('T15', w + '.would_separate', 'List the two or more distinct readings whose difference the step would decide.');
          if (('if_supported' in s) !== ('if_not' in s) || ['if_supported', 'if_not'].some(k => k in s && !text(s[k])))
            rep.error('T15', w, 'State both planned branches, if_supported and if_not, or neither.');
          let res = 'result' in s ? s.result : [];
          if (!Array.isArray(res) || !res.every(isStr)) { rep.error('T15', w + '.result', 'Result is a list of ids of sources, passages, absences or findings.'); res = []; }
          for (const r of res) {
            if (!known(r)) rep.error('T15', w + '.result', 'Result ' + pyrepr(r) + ' does not resolve to a source, passage, absence or finding in this record.');
            else if (!findings.has(r) && !produced_by.has(r)) produced_by.set(r, sid);
          }
          if (outcome === 'planned' && res.length) rep.error('T15', w + '.result', 'A planned step has produced nothing yet.');
          if (outcome === 'failed' && res.some(r => absences.has(r))) rep.error('T15', w + '.result', 'A step that failed (a tool or access failure) did not find an absence. Record the absence under a step that completed.');
          if (outcome === 'not_found' && !res.some(r => absences.has(r))) rep.warn('T15', w + '.result', 'A step that found nothing should name the absence it recorded, with its method.');
          if (outcome === 'found' && !res.some(r => passages.has(r) || sources.has(r))) rep.warn('T15', w + '.result', 'A step that found something should name the source or passage it produced.');
          if ('depends_on' in s && !text(s.depends_on)) rep.error('T15', w + '.depends_on', 'State the unsettled premise in words, or leave the field out.');
          let dr = 'dropped' in s ? s.dropped : [];
          if (!Array.isArray(dr)) { rep.error('T15', w + '.dropped', 'Dropped is a list.'); dr = []; }
          dr.forEach((d, j) => { if (!isDict(d) || !text(d.question) || !(isStr(d.ground) && DROP_GROUNDS.includes(d.ground))) rep.error('T15', w + '.dropped[' + j + ']', 'A dropped question states the question and its ground: ' + DROP_GROUNDS.join(', ') + '.'); });
          steps.set(sid, s);
          const stepProse = STEP_TEXT_FIELDS.map(k => [w + '.' + k, s[k], everything, false]);
          (Array.isArray(ws) ? ws : []).forEach((x, j) => stepProse.push([w + '.would_separate[' + j + ']', x, everything, false]));
          dr.forEach((d, j) => { if (isDict(d)) stepProse.push([w + '.dropped[' + j + '].question', d.question, everything, false]); });
          proseCheck(stepProse);
        }
        for (const [, [w, f]] of findings) {
          const refs = [];
          for (const b of (Array.isArray(f.basis) ? f.basis : [])) if (isDict(b)) { if (isStr(b.ref)) refs.push(b.ref); else for (const r of (Array.isArray(b.refs) ? b.refs : [])) if (isStr(r)) refs.push(r); }
          const makers = new Set(refs.map(r => produced_by.get(r) || ((passages.has(r) && isStr(passages.get(r)[1].source_ref)) ? produced_by.get(passages.get(r)[1].source_ref) : undefined)));
          const premises = Array.from(makers).filter(m => m && text(steps.get(m).depends_on)).sort();
          if (premises.length && !text(f.open)) rep.warn('T15', w + '.open', 'This finding rests on step' + (premises.length > 1 ? 's' : '') + ' ' + premises.join(', ') + ', taken on a premise not yet settled. State the premise under open.');
        }
        for (const pool of [passages, absences]) for (const [pid, [w, it]] of pool) {
          const src = isStr(it.source_ref) ? it.source_ref : null;
          if (!produced_by.has(pid) && !(src !== null && produced_by.has(src))) rep.warn('T15', w, 'No step in the inquiry log produced this.');
        }
      }
      const contacted = record.subject_contacted === undefined ? null : record.subject_contacted;
      let first_contact = null;
      if (contacted !== null) {
        const days = Array.isArray(contacted) ? contacted.map(when) : [];
        if (!days.length || !days.every(Boolean)) rep.error('T16', '$.subject_contacted', 'List the dates on which the subject was told of the examination. Leave the field out when the subject was not told.');
        else {
          first_contact = days.map(d => d.day).sort()[0];
          if (as_of && first_contact > as_of) rep.error('T14', '$.subject_contacted', "Contact dated after the record's as_of date.");
        }
      }
      for (const [sid, [w, s]] of sources) {
        const eb = (s.elicited_by === undefined) ? null : s.elicited_by;
        const got = when(s.retrieved_at);
        if (eb !== null) {
          const sent = isDict(eb) ? when(eb.sent) : null;
          if (!isDict(eb) || !text(eb.request) || !text(eb.wording) || !sent) rep.error('T16', w + '.elicited_by', 'State the request, the date it was sent and its exact wording.');
          else {
            if (got && sent.laterThan(got)) rep.error('T14', w + '.elicited_by.sent', 'The request is dated after the source it produced was retrieved.');
            if (first_contact === null) rep.warn('T16', '$.subject_contacted', 'A source was elicited by a request but no contact with the subject is recorded. Record the contact dates, or say in the request who was asked.');
            if (has_log) { const st = isStr(eb.step) ? steps.get(eb.step) : undefined; if (!st || st.kind !== 'request') rep.error('T16', w + '.elicited_by.step', 'Name the request step in the inquiry log that produced this source.'); }
            proseCheck(['request', 'wording'].map(k => [w + '.elicited_by.' + k, eb[k], everything, false]));
          }
        } else if (has_log && produced_by.has(sid) && steps.get(produced_by.get(sid)).kind === 'request')
          rep.warn('T16', w, 'This source came from a request step. Record the request under elicited_by so its wording travels with the reply.');
        if ('contact_note' in s) {
          if (!text(s.contact_note)) rep.error('T16', w + '.contact_note', 'Write the note out, or leave the field out.');
          else proseCheck([[w + '.contact_note', s.contact_note, everything, false]]);
        }
        if (first_contact && got && got.day > first_contact && eb === null && s.kind !== 'archive_capture' && !text(s.contact_note))
          rep.warn('T16', w, 'Retrieved after the subject was told of the examination (' + first_contact + '). Say under contact_note how that bears on this source, or cite a capture made before.');
      }
    }

    // T12
    const sup = record.supersedes;
    if (version === 1 && sup !== null) rep.error('T12', '$.supersedes', 'Version 1 supersedes nothing: null.');
    else if (version && version > 1) {
      if (!isDict(sup)) rep.error('T12', '$.supersedes', 'A version after 1 names the record, version and digest it supersedes.');
      else {
        if (sup.record_id !== record.record_id) rep.error('T12', '$.supersedes.record_id', 'A later version supersedes an earlier version of the same record.');
        if (!isInt(sup.version, floats, '$.supersedes.version') || !(1 <= sup.version && sup.version < version)) rep.error('T12', '$.supersedes.version', 'The superseded version is an earlier positive version.');
        if (!(isStr(sup.digest) && HEX64.test(sup.digest))) rep.error('T12', '$.supersedes.digest', 'The superseded digest is 64 lower-case hex characters.');
      }
    }

    // T13
    const integ = record.integrity;
    if (!isDict(integ) || integ.algorithm !== 'sha256' || integ.canonicalization !== CANONICALIZATION || !(isStr(integ.digest) && HEX64.test(integ.digest)))
      rep.error('T13', '$.integrity', 'Integrity states algorithm sha256, canonicalization ' + CANONICALIZATION + ' and a 64 lower-case hex digest.');
    else if (!rep.errors.some(e => e.rule === 'T13') && integ.digest !== await digest(record))
      rep.error('T13', '$.integrity.digest', 'Digest does not match: the record changed after it was sealed, or was sealed incorrectly.');
  }

  // ------------------------------------------------------------ chain
  class ChainReport { constructor() { this.errors = []; this.warnings = []; this.chain = []; }
    error(at, message) { this.errors.push({ at, message }); } warn(at, message) { this.warnings.push({ at, message }); } get ok() { return !this.errors.length; } }
  async function verifyChain(records) {
    const rep = new ChainReport();
    const good = records.filter(([, r]) => isDict(r));
    for (const [lbl, r] of records) if (!isDict(r)) rep.error(lbl, 'Not a record (a JSON object).');
    if (!good.length) { rep.error('$', 'No records were given.'); return rep; }
    const ids = new Set(good.map(([, r]) => r.record_id));
    if (ids.size !== 1) { rep.error('$', 'The files are versions of more than one record: ' + Array.from(ids).map(pystr).sort().join(', ') + '.'); return rep; }
    const by = new Map();
    for (const [lbl, r] of good) {
      const v = r.version;
      if (!isInt(v, r.__floats, '$.version') || v < 1) { rep.error(lbl, 'Version is not a positive integer.'); continue; }
      if (by.has(v)) { rep.error(lbl, 'Two files claim version ' + v + ' (' + by.get(v)[0] + ' and ' + lbl + '). A history has one file per version.'); continue; }
      by.set(v, [lbl, r]);
    }
    if (rep.errors.length) return rep;
    const head = Math.max(...by.keys());
    const seen = new Set(); let v = head;
    for (;;) {
      const [lbl, r] = by.get(v); seen.add(v);
      const vr = await validate(r);
      if (!vr.ok) rep.error(lbl, 'Version ' + v + ' does not conform to ' + (FORMATS.includes(r.format) ? r.format : FORMAT) + ' (' + vr.errors.length + ' errors). Run python3 -m witmark on it.');
      const actual = await digest(r);
      const sealed = isDict(r.integrity) ? (r.integrity.digest === undefined ? null : r.integrity.digest) : null;
      rep.chain.push({ version: v, file: lbl, digest: actual });
      if (sealed !== actual) rep.error(lbl, 'Version ' + v + ': the sealed digest does not match the content.');
      const sup = r.supersedes;
      if (v === 1) { if (sup !== null && sup !== undefined) rep.error(lbl, 'Version 1 supersedes nothing.'); break; }
      if (!isDict(sup) || !isInt(sup.version)) { rep.error(lbl, 'Version ' + v + ' does not name the version it supersedes.'); break; }
      const pv = sup.version, pd = sup.digest === undefined ? null : sup.digest;
      if (seen.has(pv) || pv >= v) { rep.error(lbl, 'Version ' + v + ' names version ' + pv + ', which is not earlier on this chain.'); break; }
      if (!by.has(pv)) { rep.error(lbl, 'Version ' + v + ' supersedes version ' + pv + ' (digest ' + pystr(pd) + '), which was not given. The chain cannot be verified without it.'); break; }
      const [plbl, prec] = by.get(pv);
      const pdg = await digest(prec);
      if (pdg !== pd) { rep.error(plbl, 'Version ' + v + ' names digest ' + pystr(pd) + ' for version ' + pv + ', but ' + plbl + ' has digest ' + pdg + '. This is not the version it superseded.'); break; }
      v = pv;
    }
    for (const ov of Array.from(by.keys()).sort((a, b) => a - b)) if (!seen.has(ov)) rep.warn(by.get(ov)[0], 'Version ' + ov + ' is not on the chain from version ' + head + '.');
    return rep;
  }

  return { FORMAT, FORMAT_0_1, FORMATS, loads, canonical, digest, validate, verifyChain, RecordReadError };
}));
