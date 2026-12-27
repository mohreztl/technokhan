// Accounting sync CLI job: Sepidar -> shop catalog.
//
// Sepidar is the source of truth for product price/stock and newly added SKUs.
//   pnpm --filter api sync:accounting            # apply changes
//   pnpm --filter api sync:accounting -- --dry-run
//   pnpm --filter api sync:accounting -- --force # bypass >30% drop circuit breaker
import { prisma } from '../lib/prisma';
import { runSepidarSync } from '../services/accounting/sepidar-sync';

const dryRun = process.argv.includes('--dry-run');
const force = process.argv.includes('--force');

runSepidarSync({ trigger: 'cli', dryRun, force })
  .then((summary) => {
    if (!summary) {
      console.log(JSON.stringify({ skipped: true, reason: 'lock_held' }));
      return;
    }
    console.log(JSON.stringify(summary, null, 2));
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
