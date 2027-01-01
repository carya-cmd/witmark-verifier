<a href="https://carya-cmd.github.io/witmark-verifier/"><img src="https://raw.githubusercontent.com/carya-cmd/witmark-verifier/main/.github/on-human-modeling.png" width="100%" alt="On Human Modeling · Witmark Verifier by Alexandra Cary. Try the verifier."></a>

<p align="center">
  <a href="https://github.com/carya-cmd/witmark-verifier/blob/main/SPEC.md"><img src="https://raw.githubusercontent.com/carya-cmd/witmark-verifier/main/.github/badges/source.svg" alt="Witmark record format specification 0.2" height="21"></a>
  <a href="https://orcid.org/0009-0008-2399-5510"><img src="https://raw.githubusercontent.com/carya-cmd/witmark-verifier/main/.github/badges/author.svg" alt="Alexandra Cary · ORCID 0009-0008-2399-5510" height="21"></a>
  <a href="https://github.com/carya-cmd/witmark-verifier/blob/main/README.md#cite-and-reuse"><img src="https://raw.githubusercontent.com/carya-cmd/witmark-verifier/main/.github/badges/terms.svg" alt="Apache 2.0 for code and examples, CC BY 4.0 for the specification" height="21"></a>
  <a href="https://github.com/carya-cmd/witmark-verifier/releases/tag/v0.2.0"><img src="https://raw.githubusercontent.com/carya-cmd/witmark-verifier/main/.github/badges/version.svg" alt="Latest published release v0.2.0" height="21"></a>
  <a href="https://github.com/carya-cmd/witmark-verifier/actions/workflows/verify.yml"><img src="https://github.com/carya-cmd/witmark-verifier/actions/workflows/verify.yml/badge.svg?branch=main" alt="Verification status on main" height="21"></a>
</p>

