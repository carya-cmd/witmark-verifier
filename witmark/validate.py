# Public verifier edition, 2026-12-31. Record creation omitted. Skip malformed outside lists in the prose check.
"""Validate a Witmark claim record (format witmark/0.2, and witmark/0.1 by its own rules).

Usage: python3 -m witmark RECORD.json [--json]
Exit 0: the record conforms (warnings allowed). Exit 1: it does not conform.
Exit 2: the file could not be read as a record (not UTF-8, not strict JSON, duplicate keys).
Python 3 standard library only.

Conformance is mechanical. It shows that quotations resolve, that every finding carries its
own stop, that disclosures are explicit and that a later version names the digest of the one it
replaces. It does not show that a finding is right, and it does not check the earlier version:
that is chain verification (python3 -m witmark.chain), which needs the earlier files.
"""
import hashlib, json, math, re, sys, unicodedata
from datetime import date, datetime, timedelta, timezone

FORMAT = 'witmark/0.2'        # the current version; new records are written to it
FORMAT_0_1 = 'witmark/0.1'    # still validated, by the rules it had: a record stays valid against the version it names
FORMATS = (FORMAT_0_1, FORMAT)
CANONICALIZATION = 'witmark/0.1'  # the canonical form has not changed since 0.1, and the integrity field names it by that version
NAME = 'Witmark'  # the only place the format's name is set

ENGAGEMENT_FIELDS = [
    'commissioning_party', 'payer', 'evidence_suppliers', 'scope_set_by', 'agreed_scope_limitations',
    'access_restrictions', 'reporting_restrictions', 'examination_author', 'reviewer', 'review_status',
]
TOP_FIELDS = ['format', 'record_id', 'version', 'supersedes', 'title', 'as_of', 'subject', 'scope', 'engagement',
              'assistance', 'sources', 'passages', 'absences', 'findings', 'reviews', 'limits', 'integrity']
OPTIONAL_FIELDS_0_2 = ['inquiry', 'subject_contacted']  # 0.2: the inquiry log, and the dates the subject was told
STEP_KINDS = ['search', 'read', 'request', 'compare', 'check']
STEP_OUTCOMES = ['found', 'not_found', 'failed', 'answered', 'planned']
DROP_GROUNDS = ['constraint', 'choice', 'answered_elsewhere', 'not_reached']
STEP_FIELDS = ['id', 'at', 'by', 'kind', 'question', 'prompted_by', 'would_separate', 'if_supported', 'if_not', 'result', 'outcome', 'depends_on', 'dropped', 'note']
STEP_TEXT_FIELDS = ['question', 'if_supported', 'if_not', 'depends_on', 'note']
EXTENSIONS_0_1 = {'x_inquiry': 'inquiry', 'x_subject_contacted': 'subject_contacted', 'x_elicited_by': 'elicited_by', 'x_contact_note': 'contact_note'}
SOURCE_KINDS = {'document', 'archive_capture', 'listing', 'dataset', 'correspondence', 'observation'}
BASIS_TYPES = {'passage', 'absence', 'comparison'}
REVIEW_KINDS = {'human', 'automated'}
FORBIDDEN_TOKENS = {'score', 'scores', 'scorecard', 'rating', 'ratings', 'grade', 'grades', 'aggregate', 'aggregates', 'verdict', 'verdicts'}
PLACEHOLDERS = {'', '-', '--', 'n/a', 'na', 'tbd', 'tbc', 'todo', '?', 'x'}
FINDING_TEXT_FIELDS = ['relation', 'controls', 'open', 'conclusion', 'supported', 'not_supported', 'next_check', 'reopen_if']
SINGLE_SPAN = re.compile('(?<![A-Za-z0-9])\u2018([^\u2018\u2019]+)\u2019(?![A-Za-z])')
OTHER_MARKS = re.compile('[\u00ab\u00bb\u201e\u201a\u2039\u203a]')
ELLIPSIS = re.compile(r'\s*(?:…|\.\.\.)\s*')
DATE_RE = re.compile(r'^(\d{4})-(\d{2})-(\d{2})$')
DATETIME_RE = re.compile(r'^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|([+-])(\d{2}):(\d{2})))?$')
CHECK_RESULTS = {'found', 'not_found', 'not_checked'}
HEX64 = re.compile(r'^[0-9a-f]{64}$')
ID_RE = re.compile(r'^[A-Za-z0-9_.:-]{1,120}$')


# ---------------------------------------------------------------- reading and sealing

class RecordReadError(ValueError):
    pass


def _no_duplicates(pairs):
    seen = {}
    for k, v in pairs:
        if k in seen:
            raise RecordReadError('Duplicate key %r in one object. A record must have one value per key.' % k)
        seen[k] = v
    return seen


def _no_constant(name):
    raise RecordReadError('%s is not JSON. Numbers in a record are integers.' % name)


def loads(text):
    """Parse a record strictly: no duplicate keys, no NaN or Infinity."""
    try:
        return json.loads(text, object_pairs_hook=_no_duplicates, parse_constant=_no_constant)
    except RecordReadError:
        raise
    except RecursionError:
        raise RecordReadError('The JSON is nested too deeply to be a record.')
    except json.JSONDecodeError as e:
        raise RecordReadError('Not valid JSON: %s' % e)
    except ValueError as e:  # for example an integer too long to convert
        raise RecordReadError('Not a readable record: %s' % e)


def load(path):
    with open(path, 'rb') as fh:
        raw = fh.read()
    if raw.startswith(b'\xef\xbb\xbf'):
        raise RecordReadError('The file starts with a byte-order mark. Save it as UTF-8 without one.')
    try:
        text = raw.decode('utf-8')
    except UnicodeDecodeError as e:
        raise RecordReadError('The file is not UTF-8: %s' % e)
    return loads(text)


