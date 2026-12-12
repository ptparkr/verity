---
description: Run the repo audit pipeline and have the auditor agent produce BUGREPORT.md (no source edits)
agent: plan
---

Invoke the @auditor agent. The auditor must run the audit script (`node scripts/audit.mjs`), read every file in `.audit/`, inspect the source code folder by folder, and write `BUGREPORT.md` at the repo root.

Per finding, BUGREPORT.md must include: ID, file:line, severity (high/med/low), category (compile/runtime/logic/refactor), evidence, and a verification step. Each item is labeled CONFIRMED (tool output shows it) or SUSPECTED (inferred from reading). No bug without a file and line.

Do not edit any source code.
