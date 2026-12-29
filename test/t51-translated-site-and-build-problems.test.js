import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { Ajv2020 } from 'ajv/dist/2020.js';
import formatsPlugin from 'ajv-formats';
import { parse } from 'yaml';

const bundle = /** @type {Record<string, any>} */ (
  parse(await readFile('openapi/openapi.yaml', 'utf8'))
);
const schemas = bundle.components.schemas;
const publication = JSON.parse(
  await readFile('schemas/publication.schema.json', 'utf8'),
);
const problem = JSON.parse(
  await readFile('schemas/problem.schema.json', 'utf8'),
);

/**
 * @param {Record<string, unknown>} schema schema to compile
 * @returns {import('ajv').ValidateFunction} validator
 */
function compile(schema) {
  const ajv = new Ajv2020({ strict: false });
  /** @type {import('ajv-formats').default} */ (
    /** @type {unknown} */ (formatsPlugin)
  )(ajv);
  ajv.addFormat('gala-repository-relative-path', true);
  return ajv.compile(schema);
}

const translation = { language: 'ta', title: 'Name', description: 'Tagline' };

test('3.82.0 build problems are codes, a path and a line only', () => {
  const admits = compile({
    ...schemas.BuildProblem,
    properties: {
      ...schemas.BuildProblem.properties,
      path: publication.$defs.repoRelativePath,
    },
  });
  assert.ok(admits({ code: 'CONTENT_INVALID' }));
  assert.ok(
    admits({
      code: 'CONTENT_INVALID',
      reasonCode: 'SLUG_TAKEN',
      path: 'content/a.md',
      line: 3,
    }),
  );
  for (const bad of [
    {},
    { code: 'no' },
    { code: 'CONTENT_INVALID', line: 0 },
    { code: 'CONTENT_INVALID', path: '/etc/a' },
    { code: 'CONTENT_INVALID', message: 'log text' },
  ]) {
    assert.equal(admits(bad), false, JSON.stringify(bad));
  }
  assert.equal(schemas.BuildProblems.minItems, 1);
  assert.equal(schemas.BuildProblems.maxItems, 5);
  const carriers = Object.values(schemas).filter(
    (schema) => schema.properties?.reasonDetails !== undefined,
  );
  assert.equal(carriers.length, 2);
  for (const schema of carriers) {
    assert.equal(
      schema.properties.buildProblems.$ref,
      '#/components/schemas/BuildProblems',
    );
  }
});

test('3.82.0 removing an author names its refusals', () => {
  const item =
    bundle.paths[
      '/v2/organizations/{organizationId}/publications/{publicationId}/author-settings/{authorId}'
    ];
  assert.equal(item.delete.requestBody, undefined);
  assert.deepEqual(item.delete.security, item.put.security);
  assert.deepEqual(item.delete.parameters, item.put.parameters);
  assert.equal(
    item.delete['x-gala-capability-key'],
    item.put['x-gala-capability-key'],
  );
  assert.deepEqual(item.delete.responses['409']['x-gala-problem-codes'], [
    'AUTHOR_IN_USE',
    'COMMAND_REPLAY_CONFLICT',
    'INVALID_SOURCE_STATE',
    'LAST_AUTHOR',
    'TRANSFER_PENDING',
  ]);
  assert.ok(item.delete.responses['404']);
  const admits = compile(problem);
  const example =
    item.delete.responses['409'].content['application/problem+json'].examples
      .AUTHOR_IN_USE.value;
  assert.ok(admits(example));
  assert.equal(admits({ ...example, postCount: 0 }), false);
});

test('3.82.0 translated site name and tagline', () => {
  const admits = compile({
    $defs: publication.$defs,
    ...publication.properties.translations,
  });
  assert.ok(admits([]));
  assert.ok(admits([translation]));
  for (const bad of [
    [{ language: 'ta', title: 'Name' }],
    [{ ...translation, extra: 1 }],
    Array.from({ length: 33 }, () => translation),
  ]) {
    assert.equal(admits(bad), false);
  }
  assert.equal(
    schemas.ContentChangePublicationProfileEntry.properties.translations
      .maxItems,
    32,
  );
});

test('3.82.0 translated Terms and Privacy', () => {
  const stem = 'OrganizationsByOrganizationIdPublicationsByPublicationId';
  for (const name of [
    `Get${stem}PolicySettingsResponse`,
    `Put${stem}PolicySettingsRequest`,
  ]) {
    assert.equal(
      schemas[name].properties.translations.items.$ref,
      '#/components/schemas/SitePolicyTranslation',
    );
    assert.ok(!schemas[name].required.includes('translations'));
  }
  const admits = compile({
    ...schemas.SitePolicyTranslation,
    properties: {
      ...schemas.SitePolicyTranslation.properties,
      language: publication.$defs.bcp47,
    },
  });
  assert.ok(admits({ language: 'ta', terms: 'Text', privacy: null }));
  assert.equal(admits({ language: 'ta', terms: 'Text' }), false);
  assert.equal(admits({ language: 'ta', terms: '', privacy: null }), false);
});
