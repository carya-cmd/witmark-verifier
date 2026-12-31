"""Compare each public test case with the selected Witmark command-line verifier."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent


def matches(case, report, exit_code):
    if 'read_error' in case:
        return (exit_code == 2 and report.get('readable') is False
                and report.get('conforms') is False)
    if (report.get('readable') is not True or report.get('conforms') is not (not case['errors'])
            or exit_code != int(bool(case['errors']))):
        return False
    for field in ('errors', 'warnings'):
        key = lambda item: json.dumps(item, sort_keys=True)
        if sorted(case[field], key=key) != sorted(report.get(field, []), key=key):
            return False
    return case.get('digest') == report.get('digest')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('validator', choices=('python', 'javascript'), nargs='?', default='python')
    args = parser.parse_args()
    command = ([sys.executable, '-m', 'witmark', '--json'] if args.validator == 'python'
               else ['node', 'web/cli.js'])
    cases = json.loads((ROOT / 'conformance/cases.json').read_text(encoding='utf-8'))
    if not cases or len({c['name'] for c in cases}) != len(cases):
        raise ValueError('Expected a nonempty test set with distinct case names.')
    failures = []
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'record.json'
        for case in cases:
            path.write_bytes(case['text'].encode('utf-8'))
            result = subprocess.run(command + [str(path)], cwd=ROOT, capture_output=True,
                                    encoding='utf-8', timeout=30)
            try:
                report = json.loads(result.stdout)
                if matches(case, report, result.returncode):
                    continue
            except (ValueError, TypeError, AttributeError):
                pass
            failures.append(case['name'])
            print('FAIL', case['name'], result.stderr[:200])
    print(args.validator, len(cases), 'cases,', len(failures), 'failures')
    return int(bool(failures))


if __name__ == '__main__':
    sys.exit(main())
