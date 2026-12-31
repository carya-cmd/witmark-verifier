# Witmark Record Format 0.2

Draft for comment, 10 November 2026 (0.1: 2 November 2026). Author: Witness Mark (ac@witmark.ai). Format identifier: `witmark/0.2`. A record that names `witmark/0.1` is validated by the rules of 0.1 and stays valid; what 0.2 adds is marked as such below.

> **Public verifier edition, 31 December 2026.** Adapted from the Witness Mark draft by Alexandra Cary. This edition includes the record rules and omits development history, proposed extensions and authoring instructions. It clarifies digest interpretation and command usage. [CC BY 4.0](LICENSE-SPEC) · [Interactive example](https://carya-cmd.github.io/witmark-verifier/)

## Purpose

When one organization asks another to rely on a claim, the claim usually arrives as a sentence. The record behind it, if one exists, stays with whoever made it. A Witmark record is the portable version: the claim, the exact words it rests on, what was searched for and not found, what each finding supports and where it stops, who paid for and shaped the examination, and what tools helped make it.

A record is meant to be read by someone who was not there. Everything it asserts points to something they can open.

A record that conforms to this format meets mechanical conditions: its quotations resolve, each finding carries its own stop, its disclosures are explicit, and a later version names the digest of the version it replaces. Conformance is a property of one file. It does not open the earlier version, so it does not show that the history is intact: that is chain verification, below, which needs the earlier files. Neither shows that a finding is right. That judgment stays with the reader.

## Principles

1. **Findings, not scores.** A record states what is supported and what is not. It carries no score, rating, grade, verdict or aggregate.
2. **Each finding stops where its evidence stops.** Every finding names its own basis and its own limit. None borrows support from another.
3. **Quotations are exact.** Words in quotation marks match a preserved passage character for character, apostrophes included. In a finding, they come from that finding's own basis.
4. **An absence is a search.** "Not found" states what was looked for, where, how and when.
5. **The arrangement is disclosed.** Who commissioned, paid, supplied evidence, set scope, wrote and reviewed. A disclosure that was not recorded says so with `null`; "none" is written out.
6. **Assistance is disclosed.** Any tool or model that shaped the record is named, with its relation to the subject.
7. **History is kept.** A later version supersedes an earlier one by digest. Nothing is revised in place. Keeping the earlier files is the publisher's job; chain verification shows whether the files a reader holds form an intact history.

## Structure

A record is one JSON object, encoded as UTF-8 without a byte-order mark. Object keys are unique. Numbers are integers. Text is in Unicode normalization form NFC.

| Field | Holds |
| --- | --- |
| `format` | `witmark/0.2`, or `witmark/0.1` for a record made to that version |
| `record_id`, `version` | An identifier (1 to 120 of `A-Z a-z 0-9 _ . : -`) and a positive integer version |
| `supersedes` | `null` for version 1. For a later version: the `record_id`, `version` and `digest` of the version replaced. |
| `title`, `as_of` | A title and the date (YYYY-MM-DD) the record speaks as of |
| `subject` | The claim examined: `claim_text`, `made_by`, optional `about`, and `passage_ref` to the passage that states it |
| `scope` | `inside` (text) and `outside` (list of texts) |
| `engagement` | The ten disclosures |
| `assistance` | Tools or models that shaped the record. `[]` states that none was used. |
| `sources` | Documents, captures, listings and other material relied on |
| `passages` | Exact words from sources, each with its checks |
| `absences` | Searches that found nothing |
| `findings` | Each relation examined, with its basis and stop. At least one. |
| `reviews` | Reviews of the record or of what it supports. `[]` states that none has been made. |
| `limits` | At least one statement of what the record does not cover |
| `inquiry` | Optional, 0.2. The inquiry log: the steps of the examination in the order taken. Left out when no log was kept. |
| `subject_contacted` | Optional, 0.2. The dates on which the subject was told of the examination. Left out when the subject was not told. |
| `integrity` | `algorithm` (`sha256`), `canonicalization` (`witmark/0.1`: the canonical form has not changed since 0.1, and the field names it by that version), `digest` |

Other top-level fields are extensions and are named with the prefix `x_`. In a 0.1 record the inquiry log and the notes on evidence the examination produced can be carried as the extensions `x_inquiry`, `x_subject_contacted`, `x_elicited_by` and `x_contact_note`; the 0.1 rules do not read them. In a 0.2 record those names draw a warning (T1): the fields are `inquiry`, `subject_contacted`, `elicited_by` and `contact_note`, and the rules check them.

Dates are `YYYY-MM-DD`. Times, where given, are ISO 8601 date-times with `Z` or an offset (`2026-10-15T17:21:19Z`), every part in range (hours 00–23, minutes and seconds 00–59, offsets up to ±23:59). Retrieval and check times may be dates when the time of day was not recorded. When two times being compared both carry a time of day, they are compared as instants, offsets applied. When either is a date only, the dates as written are compared, so a date-only time is never made more precise than it was recorded.

### Engagement disclosures

All ten are required: `commissioning_party`, `payer`, `evidence_suppliers`, `scope_set_by`, `agreed_scope_limitations`, `access_restrictions`, `reporting_restrictions`, `examination_author`, `reviewer`, `review_status`.

Each holds text, or `null` for not recorded. "None." and "None declared" are text and are kept as entered. Blank text and placeholders (`-`, `n/a`, `tbd` and similar) are not allowed.

These disclosures let a reader assess the arrangement. Their presence does not establish independence or the reliability of any finding.

### Assistance

Each entry states `kind` (for example `ai_model`), `name`, `role` and `relation_to_subject`, with an optional `provider`. `relation_to_subject` states any tie between the tool's maker and the party whose claim is examined, or says there is none.

### Sources

Each source states `id`, `kind`, `title`, `retrieval_method`, `retrieved_at`, `read`, and a `url` (http or https) or other `locator`. Optional: `publisher`, `published`, `note`.

- `kind` is one of `document`, `archive_capture`, `listing`, `dataset`, `correspondence`, `observation`.
- `read` is `in_full` or `passages_used`.
- An `archive_capture` also names `capture_of` (another source in the record) and `captured_at`.
- 0.2: a source the examination itself elicited, such as a reply to its request for comment, states `elicited_by`: the `request` (what was sent and to whom), the date it was `sent`, its exact `wording`, and, when the record carries an inquiry log, the `step` that made the request. A reply answers the question it was asked, so the question travels with it.
- 0.2: a source retrieved after the subject was told of the examination may state `contact_note`: how that bears on the source (a filing dated before contact; a page that may have changed).

### Passages

Each passage states `id`, `source_ref`, `quote` (the exact words) and `checks`, with a recommended `locator`. Each check states `method`, `checked_at` and `result`, which is `found`, `not_found` or `not_checked`. A negative result is kept as recorded. A passage is relied on only when every check found it (`result: found`), so a record whose passage has a `not_found` or `not_checked` check does not conform until the passage is checked again and found.

### Absences

Each absence states `id`, `search`, `searched_in` (source ids), `method`, `checked_at` and `result: not_found`, with an optional `note`.

- `search: phrase` with `phrase`: the exact words searched for. No passage from a source searched may contain them.
- `search: reading` with `looked_for`: what a reader looked for, and the `method` says how (for example, reading every title on a list).

### Findings

Each finding states `id`, `relation`, `basis`, `conclusion`, `supported` and `not_supported`, with recommended `controls`, `open`, `next_check`, `reopen_if` and `version`. Text fields are text.

`supported` and `not_supported` together are the finding's stop. They differ, and neither is a placeholder.

A basis is a list of items, each one of:

- `{"type": "passage", "ref": "P1"}`
- `{"type": "absence", "ref": "A1"}`
- `{"type": "comparison", "refs": ["P6", "P1"], "note": "what was compared"}` (two or more distinct passages)

A basis points only to passages and absences in the same record, never to another finding.

### Reviews

Each review states `reviewer`, `kind` (`human` or `automated`), `independent_of_subject` (true or false), `reviewed` (what was reviewed), `scope`, `outcome` and `date`. Optional: `independent_of_examination` (true or false), `independence_note`, required when either independence is claimed, and `reviewed_digest`, the digest of the version reviewed when it was an earlier version of this record.

A review has two relations. `independent_of_subject` is its relation to the party whose claim is examined. `independent_of_examination` is its relation to the examination itself: a review by the examination's author, or by a tool named in `assistance`, is a dependent report whatever its relation to the subject, and a separate instance of the model that drafted the record is such a tool. The review that answers to the record is one made by neither; its `independence_note` says on what basis. `kind` says whether the reviewer was a person; it does not make a review independent of anything.

### The inquiry log (0.2)

`inquiry` is the path the examination took: an ordered list of steps. It is optional. A record without it states what was found and where each finding stops; a record with it also states how the questions came to be asked. It is not a transcript. A step is recorded when it produced something a finding uses, changed what was asked next, or set a question aside.

Each step states `id` (unique across the record, like every other id), `kind`, `by`, `question`, `prompted_by` and `outcome`, and, unless it is planned, `at`. Optional: `would_separate`, `if_supported` and `if_not`, `result`, `depends_on`, `dropped`, `note`.

- `kind` is one of `search`, `read`, `request`, `compare`, `check`. `by` is who or what took the step: the examiner, or a tool named in `assistance`.
- `question` is the question the step was taken to answer, in words.
- `prompted_by` is what led to the step: `scope` for a question set at the start, or the id of an earlier step, a source, a passage, an absence or a finding. A step is never prompted by a later one.
- `would_separate` lists the two or more readings whose difference the step's possible answers would decide, where the step was chosen for that. `if_supported` and `if_not` are the branches planned for each answer, written before the step is taken; they come as a pair. The branch taken shows in the next step's `prompted_by`.
- `result` lists the ids of what the step produced: sources, passages, absences, findings.
- `outcome` is `found`, `not_found`, `failed`, `answered` or `planned`. `failed` is a tool or access failure and is kept apart from `not_found`: a failed step names no absence. A `planned` step has not been taken; it has no result and needs no time.
- `depends_on` is a premise the step took as given and that is not yet settled. A finding that rests on what such a step produced states the premise under `open`.
- `dropped` lists questions set aside at this step, each with its `question` and its `ground`: `constraint`, `choice`, `answered_elsewhere` or `not_reached`.

The log shows the path an examination took. It does not show that the path was the right one, and nothing in the rules checks that every step taken was recorded.

## Rules

A record conforms when it breaks none of these. Warnings do not stop conformance; they point a reader at something to look at. The reference validator checks each rule.

| Rule | Requirement |
| --- | --- |
| T1 | All required top-level fields are present and well formed; `format` is a version this document defines; unknown fields carry the `x_` prefix (`inquiry` and `subject_contacted` are fields in 0.2 and unknown in 0.1). Warning, 0.2: a field carried under its 0.1 extension name. |
| T2 | `engagement` has exactly the ten disclosures, each text or `null`, never blank or a placeholder. Warning: every disclosure is `null`. |
| T3 | Each source states kind, title, retrieval method and time (a valid date or date-time), how much was read, and a web url or other locator. An archive capture names another source it captures, and when. |
| T4 | Each passage cites a source in the record, gives exact words, and has at least one check, each with a valid time and a result of `found`, `not_found` or `not_checked`, all of which found it. The subject's `passage_ref` resolves. Warning: a passage has no locator, or no finding uses it. |
| T5 | Each absence states what kind of search it was, what was searched for, the sources searched, the method, the time, and `not_found`. A phrase search is contradicted, and fails, when a passage from a source searched contains the phrase (compared without regard to case). |
| T6 | There is at least one finding. Each finding states relation, conclusion and both halves of its stop, which differ; its basis is non-empty and resolves within the record; a comparison names two or more distinct passages and says what was compared. Warning: a basis made only of absences. |
| T7 | No field name, in any spelling (`score`, `overallScore`, `score-card`), is a score, rating, grade, verdict or aggregate. Warning: prose that reads like a score ("Rating: 2/5"). |
| T8 | Quotation marks mean exact words. In the title, subject, scope, findings (including comparison notes), limits, engagement text, absence notes, reviews and assistance, every span inside “…”, "…" or a free-standing ‘…’ appears exactly in a passage. In a finding it appears in a passage of that finding's own basis; in `subject.claim_text`, in the subject's passage. The title is compared without regard to case. The claim text, without its outer marks, appears in the subject's passage. A span may elide with … or ...; trailing punctuation inside the marks is ignored; single marks inside a double quotation stand for the source's double marks. Nested or unbalanced double marks fail. Warning: other quotation marks (« », „ “), which this version does not check; a claim attributed to someone other than the publisher of its passage's source. 0.2: the same holds in an inquiry step's question, branches, premise, note, readings and dropped questions, in a request and its wording, and in a contact note. |
| T9 | `assistance` is a list; each entry states kind, name, role and relation to the subject. Warning: the tool's maker is the party whose claim is examined, yet the relation is given as none. |
| T10 | Each review states reviewer, kind, independence of the subject, what was reviewed, scope, outcome and date; independence of the examination, when stated, is true or false; a claim of either independence states its basis; a reviewed digest is well formed. Warnings: no review independent of the examination; a review that claims that independence while its reviewer names a tool listed in `assistance`; a disclosed reviewer with no matching review; reviews recorded while the reviewer disclosure is `null`. |
| T11 | Source, passage, absence and finding ids, and in 0.2 the ids of inquiry steps, are unique across the record. |
| T12 | Version 1 supersedes nothing. A later version supersedes an earlier positive version of the same `record_id`, named with its digest. The digest's form is checked here; whether it is the digest of a real earlier version is chain verification. |
| T13 | The record is well-formed text (integers only, NFC, encodable as UTF-8) and `integrity.digest` is the SHA-256, in lower-case hex, of the canonical form below. |
| T14 | Times are in order: a source is not retrieved, a passage or absence not checked, after `as_of`; a passage is not checked before its source was retrieved, to the second when both times are given; a capture is not made after it was retrieved. Warning: a review dated after `as_of`. 0.2: an inquiry step is not taken, and the subject not told, after `as_of`; a request is not sent after the source it produced was retrieved. |
| T15 | 0.2. The inquiry log, when present, is a non-empty list of steps. Each step states its kind, its question, who took it and its outcome, and when it was taken unless it is planned; it has no unknown fields; it is prompted by `scope` or by something already in hand; `would_separate` names two or more distinct readings; planned branches come as a pair; its result resolves within the record; a planned step has no result; a failed step names no absence; an unsettled premise is written out; a dropped question states its ground. Warnings: steps out of order; a step that found nothing names no absence, or one that found something names no source or passage; a finding rests on a step with an unsettled premise and states nothing under `open`; a passage or absence that no step produced. |
| T16 | 0.2. `subject_contacted`, when present, is a non-empty list of dates. A source's `elicited_by` states the request, the date sent and the exact wording, and, when the record has a log, names a `request` step in it. A `contact_note` is written out. Warnings: a source came from a request step and does not state the request; a source was elicited and no contact is recorded; a source retrieved after the subject was told, other than an archive capture or an elicited source, has no `contact_note`. |

T8 is deliberately strict. A quotation that differs from its source by one apostrophe fails. In the worked example, this rule caught a curly apostrophe that the source page set straight.

### What the rules do not check

Whether an inquiry log records every step that was taken, whether a step's stated question is the one that was in fact asked, whether the path was a good one, whether a passage is the right one, whether a fragment is quoted fairly, whether a comparison is fair, whether a conclusion follows from its basis, whether a check was performed as recorded, whether a review labelled `human` was made by a person, and whether `assistance` lists every tool used. Those are declarations, and they remain for review.

### Canonical form

The digest covers the record without its `integrity` field, serialized as JSON with:

- object keys sorted by Unicode code point (this is not RFC 8785, which sorts by UTF-16 code unit);
- no whitespace between tokens: `,` and `:` only;
- strings escaped only where JSON requires it: `"` and `\` as `\"` and `\\`, the control characters U+0008, U+0009, U+000A, U+000C and U+000D as `\b`, `\t`, `\n`, `\f`, `\r`, other control characters below U+0020 as `\u00XX` in lower-case hex; every other character, including non-ASCII, written as itself;
- integers in shortest decimal form; `true`, `false`, `null`;

then encoded as UTF-8. This is the output of Python's `json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))`.

A matching digest shows that the stored digest agrees with this record’s contents. Anyone can edit and reseal a record. Confirm its provenance separately.

## Conformance and the validator

```
python3 -m witmark RECORD.json          # human-readable report
python3 -m witmark RECORD.json --json   # machine-readable report
```

Python requires only its standard library. The command returns 0 for a conforming record, 1 for a rule failure and 2 for a read or usage error. Warnings leave the exit code unchanged.

### Chain verification

```
python3 -m witmark.chain LATEST.json EARLIER.json ...   # every version back to 1
```

Conformance checks one file. Chain verification opens the versions a reader holds. Starting from the latest, it follows each `supersedes` to a file given, recomputes that file's digest and compares it with the digest named, and continues to version 1. It reports a missing predecessor, a digest that does not match, two files claiming one version, and any version on the chain that does not conform. Exit 0: verified. 1: not verified. 2: a file cannot be read. `witmark.verify_chain([(label, record), ...])` does the same in code.

Chain verification shows that the files given form an intact history. It does not show that no other version was made, or that these are the files first published: that depends on where versions are kept.
