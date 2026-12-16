import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

// 1. Validate JSON files
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const config = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.web_accessible_resources, undefined, 'config.json should not be exposed via web_accessible_resources');
assert.ok(Array.isArray(config.messageSuffixes) && config.messageSuffixes.length > 0);
assert.ok(Array.isArray(config.soaList) && config.soaList.length > 0);
assert.ok(Array.isArray(config.tsList) && config.tsList.length > 0);

// 2. Static security & hygiene assertions
const bgSrc = fs.readFileSync(path.join(root, 'background.js'), 'utf8');
const spJsSrc = fs.readFileSync(path.join(root, 'sidepanel.js'), 'utf8');
const spHtmlSrc = fs.readFileSync(path.join(root, 'sidepanel.html'), 'utf8');
const contentSrc = fs.readFileSync(path.join(root, 'content-wa.js'), 'utf8');

assert.ok(!bgSrc.includes('world: "MAIN"'), 'background.js should not use MAIN world');
assert.ok(!bgSrc.includes('unescape('), 'background.js should not use deprecated unescape()');
assert.ok(!bgSrc.includes('Silfy-SPV-JKT'), 'typo Silfy-SPV-JKT should be fixed');
assert.ok(!spJsSrc.includes('onclick='), 'sidepanel.js must not use inline onclick (MV3 CSP)');
assert.equal((spHtmlSrc.match(/id="copy-all-btn"/g) || []).length, 1, 'must have exactly one #copy-all-btn');
assert.ok(contentSrc.includes('window.__WA_COLLECTOR_LOADED__'), 'content-wa.js must have idempotency guard');

// 3. Unit test: utf8ToBase64
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
const sampleJson = JSON.stringify({ label: 'Minta Katalog 🚀 — Café' });
const decoded = Buffer.from(utf8ToBase64(sampleJson), 'base64').toString('utf8');
assert.equal(decoded, sampleJson);

// 4. Unit test: Date regex (ID & EN locales)
const dateRegex = /\[(?:\d{1,2}[.:]\d{2}(?:\s*[AP]M)?),\s*(\d{1,2}\/\d{1,2}\/\d{2,4})\]/i;
assert.equal('[14.30, 12/05/2026] +62 812: '.match(dateRegex)?.[1], '12/05/2026');
assert.equal('[14:30, 05/12/2026] +62 812: '.match(dateRegex)?.[1], '05/12/2026');
assert.equal('[2:30 PM, 5/12/2026] +62 812: '.match(dateRegex)?.[1], '5/12/2026');

// 5. Unit test: escapeHtml
function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
assert.equal(
  escapeHtml('<img src=x onerror="alert(\'xss\')">&'),
  '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;'
);

console.log('✅ All WASCRAPE verification tests passed!');
