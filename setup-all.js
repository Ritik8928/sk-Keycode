const { spawnSync } = require('child_process');
const path = require('path');

const dirs = [
  'backend/shared',
  'backend/auth-service',
  'backend/notes-service',
  'backend/editor-service',
  'backend/progress-service',
  'backend/practice-service',
  'backend/contact-service',
  'backend/chatbot-service',
  'backend/admission-service',
  'frontend',
];

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';

for (const dir of dirs) {
  console.log(`\n>>> Installing dependencies in ${dir}...`);
  const res = spawnSync(npmCmd, ['install'], {
    cwd: path.join(__dirname, dir),
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    console.error(`Failed installing dependencies in ${dir}`);
    process.exit(res.status || 1);
  }
}

console.log('\nAll dependencies installed! Next steps:');
console.log('1. Copy .env.example -> .env and fill in MONGODB_URI, SESSION_SECRET, GROQ_API_KEY, etc.');
console.log('2. Copy frontend/.env.example -> frontend/.env.local (with matching SESSION_SECRET).');
console.log('3. Run: npm run dev (or npm start after npm run build:frontend)');
