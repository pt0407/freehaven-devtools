// Fetches the models and pictures the tools use from the game's public
// repository, and only those folders of it.   npm run assets
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url)), from = process.env.FREEHAVEN || 'https://github.com/pt0407/freehaven.git';
const WANT = ['assets/models/people', 'assets/models/forge/cloths', 'assets/textures/city', 'assets/textures/facades', 'giga'];
const at = mkdtempSync(join(tmpdir(), 'freehaven-')), git = (...a) => execFileSync('git', a, { cwd: at, stdio: 'inherit' });
try {
  git('clone', '--depth', '1', '--filter=blob:none', '--sparse', from, 'game');
  git('-C', 'game', 'sparse-checkout', 'set', ...WANT);
  for (const d of WANT) if (existsSync(join(at, 'game', d))) cpSync(join(at, 'game', d), join(root, d), { recursive: true });
  console.log('done: node server.mjs');
} finally { rmSync(at, { recursive: true, force: true }); }
