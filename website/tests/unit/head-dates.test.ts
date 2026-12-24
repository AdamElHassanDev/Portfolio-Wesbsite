import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { lastChange, source } from '../../src/content/dates.ts';
import { PAGES } from '../../src/content/site.ts';
import { LANGUAGES } from '../../src/i18n/languages.ts';

// A commit hook hands its own repository down in the environment. This test writes, so it must never reach that one.
for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) Reflect.deleteProperty(process.env, name);

const WEBSITE = join(import.meta.dirname, '../..');
const folder = mkdtempSync(join(tmpdir(), 'dates-'));
after(() => rmSync(folder, { recursive: true }));

/** Git without the settings of the person who runs the test. */
const git = (inside: string, ...command: string[]) =>
  execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...command], {
    cwd: inside,
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' },
    stdio: ['ignore', 'pipe', 'ignore'],
  });

test('every page has a file with its texts', () => {
  for (const language of LANGUAGES)
    for (const page of PAGES) assert.ok(existsSync(join(WEBSITE, source(language, page))), source(language, page));
});

test('a file has the date of the last commit that changed it, and only in a complete history', () => {
  const full = join(folder, 'full');
  execFileSync('git', ['init', '--quiet', full]);
  const save = (file: string, date: string) => {
    writeFileSync(join(full, file), date);
    git(full, 'add', file);
    git(full, 'commit', '--quiet', '--message', file, '--date', date);
  };
  save('solar.yaml', '2026-12-01T10:00:00+02:00');
  save('networks.yaml', '2026-12-05T10:00:00+02:00');
  writeFileSync(join(full, 'new.yaml'), '');
  assert.equal(lastChange('solar.yaml', full), '2026-12-01T10:00:00+02:00');
  assert.equal(lastChange('networks.yaml', full), '2026-12-05T10:00:00+02:00');
  assert.equal(lastChange('new.yaml', full), undefined, 'not in a commit yet');

  const shallow = join(folder, 'shallow');
  execFileSync('git', ['clone', '--quiet', '--depth', '1', pathToFileURL(full).href, shallow]);
  assert.equal(lastChange('solar.yaml', shallow), undefined, 'a shallow copy would give the date of networks.yaml');
  assert.equal(lastChange('solar.yaml', join(folder, 'missing')), undefined);
  assert.equal(lastChange('solar.yaml', folder), undefined, 'no repository');
});
