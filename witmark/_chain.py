"""Verify a Witmark record's history: that each version it names is present and unchanged.

Usage: python3 -m witmark.chain RECORD.json [EARLIER.json ...] [--json]

Conformance (python3 -m witmark) checks one file: a later version must name the record,
version and digest it supersedes, but the earlier file is not opened. This command opens
them. Starting from the latest version given, it follows each supersedes link to a file
among those given, recomputes that file's digest, and compares it with the digest named.
The chain is verified only when every link resolves back to version 1 and every file on it
conforms.

Exit 0: the chain is verified. Exit 1: it is not (a predecessor is missing, a digest does not
match, two files claim one version, or a file on the chain does not conform). Exit 2: a file
could not be read as a record.

What this does not show: that no other version was ever made, or that the files are the ones
originally published. Those depend on where the versions are stored and how they were kept.
"""
import json
import sys

from .validate import FORMAT, FORMATS, RecordReadError, digest, load, validate


class ChainReport:
    def __init__(self):
        self.errors, self.warnings, self.chain = [], [], []

    def error(self, at, msg):
        self.errors.append({'at': at, 'message': msg})

    def warn(self, at, msg):
        self.warnings.append({'at': at, 'message': msg})

    @property
    def ok(self):
        return not self.errors


def verify_chain(records):
    """records: a list of (label, record). The latest version among them is the head."""
    rep = ChainReport()
    good = [(lbl, r) for lbl, r in records if isinstance(r, dict)]
    for lbl, r in records:
        if not isinstance(r, dict):
            rep.error(lbl, 'Not a record (a JSON object).')
    if not good:
        rep.error('$', 'No records were given.')
        return rep
    ids = {r.get('record_id') for _, r in good}
    if len(ids) != 1:
        rep.error('$', 'The files are versions of more than one record: %s.' % ', '.join(sorted(map(str, ids))))
        return rep
    by_version = {}
    for lbl, r in good:
        v = r.get('version')
        if type(v) is not int or v < 1:
            rep.error(lbl, 'Version is not a positive integer.')
            continue
        if v in by_version:
            rep.error(lbl, 'Two files claim version %d (%s and %s). A history has one file per version.' % (v, by_version[v][0], lbl))
            continue
        by_version[v] = (lbl, r)
    if rep.errors:
        return rep
    head = max(by_version)
    seen, v = set(), head
    while True:
        lbl, r = by_version[v]
        seen.add(v)
        vr = validate(r)
        if not vr.ok:
            rep.error(lbl, 'Version %d does not conform to %s (%d errors). Run python3 -m witmark on it.' % (v, r.get('format') if r.get('format') in FORMATS else FORMAT, len(vr.errors)))
        actual = digest(r)
        sealed = (r.get('integrity') or {}).get('digest') if isinstance(r.get('integrity'), dict) else None
        rep.chain.append({'version': v, 'file': lbl, 'digest': actual})
        if sealed != actual:
            rep.error(lbl, 'Version %d: the sealed digest does not match the content.' % v)
        sup = r.get('supersedes')
        if v == 1:
            if sup is not None:
                rep.error(lbl, 'Version 1 supersedes nothing.')
            break
        if not isinstance(sup, dict) or type(sup.get('version')) is not int:
            rep.error(lbl, 'Version %d does not name the version it supersedes.' % v)
            break
        pv, pd = sup['version'], sup.get('digest')
        if pv in seen or pv >= v:
            rep.error(lbl, 'Version %d names version %d, which is not earlier on this chain.' % (v, pv))
            break
        if pv not in by_version:
            rep.error(lbl, 'Version %d supersedes version %d (digest %s), which was not given. The chain cannot be verified without it.'
                      % (v, pv, pd))
            break
        plbl, prec = by_version[pv]
        if digest(prec) != pd:
            rep.error(plbl, 'Version %d names digest %s for version %d, but %s has digest %s. This is not the version it superseded.'
                      % (v, pd, pv, plbl, digest(prec)))
            break
        v = pv
    for ov, (olbl, _) in sorted(by_version.items()):
        if ov not in seen:
            rep.warn(olbl, 'Version %d is not on the chain from version %d.' % (ov, head))
    return rep


def main(argv=None):
    import argparse
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('records', nargs='+')
    ap.add_argument('--json', action='store_true', help='print the report as JSON')
    a = ap.parse_args(argv)
    recs = []
    for path in a.records:
        try:
            recs.append((path, load(path)))
        except (OSError, RecordReadError) as e:
            if a.json:
                print(json.dumps({'verified': False, 'readable': False, 'file': path, 'message': str(e)}, ensure_ascii=False, indent=2))
            else:
                print('%s: cannot be read as a record: %s' % (path, e))
            return 2
    rep = verify_chain(recs)
    if a.json:
        print(json.dumps({'verified': rep.ok, 'chain': rep.chain, 'errors': rep.errors, 'warnings': rep.warnings},
                         ensure_ascii=False, indent=2))
    else:
        for c in rep.chain:
            print('version %d  %s  %s' % (c['version'], c['digest'], c['file']))
        for e in rep.errors:
            print('ERROR   %s  %s' % (e['at'], e['message']))
        for w in rep.warnings:
            print('warning %s  %s' % (w['at'], w['message']))
        print('chain %s (%d errors, %d warnings)' % ('verified' if rep.ok else 'not verified', len(rep.errors), len(rep.warnings)))
    return 0 if rep.ok else 1


if __name__ == '__main__':
    sys.exit(main())
