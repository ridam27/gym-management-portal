import { prisma } from '../src/client.js';

async function seed() {
  const planCount = await prisma.membershipPlan.count();
  if (planCount === 0) {
    await prisma.membershipPlan.createMany({
      data: [
        {
          name: 'Foundation Monthly',
          description: 'Full access to strength floor, turf zone, and cardio conditioning equipment with flexible monthly renewal.',
          price: '2499.00',
          durationValue: 1,
          durationUnit: 'months',
          isActive: true,
        },
        {
          name: 'Performance Quarterly',
          description: 'Structured 90-day strength and conditioning membership built for measurable progression and coached technique check-ins.',
          price: '6499.00',
          durationValue: 3,
          durationUnit: 'months',
          isActive: true,
        },
        {
          name: 'Apex Annual',
          description: 'Year-round athletic commitment with maximum savings, priority coaching check-ins, and full facility access.',
          price: '21999.00',
          durationValue: 12,
          durationUnit: 'months',
          isActive: true,
        },
      ],
    });
  }

  console.log('Seed completed cleanly.');
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
