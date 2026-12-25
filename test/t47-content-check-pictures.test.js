import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;
const PICTURE =
  bundle.paths['/v2/platform/content-checks/{checkId}/picture'].get;
const VIEW =
  bundle.paths['/v2/platform/content-checks/{checkId}/picture-view'].get;
const MEDIA_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
];

test('3.75.0 pictures: the two new kinds', () => {
  assert.equal(schemas.ContentCheckKind.enum.length, 16);
  assert.deepEqual(schemas.ContentCheckKind.enum.slice(14), [
    'SITE_PICTURE',
    'NEWSLETTER_PICTURE',
  ]);
});

test('3.75.0 pictures: the optional picture member on both schemas', () => {
  const picture = schemas.ContentCheckPicture;
  assert.equal(picture.additionalProperties, false);
  assert.deepEqual(picture.required, ['mediaType', 'bytes']);
  assert.deepEqual(picture.properties.mediaType.enum, MEDIA_TYPES);
  assert.equal(picture.properties.bytes.type, 'integer');
  assert.equal(picture.properties.bytes.minimum, 1);
  assert.equal(picture.properties.bytes.maximum, 5242880);
  assert.match(picture.description, /exactly when/u);
  assert.match(schemas.ContentCheckText.description, /alt text/u);
  for (const name of ['ContentCheckClaim', 'ContentCheckSummary']) {
    assert.deepEqual(schemas[name].properties.picture, {
      $ref: '#/components/schemas/ContentCheckPicture',
    });
    assert.ok(!schemas[name].required.includes('picture'), name);
  }
});

test('3.75.0 pictures: the classifier operation', () => {
  assert.equal(PICTURE.operationId, 'getPlatformContentChecksByCheckIdPicture');
  assert.deepEqual(PICTURE.tags, ['platform']);
  assert.deepEqual(PICTURE.security, [{ adminApiKey: [] }]);
  assert.equal(PICTURE['x-gala-api-key-scope'], 'moderation:check');
  assert.equal(
    PICTURE['x-gala-capability-key'],
    'platform.contentchecks.classify',
  );
  assert.equal(
    PICTURE.responses['409']['x-gala-problem-codes'].join(),
    'STALE_CONTENT_CHECK',
  );
  assert.match(PICTURE.description, /moderation:check/u);
});

test('3.75.0 pictures: the operator operation', () => {
  assert.equal(
    VIEW.operationId,
    'getPlatformContentChecksByCheckIdPictureView',
  );
  assert.deepEqual(VIEW.tags, ['platform']);
  assert.deepEqual(VIEW.security, [{ browserSession: [] }]);
  assert.equal(VIEW['x-gala-api-key-scope'], undefined);
  assert.equal(VIEW['x-gala-capability-key'], 'platform.contentchecks.view');
  assert.equal(VIEW.responses['409'], undefined);
});

test('3.75.0 pictures: binary bodies, no-store and the problems', () => {
  for (const operation of [PICTURE, VIEW]) {
    const ok = operation.responses['200'];
    assert.deepEqual(Object.keys(ok.content).sort(), [...MEDIA_TYPES].sort());
    for (const type of MEDIA_TYPES) {
      assert.deepEqual(ok.content[type].schema, {
        format: 'binary',
        type: 'string',
      });
    }
    assert.deepEqual(ok.headers['Cache-Control'], {
      $ref: '#/components/headers/CacheControlNoStore',
    });
    assert.ok(ok.headers['X-Content-Type-Options']);
    assert.deepEqual(operation.responses['404'], {
      $ref: '#/components/responses/ResourceNotFound',
    });
    assert.deepEqual(operation.responses['503']['x-gala-problem-codes'], [
      'PROVIDER_UNAVAILABLE',
    ]);
    assert.match(operation.description, /PROVIDER_UNAVAILABLE/u);
    assert.match(operation.description, /RESOURCE_NOT_FOUND/u);
  }
});
