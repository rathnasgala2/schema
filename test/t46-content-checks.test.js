import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;
const LIST = bundle.paths['/v2/platform/content-checks'].get;
const CLAIMS = bundle.paths['/v2/platform/content-checks/claims'].post;
const VERDICT =
  bundle.paths['/v2/platform/content-checks/{checkId}/verdict'].post;
const DECISION =
  bundle.paths['/v2/platform/content-checks/{checkId}/decision'].post;

test('3.74.0 content checks: four platform operations with the exact ids', () => {
  assert.equal(LIST.operationId, 'getPlatformContentChecks');
  assert.equal(CLAIMS.operationId, 'postPlatformContentChecksClaims');
  assert.equal(
    VERDICT.operationId,
    'postPlatformContentChecksByCheckIdVerdict',
  );
  assert.equal(
    DECISION.operationId,
    'postPlatformContentChecksByCheckIdDecision',
  );
  for (const operation of [LIST, CLAIMS, VERDICT, DECISION]) {
    assert.deepEqual(operation.tags, ['platform']);
  }
  assert.deepEqual(LIST.security, [{ browserSession: [] }]);
  assert.deepEqual(DECISION.security, [{ browserSession: [] }]);
  assert.equal(LIST['x-gala-capability-key'], 'platform.contentchecks.view');
  assert.equal(
    DECISION['x-gala-capability-key'],
    'platform.contentchecks.manage',
  );
});

test('3.74.0 content checks: the classifier operations take a key with moderation:check', () => {
  assert.ok(schemas.PlatformApiKeyScope.enum.includes('moderation:check'));
  for (const operation of [CLAIMS, VERDICT]) {
    assert.equal(
      operation['x-gala-capability-key'],
      'platform.contentchecks.classify',
    );
    assert.deepEqual(operation.security, [{ adminApiKey: [] }]);
    assert.equal(operation['x-gala-api-key-scope'], 'moderation:check');
    assert.match(operation.description, /moderation:check/u);
  }
  for (const operation of [LIST, DECISION]) {
    assert.equal(operation['x-gala-api-key-scope'], undefined);
  }
});

test('3.74.0 content checks: statuses and the stale problem', () => {
  assert.ok(CLAIMS.responses['200']);
  assert.ok(LIST.responses['200']);
  for (const operation of [VERDICT, DECISION]) {
    assert.ok(operation.responses['204']);
    assert.ok(operation.responses['404']);
    assert.ok(
      operation.responses['409']['x-gala-problem-codes'].includes(
        'STALE_CONTENT_CHECK',
      ),
    );
    assert.match(operation.description, /STALE_CONTENT_CHECK/u);
  }
  const status = LIST.parameters.find(
    (/** @type {JsonObject} */ p) => p.name === 'status',
  );
  assert.equal(status.in, 'query');
  assert.ok(
    LIST.parameters.some(
      (/** @type {JsonObject} */ p) =>
        p.$ref === '#/components/parameters/Cursor',
    ),
  );
});

test('3.74.0 content checks: the two enums', () => {
  assert.deepEqual(schemas.ContentCheckKind.enum, [
    'COMMENT',
    'NEWSLETTER_ISSUE',
    'NEWSLETTER_WELCOME',
    'NEWSLETTER_SEQUENCE_STEP',
    'NEWSLETTER_REWARD',
    'SITE_TITLE',
    'CONTACT_MESSAGE',
    'POST_ANNOUNCEMENT',
    'SITE_POST',
    'ADDRESS_LABEL',
    'CONNECTOR_CLIENT_NAME',
    'FEED_ITEM',
    'VIDEO_SCRIPT',
    'DEMO_SITE',
    // SCHEMA-3.75.0: pictures.
    'SITE_PICTURE',
    'NEWSLETTER_PICTURE',
  ]);
  assert.deepEqual(schemas.ContentCheckStatus.enum, [
    'PENDING',
    'FLAGGED',
    'CLEAR',
    'RELEASED',
    'REMOVED',
  ]);
});

test('3.74.0 content checks: shapes and limits', () => {
  const claims = schemas.PostPlatformContentChecksClaimsRequest;
  assert.deepEqual(claims.required, ['limit']);
  assert.equal(claims.properties.limit.minimum, 1);
  assert.equal(claims.properties.limit.maximum, 20);
  assert.deepEqual(schemas.PostPlatformContentChecksClaimsResponse.required, [
    'items',
    'leaseSeconds',
  ]);
  assert.deepEqual(schemas.ContentCheckClaim.required, [
    'checkId',
    'kind',
    'text',
  ]);
  assert.equal(schemas.ContentCheckText.maxLength, 200000);
  const verdict = schemas.PostPlatformContentChecksByCheckIdVerdictRequest;
  assert.deepEqual(verdict.properties.outcome.enum, ['CLEAR', 'FLAGGED']);
  assert.deepEqual(verdict.required, ['outcome', 'labels', 'model']);
  assert.equal(verdict.properties.model.minLength, 1);
  assert.equal(verdict.properties.model.maxLength, 120);
  assert.equal(schemas.ContentCheckLabels.maxItems, 20);
  assert.equal(schemas.ContentCheckLabels.items.minLength, 1);
  assert.equal(schemas.ContentCheckLabels.items.maxLength, 64);
  const decision = schemas.PostPlatformContentChecksByCheckIdDecisionRequest;
  assert.deepEqual(decision.properties.decision.enum, ['RELEASE', 'REMOVE']);
  assert.deepEqual(decision.required, ['decision']);
  assert.equal(decision.properties.note.maxLength, 1000);
  assert.deepEqual(schemas.ContentCheckCounts.required, [
    'pending',
    'flagged',
    'oldestPendingAt',
    'lastVerdictAt',
  ]);
  assert.deepEqual(schemas.ContentCheckSummary.required, [
    'checkId',
    'kind',
    'status',
    'text',
    'labels',
    'model',
    'organization',
    'publication',
    'createdAt',
    'decidedAt',
  ]);
  for (const name of [
    'ContentCheckClaim',
    'ContentCheckSummary',
    'ContentCheckCounts',
    'PostPlatformContentChecksClaimsRequest',
    'PostPlatformContentChecksByCheckIdVerdictRequest',
    'PostPlatformContentChecksByCheckIdDecisionRequest',
  ]) {
    assert.equal(schemas[name].additionalProperties, false, name);
  }
});

test('3.74.0 the reader sees PENDING_CHECK on their own comment', () => {
  assert.deepEqual(schemas.CommentOwnState.properties.state.enum, [
    'REMOVED',
    'HELD',
    'PENDING_CHECK',
  ]);
});
