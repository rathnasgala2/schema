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
const KEYS =
  '/v2/organizations/{organizationId}/publications/{publicationId}/api-keys';
const LIST = bundle.paths[KEYS].get;
const CREATE = bundle.paths[KEYS].post;
const REVOKE = bundle.paths[`${KEYS}/{apiKeyId}:revoke`].post;
const SITE = bundle.paths['/v2/site'].get;
const POSTS = bundle.paths['/v2/site/posts'].get;
const SAVE = bundle.paths['/v2/site/posts'].post;
const PUBLISH = bundle.paths['/v2/site/publishes/{publishId}'].get;
const HOLDER = [SITE, POSTS, SAVE, PUBLISH];

const problem = JSON.parse(
  await readFile(path.resolve('schemas/problem.schema.json'), 'utf8'),
);
const ajv = new Ajv2020({ allErrors: true, strict: false });
/** @type {import('ajv-formats').default} */ (
  /** @type {unknown} */ (formatsPlugin)
)(ajv);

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
  if (ajv.getSchema(problem.$id) === undefined) ajv.addSchema(problem);
  return /** @type {boolean} */ (ajv.validate(document, value));
}

/**
 * The parameter component names of one operation.
 *
 * @param {JsonObject} operation bundle operation
 * @returns {string[]} referenced component names
 */
function parameterNames(operation) {
  return operation.parameters.flatMap((/** @type {JsonObject} */ parameter) =>
    parameter.$ref === undefined ? [] : [parameter.$ref.split('/').at(-1)],
  );
}

test('3.77.0 site API keys: exact operation ids', () => {
  assert.deepEqual(
    [LIST, CREATE, REVOKE, ...HOLDER].map((operation) => operation.operationId),
    [
      'getOrganizationsByOrganizationIdPublicationsByPublicationIdApiKeys',
      'postOrganizationsByOrganizationIdPublicationsByPublicationIdApiKeys',
      'postOrganizationsByOrganizationIdPublicationsByPublicationIdApiKeysByApiKeyIdRevoke',
      'getSite',
      'getSitePosts',
      'postSitePosts',
      'getSitePublishesByPublishId',
    ],
  );
});

test('3.77.0 key management takes a browser session and no machine credential', () => {
  for (const operation of [LIST, CREATE, REVOKE]) {
    assert.deepEqual(operation.security, [{ browserSession: [] }]);
    assert.equal(operation['x-gala-api-key-scope'], undefined);
    assert.equal(
      operation['x-gala-capability-key'],
      'publication.settings.manage',
    );
  }
  for (const operation of [CREATE, REVOKE]) {
    assert.equal(operation['x-gala-assurance-class'], 'RECENT_AUTHENTICATION');
    assert.ok(parameterNames(operation).includes('XCsrfToken'));
    assert.ok(parameterNames(operation).includes('IdempotencyKey'));
  }
  assert.ok(
    CREATE.responses['409']['x-gala-problem-codes'].includes('PLAN_REQUIRED'),
  );
});

test('3.77.0 an operator key scope on key management is refused', () => {
  const marked = readKeyOperations(bundle).map((operation) =>
    operation.path.startsWith(KEYS)
      ? { ...operation, scope: 'read', hasKeySecurity: true }
      : operation,
  );
  assert.equal(
    findApiKeyScopeViolations(marked).filter((line) =>
      line.includes('API key management'),
    ).length,
    3,
  );
});

test('3.77.0 the site operations take only a site key, and nothing else takes one', () => {
  for (const operation of HOLDER) {
    assert.deepEqual(operation.security, [{ siteApiKey: [] }]);
    assert.equal(operation['x-gala-api-key-scope'], undefined);
    assert.ok(!parameterNames(operation).includes('XCsrfToken'));
    assert.ok(
      operation.responses['409']['x-gala-problem-codes'].includes(
        'PLAN_REQUIRED',
      ),
    );
  }
  for (const [route, item] of Object.entries(bundle.paths)) {
    if (/^\/v2\/site(?:\/|$)/u.test(route)) continue;
    for (const operation of Object.values(item)) {
      assert.ok(!JSON.stringify(operation.security ?? []).includes('siteApi'));
    }
  }
});

