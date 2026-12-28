import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function checkAnswers(count, answers, prefix = '') {
  if (!Array.isArray(answers) || answers.length !== count) {
    const got = Array.isArray(answers) ? answers.length : 'a non-array result';
    throw new Error(`${prefix}expected ${count} answers, got ${got}`);
  }
  const invalid = answers.findIndex(value => typeof value !== 'string' || !value.trim());
  if (invalid !== -1) throw new Error(`${prefix}missing or invalid answer on line ${invalid + 1}`);
}

export function readCases(dir, selected, record) {
  const areas = selected.length ? selected : [...new Set(readdirSync(dir)
    .filter(name => name.endsWith('.txt')).map(name => name.replace(/(?:\.chrome)?\.txt$/, '')))];
  if (!areas.length) throw new Error('No API cases to compare');
  return areas.map(area => {
    const lines = readFileSync(join(dir, area + '.txt'), 'utf8').split(/\r?\n/)
      .filter(line => line.trim() && !line.trimStart().startsWith('//'));
    if (!lines.length) throw new Error(`${area}: no expressions to compare`);
    const kept = join(dir, area + '.chrome.txt');
    if (record) return { area, lines, kept };
    const want = readFileSync(kept, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
    checkAnswers(lines.length, want, `${area}: `);
    return { area, lines, kept, want };
  });
}
