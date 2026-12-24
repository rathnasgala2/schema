import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;
const LIST = bundle.paths['/v2/self/drafts'];
const ONE = bundle.paths['/v2/self/drafts/{draftId}'];

test('3.73.0 personal drafts: five self operations with the exact ids', () => {
  assert.equal(LIST.get.operationId, 'getSelfDrafts');
  assert.equal(LIST.post.operationId, 'postSelfDrafts');
  assert.equal(ONE.get.operationId, 'getSelfDraftsByDraftId');
  assert.equal(ONE.put.operationId, 'putSelfDraftsByDraftId');
  assert.equal(ONE.delete.operationId, 'deleteSelfDraftsByDraftId');
  for (const operation of [LIST.get, LIST.post, ONE.get, ONE.put, ONE.delete]) {
    assert.deepEqual(operation.tags, ['self']);
    assert.deepEqual(operation.security, [{ browserSession: [] }]);
    assert.equal(operation['x-gala-capability-key'], null);
  }
});

test('3.73.0 personal drafts: success statuses and refusals', () => {
  assert.ok(LIST.get.responses['200']);
  assert.ok(LIST.post.responses['201'].headers.Location);
  assert.deepEqual(LIST.post.responses['409']['x-gala-problem-codes'], [
    'COMMAND_REPLAY_CONFLICT',
    'PERSONAL_DRAFT_LIMIT_REACHED',
    'PERSONAL_DRAFTS_CLOSED',
  ]);
  assert.deepEqual(LIST.post.responses['503']['x-gala-problem-codes'], [
    'CAPABILITY_UNAVAILABLE',
  ]);
  assert.deepEqual(LIST.post.responses['422']['x-gala-problem-codes'], [
    'VALIDATION_FAILED',
  ]);
  assert.ok(ONE.get.responses['404']);
  assert.ok(ONE.put.responses['404']);
  assert.deepEqual(ONE.put.responses['409']['x-gala-problem-codes'], [
    'COMMAND_REPLAY_CONFLICT',
    'STALE_PERSONAL_DRAFT',
  ]);
  assert.ok(ONE.delete.responses['204']);
  assert.equal(ONE.delete.responses['404'], undefined);
  assert.match(LIST.post.description, /PICTURES_NOT_ALLOWED/u);
  assert.match(LIST.post.description, /`\/body`/u);
});

test('3.73.0 personal drafts: shapes and limits', () => {
  assert.deepEqual(schemas.GetSelfDraftsResponse.required, [
    'drafts',
    'limit',
    'used',
  ]);
  assert.deepEqual(schemas.PersonalDraftSummary.required, [
    'id',
    'title',
    'updatedAt',
    'bodyBytes',
  ]);
  assert.deepEqual(schemas.PersonalDraft.required, [
    'id',
    'title',
    'body',
    'updatedAt',
  ]);
  assert.deepEqual(schemas.PutSelfDraftsByDraftIdRequest.required, [
    'title',
    'body',
    'expectedUpdatedAt',
  ]);
  assert.deepEqual(schemas.PostSelfDraftsRequest.required, ['title', 'body']);
  assert.equal(schemas.PersonalDraftBody.maxLength, 1048576);
  assert.deepEqual(schemas.PersonalDraftTitle['x-gala-graphemeLength'], {
    maximum: 200,
    minimum: 1,
  });
  for (const name of Object.keys(schemas).filter((n) =>
    /^(Get|Post|Put)SelfDrafts.*(Request)$/u.test(n),
  )) {
    assert.equal(schemas[name].additionalProperties, false, name);
  }
});

test('3.73.0 principal: githubConnected is optional', () => {
  const principal = schemas.PrincipalSummary;
  assert.equal(principal.properties.githubConnected.type, 'boolean');
  assert.ok(!principal.required.includes('githubConnected'));
});

test('3.73.0 organization create refuses a person with no GitHub account', () => {
  const create = bundle.paths['/v2/organizations'].post;
  assert.ok(
    create.responses['409']['x-gala-problem-codes'].includes(
      'GITHUB_CONNECTION_REQUIRED',
    ),
  );
  assert.match(create.description, /GITHUB_CONNECTION_REQUIRED/u);
});
