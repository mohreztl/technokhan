// Basalam marketplace sync CLI job: Sepidar SaleType 1 (قیمت تایپ ۱) -> Basalam OpenAPI v1.
//
// Usage:
//   pnpm --filter api sync:basalam -- --dry-run
//   pnpm --filter api sync:basalam -- --source=sepidar_type1 --price-list=1
//   pnpm --filter api sync:basalam -- --source=db --dry-run
//   pnpm --filter api sync:basalam -- --create-missing --scope=beauty_speaker_high --max-create=25
import { prisma } from '../lib/prisma';
import {
  runBasalamSync,
  type BasalamCreateScope,
  type BasalamPriceSource,
} from '../services/basalam-sync';

function readArg(prefix: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

const dryRun = process.argv.includes('--dry-run');
const createMissing = process.argv.includes('--create-missing');
const sourceArg = readArg('--source=') as BasalamPriceSource | undefined;
const scopeArg = readArg('--scope=') as BasalamCreateScope | undefined;
const priceListRaw = readArg('--price-list=');
const maxCreateRaw = readArg('--max-create=');

runBasalamSync({
  trigger: 'cli',
  dryRun,
  createMissing,
  source: sourceArg ?? 'auto',
  scope: scopeArg ?? 'beauty_speaker_high',
  priceListId: priceListRaw ? Number(priceListRaw) : undefined,
  maxCreate: maxCreateRaw ? Number(maxCreateRaw) : undefined,
})
  .then((summary) => {
    console.log(JSON.stringify(summary, null, 2));
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
