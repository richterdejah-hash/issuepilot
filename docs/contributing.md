# Contributor Guide

IssuePilot welcomes contributions that make open-source maintenance calmer and more predictable.

## Good First Areas

- Add rule test cases for Issue classification.
- Improve Dashboard empty and error states.
- Expand `.issuepilot.yml` examples.
- Add documentation for GitHub App setup.

## Development Rules

- Keep rule logic deterministic in the MVP.
- Avoid side effects in shared packages.
- Prefer small, reviewable PRs.
- Add tests when changing public behavior.

## Review Checklist

- Does the PR link an Issue?
- Are tests or docs updated when needed?
- Does it preserve GitHub App security assumptions?
- Does it avoid storing unnecessary user data?
