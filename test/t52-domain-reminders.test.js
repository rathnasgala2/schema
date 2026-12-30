import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;
const ROUTE = bundle.paths['/v2/platform/domain-reminders'];

test('3.83.0 domain reminders: two key-only operations', () => {
  assert.equal(ROUTE.get.operationId, 'getPlatformDomainReminders');
  assert.equal(ROUTE.post.operationId, 'postPlatformDomainReminders');
  for (const operation of [ROUTE.get, ROUTE.post]) {
    assert.deepEqual(operation.security, [{ adminApiKey: [] }]);
    assert.equal(operation['x-gala-api-key-scope'], 'reminders:send');
    assert.equal(operation['x-gala-capability-key'], 'platform.reminders.send');
  }
  assert.ok(schemas.PlatformApiKeyScope.enum.includes('reminders:send'));
  assert.ok(!schemas.ConnectorScope.enum.includes('reminders:send'));
  assert.ok(
    ROUTE.post.responses['409']['x-gala-problem-codes'].includes(
      'DOMAIN_REMINDER_NOT_DUE',
    ),
  );
});

test('3.83.0 domain reminders: shapes and limits', () => {
  assert.equal(
    schemas.GetPlatformDomainRemindersResponse.properties.items.maxItems,
    50,
  );
  const request = schemas.PostPlatformDomainRemindersRequest;
  assert.deepEqual(request.required, ['publicationId', 'subject', 'body']);
  assert.equal(request.properties.subject.maxLength, 120);
  assert.equal(request.properties.body.maxLength, 1500);
  const subject = new RegExp(request.properties.subject.pattern, 'u');
  assert.ok(subject.test('Your own domain'));
  assert.ok(!subject.test('two\nlines'));
});
