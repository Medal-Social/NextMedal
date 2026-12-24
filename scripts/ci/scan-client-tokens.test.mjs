import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  formatReport,
  scanBundles,
  scanContents,
  tokenValuesFromEnv,
} from './scan-client-tokens.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path) => readFileSync(join(root, path), 'utf8');
const sanityToken = `sk${'a'.repeat(100)}`;
const almostToken = `sk${'a'.repeat(99)}`;
const viewerToken = 'viewer-token-value-not-real';

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'client-tokens-'));
  mkdirSync(join(cwd, '.next/static/chunks'), { recursive: true });
  return cwd;
}

test('flags a Sanity token pattern of sk plus 100 characters and ignores a shorter lookalike', () => {
  assert.deepEqual(scanContents(`const leaked = "${sanityToken}";`, []), [
    { kind: 'sanity-pattern' },
  ]);
  assert.deepEqual(scanContents(`const fine = "${almostToken}";`, []), []);
  // Encoded client payloads contain `sk` inside a longer alphanumeric run.
  assert.deepEqual(scanContents(`g${sanityToken}`, []), []);
});

test('flags an environment value whose name ends in TOKEN and ignores other secrets', () => {
  const tokens = tokenValuesFromEnv({
    SANITY_API_READ_TOKEN: viewerToken,
    MEDAL_API_KEY: 'medal-key-should-not-match-by-name',
    EMPTY_TOKEN: '',
    SHORT_TOKEN: 'short',
  });

  assert.deepEqual(
    tokens.map((entry) => entry.name),
    ['SANITY_API_READ_TOKEN']
  );
  const hits = scanContents(`window.TOKEN = "${viewerToken}";`, tokens);
  assert.deepEqual(hits, [{ kind: 'env-token', name: 'SANITY_API_READ_TOKEN' }]);
  assert.equal(JSON.stringify(hits).includes(viewerToken), false);
  assert.deepEqual(scanContents('medal-key-should-not-match-by-name', tokens), []);
});

