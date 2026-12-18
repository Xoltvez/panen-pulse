import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function main() {
  const payload = readStdinJson();
  const reason = payload.terminationReason ?? 'NO_TOOL_CALL';
  const fullyIdle = payload.fullyIdle !== false;

  // Only auto-push on normal turn completion when background tasks are idle
  if (reason !== 'NO_TOOL_CALL' || !fullyIdle) {
    process.stdout.write(JSON.stringify({ decision: 'stop' }));
    return;
  }

  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const fallbackRoot = path.resolve(scriptDir, '..', '..');
  const repoDir = payload.cwd || payload.workspacePaths?.[0] || fallbackRoot;

  try {
    const status = runGit(repoDir, ['status', '--porcelain']);
    if (status.length > 0) {
      runGit(repoDir, ['add', '-A']);
      // Safety guard: never commit local .env files
      try {
        runGit(repoDir, ['reset', '-q', 'HEAD', '--', '.env', '.env.local']);
      } catch {
        // Ignore when no matching staged files
      }

      let hasStaged = false;
      try {
        execFileSync('git', ['diff', '--cached', '--quiet'], {
          cwd: repoDir,
          stdio: 'ignore',
        });
      } catch {
        hasStaged = true;
      }

      if (hasStaged) {
        const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
        runGit(repoDir, [
          'commit',
          '-m',
          `chore(auto): sync workspace updates (${stamp} UTC)`,
        ]);
      }
    }

    const aheadCount = Number(
      runGit(repoDir, ['rev-list', '--count', '@{u}..HEAD']) || '0'
    );
    if (aheadCount > 0) {
      runGit(repoDir, ['push', 'origin', 'HEAD']);
    }
  } catch {
    // Do not block agent completion if network/remote is temporarily unavailable
  }

  process.stdout.write(JSON.stringify({ decision: 'stop' }));
}

main();
