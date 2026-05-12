import { seedChallenges } from './seed-challenges';

// Manual seed script
async function run() {
  try {
    // Use the organization ID from the environment
    const organizationId = '2479e3c9-7159-436f-97d6-9808a5a1c5c8';
    await seedChallenges(organizationId);
    console.log('Successfully seeded challenges');
    process.exit(0);
  } catch (error) {
    console.error('Failed to seed challenges:', error);
    process.exit(1);
  }
}

run();