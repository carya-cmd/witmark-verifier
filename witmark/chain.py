"""Verify a Witmark record's history. See witmark._chain for what it checks and what it does not."""
import sys

from ._chain import __doc__, main  # noqa: F401

if __name__ == '__main__':
    sys.exit(main())
