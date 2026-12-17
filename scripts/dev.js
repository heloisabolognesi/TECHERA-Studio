import path from 'node:path';
import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const viteBin = path.resolve(
  process.cwd(),
  'node_modules',
  'vite',
  'bin',
  'vite.js'
);

const apiProcess = spawn(process.execPath, ['server/index.js'], {
  stdio: 'inherit',
});

const viteProcess = spawn(process.execPath, [viteBin], {
  stdio: 'inherit',
});

function terminateChild(child) {
  if (!child || child.killed) return;
  if (isWindows && child.pid) {
    spawn('taskkill', ['/pid', String(child.pid), '/f', '/t'], {
      stdio: 'ignore',
    });
  } else {
    child.kill();
  }
}

function shutdown() {
  terminateChild(apiProcess);
  terminateChild(viteProcess);
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

apiProcess.on('exit', (code) => {
  if (code && code !== 0) {
    terminateChild(viteProcess);
    process.exit(code);
  }
});

viteProcess.on('exit', (code) => {
  terminateChild(apiProcess);
  process.exit(code ?? 0);
});
