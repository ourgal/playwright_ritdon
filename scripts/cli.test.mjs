import assert from 'node:assert/strict';
import test from 'node:test';
import { parseArgs, SPECS } from './cli.mjs';

test('defaults to main spec and headless when HEADLESS=1', () => {
  assert.deepEqual(parseArgs([], { HEADLESS: '1' }), {
    env: {},
    pwArgs: [],
    spec: SPECS.all,
    dryRun: false,
    help: false,
  });
});

test('adds --headed by default', () => {
  assert.deepEqual(parseArgs([], {}).pwArgs, ['--headed']);
});

test('parses --keyword / -k with space and = forms', () => {
  assert.equal(parseArgs(['--keyword', '雖然我是注定沒落的貴族']).env.SEARCH_KEYWORD, '雖然我是注定沒落的貴族');
  assert.equal(parseArgs(['-k=foo bar']).env.SEARCH_KEYWORD, 'foo bar');
});

test('parses numeric --book-index / --page and rejects invalid values', () => {
  assert.equal(parseArgs(['-i', '2', '-p', '3']).env.BOOK_INDEX, 2);
  assert.equal(parseArgs(['-i', '2', '-p', '3']).env.PAGE, 3);
  assert.throws(() => parseArgs(['--book-index', 'abc']), /non-negative integer/);
  assert.throws(() => parseArgs(['--page', '-1']), /non-negative integer/);
  assert.throws(() => parseArgs(['--keyword']), /requires a value/);
});

test('--all / --one set DOWNLOAD_FULL_PAGE with last flag winning', () => {
  assert.equal(parseArgs(['--all']).env.DOWNLOAD_FULL_PAGE, '1');
  assert.equal(parseArgs(['--full']).env.DOWNLOAD_FULL_PAGE, '1');
  assert.equal(parseArgs(['--one']).env.DOWNLOAD_FULL_PAGE, '0');
  assert.equal(parseArgs(['--single']).env.DOWNLOAD_FULL_PAGE, '0');
  assert.equal(parseArgs(['--all', '--one']).env.DOWNLOAD_FULL_PAGE, '0');
});

test('--headed and --headless override HEADLESS env', () => {
  assert.deepEqual(parseArgs(['--headless'], { HEADLESS: '0' }).pwArgs, []);
  assert.deepEqual(parseArgs(['--headed'], { HEADLESS: '1' }).pwArgs, ['--headed']);
});

test('--spec accepts shortcuts and explicit paths', () => {
  assert.equal(parseArgs(['--spec', 'busy']).spec, 'tests/server_busy.spec.ts');
  assert.equal(parseArgs(['-s', 'title_zht']).spec, 'tests/title_zht.spec.ts');
  assert.equal(parseArgs(['--spec', 'tests/custom.spec.ts']).spec, 'tests/custom.spec.ts');
});

test('-- passes remaining args through to patchright', () => {
  assert.deepEqual(
    parseArgs(['--headless', '--', '--reporter=line', '-g', 'main']).pwArgs,
    ['--reporter=line', '-g', 'main'],
  );
});

test('dry-run and help flags', () => {
  assert.equal(parseArgs(['--dry-run']).dryRun, true);
  assert.equal(parseArgs(['--help']).help, true);
});
