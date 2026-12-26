import { withDatabaseState } from "../lib/database-state";
import { runDueSchedules } from "../lib/schedule-service";
import { requireOpenStorefront } from "../lib/storefront-service";
async function main() {
  const created = await withDatabaseState(() => { requireOpenStorefront(); return runDueSchedules(); });
  console.log(`Created ${created.length} pending decision(s).`);
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