def canonical(record):
    body = {k: v for k, v in record.items() if k != 'integrity'}
    return json.dumps(body, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False).encode('utf-8')


def digest(record):
    return hashlib.sha256(canonical(record)).hexdigest()


# ---------------------------------------------------------------- helpers

class Report:
    def __init__(self):
        self.errors, self.warnings = [], []

    def error(self, rule, where, msg):
        self.errors.append({'rule': rule, 'at': where, 'message': msg})

    def warn(self, rule, where, msg):
        self.warnings.append({'rule': rule, 'at': where, 'message': msg})

    @property
    def ok(self):
        return not self.errors


def _text(x):
    return isinstance(x, str) and x.strip() != ''


def _placeholder(x):
    return isinstance(x, str) and x.strip().casefold() in PLACEHOLDERS


def _date(x):
    """ISO date YYYY-MM-DD, or None."""
    if not isinstance(x, str):
        return None
    m = DATE_RE.match(x)
    if not m:
        return None
    try:
        return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
    except ValueError:
        return None


class _Instant:
    """A date as written, and, when a time of day was given, the exact instant (UTC)."""
    __slots__ = ('day', 'at')

    def __init__(self, day, at=None):
        self.day, self.at = day, at

    def later_than(self, other):
        """Strictly later. Both times known: compare instants. Otherwise compare the dates as written,
        so date-only precision is kept and never sharpened."""
        if self.at is not None and other.at is not None:
            return self.at > other.at
        return self.day > other.day


def _when(x):
    """ISO date, or date-time with Z or an offset, every part in range; an _Instant or None."""
    if not isinstance(x, str):
        return None
    m = DATETIME_RE.match(x)
    if not m:
        return None
    day = _date(m.group(1))
    if day is None or m.group(2) is None:
        return _Instant(day) if day else None
    hh, mm, ss = int(m.group(2)), int(m.group(3)), int(m.group(4) or 0)
    if hh > 23 or mm > 59 or ss > 59:
        return None
    off = timedelta(0)
    if m.group(6) != 'Z':
        oh, om = int(m.group(8)), int(m.group(9))
        if oh > 23 or om > 59:
            return None
        off = timedelta(hours=oh, minutes=om) * (-1 if m.group(7) == '-' else 1)
    frac = int((m.group(5) or '0').ljust(6, '0')[:6])
    at = datetime(day.year, day.month, day.day, hh, mm, ss, frac, tzinfo=timezone(off)).astimezone(timezone.utc)
    return _Instant(day, at)


def _names(text, name):
    """Does text contain name as a whole word (compared without regard to case)?"""
    if not isinstance(text, str) or not _text(name):
        return False
    return re.search(r'(?<![A-Za-z0-9])' + re.escape(name.casefold()) + r'(?![A-Za-z0-9])', text.casefold()) is not None


def _tokens(key):
    spaced = re.sub(r'([a-z0-9])([A-Z])', r'\1 \2', key)
    return {t.casefold() for t in re.split(r'[^A-Za-z0-9]+', spaced) if t}


def _walk(node, path, rep):
    """Types, keys and strings anywhere in the record."""
    if isinstance(node, dict):
        for k, v in node.items():
            if _tokens(k) & FORBIDDEN_TOKENS:
                rep.error('T7', path + '.' + k, 'Records carry findings, not scores, ratings, grades, verdicts or aggregates.')
            _walk(v, path + '.' + k, rep)
    elif isinstance(node, list):
        for i, v in enumerate(node):
            _walk(v, '%s[%d]' % (path, i), rep)
    elif isinstance(node, float):
        rep.error('T13', path, 'Numbers in a record are integers.' if math.isfinite(node) else 'NaN and Infinity are not JSON.')
    elif isinstance(node, str):
        try:
            node.encode('utf-8')
        except UnicodeEncodeError:
            rep.error('T13', path, 'Text contains a lone surrogate and cannot be encoded as UTF-8.')
            return
        if not unicodedata.is_normalized('NFC', node):
            rep.error('T13', path, 'Text must be in Unicode normalization form NFC.')


def _quotes(text):
    """Quoted spans in text: curly double, straight double, and curly single not nested in a double.
    Raises ValueError for unbalanced or nested double quotation marks."""
    depth, start, spans = 0, None, []
    for i, ch in enumerate(text):
        if ch == '\u201c':
            depth += 1
            if depth > 1:
                raise ValueError('Nested double quotation marks. Use single marks for a quotation inside a quotation.')
            start = i + 1
        elif ch == '\u201d':
            if depth == 0:
                raise ValueError('Unbalanced curly quotation marks.')
            depth -= 1
            spans.append((start - 1, i + 1, text[start:i]))
    if depth:
        raise ValueError('Unbalanced curly quotation marks.')
    if text.count('"') % 2:
        raise ValueError('Unbalanced straight double quotation marks.')
    spans += [(m.start(), m.end(), m.group(1)) for m in re.finditer(r'"([^"]*)"', text)]
    inside = lambda pos: any(a < pos < b for a, b, _ in spans)
    for m in SINGLE_SPAN.finditer(text):
        if not inside(m.start()):
            spans.append((m.start(), m.end(), m.group(1)))
    return [x[2] for x in spans]


