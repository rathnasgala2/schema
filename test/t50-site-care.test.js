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
    assert.equal(schemas[name].properties.message, undefined, name);
    assert.equal(schemas[name].properties.note.maxLength, 1000, name);
  }
  const open =
    bundle.paths[
      '/v2/organizations/{organizationId}/publications/{publicationId}/assistance-requests'
    ].post;
  assert.equal(open['x-gala-api-key-scope'], 'content:write');
  assert.deepEqual(open.responses['422']['x-gala-problem-codes'], [
    'VALIDATION_FAILED',
  ]);
});

test('3.81.0 a connector cannot reach the operator list or close', () => {
  for (const operation of [
    bundle.paths['/v2/platform/assistance-requests'].get,
    bundle.paths['/v2/platform/assistance-requests/{requestId}:close'].post,
  ]) {
    assert.equal(operation['x-gala-api-key-scope'], undefined);
    assert.deepEqual(operation.security, [{ browserSession: [] }]);
  }
});
