# Witmark Verifier 0.2.0

31 December 2026 · First standalone public verifier release

This edition checks the Witness Mark draft formats 0.1 and 0.2. The software version identifies this distribution. The record’s own format field selects the validation rules.

- The public specification retains the record rules and omits development notes and authoring instructions.
- Python and JavaScript check individual records and revision chains. This edition omits record creation.
- The interactive example compares two savings claims, a missing limit and a revised record. The downloadable examples use fictional evidence.
- The public conformance suite uses 176 synthetic inputs. The test runner compares parse status, exit code, conformance, errors, warnings and applicable digests.
- Both implementations reject a malformed list of scope exclusions under T1 and skip that field during the subsequent prose check. This prevents an extra internal error in JavaScript. The regression case is `scope-list-required`.

## Interpretation

The public examples include a deliberate warning about the absence of independent review. A warning alone leaves the record conforming. The browser checks a single selected local file. The two command-line interfaces can also check a set of revisions. For unusually large integers or Unicode case differences, use the Python reference implementation to investigate any discrepancy.
