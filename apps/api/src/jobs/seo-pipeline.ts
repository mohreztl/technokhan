// Standalone CLI / Cron runner for the TechnoKhan SEO Automation Pipeline:
//   pnpm --filter api seo:run
//   node dist/jobs/seo-pipeline.js [full_pipeline|product_enrichment|content_generation|redirect_sync|indexnow_push]
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import {
  runContentGenerationJob,
  runFullSeoPipeline,
  runIndexNowPushJob,
  runProductEnrichmentJob,
  runRedirectSyncJob,
} from '../services/seo/pipeline';

async function main() {
  const mode = (process.argv[2] || 'full_pipeline').trim();
  const trigger = (process.env.SEO_TRIGGER || 'cli').trim();

  let result: unknown;
  switch (mode) {
    case 'product_enrichment':
      result = await runProductEnrichmentJob(trigger);
      break;
    case 'content_generation':
      result = await runContentGenerationJob(trigger);
      break;
    case 'redirect_sync':
      result = await runRedirectSyncJob(trigger);
      break;
    case 'indexnow_push':
      result = await runIndexNowPushJob(trigger);
      break;
    case 'full_pipeline':
    default:
      result = await runFullSeoPipeline(trigger);
      break;
  }

  logger.info({ mode, result }, 'SEO pipeline CLI completed');
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((err) => {
    logger.error({ err }, 'SEO pipeline CLI failed');
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
