# Governance

## Roles

* **Maintainer** — merges pull requests, cuts releases, holds the release
  keystore, and owns the Play Console listing. Currently the project owner.
* **Reviewer** — reviews pull requests. Any maintainer is a reviewer.
* **Contributor** — anyone whose pull request has been merged.

## How decisions are made

1. A change is proposed as an issue or a pull request.
2. A maintainer reviews it against the gates in `GATES.md` and the conventions
   in `.mlai/CONVENTIONS.md`.
3. Small, reversible changes merge on one maintainer approval. Changes to the
   license, the release process, stored personal data, or the module layout
   need the maintainer's explicit approval in the pull request.
4. Disagreement is resolved in the pull request. If it cannot be, the
   maintainer decides and records the reason in the pull request.

## Becoming a reviewer

A contributor with several merged, well-tested changes and a record of careful
reviews may be invited by the maintainer. There is no vote.

## Releases

Releases follow `docs/RELEASE_CHECKLIST.md` and
`docs/legal/RELEASE_LEGAL_CHECKLIST.md`, and are cut from `master` after CI is
green. Version numbers are `MAJOR.MINOR.PATCH`; the mapping to Play tracks is in
`DATA_SAFETY_DECLARATION.md` §7.

## Changing the license

Any change to `LICENSE` requires approval from the copyright holder and a new
entry in `docs/legal/RELICENSING.md`, because a license change cannot be
applied retroactively to already-distributed copies.
