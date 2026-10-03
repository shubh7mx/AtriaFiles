# AI Agent Guidelines & Design Contract

Read `docs/DESIGN_LOCK.md` before any UI work.

1. **Do NOT change theme, copy, layout structure, nav labels or visual style** unless a task explicitly instructs you to do so.
2. **Touch only files named in the task.**
3. **All marketing, nav, and legal copy** resides in `apps/web/src/content/copy.ts`. Components must not contain hard-coded marketing copy or unauthorized claims.
4. **Before finishing any turn, run `npm run guard`** and ensure all automated tests, layout audits, and banned-claim scans pass.
5. If a task seems to require an unintended visual change, **stop and ask**.
6. When scoped file edits are requested, use `npm run scope -- <allowed paths>` to verify no extraneous files are modified.
