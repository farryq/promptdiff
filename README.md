# promptdiff

[![npm version](https://img.shields.io/npm/v/@farryq/promptdiff.svg)](https://www.npmjs.com/package/@farryq/promptdiff)
[![CI](https://github.com/farryq/promptdiff/actions/workflows/ci.yml/badge.svg)](https://github.com/farryq/promptdiff/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Zero-dependency **semantic prompt template diff & variable-contract checker** — compare `before.md` vs `after.md` to catch newly required `{{variables}}`, accidentally dropped safety guardrails, cache-prefix reuse %, and token deltas in CI.

## Quick Start

```bash
# Diff two prompt templates and fail CI on breaking var/guardrail changes
npx @farryq/promptdiff prompt.v1.md prompt.v2.md --ci --markdown

# Run built-in demo
npx @farryq/promptdiff --demo
```

## GitHub Actions

```yaml
- uses: farryq/promptdiff@v0.4.0
  with:
    before: prompt.v1.md
    after: prompt.v2.md
    markdown-summary: "true"
```

## License

MIT © farryq
