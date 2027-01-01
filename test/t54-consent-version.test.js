import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);

test('3.85.0 consent version: approval takes it and a connection says it', () => {
  const parameter = bundle.paths[
    '/v2/oauth/authorization-requests/{requestId}:approve'
  ].post.parameters.find(
    (/** @type {JsonObject} */ candidate) =>
      candidate.name === 'consentVersion',
  );
  assert.equal(parameter.in, 'query');
  assert.equal(parameter.required, false);
  assert.deepEqual(parameter.schema, { minimum: 1, type: 'integer' });

  const item =
    bundle.components.schemas.GetSelfConnectedAppsResponse.properties.items
      .items;
  assert.ok(item.required.includes('consentVersion'));
  assert.equal(item.properties.consentVersion.type, 'integer');
  assert.equal(item.properties.consentVersion.minimum, 1);
});