test('3.77.0 Idempotency-Key is optional on saving a post', () => {
  assert.deepEqual(parameterNames(SAVE), [
    'XCorrelationId',
    'OptionalIdempotencyKey',
  ]);
  assert.equal(
    bundle.components.parameters.OptionalIdempotencyKey.required,
    false,
  );
});

test('3.77.0 a key says whether it works and who made it', () => {
  assert.deepEqual(schemas.SiteApiKeyState.enum, [
    'ACTIVE',
    'EXPIRED',
    'REVOKED',
    'STOPPED',
  ]);
  const listed =
    LIST.responses['200'].content['application/json'].examples.nominal.value
      .items[0];
  assert.ok(admits('SiteApiKey', listed));
  assert.ok(
    admits('SiteApiKey', {
      ...listed,
      state: 'STOPPED',
      createdByName: null,
    }),
  );
  const { state, createdByName, ...without } = listed;
  for (const rejected of [
    { ...without, createdByName },
    { ...without, state },
    { ...listed, state: 'PAUSED' },
    { ...listed, createdByName: 'a'.repeat(256) },
  ]) {
    assert.equal(admits('SiteApiKey', rejected), false);
  }
  for (const name of [
    'SiteApiKey',
    'PostOrganizationsByOrganizationIdPublicationsByPublicationIdApiKeysResponse',
  ]) {
    assert.ok(schemas[name].required.includes('state'), name);
    assert.ok(schemas[name].required.includes('createdByName'), name);
  }
});

test('3.77.0 saving a post answers its status and web address', () => {
  const answer =
    SAVE.responses['201'].content['application/json'].examples.nominal.value;
  assert.deepEqual(schemas.PostSitePostsResponse.properties.status.enum, [
    'DRAFT',
    'PUBLISHING',
    'SCHEDULED',
  ]);
  for (const accepted of [
    answer,
    { ...answer, status: 'SCHEDULED' },
    { ...answer, postUrl: null },
  ]) {
    assert.ok(admits('PostSitePostsResponse', accepted));
  }
  const { postUrl, ...without } = answer;
  assert.ok(postUrl);
  for (const rejected of [
    without,
    { ...answer, postUrl: 'not a uri' },
    { ...answer, status: 'PUBLISHED' },
  ]) {
    assert.equal(admits('PostSitePostsResponse', rejected), false);
  }
});

test('3.77.0 a uuidgen value is a valid optional Idempotency-Key', () => {
  const parameter = bundle.components.parameters.OptionalIdempotencyKey;
  const validate = ajv.compile(parameter.schema);
  assert.ok(validate('6F9619FF-8B86-4011-B42D-00CF4FC964FF'));
  assert.equal(validate('not-a-uuid'), false);
});

test('3.77.0 request and response fixtures', () => {
  const create =
    'PostOrganizationsByOrganizationIdPublicationsByPublicationIdApiKeysRequest';
  assert.ok(admits(create, { name: 'ci', access: 'PUBLISH' }));
  for (const rejected of [
    { name: 'ci' },
    { name: '', access: 'DRAFT' },
    { name: 'a'.repeat(81), access: 'DRAFT' },
    { name: 'ci', access: 'ADMIN' },
    { name: 'ci', access: 'DRAFT', expiresInDays: 0 },
    { name: 'ci', access: 'DRAFT', expiresInDays: 366 },
    { name: 'ci', access: 'DRAFT', scopes: ['publish'] },
  ]) {
    assert.equal(admits(create, rejected), false, JSON.stringify(rejected));
  }

  const created =
    CREATE.responses['201'].content['application/json'].examples.nominal.value;
  const response = create.replace(/Request$/u, 'Response');
  assert.ok(admits(response, created));
  for (const prefix of ['gk_', 'gca_']) {
    assert.equal(
      admits(response, {
        ...created,
        secret: created.secret.replace('gsk_', prefix),
      }),
      false,
    );
  }
  assert.equal(admits('SiteApiKey', created), false);

  const post = { title: 'T', body: 'B' };
  assert.ok(admits('PostSitePostsRequest', post));
  assert.ok(
    admits('PostSitePostsRequest', {
      ...post,
      description: 'D',
      tags: ['a'],
      slug: 'my-post',
      releaseDate: '2027-01-01',
      path: 'content/my-post.md',
      publish: true,
    }),
  );
  for (const rejected of [
    { title: 'T' },
    { body: 'B' },
    { ...post, title: 'a'.repeat(201) },
    { ...post, description: 'a'.repeat(501) },
    { ...post, tags: Array.from({ length: 33 }, (_, index) => `t${index}`) },
    { ...post, slug: 'Not A Slug' },
    { ...post, releaseDate: '2027-13-01' },
    { ...post, path: 'gala/publication.json' },
    { ...post, publicationId: '018f0000-0000-7000-8000-000000000001' },
  ]) {
    assert.equal(
      admits('PostSitePostsRequest', rejected),
      false,
      JSON.stringify(rejected).slice(0, 80),
    );
  }
});

