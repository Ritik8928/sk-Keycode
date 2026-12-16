const { PrismaClient } = require('@prisma/client');
const { easyProblems } = require('./seed-easy');
const { mediumProblems } = require('./seed-medium');
const { hardProblems } = require('./seed-hard');
const { difficultProblems } = require('./seed-difficult');

const prisma = new PrismaClient();

async function main() {
  const allProblems = [
    ...easyProblems,
    ...mediumProblems,
    ...hardProblems,
    ...difficultProblems,
  ];

  const validSlugs = allProblems.map((p) => p.slug);
  await prisma.problem.deleteMany({
    where: {
      slug: { notIn: validSlugs },
    },
  });

  for (const p of allProblems) {
    await prisma.problem.upsert({
      where: { slug: p.slug },
      update: p,
      create: p,
    });
  }

  const total = await prisma.problem.count();
  console.log(
    `Seeded ${total} coding challenges cleanly (Easy: ${easyProblems.length}, Medium: ${mediumProblems.length}, Hard: ${hardProblems.length}, Difficult: ${difficultProblems.length}).`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