**Try it in 30 seconds** · [Try the quotation check](https://carya-cmd.github.io/witmark-verifier/) · [One-page guide](https://carya-cmd.github.io/on-human-modeling/guide.html) · [Cite v0.2.0](https://github.com/carya-cmd/witmark-verifier/blob/v0.2.0/CITATION.cff)

Change review time to review costs. Which part of the evidence record fails?

From the project root with Python 3.11+, check 176 conformance cases offline.

```sh
python3 -B conformance/run.py python
```

[Expected results](https://github.com/carya-cmd/carya-cmd/blob/main/REPLICATION.md#reproduce-a-result) · [Checksums](https://github.com/carya-cmd/witmark-verifier/blob/main/SHA256SUMS) · [Interactive Research Lab](https://carya-cmd.github.io/on-human-modeling/)

**Topics** · Source verification · evidence transfer · AI accountability · data provenance

**The number survived. Did the claim?**

A supplier reports a 20% reduction in review **time**. An approval memo cites a 20% reduction in review **costs**. Ten minutes became eight. Payroll could have stayed the same.

*Witmark Verifier* checks a JSON record that links a claim to a preserved passage, the limits of the finding and its revision history. The public examples use fictional records. You can examine them in the browser, in Python or in JavaScript.

## Try it in a minute

Open the [browser verifier](https://carya-cmd.github.io/witmark-verifier/) and choose **Change one word**. Both files have valid digests. Only one quotes the source correctly. The verifier runs locally. To work offline, [download v0.2.0](https://github.com/carya-cmd/witmark-verifier/archive/refs/tags/v0.2.0.zip), extract the ZIP and open `docs/index.html`.

| Fictional example | What to look for |
| --- | --- |
| [Original](https://github.com/carya-cmd/witmark-verifier/blob/main/examples/pilot.v1.json) | The claim matches its passage. A warning records that nobody independently reviewed the examination. |
| [Change one word](https://github.com/carya-cmd/witmark-verifier/blob/main/examples/changed-quote.json) | Rule T8 catches the switch from time to costs. |
| [Remove the limit](https://github.com/carya-cmd/witmark-verifier/blob/main/examples/missing-limit.json) | Rule T6 detects a finding that omits what its evidence cannot establish. |
| [Check the revision](https://github.com/carya-cmd/witmark-verifier/blob/main/examples/pilot.v2.json) | The verifier checks the link to version 1. Ten minutes became eight. Payroll could have stayed the same. |

**What a pass means.** The record meets the format rules. A passage can be genuine and incomplete. A reviewer still has to judge the source, the inference and the proposed use. Matching digests alone cannot establish authorship or original publication date.

## Run the checks yourself

From the extracted folder, use Python 3.11 or later. No account, model key or third-party packages are required.

```sh
python3 -m witmark examples/pilot.v1.json
python3 -m witmark.chain examples/pilot.v2.json examples/pilot.v1.json
```

Now try a deliberate failure. The verifier should report **T8** and exit with code 1.

```sh
python3 -m witmark examples/changed-quote.json --json
```

[JavaScript commands](https://github.com/carya-cmd/witmark-verifier/blob/main/README.md#run-the-checks-yourself) · [Rules and record format](https://github.com/carya-cmd/witmark-verifier/blob/main/SPEC.md) · [Release notes](https://github.com/carya-cmd/witmark-verifier/blob/main/CHANGES.md)

## Check the verifiers

Both implementations face the same **176 synthetic cases** across 16 rules. Run either command independently. The second also requires Node.js 22 or later.

```sh
python3 conformance/run.py python
python3 conformance/run.py javascript
```

The [test cases](https://github.com/carya-cmd/witmark-verifier/blob/main/conformance/cases.json) include 20 clean passes, 22 passes with warnings, 130 rule violations and four unreadable inputs. The expected reports come from the Python reference implementation. Agreement tests reproducibility. It leaves open whether each rule is sufficient.

[File checksums](https://github.com/carya-cmd/witmark-verifier/blob/main/SHA256SUMS) · [Published examinations at Witness Mark](https://www.witmark.ai/verify)

## Cite and reuse

Cary, Alexandra (2026). *[Witmark Verifier](https://github.com/carya-cmd/witmark-verifier/releases/tag/v0.2.0)*, version 0.2.0. This release reads the draft `witmark/0.2` format and applies the earlier rules to `witmark/0.1` records.

The code and examples use [Apache 2.0](https://github.com/carya-cmd/witmark-verifier/blob/main/LICENSE). The record format specification uses [CC BY 4.0](https://github.com/carya-cmd/witmark-verifier/blob/main/LICENSE-SPEC). See the [attribution notice](https://github.com/carya-cmd/witmark-verifier/blob/main/NOTICE).

[Report a discrepancy](https://github.com/carya-cmd/witmark-verifier/issues/new) with the version, runtime, rule and a minimal fictional example. Keep confidential records and source documents out of public issues.

<p align="center">
  <strong><a href="https://carya-cmd.github.io/witmark-verifier/">Try the verifier</a></strong> &nbsp; · &nbsp;
  <a href="https://github.com/carya-cmd/witmark-verifier/blob/main/SPEC.md">Record format</a> &nbsp; · &nbsp;
  <a href="#check-the-verifiers">Run the tests</a> &nbsp; · &nbsp;
  <a href="https://github.com/carya-cmd/witmark-verifier/blob/main/CITATION.cff">Cite v0.2.0</a> &nbsp; · &nbsp;
  <a href="https://carya-cmd.github.io/on-human-modeling/github-research-profile.html">Interactive profile</a> &nbsp; · &nbsp;
  <a href="https://github.com/carya-cmd/carya-cmd/raw/main/Alexandra_Cary_GitHub_Research_Profile.pdf">Profile PDF</a>
</p>

[All 19 experiments and demos](https://carya-cmd.github.io/on-human-modeling/explore.html) · [Research methods](https://github.com/carya-cmd/witmark-verifier/blob/main/SPEC.md) · [Find a paper’s demo](https://github.com/carya-cmd/carya-cmd/blob/main/zenodo/DEMOS.md)

---

<p align="center">
  <strong><a href="https://www.alexandracary.com/">Alexandra Cary</a></strong> &nbsp; · &nbsp;
  <a href="https://orcid.org/0009-0008-2399-5510">ORCID</a> &nbsp; · &nbsp;
  <a href="https://openalex.org/authors/A5159573497">OpenAlex</a> &nbsp; · &nbsp;
  <a href="https://www.alexandracary.com/papers">On Human Modeling</a> &nbsp; · &nbsp;
  <a href="https://github.com/carya-cmd/carya-cmd/raw/main/Alexandra_Cary_GitHub_Research_Profile.pdf">Research profile (PDF)</a>
</p>

<p align="center">
  <a href="https://github.com/carya-cmd/on-human-modeling">Interactive Research Lab</a> &nbsp; · &nbsp;
  <a href="https://github.com/carya-cmd/warrant-handoff-benchmark">Warrant Handoff Benchmark</a> &nbsp; · &nbsp;
  <a href="https://github.com/carya-cmd/decision-authority-index">Decision Authority Index</a> &nbsp; · &nbsp;
  <a href="https://github.com/carya-cmd/judgment-guard">Judgment Guard</a>
</p>
