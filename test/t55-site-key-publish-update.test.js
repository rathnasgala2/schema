import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;
const operation = bundle.paths['/v2/site/publishes'].post;

test('3.86.0 a site key publishes the pushed head', () => {
  assert.equal(operation.operationId, 'postSitePublishes');
  assert.deepEqual(operation.security, [{ siteApiKey: [] }]);
  assert.equal(operation['x-gala-capability-key'], 'publication.publish');
  assert.equal(operation['x-gala-replay-identity'], 'idempotency-key');
  assert.equal(operation['x-gala-tenant-scope'], 'NONE');
  assert.deepEqual(
    operation.parameters.map((/** @type {JsonObject} */ item) => item.$ref),
    [
      '#/components/parameters/XCorrelationId',
      '#/components/parameters/IdempotencyKey',
    ],
  );
  assert.equal(bundle.components.parameters.IdempotencyKey.required, true);
});

test('3.86.0 the body is the head commit and nothing else', () => {
  assert.equal(operation.requestBody.required, true);
  assert.equal(
    operation.requestBody.content['application/json'].schema.$ref,
    '#/components/schemas/PostSitePublishesRequest',
  );
  const request = schemas.PostSitePublishesRequest;
  assert.equal(request.additionalProperties, false);
  assert.deepEqual(request.required, ['headCommit']);
  assert.deepEqual(Object.keys(request.properties), ['headCommit']);
  assert.equal(
    request.properties.headCommit.$ref,
    schemas
      .PostOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdateRequest
      .properties.headCommit.$ref,
  );
});

test('3.86.0 the answer names the publish to read', () => {
  const answer = operation.responses['202'];
  assert.equal(
    answer.content['application/json'].schema.$ref,
    '#/components/schemas/PostSitePublishesResponse',
  );
  const response = schemas.PostSitePublishesResponse;
  assert.equal(response.additionalProperties, false);
  assert.deepEqual(response.required, ['publishId']);
  const [pathId] = bundle.paths[
    '/v2/site/publishes/{publishId}'
  ].get.parameters.filter(
    (/** @type {JsonObject} */ item) => item.name === 'publishId',
  );
  assert.deepEqual(response.properties.publishId, pathId.schema);
  assert.deepEqual(Object.keys(answer.headers).sort(), [
    'Cache-Control',
    'Location',
    'X-Correlation-Id',
  ]);
});

test('3.86.0 the problem set is closed', () => {
  assert.deepEqual(operation['x-gala-reachable-problems'], [
    'ALREADY_LIVE',
    'AUTHENTICATION_REQUIRED',
    'AUTHORIZATION_DENIED',
    'COMMAND_REPLAY_CONFLICT',
    'DEPENDENCY_UNAVAILABLE',
    'HEAD_MOVED',
    'NOT_SET_UP',
    'PLAN_REQUIRED',
    'PUBLISH_IN_PROGRESS',
    'RATE_LIMITED',
    'REQUEST_FIELD_UNKNOWN',
    'VALIDATION_FAILED',
  ]);
  for (const status of ['429', '503']) {
    assert.ok(operation.responses[status].headers['Retry-After'], status);
  }
});
