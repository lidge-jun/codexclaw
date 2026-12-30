## 2. Quality Thresholds

Apply the [Family Invariants](../../dev/SKILL.md#family-invariants) first. Rate these additional signals by impact.

| Issue | Threshold | Severity |
|-------|-----------|----------|
| God class | >20 methods | High |
| Too many parameters | >5 | Medium |
| Deep nesting | >4 levels | Medium |
| FAMILY-SIZE-01 | >40 branches per function | High |
| Missing error handling | any unhandled async | High |
| Hardcoded secrets | API keys, passwords in source | **Critical** |
| SQL injection | string concatenation in queries | **Critical** |
| Debug statements | console.log, debugger left in | Low |
| TypeScript `any` | bypassing type safety | Medium |
