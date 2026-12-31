import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;

test('3.84.0 plan not allowed: interviews, panels and videos can say so', () => {
  assert.ok(
    schemas.InterviewFailure.properties.code.enum.includes('PLAN_NOT_ALLOWED'),
  );
  assert.equal(
    schemas.InterviewPanel.properties.failure.$ref,
    '#/components/schemas/InterviewFailure',
  );
  assert.ok(schemas.VideoFailureCode.enum.includes('PLAN_NOT_ALLOWED'));
});
