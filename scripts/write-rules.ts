// Writes REMARKMD_RULES.md (public copy of the agent rules, linked from every comments block).
// Run after changing src/lib/rules.ts: node scripts/write-rules.ts
import { writeFileSync } from "node:fs";
import { RULES_MD } from "../src/lib/rules.ts";
writeFileSync(new URL("../REMARKMD_RULES.md", import.meta.url), RULES_MD);
console.log("REMARKMD_RULES.md written");
