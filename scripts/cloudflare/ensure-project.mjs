// Creates a Cloudflare Pages project only when the account doesn't have it yet (#228). Any other
// failure (bad token, network, API error) stops the deploy.
//   WRANGLER=<path to wrangler> node scripts/cloudflare/ensure-project.mjs <project-name>
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** True when `wrangler pages project list --json` output names the project. */
export function hasProject(listJson, name) {
  const projects = JSON.parse(listJson);
  if (!Array.isArray(projects) || projects.some((p) => typeof p?.['Project Name'] !== 'string')) {
    throw new Error('Unexpected output from wrangler pages project list');
  }
  return projects.some((p) => p['Project Name'] === name);
}

export function ensureProject(name, run) {
  if (hasProject(run(['pages', 'project', 'list', '--json']), name)) return 'exists';
  run(['pages', 'project', 'create', name, '--production-branch=main']);
  return 'created';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const name = process.argv[2];
  if (!name || !process.env.WRANGLER) throw new Error('Usage: WRANGLER=<path> node ensure-project.mjs <project-name>');
  const run = (args) => {
    const out = execFileSync(process.env.WRANGLER, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    if (args[2] !== 'list') process.stdout.write(out);
    return out;
  };
  console.log(name + ': ' + ensureProject(name, run));
}