def _resolves(span, corpus, fold=False):
    span = span.strip().rstrip('.,;:!?\u2026')
    if '\u2026' not in span and span.endswith('...'):
        span = span[:-3]
    if len(span.strip()) < 2:
        return 'too short to verify'
    variants = [span]
    if '\u2018' in span:  # a quotation inside a quotation, set in single marks
        variants.append(re.sub('\u2019(?![A-Za-z])', '\u201d', span.replace('\u2018', '\u201c')))
    for v in variants:
        parts = [p for p in ELLIPSIS.split(v) if p.strip()]
        for c in corpus:
            hay = c.casefold() if fold else c
            pos, ok = 0, True
            for p in parts:
                needle = p.casefold() if fold else p
                i = hay.find(needle, pos)
                if i < 0:
                    ok = False
                    break
                pos = i + len(needle)
            if ok and parts:
                return None
    return 'does not match'


# ---------------------------------------------------------------- the rules

def _prose_check(rep, prose):
    """T8 (and T7's warning) on prose: (where, text, corpus, fold). Quotation marks mean the exact words of a passage."""
    for where, text, corpus, fold in prose:
        if not isinstance(text, str):
            continue
        try:
            spans = list(_quotes(text))
        except ValueError as e:
            rep.error('T8', where, str(e))
            continue
        if OTHER_MARKS.search(text):
            rep.warn('T8', where, 'Quotation marks other than \u201c\u201d, " " and \u2018\u2019 are not checked in this version.')
        if re.search(r'\b(score|rating|grade)\s*[:=]|\b\d+\s*/\s*(5|10|100)\b', text, re.I):
            rep.warn('T7', where, 'This text reads like a score or rating. Records state findings.')
        for span in spans:
            problem = _resolves(span, corpus, fold)
            if problem:
                scope_note = ' in this finding’s basis' if where.startswith('$.findings') else ''
                rep.error('T8', where, 'Quoted words %s any passage%s exactly: “%s”' % (
                    'are too short to verify against' if problem.startswith('too') else 'do not match', scope_note, span))


def validate(record):
    rep = Report()
    try:
        _validate(record, rep)
    except Exception as e:  # a clean report, never a traceback
        rep.error('T0', '$', 'The validator could not finish (%s: %s). The record is not well formed.' % (type(e).__name__, e))
    return rep


