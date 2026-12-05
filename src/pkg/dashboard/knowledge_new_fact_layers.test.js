// The "+ New Fact" modal's Layer select (#21678): read-only git_source pseudo
// layers and the reserved bead-synth-wiki vault cannot take an approved fact
// ("layer git_source:<name> has no configured endpoint"), so they must not be
// offered. Run: node --test src/pkg/dashboard/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, 'static', 'index.html'), 'utf8');

const fnSrc = name => {
  const start = html.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' not found');
  let depth = 0;
  for (let i = html.indexOf('{', start); i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error('unbalanced ' + name);
};

const escapeHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// Runs the shipped kbOpenCreate against a layer list and returns the values of
// the Layer select it renders into the modal.
const layerValues = layers => {
  let modal = '';
  const kbOpenCreate = new Function('_kbCache', 'RESERVED_KB_CHANNEL', 'KB_LAYER_LABELS', 'KB_FACT_TYPES', 'escapeHtml', 'kbShowModal',
    fnSrc('kbOpenCreate') + '\nreturn kbOpenCreate;')(
    { layers }, 'bead-synth-wiki', { project: 'Project', personal: 'Personal' }, ['pattern'], escapeHtml,
    (title, body) => { modal = body; });
  kbOpenCreate();
  const select = modal.match(/<select id="kb-create-layer"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(select, 'Layer select not rendered');
  return [...select[1].matchAll(/<option value="([^"]*)"/g)].map(m => m[1]);
};

test('new fact layer select offers only layers that accept an approved fact', () => {
  const values = layerValues([
    { type: 'project' },
    { type: 'personal' },
    { type: 'git_source:services-wiki' },
    { type: 'bead-synth-wiki' },
  ]);
  assert.deepStrictEqual(values, ['project', 'personal']);
});
