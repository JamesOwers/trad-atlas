import { preview } from 'vite';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
const server = await preview({
  build: { outDir: process.argv.includes('compare') ? 'dist' : 'test-dist' },
  preview: { host: '127.0.0.1', port: process.argv.includes('compare') ? 8081 : 8080, strictPort: true },
});
try {
  for (const name of process.argv.slice(2)) {
    const proc = promisify(execFile)(process.execPath, ['tests/' + name + '.cjs']);
    proc.child.stdout.pipe(process.stdout);
    proc.child.stderr.pipe(process.stderr);
    await proc;
  }
} finally {
  server.httpServer.close();
}