def _validate(record, rep):
    if not isinstance(record, dict):
        rep.error('T1', '$', 'A record is a JSON object.')
        return
    for k in TOP_FIELDS:
        if k not in record:
            rep.error('T1', '$.' + k, 'Required field is missing.' + (' Use null for version 1.' if k == 'supersedes' else ''))
    v02 = record.get('format') == FORMAT
    for k in record:
        if k not in TOP_FIELDS and not k.startswith('x_') and not (v02 and k in OPTIONAL_FIELDS_0_2):
            rep.error('T1', '$.' + k, 'Unknown field. Extensions are named with the prefix x_.')
    if rep.errors:
        return
    _walk(record, '$', rep)

    if record['format'] not in FORMATS:
        rep.error('T1', '$.format', 'Expected %s.' % ' or '.join(FORMATS))
    if not isinstance(record['record_id'], str) or not ID_RE.match(record['record_id']):
        rep.error('T1', '$.record_id', 'Use 1 to 120 letters, digits, and _ . : - only.')
    version = record['version']
    if type(version) is not int or version < 1:
        rep.error('T1', '$.version', 'Version is a positive integer.')
        version = None
    if not _text(record['title']):
        rep.error('T1', '$.title', 'State a title.')
    as_of = _date(record['as_of'])
    if not as_of:
        rep.error('T1', '$.as_of', 'Use an ISO date, YYYY-MM-DD.')
    scope = record['scope']
    if not isinstance(scope, dict) or not _text(scope.get('inside')) or not isinstance(scope.get('outside'), list) \
            or not all(_text(x) for x in scope.get('outside', [None])):
        rep.error('T1', '$.scope', 'Scope states what is inside (text) and lists what is outside (texts).')
    limits = record['limits']
    if not isinstance(limits, list) or not limits or not all(_text(x) for x in limits):
        rep.error('T1', '$.limits', 'Limits is a non-empty list of statements.')

    # T2 engagement disclosures
    eng = record['engagement']
    if not isinstance(eng, dict):
        rep.error('T2', '$.engagement', 'Engagement is an object of the ten disclosures.')
        eng = {}
    else:
        for f in ENGAGEMENT_FIELDS:
            if f not in eng:
                rep.error('T2', '$.engagement.' + f, 'Disclosure missing. Use null when it is not recorded.')
        for f in eng:
            if f not in ENGAGEMENT_FIELDS:
                rep.error('T2', '$.engagement.' + f, 'Not one of the ten disclosures.')
        for f in ENGAGEMENT_FIELDS:
            v = eng.get(f)
            if f in eng and v is not None and (not _text(v) or _placeholder(v)):
                rep.error('T2', '$.engagement.' + f, 'Write the disclosure out (for example "None.") or use null for not recorded.')
        if eng and all(eng.get(f) is None for f in ENGAGEMENT_FIELDS):
            rep.warn('T2', '$.engagement', 'No disclosure is recorded.')

    ids = {}

    def register(kind, items, path):
        out = {}
        if not isinstance(items, list):
            rep.error('T1', path, '%s is a list.' % kind)
            return out
        for i, it in enumerate(items):
            w = '%s[%d]' % (path, i)
            if not isinstance(it, dict) or not isinstance(it.get('id'), str) or not ID_RE.match(it['id']):
                rep.error('T1', w + '.id', 'Each %s has an id of letters, digits, and _ . : -.' % kind)
                continue
            if it['id'] in ids:
                rep.error('T11', w + '.id', 'Duplicate id %r (also in %s).' % (it['id'], ids[it['id']]))
                continue
            ids[it['id']] = path
            out[it['id']] = (w, it)
        return out

    sources = register('source', record['sources'], '$.sources')
    passages = register('passage', record['passages'], '$.passages')
    absences = register('absence', record['absences'], '$.absences')
    findings = register('finding', record['findings'], '$.findings')
    ref = lambda x, pool: isinstance(x, str) and x in pool

    # T3 sources
    retrieved = {}
    for sid, (w, s) in sources.items():
        for k in ('title', 'kind', 'retrieval_method'):
            if not _text(s.get(k)):
                rep.error('T3', w + '.' + k, 'Sources state title, kind and how they were retrieved.')
        if isinstance(s.get('kind'), str) and s['kind'] not in SOURCE_KINDS:
            rep.error('T3', w + '.kind', 'Kind is one of %s.' % ', '.join(sorted(SOURCE_KINDS)))
        url = s.get('url')
        if url is not None and not (isinstance(url, str) and re.match(r'^https?://[^\s/]+\.[^\s]+$', url)):
            rep.error('T3', w + '.url', 'A url is an http or https address.')
        if url is None and not _text(s.get('locator')):
            rep.error('T3', w, 'A source needs a url or another locator a reader can follow.')
        r_on = _when(s.get('retrieved_at'))
        if not r_on:
            rep.error('T3', w + '.retrieved_at', 'Record when the source was read: an ISO date, or date-time with offset.')
        else:
            retrieved[sid] = r_on
            if as_of and r_on.day > as_of:
                rep.error('T14', w + '.retrieved_at', 'Retrieved after the record\'s as_of date.')
        if s.get('read') not in ('in_full', 'passages_used'):
            rep.error('T3', w + '.read', 'State whether the source was read in_full or at passages_used.')
        if s.get('kind') == 'archive_capture':
            if not ref(s.get('capture_of'), sources) or s.get('capture_of') == sid:
                rep.error('T3', w + '.capture_of', 'An archive capture names another source in the record that it captures.')
            c_on = _when(s.get('captured_at'))
            if not c_on:
                rep.error('T3', w + '.captured_at', 'An archive capture states its capture time.')
            elif r_on and c_on.later_than(r_on):
                rep.error('T14', w + '.captured_at', 'Captured after it was retrieved.')

    # T4 passages
    for pid, (w, p) in passages.items():
        if not ref(p.get('source_ref'), sources):
            rep.error('T4', w + '.source_ref', 'Passage must cite a source in this record.')
        if not _text(p.get('quote')):
            rep.error('T4', w + '.quote', 'Passage needs the exact words.')
        if not _text(p.get('locator')):
            rep.warn('T4', w + '.locator', 'A locator (section, paragraph, page) helps a reader find the words.')
        checks = p.get('checks')
        if not isinstance(checks, list) or not checks:
            rep.error('T4', w + '.checks', 'Record at least one check of the quotation against the source.')
            continue
        for j, c in enumerate(checks):
            cw = '%s.checks[%d]' % (w, j)
            on = _when(c.get('checked_at')) if isinstance(c, dict) else None
            if not isinstance(c, dict) or not _text(c.get('method')) or not on:
                rep.error('T4', cw, 'A check states its method and when it was made.')
                continue
            if c.get('result') not in CHECK_RESULTS:
                rep.error('T4', cw + '.result', 'A check result is found, not_found or not_checked.')
            elif c.get('result') != 'found':
                rep.error('T4', cw + '.result', 'This check recorded %s. A passage is relied on only when every check found it.' % c['result'])
            src_on = retrieved.get(p.get('source_ref')) if isinstance(p.get('source_ref'), str) else None
            if as_of and on.day > as_of:
                rep.error('T14', cw + '.checked_at', 'Checked after the record\'s as_of date.')
            if src_on and src_on.later_than(on):
                rep.error('T14', cw + '.checked_at', 'Checked before the source was retrieved.')

    # T5 absences
    for aid, (w, a) in absences.items():
        where = a.get('searched_in')
        if not isinstance(where, list) or not where or not all(ref(x, sources) for x in where):
            rep.error('T5', w + '.searched_in', 'List the sources searched; each must be in this record.')
            where = []
        if not _text(a.get('method')) or not _when(a.get('checked_at')):
            rep.error('T5', w, 'An absence states the search method and when it was made.')
        elif as_of and _when(a['checked_at']).day > as_of:
            rep.error('T14', w + '.checked_at', 'Checked after the record\'s as_of date.')
        if a.get('result') != 'not_found':
            rep.error('T5', w + '.result', 'An absence records result not_found.')
        search = a.get('search')
        if search == 'phrase':
            if not _text(a.get('phrase')):
                rep.error('T5', w + '.phrase', 'A phrase search states the exact words searched for.')
            else:
                needle = a['phrase'].casefold()
                for pid, (_, p) in passages.items():
                    if p.get('source_ref') in where and isinstance(p.get('quote'), str) and needle in p['quote'].casefold():
                        rep.error('T5', w + '.phrase', 'Passage %s, from a source searched, contains these words.' % pid)
        elif search == 'reading':
            if not _text(a.get('looked_for')):
                rep.error('T5', w + '.looked_for', 'A reading states what was looked for.')
        else:
            rep.error('T5', w + '.search', 'search is phrase (exact words) or reading (what was looked for, by reading).')

    # T6 findings
    if not findings:
        rep.error('T6', '$.findings', 'A record has at least one finding.')
    finding_pool = {}
    used = set()
    for fid, (w, f) in findings.items():
        for k in ('relation', 'conclusion', 'supported', 'not_supported'):
            if not _text(f.get(k)) or _placeholder(f.get(k)):
                rep.error('T6', w + '.' + k, 'Every finding states what is supported and what is not (its stop).')
        if _text(f.get('supported')) and f.get('supported', '').strip() == str(f.get('not_supported', '')).strip():
            rep.error('T6', w + '.not_supported', 'What is not supported differs from what is.')
        for k in FINDING_TEXT_FIELDS:
            if k in f and not isinstance(f[k], str):
                rep.error('T6', w + '.' + k, 'Finding text fields are text.')
        if 'version' in f and (type(f['version']) is not int or f['version'] < 1):
            rep.error('T6', w + '.version', 'A finding version is a positive integer.')
        basis = f.get('basis')
        if not isinstance(basis, list) or not basis:
            rep.error('T6', w + '.basis', 'A finding names its own basis; none is borrowed from another finding.')
            continue
        pool, types = [], set()
        for j, b in enumerate(basis):
            bw = '%s.basis[%d]' % (w, j)
            if not isinstance(b, dict) or b.get('type') not in BASIS_TYPES:
                rep.error('T6', bw + '.type', 'Basis type is passage, absence or comparison.')
                continue
            t = b['type']
            types.add(t)
            if t == 'comparison':
                refs = b.get('refs')
                if 'ref' in b or not isinstance(refs, list) or len(refs) < 2 or len(set(map(str, refs))) != len(refs):
                    rep.error('T6', bw + '.refs', 'A comparison names two or more distinct passages under refs, and no ref.')
                    continue
                if not _text(b.get('note')):
                    rep.error('T6', bw + '.note', 'A comparison says what was compared.')
            else:
                if 'refs' in b or not isinstance(b.get('ref'), str):
                    rep.error('T6', bw + '.ref', 'A %s basis names one ref, and no refs.' % t)
                    continue
                refs = [b['ref']]
            target = absences if t == 'absence' else passages
            for r in refs:
                if not ref(r, target):
                    rep.error('T6', bw, 'Basis %r does not resolve to a%s in this record.' % (r, 'n absence' if t == 'absence' else ' passage'))
                elif t != 'absence':
                    used.add(r)
                    pool.append(passages[r][1].get('quote', ''))
        if types == {'absence'}:
            rep.warn('T6', w + '.basis', 'This finding rests only on absences; it can support only that something was not found.')
        finding_pool[fid] = pool

    # subject
    subj = record['subject']
    if not isinstance(subj, dict) or not _text(subj.get('claim_text')) or not _text(subj.get('made_by')):
        rep.error('T1', '$.subject', 'State the claim examined and who made it.')
        subj = subj if isinstance(subj, dict) else {}
    sp = subj.get('passage_ref')
    if not ref(sp, passages):
        rep.error('T4', '$.subject.passage_ref', 'The claim examined is itself a passage in this record.')
        sp = None
    else:
        used.add(sp)
        quote = passages[sp][1].get('quote', '')
        claim = subj.get('claim_text', '') if isinstance(subj.get('claim_text'), str) else ''
        bare = claim.strip().strip('“”"').strip()
        if bare and bare not in quote:
            rep.error('T8', '$.subject.claim_text', 'The claim text appears exactly in the passage it cites.')
        src = sources.get(passages[sp][1].get('source_ref'))
        if src and _text(src[1].get('publisher')) and _text(subj.get('made_by')) and src[1]['publisher'] != subj['made_by']:
            rep.warn('T8', '$.subject.made_by', 'The claim is attributed to %r but its passage comes from a source published by %r.' % (subj['made_by'], src[1]['publisher']))

    for pid in passages:
        if pid not in used:
            rep.warn('T6', passages[pid][0], 'Passage %r is not the basis of any finding or the subject.' % pid)

    # T8 quotations in the record's prose
    everything = [p.get('quote', '') for _, p in passages.values() if isinstance(p.get('quote'), str)]
    prose = []  # (where, text, corpus, fold)
    if isinstance(record['title'], str):
        prose.append(('$.title', record['title'], everything, True))
    for k in ('claim_text', 'about'):
        if isinstance(subj.get(k), str):
            prose.append(('$.subject.' + k, subj[k], [passages[sp][1]['quote']] if sp else [], False))
    if isinstance(scope, dict):
        prose += [('$.scope.inside', scope.get('inside'), everything, False)]
        prose += [('$.scope.outside[%d]' % i, x, everything, False) for i, x in enumerate(scope['outside'] if isinstance(scope.get('outside'), list) else [])]
    for fid, (w, f) in findings.items():
        own = finding_pool.get(fid, [])
        prose += [(w + '.' + k, f.get(k), own, False) for k in FINDING_TEXT_FIELDS]
        prose += [('%s.basis[%d].note' % (w, j), b.get('note'), own, False) for j, b in enumerate(f.get('basis') or []) if isinstance(b, dict)]
    prose += [('$.limits[%d]' % i, x, everything, False) for i, x in enumerate(limits if isinstance(limits, list) else [])]
    prose += [('$.engagement.' + k, v, everything, False) for k, v in eng.items()]
    prose += [('%s.note' % w, a.get('note'), everything, False) for _, (w, a) in absences.items()]
    for i, r in enumerate(record['reviews'] if isinstance(record['reviews'], list) else []):
        if isinstance(r, dict):
            prose += [('$.reviews[%d].%s' % (i, k), r.get(k), everything, False) for k in ('scope', 'outcome', 'independence_note', 'reviewed')]
    for i, a in enumerate(record['assistance'] if isinstance(record['assistance'], list) else []):
        if isinstance(a, dict):
            prose += [('$.assistance[%d].%s' % (i, k), a.get(k), everything, False) for k in ('role', 'relation_to_subject')]
    _prose_check(rep, prose)

    # T9 assistance
    asst = record['assistance']
    if not isinstance(asst, list):
        rep.error('T9', '$.assistance', 'Assistance is a list; use [] to state that none was used.')
    else:
        for i, a in enumerate(asst):
            w = '$.assistance[%d]' % i
            if not isinstance(a, dict) or not all(_text(a.get(k)) for k in ('kind', 'name', 'role', 'relation_to_subject')):
                rep.error('T9', w, 'Each assistance entry states kind, name, role and relation to the subject.')
                continue
            maker = a.get('provider') or a.get('name')
            if _text(subj.get('made_by')) and isinstance(maker, str) and maker.casefold() == subj['made_by'].casefold() \
                    and re.match(r'^\s*(none|no |not )', a['relation_to_subject'], re.I):
                rep.warn('T9', w + '.relation_to_subject', 'The tool’s maker is the party whose claim is examined.')

    # T10 reviews
    revs = record['reviews']
    if not isinstance(revs, list):
        rep.error('T10', '$.reviews', 'Reviews is a list; use [] when none has been made.')
        revs = []
    for i, r in enumerate(revs):
        w = '$.reviews[%d]' % i
        if not isinstance(r, dict):
            rep.error('T10', w, 'A review is an object.')
            continue
        if r.get('kind') not in REVIEW_KINDS:
            rep.error('T10', w + '.kind', 'Review kind is human or automated.')
        if not isinstance(r.get('independent_of_subject'), bool):
            rep.error('T10', w + '.independent_of_subject', 'State true or false.')
        ioe = r.get('independent_of_examination')
        if 'independent_of_examination' in r and not isinstance(ioe, bool):
            rep.error('T10', w + '.independent_of_examination', 'State true or false.')
        if (r.get('independent_of_subject') is True or ioe is True) and not _text(r.get('independence_note')):
            rep.error('T10', w + '.independence_note', 'A review that claims independence says on what basis.')
        if ioe is True:
            for a in asst if isinstance(asst, list) else []:
                tool = next((a[k] for k in ('name', 'provider') if isinstance(a, dict) and _names(r.get('reviewer'), a.get(k))), None)
                if tool:
                    rep.warn('T10', w + '.independent_of_examination', 'The reviewer names “%s”, a tool listed in assistance, yet the review claims independence from the examination.' % tool)
                    break
        for k in ('reviewer', 'reviewed', 'scope', 'outcome'):
            if not _text(r.get(k)):
                rep.error('T10', w + '.' + k, 'A review states reviewer, what was reviewed, scope and outcome.')
        rd = r.get('reviewed_digest')
        if rd is not None and not (isinstance(rd, str) and HEX64.match(rd)):
            rep.error('T10', w + '.reviewed_digest', 'A reviewed digest is 64 lower-case hex characters.')
        on = _date(r.get('date'))
        if not on:
            rep.error('T10', w + '.date', 'A review is dated YYYY-MM-DD.')
        elif as_of and on > as_of:
            rep.warn('T14', w + '.date', 'Review dated after the record\'s as_of date.')
    if not any(isinstance(r, dict) and r.get('independent_of_examination') is True for r in revs):
        rep.warn('T10', '$.reviews', 'No review independent of the examination is recorded.')
    if revs and eng.get('reviewer') is None and 'reviewer' in eng:
        rep.warn('T10', '$.engagement.reviewer', 'Reviews are recorded but the reviewer disclosure is null (not recorded).')
    disclosed = eng.get('reviewer')
    if _text(disclosed) and not re.match(r'^\s*none', disclosed, re.I):
        if not revs:
            rep.warn('T10', '$.engagement.reviewer', 'A reviewer is disclosed but no review is recorded.')
        elif not any(isinstance(r, dict) and isinstance(r.get('reviewer'), str) and r['reviewer'] in disclosed for r in revs):
            rep.warn('T10', '$.engagement.reviewer', 'The disclosed reviewer does not match any recorded review.')

    # T15 the inquiry log, T16 evidence the examination itself produced (witmark/0.2)
    if v02:
        for k, name in EXTENSIONS_0_1.items():
            if k in record:
                rep.warn('T1', '$.' + k, 'In %s this is the field %s. As an extension it is not checked.' % (FORMAT, name))
        for sid, (w, s) in sources.items():
            for k, name in EXTENSIONS_0_1.items():
                if k in s:
                    rep.warn('T1', w + '.' + k, 'In %s this is the field %s. As an extension it is not checked.' % (FORMAT, name))
        has_log = 'inquiry' in record
        steps, produced_by = {}, {}
        known = lambda x: isinstance(x, str) and (x in sources or x in passages or x in absences or x in findings)
        if has_log:
            log = record['inquiry']
            if isinstance(log, list) and not log:
                rep.error('T15', '$.inquiry', 'The inquiry log is a non-empty list of steps. Leave the field out when no log was kept.')
            reg = register('step', log, '$.inquiry')
            prev = None
            for i, s in enumerate(log if isinstance(log, list) else []):
                w = '$.inquiry[%d]' % i
                if not isinstance(s, dict) or not isinstance(s.get('id'), str) or s['id'] not in reg or reg[s['id']][1] is not s:
                    continue  # not registered: the id error is already reported
                sid = s['id']
                for k in s:
                    if k not in STEP_FIELDS and not k.startswith('x_'):
                        rep.error('T15', w + '.' + k, 'Unknown step field.')
                if s.get('kind') not in STEP_KINDS:
                    rep.error('T15', w + '.kind', 'Kind is one of %s.' % ', '.join(STEP_KINDS))
                if not _text(s.get('question')):
                    rep.error('T15', w + '.question', 'A step states, in words, the question it was taken to answer.')
                if not _text(s.get('by')):
                    rep.error('T15', w + '.by', 'A step states who or what took it.')
                outcome = s.get('outcome')
                if outcome not in STEP_OUTCOMES:
                    rep.error('T15', w + '.outcome', 'Outcome is one of %s.' % ', '.join(STEP_OUTCOMES))
                at = _when(s.get('at'))
                if outcome == 'planned':
                    if 'at' in s and at is None:
                        rep.error('T15', w + '.at', 'Use an ISO date, or date-time with offset.')
                elif at is None:
                    rep.error('T15', w + '.at', 'A step that was taken states when: an ISO date, or date-time with offset.')
                else:
                    if as_of and at.day > as_of:
                        rep.error('T14', w + '.at', "Taken after the record's as_of date.")
                    if prev is not None and prev.later_than(at):
                        rep.warn('T15', w + '.at', 'Earlier than the step before it. Steps are listed in the order taken.')
                    prev = at
                pb = s.get('prompted_by')
                if pb != 'scope' and not (isinstance(pb, str) and (pb in steps or known(pb))):
                    if isinstance(pb, str) and any(isinstance(x, dict) and x.get('id') == pb for x in log[i:]):
                        rep.error('T15', w + '.prompted_by', 'A step is prompted by an earlier step, not by itself or a later one.')
                    else:
                        rep.error('T15', w + '.prompted_by', 'Name what led to this step: scope, or the id of an earlier step, a source, a passage, an absence or a finding.')
                ws = s.get('would_separate')
                if ws is not None and not (isinstance(ws, list) and len(ws) >= 2 and all(_text(x) for x in ws) and len(set(ws)) == len(ws)):
                    rep.error('T15', w + '.would_separate', 'List the two or more distinct readings whose difference the step would decide.')
                if ('if_supported' in s) != ('if_not' in s) or any(k in s and not _text(s[k]) for k in ('if_supported', 'if_not')):
                    rep.error('T15', w, 'State both planned branches, if_supported and if_not, or neither.')
                res = s.get('result', [])
                if not isinstance(res, list) or not all(isinstance(x, str) for x in res):
                    rep.error('T15', w + '.result', 'Result is a list of ids of sources, passages, absences or findings.')
                    res = []
                for r in res:
                    if not known(r):
                        rep.error('T15', w + '.result', 'Result %r does not resolve to a source, passage, absence or finding in this record.' % r)
                    elif r not in findings:
                        produced_by.setdefault(r, sid)
                if outcome == 'planned' and res:
                    rep.error('T15', w + '.result', 'A planned step has produced nothing yet.')
                if outcome == 'failed' and any(r in absences for r in res):
                    rep.error('T15', w + '.result', 'A step that failed (a tool or access failure) did not find an absence. Record the absence under a step that completed.')
                if outcome == 'not_found' and not any(r in absences for r in res):
                    rep.warn('T15', w + '.result', 'A step that found nothing should name the absence it recorded, with its method.')
                if outcome == 'found' and not any(r in passages or r in sources for r in res):
                    rep.warn('T15', w + '.result', 'A step that found something should name the source or passage it produced.')
                if 'depends_on' in s and not _text(s['depends_on']):
                    rep.error('T15', w + '.depends_on', 'State the unsettled premise in words, or leave the field out.')
                dr = s.get('dropped', [])
                if not isinstance(dr, list):
                    rep.error('T15', w + '.dropped', 'Dropped is a list.')
                    dr = []
                for j, d in enumerate(dr):
                    if not isinstance(d, dict) or not _text(d.get('question')) or d.get('ground') not in DROP_GROUNDS:
                        rep.error('T15', '%s.dropped[%d]' % (w, j), 'A dropped question states the question and its ground: %s.' % ', '.join(DROP_GROUNDS))
                steps[sid] = s
                # the step's own words are held to the quotation rule
                step_prose = [(w + '.' + k, s.get(k)) for k in STEP_TEXT_FIELDS]
                step_prose += [('%s.would_separate[%d]' % (w, j), x) for j, x in enumerate(ws if isinstance(ws, list) else [])]
                step_prose += [('%s.dropped[%d].question' % (w, j), d.get('question')) for j, d in enumerate(dr) if isinstance(d, dict)]
                _prose_check(rep, [(a, b, everything, False) for a, b in step_prose])
            for fid, (w, f) in findings.items():
                refs = []
                for b in f.get('basis') if isinstance(f.get('basis'), list) else []:
                    if isinstance(b, dict):
                        refs += [b['ref']] if isinstance(b.get('ref'), str) else [r for r in (b.get('refs') if isinstance(b.get('refs'), list) else []) if isinstance(r, str)]
                makers = {produced_by.get(r) or produced_by.get(passages[r][1].get('source_ref') if r in passages and isinstance(passages[r][1].get('source_ref'), str) else None) for r in refs}
                premises = sorted(m for m in makers if m and _text(steps[m].get('depends_on')))
                if premises and not _text(f.get('open')):
                    rep.warn('T15', w + '.open', 'This finding rests on step%s %s, taken on a premise not yet settled. State the premise under open.' % ('s' if len(premises) > 1 else '', ', '.join(premises)))
            for pool in (passages, absences):
                for pid, (w, it) in pool.items():
                    src = it.get('source_ref') if isinstance(it.get('source_ref'), str) else None
                    if pid not in produced_by and src not in produced_by:
                        rep.warn('T15', w, 'No step in the inquiry log produced this.')
        contacted = record.get('subject_contacted')
        first_contact = None
        if contacted is not None:
            days = [_when(x) for x in contacted] if isinstance(contacted, list) else []
            if not days or not all(days):
                rep.error('T16', '$.subject_contacted', 'List the dates on which the subject was told of the examination. Leave the field out when the subject was not told.')
            else:
                first_contact = min(d.day for d in days)
                if as_of and first_contact > as_of:
                    rep.error('T14', '$.subject_contacted', "Contact dated after the record's as_of date.")
        for sid, (w, s) in sources.items():
            eb = s.get('elicited_by')
            got = _when(s.get('retrieved_at'))
            if eb is not None:
                sent = _when(eb.get('sent')) if isinstance(eb, dict) else None
                if not isinstance(eb, dict) or not _text(eb.get('request')) or not _text(eb.get('wording')) or not sent:
                    rep.error('T16', w + '.elicited_by', 'State the request, the date it was sent and its exact wording.')
                else:
                    if got and sent.later_than(got):
                        rep.error('T14', w + '.elicited_by.sent', 'The request is dated after the source it produced was retrieved.')
                    if first_contact is None:
                        rep.warn('T16', '$.subject_contacted', 'A source was elicited by a request but no contact with the subject is recorded. Record the contact dates, or say in the request who was asked.')
                    if has_log:
                        st = steps.get(eb.get('step')) if isinstance(eb.get('step'), str) else None
                        if st is None or st.get('kind') != 'request':
                            rep.error('T16', w + '.elicited_by.step', 'Name the request step in the inquiry log that produced this source.')
                    _prose_check(rep, [(w + '.elicited_by.' + k, eb.get(k), everything, False) for k in ('request', 'wording')])
            elif has_log and sid in produced_by and steps[produced_by[sid]].get('kind') == 'request':
                rep.warn('T16', w, 'This source came from a request step. Record the request under elicited_by so its wording travels with the reply.')
            if 'contact_note' in s:
                if not _text(s['contact_note']):
                    rep.error('T16', w + '.contact_note', 'Write the note out, or leave the field out.')
                else:
                    _prose_check(rep, [(w + '.contact_note', s['contact_note'], everything, False)])
            if first_contact and got and got.day > first_contact and eb is None and s.get('kind') != 'archive_capture' and not _text(s.get('contact_note')):
                rep.warn('T16', w, 'Retrieved after the subject was told of the examination (%s). Say under contact_note how that bears on this source, or cite a capture made before.' % first_contact.isoformat())

    # T12 history
    sup = record['supersedes']
    if version == 1 and sup is not None:
        rep.error('T12', '$.supersedes', 'Version 1 supersedes nothing: null.')
    elif version and version > 1:
        if not isinstance(sup, dict):
            rep.error('T12', '$.supersedes', 'A version after 1 names the record, version and digest it supersedes.')
        else:
            if sup.get('record_id') != record['record_id']:
                rep.error('T12', '$.supersedes.record_id', 'A later version supersedes an earlier version of the same record.')
            if type(sup.get('version')) is not int or not 1 <= sup['version'] < version:
                rep.error('T12', '$.supersedes.version', 'The superseded version is an earlier positive version.')
            if not (isinstance(sup.get('digest'), str) and HEX64.match(sup['digest'])):
                rep.error('T12', '$.supersedes.digest', 'The superseded digest is 64 lower-case hex characters.')

    # T13 integrity
    integ = record['integrity']
    if not isinstance(integ, dict) or integ.get('algorithm') != 'sha256' or integ.get('canonicalization') != CANONICALIZATION \
            or not (isinstance(integ.get('digest'), str) and HEX64.match(integ['digest'])):
        rep.error('T13', '$.integrity', 'Integrity states algorithm sha256, canonicalization %s and a 64 lower-case hex digest.' % CANONICALIZATION)
    elif not any(e['rule'] == 'T13' for e in rep.errors) and integ['digest'] != digest(record):
        rep.error('T13', '$.integrity.digest', 'Digest does not match: the record changed after it was sealed, or was sealed incorrectly.')


