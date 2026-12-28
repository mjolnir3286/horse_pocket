/** Random terminal activity lines for user taps and bot bursts, with rate throttling. */
import type { GameState } from './types.ts';
import { LOG_LIMIT } from './config.ts';

export const USER_LOG_LINES: readonly string[] = [
  'git commit -m "fix typo"',
  'git status --short',
  'npm run build',
  'git diff --stat',
  'eslint src/ --fix',
  'tsc --noEmit',
  'git pull --rebase',
  'npm test -- --watch=false',
  'git add -p',
  'git commit -m "wip"',
  'curl -s localhost:3000/health',
  'rm -rf dist && vite build',
  'git stash pop',
  'grep -rn "TODO" src/',
  'git log -n 5 --oneline',
  'npm run lint',
  'git checkout -b hotfix/ci',
  'git commit -m "clean up imports"',
  'node --test src/lib/*.test.ts',
  'git push origin next',
  'cat package.json | head -n 10',
  'git commit -m "tweak layout"',
  'npx tsc -b',
  'git branch -a',
  'git commit -m "update config"',
  'npm ci --prefer-offline',
  'git commit -m "fix edge case"',
  'git merge --no-ff main',
  'echo "ok" > .build-stamp',
  'git commit -m "ship ready"',
];

export const BOT_LOG_LINES: readonly string[] = [
  'refactoring auth module…',
  'optimizing bundle chunks…',
  'scanning types for drift…',
  'caching build artifacts…',
  'pruning unused imports…',
  're-running unit suite…',
  'patching CSS grid rules…',
  'verifying lockfile hashes…',
  'inlining hot path helpers…',
  'checking strict null guards…',
  'compressing SVG icons…',
  'warming compile cache…',
  'resolving merge hunks…',
  'auditing state transitions…',
  'trimming dead branches…',
  'indexing source maps…',
  'linting component props…',
  'profiling render loop…',
  'syncing worker manifest…',
  'tightening retry backoff…',
  'validating save schema…',
  'formatting test fixtures…',
  'checking bundle budget…',
  'deduping shared helpers…',
  'updating route table…',
  'verifying offline cache…',
  'staging release assets…',
  'running smoke checks…',
  'cleaning temp build files…',
  'packaging deploy artifact…',
];

/** Minimum ms between throttled user lines (or between throttled bot lines) so fast input never floods the console. */
export const LOG_THROTTLE_MS = 350;

const throttle = new WeakMap<GameState, { tapAt: number; botAt: number }>();

function slot(s: GameState): { tapAt: number; botAt: number } {
  let entry = throttle.get(s);
  if (!entry) {
    entry = { tapAt: -Infinity, botAt: -Infinity };
    throttle.set(s, entry);
  }
  return entry;
}

function pushLine(s: GameState, text: string): void {
  s.log.push(text);
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

/** Logs a random user command line, throttled to at most ~3 lines/s. */
export function logUserTap(s: GameState, now: number, rng: () => number = Math.random): boolean {
  const t = slot(s);
  if (now - t.tapAt < LOG_THROTTLE_MS) return false;
  t.tapAt = now;
  const line = USER_LOG_LINES[Math.min(USER_LOG_LINES.length - 1, Math.floor(rng() * USER_LOG_LINES.length))]!;
  pushLine(s, line);
  return true;
}

/** Logs a random bot activity line prefixed with the bot's name, throttled to at most ~3 lines/s. */
export function logBotBurst(s: GameState, botName: string, now: number, rng: () => number = Math.random): boolean {
  const t = slot(s);
  if (now - t.botAt < LOG_THROTTLE_MS) return false;
  t.botAt = now;
  const line = BOT_LOG_LINES[Math.min(BOT_LOG_LINES.length - 1, Math.floor(rng() * BOT_LOG_LINES.length))]!;
  pushLine(s, `${botName}: ${line}`);
  return true;
}
