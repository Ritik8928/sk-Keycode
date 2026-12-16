const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const studentHash = await bcrypt.hash('Student@123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@skclasses.com' },
    update: {
      studentId: 'ADM-2026-00001',
      role: 'ADMIN',
      status: 'ACTIVE',
      isPublic: false,
    },
    create: {
      studentId: 'ADM-2026-00001',
      name: 'SK Admin',
      email: 'admin@skclasses.com',
      passwordHash: adminHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      course: 'Institute Administration',
      batchTiming: 'All Batches',
      city: 'Pune',
      state: '',
      headline: 'Director & Lead Mentor @ SK Classes',
      bio: 'Managing admissions, student personal IDs, and student portfolios at SK Classes.',
      skillsJson: JSON.stringify(['C++', 'Java', 'Python', 'System Design']),
      isPublic: false,
    },
  });

  const aarav = await prisma.user.upsert({
    where: { email: 'aarav@skclasses.com' },
    update: {
      isPublic: false,
      applicationId: 'SKC-2026-00001',
      fatherName: 'Rajesh Sharma',
      motherName: 'Sunita Sharma',
      dob: '2004-05-14',
      gender: 'Male',
      whatsapp: '9876543210',
      address: '101 Vidya Bhavan Road, Shivajinagar',
      city: 'Pune',
      state: '',
      pincode: '411005',
      education: 'Graduate',
      source: 'Google',
    },
    create: {
      studentId: 'SKS-2026-00001',
      applicationId: 'SKC-2026-00001',
      name: 'Aarav Sharma',
      fatherName: 'Rajesh Sharma',
      motherName: 'Sunita Sharma',
      dob: '2004-05-14',
      gender: 'Male',
      email: 'aarav@skclasses.com',
      passwordHash: studentHash,
      role: 'STUDENT',
      status: 'ACTIVE',
      course: 'Full Stack',
      batchTiming: 'Evening',
      education: 'Graduate',
      phone: '9876543210',
      whatsapp: '9876543210',
      address: '101 Vidya Bhavan Road, Shivajinagar',
      city: 'Pune',
      state: '',
      pincode: '411005',
      source: 'Google',
      headline: 'Full Stack & DSA Student @ SK Classes',
      bio: 'Enrolled in Full Stack Evening Batch at SK Classes.',
      skillsJson: JSON.stringify(['TypeScript', 'React.js', 'Node.js', 'DSA', 'SQL']),
      githubUrl: 'https://github.com/aarav-sk',
      linkedinUrl: 'https://linkedin.com/in/aarav-sk',
      isPublic: false,
    },
  });

  const riya = await prisma.user.upsert({
    where: { email: 'riya@skclasses.com' },
    update: {
      isPublic: false,
      applicationId: 'SKC-2026-00002',
      fatherName: 'Suresh Verma',
      motherName: 'Meena Verma',
      dob: '2004-06-15',
      gender: 'Female',
      whatsapp: '9822334455',
      address: '42 MG Road, Bandra West',
      city: 'Mumbai',
      state: '',
      pincode: '400050',
      education: 'Graduate',
      source: 'Friend',
    },
    create: {
      studentId: 'SKS-2026-00002',
      applicationId: 'SKC-2026-00002',
      name: 'Riya Verma',
      fatherName: 'Suresh Verma',
      motherName: 'Meena Verma',
      dob: '2004-06-15',
      gender: 'Female',
      email: 'riya@skclasses.com',
      passwordHash: studentHash,
      role: 'STUDENT',
      status: 'ACTIVE',
      course: 'Python & Machine Learning',
      batchTiming: 'Morning',
      education: 'Graduate',
      phone: '9822334455',
      whatsapp: '9822334455',
      address: '42 MG Road, Bandra West',
      city: 'Mumbai',
      state: '',
      pincode: '400050',
      source: 'Friend',
      headline: 'Python & ML Scholar @ SK Classes',
      bio: 'Enrolled in Python & Machine Learning Morning Batch at SK Classes.',
      skillsJson: JSON.stringify(['Python', 'Machine Learning', 'Data Science', 'SQL', 'MongoDB']),
      githubUrl: 'https://github.com/riya-ml',
      isPublic: false,
    },
  });

  const aaravCount = await prisma.portfolioProject.count({ where: { userId: aarav.id } });
  if (aaravCount === 0) {
    await prisma.portfolioProject.createMany({
      data: [
        {
          userId: aarav.id,
          title: 'Campus Event & Attendance Tracker',
          description: 'Full-stack Next.js + Express portal tracking student batch attendance.',
          techStack: 'Next.js, TypeScript, Express, SQLite',
          repoUrl: 'https://github.com/aarav-sk/campus-tracker',
        },
        {
          userId: aarav.id,
          title: 'LRU Cache & Rate Limiter',
          description: 'O(1) Doubly Linked List + HashMap cache with sliding-window API rate limiting.',
          techStack: 'Node.js, DSA, Algorithms',
          repoUrl: 'https://github.com/aarav-sk/lru-limiter',
        },
      ],
    });
  }

  const riyaCount = await prisma.portfolioProject.count({ where: { userId: riya.id } });
  if (riyaCount === 0) {
    await prisma.portfolioProject.createMany({
      data: [
        {
          userId: riya.id,
          title: 'Student Placement Predictor',
          description: 'Logistic Regression & Random Forest pipeline predicting interview readiness.',
          techStack: 'Python, Scikit-Learn, Pandas',
          repoUrl: 'https://github.com/riya-ml/placement-ml',
        },
      ],
    });
  }

  console.log('Seeded Admin (ADM-2026-00001) and Private Student Portfolios (SKS-2026-00001, SKS-2026-00002).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
