import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse } from 'yaml';

const bundle = /** @type {Record<string, any>} */ (
  parse(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;

test('3.81.0 comments is a connector scope and demo and check scopes are not', () => {
  assert.deepEqual(schemas.ConnectorScope.enum, [
    'read',
    'content:write',
    'publish',
    'comments',
  ]);
  assert.match(
    schemas.PlatformApiKeyScope.description,
    /admin API\s+key is not offered it/u,
  );
  const parameter = bundle.paths['/v2/oauth/authorize'].get.parameters.find(
    (/** @type {{name?: string}} */ row) => row.name === 'scope',
  );
  for (const pattern of [
    parameter.schema.pattern,
    schemas.PostOauthTokenResponse.properties.scope.pattern,
  ]) {
    assert.match(
      'read content:write publish comments',
      new RegExp(pattern, 'u'),
    );
  }
});

test('3.81.0 a writer can ask the Galascribe team a question', () => {
  assert.ok(schemas.AssistanceRequestKind.enum.includes('QUESTION'));
  for (const name of ['AssistanceRequestCreate', 'PlatformAssistanceRequest']) {
    const { message } = schemas[name].properties;
    assert.equal(message.minLength, 1, name);
    assert.equal(message.maxLength, 2000, name);
    assert.ok(!schemas[name].required.includes('message'), name);
  }
});
