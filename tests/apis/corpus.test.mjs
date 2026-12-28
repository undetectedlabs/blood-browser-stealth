import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkAnswers, readCases } from './corpus.mjs';

function fixture(t, source, expected) {
  const dir = mkdtempSync(join(tmpdir(), 'api cases '));
  t.after(() => rmSync(dir, { recursive:true, force:true }));
  if (source !== undefined) writeFileSync(join(dir, 'sample.txt'), source);
  if (expected !== undefined) writeFileSync(join(dir, 'sample.chrome.txt'), expected);
  return dir;
}

test('a comparison needs at least one expression', t => {
  assert.throws(() => readCases(fixture(t), []), /No API cases/);
  const dir = fixture(t, '  // ignored\n   \n', '');
  assert.throws(() => readCases(dir, []), /no expressions/);
  assert.throws(() => readCases(dir, [], true), /no expressions/);
});

test('each selected area needs both files unless recording new answers', t => {
  const dir = fixture(t, '1 + 1\n');
  assert.throws(() => readCases(dir, []), { code:'ENOENT' });
  assert.throws(() => readCases(fixture(t, undefined, '2\n'), []), { code:'ENOENT' });
  assert.deepEqual(readCases(dir, ['sample'], true)[0].lines, ['1 + 1']);
});

test('line endings preserve the exact text of each answer', t => {
  for (const nl of ['\n', '\r\n']) {
    const dir = fixture(t, ['1 + 1', '// ignored', 'true'].join(nl), ['2', 'true', ''].join(nl));
    const [item] = readCases(dir, []);
    assert.deepEqual(item.lines, ['1 + 1', 'true']);
    assert.deepEqual(item.want, ['2', 'true']);
  }
});

test('extra, missing and blank reference rows fail before comparison', t => {
  for (const text of ['2\n', '2\ntrue\n3\n', '2\n\n', '2\ntrue\n\n']) {
    const dir = fixture(t, '1 + 1\ntrue\n', text);
    assert.throws(() => readCases(dir, []), /sample:/);
  }
});

test('the browser must return one string per expression', () => {
  for (const result of [null, 'ab', [], ['2'], ['2', 'true', '4'], ['2', false], ['2', '']]) {
    assert.throws(() => checkAnswers(2, result));
  }
  checkAnswers(2, ['2', 'true']);
});
