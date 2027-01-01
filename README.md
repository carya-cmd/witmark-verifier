# Witmark Verifier

[![On Human Modeling · Witmark Verifier by Alexandra Cary](.github/on-human-modeling.png)](https://carya-cmd.github.io/on-human-modeling/github-research-profile.html)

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

**[Try the interactive example](https://carya-cmd.github.io/witmark-verifier/) · [Read the format](SPEC.md) · [Run 176 test cases](#check-the-verifiers) · [Cite Witmark](CITATION.cff)**

[Alexandra Cary](https://www.alexandracary.com/) · [Witness Mark](https://www.witmark.ai/) · [ORCID](https://orcid.org/0009-0008-2399-5510) · [OpenAlex](https://openalex.org/authors/A5159573497)

A supplier reports a 20% reduction in review **time**. An approval memo quotes a 20% reduction in review **costs**. The number survived. The evidence for spending the money did not.

Witmark is a portable JSON record of an examined claim. A reader can trace a quotation to the passage it cites, see where a finding stops, inspect who shaped the examination and check what changed between versions. This repository contains the draft record format, the Python reference implementation and its JavaScript port.

## Try it in a minute

Open the [browser verifier](https://carya-cmd.github.io/witmark-verifier/) and select **Change one word**. Both examples have valid file digests. Only one quotes the source correctly. The verifier runs locally in the browser. To work offline, download and extract the repository, then open `docs/index.html`.

| Fictional example | What to look for |
| --- | --- |
| [Original](examples/pilot.v1.json) | The claim matches its passage. A warning records that nobody independently reviewed the examination. |
| [Change one word](examples/changed-quote.json) | Rule T8 catches the switch from time to costs. |
| [Remove the limit](examples/missing-limit.json) | Rule T6 detects a finding that omits what its evidence cannot establish. |
| [Check the revision](examples/pilot.v2.json) | The verifier checks the link to version 1. Ten minutes became eight. Payroll could have stayed the same. |

**What a pass means.** The record meets the format rules. A passage can be genuine and incomplete. A reviewer still has to judge the source, the inference and the proposed use. Matching digests alone cannot establish authorship or original publication date.

## Run the checks yourself

No account, model key or third-party packages are needed. From the extracted folder, use Python 3.11 or later. If you use Git, start here.

```sh
git clone https://github.com/carya-cmd/witmark-verifier.git
cd witmark-verifier
```

Check one record, then check the revision against its predecessor.

```sh
python3 -m witmark examples/pilot.v1.json
python3 -m witmark.chain examples/pilot.v2.json examples/pilot.v1.json
```

Try a deliberate failure. The following command should report **T8** and exit with code 1.

```sh
python3 -m witmark examples/changed-quote.json --json
```

Or use Node.js 22 or later with the same module the browser runs.

```sh
node web/cli.js examples/pilot.v1.json
node web/cli.js --chain examples/pilot.v2.json examples/pilot.v1.json
```

## Check the verifiers

Run either command independently. Each compares its implementation with the expected reports on the same 176 synthetic cases, including failures for every rule from T1 through T16. The two commands require Python. The second also requires Node.js.

```sh
python3 conformance/run.py python
python3 conformance/run.py javascript
```

The [test cases](conformance/cases.json) include 20 records that pass without warnings, 22 that pass with warnings, 130 that break a rule and four unreadable inputs. A passing suite means that the verifier accepts or rejects each example as expected. The expected reports come from the Python reference implementation. These comparisons test reproducibility. They cannot establish that every rule is correct.

The public edition uses fictional records throughout. For published examinations, visit [Witness Mark](https://www.witmark.ai/verify). For a related test of how AI agents follow human instructions, see [Judgment Guard](https://github.com/carya-cmd/judgment-guard).

## Cite and reuse

Cary, Alexandra (2026). *Witmark Verifier*, version 0.2.0. [GitHub release](https://github.com/carya-cmd/witmark-verifier/releases/tag/v0.2.0) · [Citation metadata](CITATION.cff).

The verifier reads records in the draft `witmark/0.2` format and applies the earlier rules to `witmark/0.1` records. See [the specification](SPEC.md) and [release notes](CHANGES.md).

The code and examples use [Apache 2.0](LICENSE). The Witmark Record Format specification uses [CC BY 4.0](LICENSE-SPEC). See [NOTICE](NOTICE) for attribution.

To report a discrepancy, [open an issue](https://github.com/carya-cmd/witmark-verifier/issues/new) with the verifier version, runtime, rule and a minimal fictional example. Keep confidential records and source documents out of public issues.

---

[All 19 experiments and demos](https://carya-cmd.github.io/on-human-modeling/explore.html) · [Research methods](https://github.com/carya-cmd/witmark-verifier/blob/main/SPEC.md) · [Find a paper’s demo](https://github.com/carya-cmd/carya-cmd/blob/main/zenodo/DEMOS.md)
