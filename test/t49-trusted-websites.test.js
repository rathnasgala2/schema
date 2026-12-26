import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

import { Ajv2020 } from 'ajv/dist/2020.js';
import formatsPlugin from 'ajv-formats';
import { parse as parseYaml } from 'yaml';

import {
  findApiKeyScopeViolations,
  readKeyOperations,
} from '../scripts/check-api-key-scopes.mjs';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;
const PUBLICATION =
  '/v2/organizations/{organizationId}/publications/{publicationId}';
const SITES = `${PUBLICATION}/trusted-websites`;
const LIST = bundle.paths[SITES].get;
const ADD = bundle.paths[SITES].post;
const REMOVE = bundle.paths[`${SITES}/{trustedWebsiteId}`].delete;
const PREFIX =
  'OrganizationsByOrganizationIdPublicationsByPublicationIdTrustedWebsites';

const problem = JSON.parse(
  await readFile(path.resolve('schemas/problem.schema.json'), 'utf8'),
);
const ajv = new Ajv2020({ allErrors: true, strict: false });
/** @type {import('ajv-formats').default} */ (
  /** @type {unknown} */ (formatsPlugin)
)(ajv);
ajv.addSchema(problem);

/**
 * Validate a value against one component schema of the bundle.
 *
 * @param {string} name component schema name
 * @param {unknown} value candidate
 * @returns {boolean} whether it is admitted
 */
function admits(name, value) {
  const document = JSON.parse(
    JSON.stringify({
      $ref: `#/components/schemas/${name}`,
      components: { schemas },
    }).replaceAll('../schemas/problem.schema.json#', `${problem.$id}#`),
  );
  return /** @type {boolean} */ (ajv.validate(document, value));
}

/**
 * The parameter names of one operation.
 *
 * @param {JsonObject} operation bundle operation
 * @returns {string[]} component or inline names
 */
function parameterNames(operation) {
  return operation.parameters.map(
    (/** @type {JsonObject} */ parameter) =>
      parameter.name ?? parameter.$ref.split('/').at(-1),
  );
}

test('3.80.0 trusted websites: exact operation ids', () => {
  assert.deepEqual(
    [LIST, ADD, REMOVE].map((operation) => operation.operationId),
    [`get${PREFIX}`, `post${PREFIX}`, `delete${PREFIX}ByTrustedWebsiteId`],
  );
});

test('3.80.0 only a signed-in person manages trusted websites', () => {
  for (const operation of [LIST, ADD, REMOVE]) {
    assert.deepEqual(operation.security, [{ browserSession: [] }]);
    assert.equal(operation['x-gala-api-key-scope'], undefined);
    assert.equal(
      operation['x-gala-capability-key'],
      'publication.settings.manage',
    );
  }
  for (const operation of [ADD, REMOVE]) {
    assert.ok(parameterNames(operation).includes('XCsrfToken'));
    assert.ok(parameterNames(operation).includes('IdempotencyKey'));
  }
});

test('3.80.0 an operator key scope on trusted websites is refused', () => {
  const marked = readKeyOperations(bundle).map((operation) =>
    operation.path.startsWith(SITES)
      ? { ...operation, scope: 'read', hasKeySecurity: true }
      : operation,
  );
  assert.equal(
    findApiKeyScopeViolations(marked).filter((line) =>
      line.includes('trusted websites'),
    ).length,
    3,
  );
});

test('3.80.0 adding needs a recent sign-in, removing does not', () => {
  assert.equal(ADD['x-gala-assurance-class'], 'RECENT_AUTHENTICATION');
  assert.ok(ADD['x-gala-reachable-problems'].includes('REAUTH_REQUIRED'));
  assert.equal(REMOVE['x-gala-assurance-class'], undefined);
  assert.ok(!REMOVE['x-gala-reachable-problems'].includes('REAUTH_REQUIRED'));
});

test('3.80.0 writes are fenced during a transfer and no plan is asked', () => {
  for (const operation of [ADD, REMOVE]) {
    assert.ok(
      operation.responses['409']['x-gala-problem-codes'].includes(
        'TRANSFER_PENDING',
      ),
    );
  }
  for (const operation of [LIST, ADD, REMOVE]) {
    assert.ok(
      !operation['x-gala-reachable-problems'].includes('PLAN_REQUIRED'),
    );
  }
  assert.deepEqual(ADD.responses['422']['x-gala-problem-codes'], [
    'VALIDATION_FAILED',
  ]);
  assert.deepEqual(Object.keys(REMOVE.responses), [
    '204',
    '400',
    '401',
    '403',
    '404',
    '409',
  ]);
});

test('3.80.0 request and response fixtures', () => {
  const request = `Post${PREFIX}Request`;
  assert.ok(admits(request, { address: 'www.example.com' }));
  for (const rejected of [
    {},
    { address: '' },
    { address: 'a'.repeat(2049) },
    { address: 'www.example.com', origin: 'https://www.example.com' },
  ]) {
    assert.equal(admits(request, rejected), false, JSON.stringify(rejected));
  }

  const item =
    ADD.responses['201'].content['application/json'].examples.nominal.value;
  assert.ok(admits(`Post${PREFIX}Response`, item));
  assert.ok(admits('TrustedWebsite', { ...item, createdByName: null }));
  const { createdByName, ...without } = item;
  assert.ok(createdByName);
  assert.equal(admits('TrustedWebsite', without), false);

  const list = `Get${PREFIX}Response`;
  assert.ok(admits(list, { items: Array(10).fill(item) }));
  assert.equal(admits(list, { items: Array(11).fill(item) }), false);
});

test('3.80.0 the reader sign-in text names trusted websites', () => {
  const operation = bundle.paths['/v2/reader/authorizations'].post;
  assert.match(operation.description, /trusted\s+websites/u);
  assert.match(operation.description, /RETURN_URL_NOT_ALLOWED/u);
});
