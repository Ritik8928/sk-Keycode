/**
 * Convenience launcher to start all 8 backend microservices + Next.js frontend locally.
 * Uses production `next start` if `.next` build exists (instant page loads), or `--dev` for `next dev`.
 * Usage: node start-all.js [--dev]
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

if (String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production') {
  console.error(
    '[start-all] Refusing to start the multi-process development orchestrator in NODE_ENV=production. Run "npm start" or "node server.js" instead.'
  );
  process.exit(1);
}

function getLanUrls(port = 3000) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const [iface, addrs] of Object.entries(nets)) {
    for (const addr of addrs || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        urls.push({ iface, url: `http://${addr.address}:${port}` });
      }
    }
  }
  return urls;
}

const forceDev = process.argv.includes('--dev');
const hasBuild = fs.existsSync(path.join(__dirname, 'frontend', '.next', 'BUILD_ID'));
const frontendScript = !forceDev && hasBuild ? 'start' : 'dev';

console.log('\n=================================================');
console.log(' SK KeyCode — Running on Both Laptop & Phone');
console.log('-------------------------------------------------');
console.log(' Laptop URL : http://localhost:3000');
const lanUrls = getLanUrls(3000);
if (lanUrls.length > 0) {
  for (const item of lanUrls) {
    console.log(` Phone URL  : ${item.url} (${item.iface})`);
  }
} else {
  console.log(' Phone URL  : Connect to Wi-Fi / Hotspot & run ipconfig');
}
console.log('=================================================\n');

const processes = [
  { name: 'auth-service', cwd: 'backend/auth-service', cmd: 'node', args: ['src/index.js'] },
  { name: 'notes-service', cwd: 'backend/notes-service', cmd: 'node', args: ['src/index.js'] },
  { name: 'editor-service', cwd: 'backend/editor-service', cmd: 'node', args: ['src/index.js'] },
  { name: 'progress-service', cwd: 'backend/progress-service', cmd: 'node', args: ['src/index.js'] },
  { name: 'practice-service', cwd: 'backend/practice-service', cmd: 'node', args: ['src/index.js'] },
  { name: 'contact-service', cwd: 'backend/contact-service', cmd: 'node', args: ['src/index.js'] },
  { name: 'chatbot-service', cwd: 'backend/chatbot-service', cmd: 'node', args: ['src/index.js'] },
  { name: 'admission-service', cwd: 'backend/admission-service', cmd: 'node', args: ['src/index.js'] },
  {
    name: 'frontend',
    cwd: 'frontend',
    cmd: process.platform === 'win32' ? 'npm.cmd' : 'npm',
    args: ['run', frontendScript],
  },
];

const children = processes.map((p) => {
  const child = spawn(p.cmd, p.args, {
    cwd: path.join(__dirname, p.cwd),
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  child.on('exit', (code) => {
    console.log(`[${p.name}] exited with code ${code}`);
  });
  return child;
});

process.on('SIGINT', () => {
  children.forEach((c) => c.kill());
  process.exit(0);
});