def main(argv=None):
    import argparse
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('record')
    ap.add_argument('--json', action='store_true', help='print the report as JSON')
    a = ap.parse_args(argv)
    try:
        rec = load(a.record)
    except (OSError, RecordReadError) as e:
        if a.json:
            print(json.dumps({'conforms': False, 'readable': False, 'message': str(e)}, ensure_ascii=False, indent=2))
        else:
            print('%s: cannot be read as a record: %s' % (a.record, e))
        return 2
    rep = validate(rec)
    if a.json:
        out = {'conforms': rep.ok, 'readable': True, 'errors': rep.errors, 'warnings': rep.warnings}
        if isinstance(rec, dict):
            out['digest'] = digest(rec)  # a digest is defined for an object record only (T1)
        print(json.dumps(out, ensure_ascii=False, indent=2))
    else:
        for e in rep.errors:
            print('ERROR   %s  %s  %s' % (e['rule'], e['at'], e['message']))
        for w in rep.warnings:
            print('warning %s  %s  %s' % (w['rule'], w['at'], w['message']))
        print('%s: %s (%d errors, %d warnings)' % (a.record, 'conforms to ' + (rec.get('format') if isinstance(rec, dict) and rec.get('format') in FORMATS else FORMAT) if rep.ok else 'does not conform', len(rep.errors), len(rep.warnings)))
    return 0 if rep.ok else 1


if __name__ == '__main__':
    sys.exit(main())
