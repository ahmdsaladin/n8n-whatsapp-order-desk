import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAll } from '../scripts/validate.mjs';

test('the workflow passes the structural checks', async () => {
  const { files, problems } = await validateAll();
  assert.equal(files.length, 1);
  assert.deepEqual(problems, [], problems.join('\n'));
});
