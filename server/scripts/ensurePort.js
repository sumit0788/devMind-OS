import { execSync } from 'child_process';
import net from 'net';

const PORT = 4000;

function checkPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        resolve(true);
      } else {
        resolve(false);
      }
    });
    server.once('listening', () => {
      server.close();
      resolve(false);
    });
    server.listen(port);
  });
}

async function main() {
  const isOccupied = await checkPort(PORT);
  if (isOccupied) {
    console.log(`[DevMind Server] Port ${PORT} is occupied. Forcefully releasing port ${PORT}...`);
    try {
      if (process.platform === 'win32') {
        execSync(`powershell -Command "Stop-Process -Id (Get-NetTCPConnection -LocalPort ${PORT} -ErrorAction SilentlyContinue).OwningProcess -Force -ErrorAction SilentlyContinue"`, { stdio: 'ignore' });
      } else {
        execSync(`npx kill-port ${PORT}`, { stdio: 'ignore' });
      }
    } catch {
      // Ignore if process released naturally
    }
  }
}

main().catch(() => {});