test('scans Next client output and a Studio bundle without printing the secret', () => {
  const cwd = fixture();
  try {
    writeFileSync(join(cwd, '.next/static/chunks/app.js'), `ok ${almostToken}`);
    mkdirSync(join(cwd, 'dist/static'), { recursive: true });
    writeFileSync(join(cwd, 'dist/static/studio.js'), `preview ${sanityToken}`);
    mkdirSync(join(cwd, '.next/static/chunks/node_modules'), { recursive: true });
    writeFileSync(join(cwd, '.next/static/chunks/node_modules/ignored.js'), viewerToken);

    const result = scanBundles({
      cwd,
      env: { SANITY_API_READ_TOKEN: viewerToken, GITHUB_TOKEN: 'gh-token-value-not-real' },
    });

    assert.equal(result.ok, false);
    assert.deepEqual(result.findings, [
      {
        file: '.next/static/chunks/node_modules/ignored.js',
        kind: 'env-token',
        name: 'SANITY_API_READ_TOKEN',
      },
      { file: 'dist/static/studio.js', kind: 'sanity-pattern' },
    ]);
    const report = formatReport(result);
    assert.match(report, /dist\/static\/studio\.js/);
    assert.match(report, /sk followed by 100\+ characters/);
    assert.equal(report.includes(sanityToken), false);
    assert.equal(report.includes(viewerToken), false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('fails when a TOKEN value is inside .next/static', () => {
  const cwd = fixture();
  try {
    writeFileSync(join(cwd, '.next/static/chunks/app.js'), `token ${viewerToken}`);
    const result = scanBundles({ cwd, env: { SANITY_API_READ_TOKEN: `  ${viewerToken}  ` } });
    assert.equal(result.ok, false);
    assert.deepEqual(result.findings, [
      {
        file: '.next/static/chunks/app.js',
        kind: 'env-token',
        name: 'SANITY_API_READ_TOKEN',
      },
    ]);
    assert.equal(formatReport(result).includes(viewerToken), false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('ignores a Sanity-shaped run and a TOKEN value inside a data URI', () => {
  const tokens = tokenValuesFromEnv({ SANITY_API_READ_TOKEN: viewerToken });
  const image = `data:image/png;base64,${sanityToken}`;
  assert.deepEqual(scanContents(`var icon="${image}"`, tokens), []);
  assert.deepEqual(scanContents(`url(data:image/svg+xml,${viewerToken})`, tokens), []);
  assert.deepEqual(scanContents(`var icon="${image}"; var leaked="${sanityToken}"`, tokens), [
    { kind: 'sanity-pattern' },
  ]);
  assert.deepEqual(scanContents(`var icon="${image}"; window.TOKEN="${viewerToken}"`, tokens), [
    { kind: 'env-token', name: 'SANITY_API_READ_TOKEN' },
  ]);
  // `metadata:` contains the letters `data:` and must still be scanned.
  assert.deepEqual(scanContents(`metadata:${sanityToken}`, tokens), [{ kind: 'sanity-pattern' }]);
});

test('scans prerendered html, rsc, body and cache files and skips other files beside them', () => {
  const cwd = fixture();
  try {
    writeFileSync(join(cwd, '.next/static/chunks/app.js'), 'published content only');
    mkdirSync(join(cwd, '.next/server/app/en'), { recursive: true });
    writeFileSync(join(cwd, '.next/server/app/en/page.js'), sanityToken);
    writeFileSync(join(cwd, '.next/server/app/en/page.rsc'), `payload ${viewerToken}`);
    writeFileSync(join(cwd, '.next/server/app/en/page.html'), 'clean html');
    mkdirSync(join(cwd, '.open-next/cache/pages'), { recursive: true });
    writeFileSync(join(cwd, '.open-next/cache/pages/index.html'), `html ${sanityToken}`);
    writeFileSync(join(cwd, '.open-next/cache/pages/data.json'), viewerToken);
    writeFileSync(
      join(cwd, '.open-next/cache/pages/post.cache'),
      JSON.stringify({ type: 'app', html: `<p>${sanityToken}</p>` })
    );
    writeFileSync(join(cwd, '.next/server/app/en/feed.xml.body'), `feed ${sanityToken}`);

    const result = scanBundles({ cwd, env: { SANITY_API_READ_TOKEN: viewerToken } });

    assert.equal(result.ok, false);
    assert.deepEqual(result.findings.map((finding) => finding.file).sort(), [
      '.next/server/app/en/feed.xml.body',
      '.next/server/app/en/page.rsc',
      '.open-next/cache/pages/index.html',
      '.open-next/cache/pages/post.cache',
    ]);
    assert.equal(formatReport(result).includes(viewerToken), false);
    assert.equal(formatReport(result).includes(sanityToken), false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('ignores the encoded body of a cached route but scans the rest of the entry', () => {
  const cwd = fixture();
  try {
    mkdirSync(join(cwd, '.open-next/cache'), { recursive: true });
    const entry = { type: 'route', meta: {}, body: `iVBORw0KGgo/${sanityToken}` };
    const file = join(cwd, '.open-next/cache/icon.png.cache');
    writeFileSync(join(cwd, '.next/static/chunks/app.js'), 'published content only');
    writeFileSync(file, JSON.stringify(entry));
    assert.equal(scanBundles({ cwd, env: {} }).ok, true);

    writeFileSync(file, JSON.stringify({ ...entry, meta: { headers: { x: sanityToken } } }));
    assert.equal(scanBundles({ cwd, env: {} }).ok, false);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('passes a clean client bundle and still requires .next/static', () => {
  const cwd = fixture();
  try {
    writeFileSync(join(cwd, '.next/static/chunks/app.js'), 'published content only');
    const result = scanBundles({ cwd, env: { SANITY_API_READ_TOKEN: viewerToken } });
    assert.equal(result.ok, true);
    assert.deepEqual(result.findings, []);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }

  const missing = scanBundles({
    cwd: mkdtempSync(join(tmpdir(), 'client-tokens-missing-')),
    env: {},
  });
  assert.equal(missing.ok, false);
  assert.deepEqual(missing.missing, ['.next/static']);
  assert.match(formatReport(missing), /\.next\/static/);
});

test('the read token stays off public env, Docker build args, and workflow browser tokens', () => {
  const live = read('src/sanity/lib/live.ts');
  const token = read('src/sanity/lib/token.ts');
  const dockerfile = read('Dockerfile');
  const dockerScript = read('scripts/docker-build.sh');
  assert.match(token, /import 'server-only'/);
  assert.match(token, /SANITY_API_READ_TOKEN/);
  assert.doesNotMatch(token, /NEXT_PUBLIC_/);
  assert.match(live, /browserToken:\s*false/);
  assert.doesNotMatch(live, /NEXT_PUBLIC_/);
  assert.doesNotMatch(dockerfile, /NEXT_PUBLIC_SANITY_BROWSER_TOKEN/);
  assert.doesNotMatch(dockerfile, /ARG SANITY_API_READ_TOKEN/);
  assert.doesNotMatch(dockerfile, /ENV SANITY_API_READ_TOKEN/);
  assert.match(dockerfile, /--mount=type=secret,id=SANITY_API_READ_TOKEN,required=false/);
  assert.doesNotMatch(dockerScript, /NEXT_PUBLIC_SANITY_BROWSER_TOKEN/);
  assert.match(dockerScript, /--secret "id=\$ARG,src=\$SECRET_FILE"/);
  for (const name of ['ci.yml', 'cloudflare-staging.yml', 'cloudflare-prod.yml']) {
    const workflow = read(`.github/workflows/${name}`);
    assert.doesNotMatch(workflow, /NEXT_PUBLIC_SANITY_BROWSER_TOKEN:/);
    assert.match(workflow, /SANITY_API_READ_TOKEN/);
    assert.match(workflow, /scan:client-tokens/);
  }
});
