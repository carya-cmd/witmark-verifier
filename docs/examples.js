// Fictional records from examples/ for offline use.
window.examples = {
  "pilot.v1": {
    "format": "witmark/0.2",
    "record_id": "example:review-time",
    "version": 1,
    "supersedes": null,
    "title": "Review time and review costs in a fictional pilot",
    "as_of": "2026-05-01",
    "subject": {
      "claim_text": "Our 30-day pilot cut average review time by 20%.",
      "made_by": "Fictional supplier",
      "passage_ref": "P1"
    },
    "scope": {
      "inside": "Does the supplier's account support a claim about costs?",
      "outside": [
        "Measuring the actual performance of the pilot."
      ]
    },
    "engagement": {
      "commissioning_party": "None.",
      "payer": "None.",
      "evidence_suppliers": "Fictional supplier",
      "scope_set_by": "Example examiner",
      "agreed_scope_limitations": "Only the supplied exhibits.",
      "access_restrictions": "No payroll or expense records.",
      "reporting_restrictions": "None.",
      "examination_author": "Example examiner",
      "reviewer": "None.",
      "review_status": "No independent review."
    },
    "assistance": [
      {
        "kind": "ai_model",
        "name": "Example drafting assistant",
        "role": "Drafted this fictional exercise.",
        "relation_to_subject": "The supplier is fictional."
      }
    ],
    "sources": [
      {
        "id": "S1",
        "kind": "document",
        "title": "Pilot announcement",
        "publisher": "Fictional supplier",
        "retrieval_method": "Read the complete one-sentence exhibit included in this example.",
        "retrieved_at": "2026-05-01",
        "read": "in_full",
        "locator": "Exhibit 1, reproduced in P1"
      }
    ],
    "passages": [
      {
        "id": "P1",
        "source_ref": "S1",
        "quote": "Our 30-day pilot cut average review time by 20%.",
        "locator": "Sentence 1",
        "checks": [
          {
            "method": "Compared the wording with the fictional exhibit.",
            "checked_at": "2026-05-01",
            "result": "found"
          }
        ]
      }
    ],
    "absences": [
      {
        "id": "A1",
        "search": "reading",
        "looked_for": "Any measure of review costs.",
        "searched_in": [
          "S1"
        ],
        "method": "Read each exhibit in full.",
        "checked_at": "2026-05-01",
        "result": "not_found"
      }
    ],
    "findings": [
      {
        "id": "F1",
        "relation": "Review time and review costs",
        "basis": [
          {
            "type": "passage",
            "ref": "P1"
          },
          {
            "type": "absence",
            "ref": "A1"
          }
        ],
        "conclusion": "The supplier reports a change in time. The announcement gives no costs.",
        "supported": "The supplier reports a 20% reduction in average review time.",
        "not_supported": "Review costs fell by 20%."
      }
    ],
    "reviews": [],
    "limits": [
      "These fictional exhibits cannot establish actual savings."
    ],
    "integrity": {
      "algorithm": "sha256",
      "canonicalization": "witmark/0.1",
      "digest": "03799b858c0dda45ebea47820bbab974628f4f9745b3975895bbc9d08848d8c6"
    }
  },
  "changed-quote": {
    "format": "witmark/0.2",
    "record_id": "example:review-time",
    "version": 1,
    "supersedes": null,
    "title": "Review time and review costs in a fictional pilot",
    "as_of": "2026-05-01",
    "subject": {
      "claim_text": "Our 30-day pilot cut average review costs by 20%.",
      "made_by": "Fictional supplier",
      "passage_ref": "P1"
    },
    "scope": {
      "inside": "Does the supplier's account support a claim about costs?",
      "outside": [
        "Measuring the actual performance of the pilot."
      ]
    },
    "engagement": {
      "commissioning_party": "None.",
      "payer": "None.",
      "evidence_suppliers": "Fictional supplier",
      "scope_set_by": "Example examiner",
      "agreed_scope_limitations": "Only the supplied exhibits.",
      "access_restrictions": "No payroll or expense records.",
      "reporting_restrictions": "None.",
      "examination_author": "Example examiner",
      "reviewer": "None.",
      "review_status": "No independent review."
    },
    "assistance": [
      {
        "kind": "ai_model",
        "name": "Example drafting assistant",
        "role": "Drafted this fictional exercise.",
        "relation_to_subject": "The supplier is fictional."
      }
    ],
    "sources": [
      {
        "id": "S1",
        "kind": "document",
        "title": "Pilot announcement",
        "publisher": "Fictional supplier",
        "retrieval_method": "Read the complete one-sentence exhibit included in this example.",
        "retrieved_at": "2026-05-01",
        "read": "in_full",
        "locator": "Exhibit 1, reproduced in P1"
      }
    ],
    "passages": [
      {
        "id": "P1",
        "source_ref": "S1",
        "quote": "Our 30-day pilot cut average review time by 20%.",
        "locator": "Sentence 1",
        "checks": [
          {
            "method": "Compared the wording with the fictional exhibit.",
            "checked_at": "2026-05-01",
            "result": "found"
          }
        ]
      }
    ],
    "absences": [
      {
        "id": "A1",
        "search": "reading",
        "looked_for": "Any measure of review costs.",
        "searched_in": [
          "S1"
        ],
        "method": "Read each exhibit in full.",
        "checked_at": "2026-05-01",
        "result": "not_found"
      }
    ],
    "findings": [
      {
        "id": "F1",
        "relation": "Review time and review costs",
        "basis": [
          {
            "type": "passage",
            "ref": "P1"
          },
          {
            "type": "absence",
            "ref": "A1"
          }
        ],
        "conclusion": "The supplier reports a change in time. The announcement gives no costs.",
        "supported": "The supplier reports a 20% reduction in average review time.",
        "not_supported": "Review costs fell by 20%."
      }
    ],
    "reviews": [],
    "limits": [
      "These fictional exhibits cannot establish actual savings."
    ],
    "integrity": {
      "algorithm": "sha256",
      "canonicalization": "witmark/0.1",
      "digest": "c4de0b62cb6044f2b991e2415e54e47c0f862bf23afb409f1569a5aaf57b0377"
    }
  },
  "missing-limit": {
    "format": "witmark/0.2",
    "record_id": "example:review-time",
    "version": 1,
    "supersedes": null,
    "title": "Review time and review costs in a fictional pilot",
    "as_of": "2026-05-01",
    "subject": {
      "claim_text": "Our 30-day pilot cut average review time by 20%.",
      "made_by": "Fictional supplier",
      "passage_ref": "P1"
    },
    "scope": {
      "inside": "Does the supplier's account support a claim about costs?",
      "outside": [
        "Measuring the actual performance of the pilot."
      ]
    },
    "engagement": {
      "commissioning_party": "None.",
      "payer": "None.",
      "evidence_suppliers": "Fictional supplier",
      "scope_set_by": "Example examiner",
      "agreed_scope_limitations": "Only the supplied exhibits.",
      "access_restrictions": "No payroll or expense records.",
      "reporting_restrictions": "None.",
      "examination_author": "Example examiner",
      "reviewer": "None.",
      "review_status": "No independent review."
    },
    "assistance": [
      {
        "kind": "ai_model",
        "name": "Example drafting assistant",
        "role": "Drafted this fictional exercise.",
        "relation_to_subject": "The supplier is fictional."
      }
    ],
    "sources": [
      {
        "id": "S1",
        "kind": "document",
        "title": "Pilot announcement",
        "publisher": "Fictional supplier",
        "retrieval_method": "Read the complete one-sentence exhibit included in this example.",
        "retrieved_at": "2026-05-01",
        "read": "in_full",
        "locator": "Exhibit 1, reproduced in P1"
      }
    ],
    "passages": [
      {
        "id": "P1",
        "source_ref": "S1",
        "quote": "Our 30-day pilot cut average review time by 20%.",
        "locator": "Sentence 1",
        "checks": [
          {
            "method": "Compared the wording with the fictional exhibit.",
            "checked_at": "2026-05-01",
            "result": "found"
          }
        ]
      }
    ],
    "absences": [
      {
        "id": "A1",
        "search": "reading",
        "looked_for": "Any measure of review costs.",
        "searched_in": [
          "S1"
        ],
        "method": "Read each exhibit in full.",
        "checked_at": "2026-05-01",
        "result": "not_found"
      }
    ],
    "findings": [
      {
        "id": "F1",
        "relation": "Review time and review costs",
        "basis": [
          {
            "type": "passage",
            "ref": "P1"
          },
          {
            "type": "absence",
            "ref": "A1"
          }
        ],
        "conclusion": "The supplier reports a change in time. The announcement gives no costs.",
        "supported": "The supplier reports a 20% reduction in average review time."
      }
    ],
    "reviews": [],
    "limits": [
      "These fictional exhibits cannot establish actual savings."
    ],
    "integrity": {
      "algorithm": "sha256",
      "canonicalization": "witmark/0.1",
      "digest": "5a4c51648abc7e95f77400215ead7d3e3c134c14cddba58ade875d884a56c8f2"
    }
  },
  "pilot.v2": {
    "format": "witmark/0.2",
    "record_id": "example:review-time",
    "version": 2,
    "supersedes": {
      "record_id": "example:review-time",
      "version": 1,
      "digest": "03799b858c0dda45ebea47820bbab974628f4f9745b3975895bbc9d08848d8c6"
    },
    "title": "Review time and review costs in a fictional pilot",
    "as_of": "2026-05-02",
    "subject": {
      "claim_text": "Our 30-day pilot cut average review time by 20%.",
      "made_by": "Fictional supplier",
      "passage_ref": "P1"
    },
    "scope": {
      "inside": "Does the supplier's account support a claim about costs?",
      "outside": [
        "Measuring the actual performance of the pilot."
      ]
    },
    "engagement": {
      "commissioning_party": "None.",
      "payer": "None.",
      "evidence_suppliers": "Fictional supplier",
      "scope_set_by": "Example examiner",
      "agreed_scope_limitations": "Only the supplied exhibits.",
      "access_restrictions": "No payroll or expense records.",
      "reporting_restrictions": "None.",
      "examination_author": "Example examiner",
      "reviewer": "None.",
      "review_status": "No independent review."
    },
    "assistance": [
      {
        "kind": "ai_model",
        "name": "Example drafting assistant",
        "role": "Drafted this fictional exercise.",
        "relation_to_subject": "The supplier is fictional."
      }
    ],
    "sources": [
      {
        "id": "S1",
        "kind": "document",
        "title": "Pilot announcement",
        "publisher": "Fictional supplier",
        "retrieval_method": "Read the complete one-sentence exhibit included in this example.",
        "retrieved_at": "2026-05-01",
        "read": "in_full",
        "locator": "Exhibit 1, reproduced in P1"
      },
      {
        "id": "S2",
        "kind": "document",
        "title": "Timing note",
        "publisher": "Fictional supplier",
        "retrieval_method": "Read the complete one-sentence exhibit included in this example.",
        "retrieved_at": "2026-05-02",
        "read": "in_full",
        "locator": "Exhibit 2, reproduced in P2"
      }
    ],
    "passages": [
      {
        "id": "P1",
        "source_ref": "S1",
        "quote": "Our 30-day pilot cut average review time by 20%.",
        "locator": "Sentence 1",
        "checks": [
          {
            "method": "Compared the wording with the fictional exhibit.",
            "checked_at": "2026-05-01",
            "result": "found"
          }
        ]
      },
      {
        "id": "P2",
        "source_ref": "S2",
        "quote": "Reviews averaged 10 minutes before the pilot and 8 minutes during it.",
        "locator": "Sentence 1",
        "checks": [
          {
            "method": "Compared the wording with the fictional exhibit.",
            "checked_at": "2026-05-02",
            "result": "found"
          }
        ]
      }
    ],
    "absences": [
      {
        "id": "A1",
        "search": "reading",
        "looked_for": "Any measure of review costs.",
        "searched_in": [
          "S1",
          "S2"
        ],
        "method": "Read each exhibit in full.",
        "checked_at": "2026-05-02",
        "result": "not_found"
      }
    ],
    "findings": [
      {
        "id": "F1",
        "relation": "Review time and review costs",
        "basis": [
          {
            "type": "passage",
            "ref": "P1"
          },
          {
            "type": "passage",
            "ref": "P2"
          },
          {
            "type": "absence",
            "ref": "A1"
          }
        ],
        "conclusion": "Two minutes saved per review could free staff time even if payroll stayed the same.",
        "supported": "The reported decline from 10 to 8 minutes per review equals 20% of the original time.",
        "not_supported": "Review costs fell by 20%."
      }
    ],
    "reviews": [],
    "limits": [
      "These fictional exhibits cannot establish actual savings."
    ],
    "integrity": {
      "algorithm": "sha256",
      "canonicalization": "witmark/0.1",
      "digest": "0730e2de6d9e3974086ac4e05493f41805ff0a00ce9f9c307797f989beae5297"
    }
  }
};