test('3.78.0 a key can be made with no end date', () => {
  const create =
    'PostOrganizationsByOrganizationIdPublicationsByPublicationIdApiKeysRequest';
  assert.equal(schemas[create].properties.neverExpires.default, false);
  assert.ok(!schemas[create].required.includes('neverExpires'));
  assert.ok(
    admits(create, { name: 'ci', access: 'DRAFT', neverExpires: true }),
  );
  assert.equal(
    admits(create, { name: 'ci', access: 'DRAFT', neverExpires: 'yes' }),
    false,
  );
  for (const [name, operation, field] of [
    [create.replace(/Request$/u, 'Response'), CREATE, 'expiresAt'],
    ['GetSiteResponse', HOLDER[0], 'keyExpiresAt'],
  ]) {
    const [answer] = ['201', '200']
      .filter((status) => operation.responses[status] !== undefined)
      .map(
        (status) =>
          operation.responses[status].content['application/json'].examples
            .nominal.value,
      );
    assert.ok(admits(name, answer), name);
    assert.ok(admits(name, { ...answer, [field]: null }), name);
    assert.equal(admits(name, { ...answer, [field]: 'never' }), false, name);
    const { [field]: end, ...without } = answer;
    assert.ok(end);
    assert.equal(admits(name, without), false, name);
  }
});

test('3.79.0 a post can be sent with pictures', () => {
  const { content } = SAVE.requestBody;
  assert.deepEqual(Object.keys(content), [
    'application/json',
    'multipart/form-data',
  ]);
  assert.equal(
    content['application/json'].schema.$ref,
    '#/components/schemas/PostSitePostsRequest',
  );
  const media = content['multipart/form-data'];
  const name = 'PostSitePostsMultipartRequest';
  assert.equal(media.schema.$ref, `#/components/schemas/${name}`);
  assert.deepEqual(media.encoding, {
    photos: {
      contentType: 'image/jpeg, image/png, image/webp, image/gif, image/avif',
    },
    tags: { explode: true, style: 'form' },
  });
  const multipart = schemas[name];
  const json = schemas.PostSitePostsRequest;
  assert.equal(multipart.additionalProperties, json.additionalProperties);
  assert.deepEqual(multipart.required, ['title', 'body']);
  assert.deepEqual(
    Object.keys(multipart.properties).sort(),
    [...Object.keys(json.properties), 'photos'].sort(),
  );
  for (const field of [
    'title',
    'body',
    'description',
    'slug',
    'releaseDate',
    'path',
  ]) {
    assert.deepEqual(
      multipart.properties[field],
      json.properties[field],
      field,
    );
  }
  assert.equal(multipart.properties.photos.maxItems, 10);
  assert.deepEqual(multipart.properties.photos.items, {
    format: 'binary',
    type: 'string',
  });
  assert.ok(admits(name, media.examples.nominal.value));
  assert.ok(admits(name, { title: 'a', body: 'b', tags: [''] }));
  assert.equal(admits(name, { title: 'a', body: 'b', other: 1 }), false);
  assert.match(SAVE.description, /422\s+VALIDATION_FAILED/u);
  assert.ok(
    SAVE.responses['422']['x-gala-problem-codes'].includes('VALIDATION_FAILED'),
  );
});

test('3.79.0 the answer names where each picture was saved', () => {
  const name = 'PostSitePostsResponse';
  const answer =
    SAVE.responses['201'].content['application/json'].examples.nominal.value;
  assert.ok(schemas[name].required.includes('photos'));
  assert.ok(admits(name, answer));
  assert.ok(admits(name, { ...answer, photos: [] }));
  const { photos, ...without } = answer;
  assert.equal(admits(name, without), false);
  assert.equal(
    admits(name, {
      ...answer,
      photos: [{ ...photos[0], path: 'content/beach.jpg' }],
    }),
    false,
  );
});
