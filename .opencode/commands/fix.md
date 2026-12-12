---
description: Fix CONFIRMED bugs from BUGREPORT.md using the build agent (highest severity first)
agent: build
---

For each CONFIRMED item in BUGREPORT.md, highest severity first:

1. Write a failing test for that behavior if none exists yet.
2. Make the minimal source fix.
3. Run the audit script (`node scripts/audit.mjs`); if any check newly fails compared to before, revert that change.
4. Mark the item DONE in BUGREPORT.md.
5. Commit with a message that references the item ID.

Rules:
- Never edit an existing test just to make it pass.
- Never add `eslint-disable` comments or `@ts-ignore`.
- Skip SUSPECTED items; list them at the end of BUGREPORT.md for me.
- Stop after 10 items and report which are done and which remain.
- Do not make source edits outside this procedure.
