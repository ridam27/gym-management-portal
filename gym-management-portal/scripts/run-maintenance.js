import { prisma } from 'gym-portal-db';
import { runDailyMembershipLifecycle } from '../services/lifecycle.service.js';
import { runSixMonthRetentionPurge } from '../services/retention.service.js';

async function main() {
  const lifecycle = await runDailyMembershipLifecycle();
  const retention = await runSixMonthRetentionPurge();
  console.log('Daily maintenance completed:', JSON.stringify({ lifecycle, retention }, null, 2));
}

main()
  .catch((err) => {
    console.error('Maintenance job failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
