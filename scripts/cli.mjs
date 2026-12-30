#!/usr/bin/env node
/**
 * CLI flags for the ritdon Playwright specs.
 *
 * Playwright Test does not accept custom flags itself, so this wrapper parses
 * --keyword/--book-index/--page/--all/--one/--headed/--headless, layers them on
 * top of .env (CLI > shell env > .env), and spawns `patchright test`.
 *
 * Examples:
 *   node scripts/cli.mjs --keyword "雖然我是注定沒落的貴族" --all
 *   node scripts/cli.mjs --spec busy --headless
 *   node scripts/cli.mjs --keyword "X" --book-index 1 --dry-run
 *   make all KEYWORD="..." INDEX=0      # via Makefile forwarding
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';

const ROOT = path.resolve(import.meta.dirname, '..');
dotenv.config({ path: path.join(ROOT, '.env') });

export const SPECS = {
  all: 'tests/main.spec.ts',
  main: 'tests/main.spec.ts',
  title: 'tests/title.spec.ts',
  title_zht: 'tests/title_zht.spec.ts',
  title_other: 'tests/title_other.spec.ts',
  auth: 'tests/auth.setup.ts',
  busy: 'tests/server_busy.spec.ts',
};

const USAGE = `Usage: node scripts/cli.mjs [flags] [-- <patchright args>]

Flags:
  -k, --keyword <text>    Search keyword (SEARCH_KEYWORD)
  -i, --book-index <n>    Book index on the search page (BOOK_INDEX)
  -p, --page <n>          Search result page (PAGE)
  --all, --full           Download every book on the page (DOWNLOAD_FULL_PAGE=1)
  --one, --single         Download only --book-index (DOWNLOAD_FULL_PAGE=0)
  --headed                Run with a visible browser
  --headless              Run headless (default when HEADLESS=1)
  -s, --spec <name|path>  Spec name (all, title, title_zht, title_other, auth, busy)
                          or a path under tests/ (default: all)
  --dry-run               Print resolved env and command without running
  -h, --help              Show this help
  -- <args>               Pass remaining args to patchright test
`;

/** Parse CLI flags into env overrides, patchright args, and the selected spec. */
export function parseArgs(argv, baseEnv = {}) {
  const env = {};
  const pwArgs = [];
  let spec = SPECS.all;
  let dryRun = false;
  let help = false;
  let headlessFlag = baseEnv.HEADLESS === '1' ? 'headless' : null;

  const value = (names, key, parse = String) => {
    for (const name of names) {
      const eq = argv.find(a => a.startsWith(`${name}=`));
      if (eq !== undefined) {
        env[key] = parse(eq.slice(name.length + 1));
        return;
      }
      const i = argv.indexOf(name);
      if (i >= 0) {
        if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
          throw new Error(`${name} requires a value`);
        }
        env[key] = parse(argv[i + 1]);
        return;
      }
    }
  };
  const has = names => names.some(name => argv.includes(name));
  const int = s => {
    const n = Number(s);
    if (!Number.isInteger(n) || n < 0) throw new Error(`expected a non-negative integer, got ${s}`);
    return n;
  };

  value(['--keyword', '-k'], 'SEARCH_KEYWORD');
  value(['--book-index', '-i'], 'BOOK_INDEX', int);
  value(['--page', '-p'], 'PAGE', int);
  value(['--spec', '-s'], 'SPEC');

  if (has(['--all', '--full'])) env.DOWNLOAD_FULL_PAGE = '1';
  if (has(['--one', '--single'])) env.DOWNLOAD_FULL_PAGE = '0';
  if (has(['--headed'])) headlessFlag = 'headed';
  if (has(['--headless'])) headlessFlag = 'headless';
  if (has(['--dry-run'])) dryRun = true;
  if (has(['--help', '-h'])) help = true;

  if (env.SPEC !== undefined) {
    spec = SPECS[env.SPEC] ?? env.SPEC;
    delete env.SPEC;
  }
  if (headlessFlag !== 'headless') pwArgs.push('--headed');

  const passThrough = argv.indexOf('--');
  if (passThrough >= 0) pwArgs.push(...argv.slice(passThrough + 1));

  return { env, pwArgs, spec, dryRun, help };
}

export function main(argv = process.argv.slice(2)) {
  let parsed;
  try {
    parsed = parseArgs(argv, process.env);
  } catch (err) {
    console.error(err.message);
    console.error(USAGE);
    return 2;
  }
  if (parsed.help) {
    console.log(USAGE);
    return 0;
  }

  const env = { ...process.env, ...parsed.env };
  const cmd = ['pnpm', 'exec', 'patchright', 'test', ...parsed.pwArgs, parsed.spec];
  if (parsed.dryRun) {
    console.log('SEARCH_KEYWORD=' + JSON.stringify(env.SEARCH_KEYWORD ?? ''));
    console.log('BOOK_INDEX=' + (env.BOOK_INDEX ?? '0'));
    console.log('PAGE=' + (env.PAGE ?? '0'));
    console.log('DOWNLOAD_FULL_PAGE=' + (env.DOWNLOAD_FULL_PAGE ?? '0'));
    console.log(cmd.join(' '));
    return 0;
  }
  const result = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, env, stdio: 'inherit' });
  return result.status ?? 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main());
}
