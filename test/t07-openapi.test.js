import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

import { Ajv2020 } from 'ajv/dist/2020.js';
import formatsPlugin from 'ajv-formats';
import { parse as parseYaml } from 'yaml';

import {
  BINARY_RESPONSE_CONTENT_TYPES,
  BINARY_RESPONSE_OPERATIONS,
  EVENT_STREAM_RESPONSE_OPERATIONS,
  OAUTH_ERROR_OPERATIONS,
  OAUTH_FORM_REQUEST_OPERATIONS,
  CAPABILITY_KEY_PATTERN,
  CONDITIONAL_CAPABILITY_KEY_CONDITIONS,
  createOpenApiArtifacts,
  operationIdFor,
} from '../scripts/generate-openapi.mjs';
import { canonicalizeJcsBytes } from '../src/internal/canonical-jcs.js';
import { galaUtf8ByteLength } from '../src/internal/gala-keywords.js';
import { validateGalaFormat } from '../src/internal/format-validators.js';
import { HTTP_PROBLEM_EXAMPLE_RULES } from '../scripts/internal-semantics/http-problem-contract.js';
import { validateRfc3339 } from '../src/internal/portable-scalars.js';
import { validateVerificationContentType } from '../src/internal/public-verification-semantics.js';

/**
 * @typedef {Record<string, any>} JsonObject
 * @typedef {{
 *   operationId: string,
 *   method: string,
 *   path: string,
 *   purpose: string,
 *   capabilityKey: string | null,
 *   conditionalCapabilityKeys: string[],
 *   activationGate: string,
 *   sourceFragment: string
 * }} CatalogRow
 * @typedef {{
 *   openApiDigest: string,
 *   digest: string,
 *   operations: CatalogRow[]
 * }} HttpCatalog
 * @typedef {{method: string, path: string, fragment: string}} SourceOperation
 */

/**
 * Read all three OpenAPI projections.
 *
 * @returns {Promise<{
 *   bundleSource: string,
 *   bundle: JsonObject,
 *   catalog: HttpCatalog,
 *   sourceOperations: SourceOperation[]
 * }>} parsed projections
 */
async function readProjections() {
  const [bundleSource, catalogSource, sourceFiles] = await Promise.all([
    readFile('openapi/openapi.yaml', 'utf8'),
    readFile('openapi/http-catalog.json', 'utf8'),
    readdir('openapi/source'),
  ]);
  const catalog = /** @type {HttpCatalog} */ (JSON.parse(catalogSource));
  const sourceOperations = /** @type {SourceOperation[]} */ ([]);
  for (const filename of sourceFiles.filter(
    (name) =>
      name.endsWith('.yaml') &&
      !['components.yaml', 'root.yaml'].includes(name),
  )) {
    const fragment = /** @type {{paths: Record<string, JsonObject>}} */ (
      parseYaml(await readFile(path.join('openapi/source', filename), 'utf8'))
    );
    for (const [route, pathItem] of Object.entries(fragment.paths)) {
      for (const [method, operation] of Object.entries(pathItem)) {
        sourceOperations.push({
          method: method.toUpperCase(),
          path: route,
          fragment: operation.tags[0],
        });
      }
    }
  }
  return {
    bundleSource,
    bundle: /** @type {JsonObject} */ (parseYaml(bundleSource)),
    catalog,
    sourceOperations,
  };
}

/**
 * Project operation identities from an OpenAPI path map.
 *
 * @param {Record<string, Record<string, unknown>>} paths OpenAPI paths
 * @returns {string[]} sorted method/path identities
 */
function bundleIdentities(paths) {
  return Object.entries(paths)
    .flatMap(([route, pathItem]) =>
      Object.keys(pathItem).map((method) => `${method.toUpperCase()} ${route}`),
    )
    .sort();
}

/**
 * Return one operation from the parsed bundle.
 *
 * @param {JsonObject} bundle parsed OpenAPI document
 * @param {string} method uppercase method
 * @param {string} route route template
 * @returns {JsonObject} operation
 */
function operationAt(bundle, method, route) {
  const operation = bundle.paths[route]?.[method.toLowerCase()];
  assert.ok(operation, `${method} ${route}`);
  return operation;
}

/**
 * Collect every reference without recursively following referenced targets.
 *
 * @param {unknown} value JSON-compatible value
 * @param {string[]} [references] collected references
 * @returns {string[]} references
 */
function collectReferences(value, references = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectReferences(item, references);
    return references;
  }
  if (value === null || typeof value !== 'object') return references;
  for (const [key, item] of Object.entries(value)) {
    if (key === '$ref' && typeof item === 'string') references.push(item);
    else collectReferences(item, references);
  }
  return references;
}

/**
 * Resolve an RFC 6901 pointer against a JSON-compatible document.
 *
 * @param {unknown} document target document
 * @param {string} pointer fragment including the leading hash
 * @returns {unknown} resolved value
 */
function resolvePointer(document, pointer) {
  if (pointer === '#') return document;
  assert.match(pointer, /^#\//u);
  return pointer
    .slice(2)
    .split('/')
    .map((token) => token.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce((value, token) => {
      assert.ok(value !== null && typeof value === 'object');
      return /** @type {Record<string, unknown>} */ (value)[token];
    }, document);
}

/**
 * Resolve an inline value or one local component reference.
 *
 * @param {JsonObject} bundle parsed OpenAPI document
 * @param {JsonObject} value inline or referenced value
 * @param {string} section component section
 * @returns {JsonObject} resolved value
 */
function resolveLocalComponent(bundle, value, section) {
  const prefix = `#/components/${section}/`;
  if (value.$ref?.startsWith(prefix)) {
    return bundle.components[section][value.$ref.slice(prefix.length)];
  }
  return value;
}

/**
 * Read a reviewed literal from source `const` or its generator-safe bundle projection.
 *
 * @param {JsonObject} schema schema containing the literal
 * @returns {unknown} literal value
 */
function schemaConstant(schema) {
  return 'const' in schema ? schema.const : schema['x-gala-const'];
}

/**
 * Replace portable scalar references with permissive scalar shapes so an
 * isolated OpenAPI component can execute its own conditional rules.
 *
 * @param {unknown} value schema node
 * @returns {unknown} isolated executable schema node
 */
function materializePortableScalars(value) {
  if (Array.isArray(value)) return value.map(materializePortableScalars);
  if (value === null || typeof value !== 'object') return value;
  const schema = /** @type {JsonObject} */ (value);
  if (
    schema.$ref?.startsWith('../schemas/') ||
    schema.$ref?.startsWith('#/components/schemas/Portable')
  ) {
    return { type: 'string' };
  }
  return Object.fromEntries(
    Object.entries(schema).map(([key, item]) => [
      key,
      materializePortableScalars(item),
    ]),
  );
}

/**
 * Compile one isolated Draft 2020-12 schema for semantic negative tests.
 *
 * @param {JsonObject} schema schema to compile
 * @returns {import('ajv').ValidateFunction} compiled validator
 */
function compileIsolatedSchema(schema) {
  const ajv = new Ajv2020({
    allErrors: true,
    strict: false,
    validateFormats: false,
  });
  return ajv.compile(
    /** @type {import('ajv').AnySchema} */ (materializePortableScalars(schema)),
  );
}

/**
 * Inline local and portable-schema references into one executable test schema.
 *
 * @param {unknown} value schema node
 * @param {JsonObject} document current reference document
 * @param {JsonObject} bundle complete OpenAPI bundle
 * @param {Map<string, JsonObject>} externalDocuments external schema cache
 * @returns {Promise<unknown>} reference-free schema
 */
async function materializeReferences(
  value,
  document,
  bundle,
  externalDocuments,
) {
  if (Array.isArray(value)) {
    return Promise.all(
      value.map((item) =>
        materializeReferences(item, document, bundle, externalDocuments),
      ),
    );
  }
  if (value === null || typeof value !== 'object') return value;
  const schema = /** @type {JsonObject} */ (value);
  if (typeof schema.$ref === 'string') {
    const [filename = '', fragment = ''] = schema.$ref.split('#');
    if (filename === '') {
      const referenceDocument = schema.$ref.startsWith('#/components/')
        ? bundle
        : document;
      return materializeReferences(
        resolvePointer(referenceDocument, `#${fragment}`),
        referenceDocument,
        bundle,
        externalDocuments,
      );
    }
    let external = externalDocuments.get(filename);
    if (external === undefined) {
      const loaded = /** @type {JsonObject} */ (
        JSON.parse(await readFile(path.resolve('openapi', filename), 'utf8'))
      );
      external = loaded;
      externalDocuments.set(filename, loaded);
    }
    return materializeReferences(
      resolvePointer(/** @type {JsonObject} */ (external), `#${fragment}`),
      /** @type {JsonObject} */ (external),
      bundle,
      externalDocuments,
    );
  }
  const entries = await Promise.all(
    Object.entries(schema)
      .filter(([key]) => !['$id', '$schema'].includes(key))
      .map(async ([key, item]) => [
        key,
        await materializeReferences(item, document, bundle, externalDocuments),
      ]),
  );
  return Object.fromEntries(entries);
}

/**
 * `/v2/github/**` reads whose authority is the signed-in principal's own GitHub
 * user token rather than an organization capability key.
 */
const GITHUB_PRINCIPAL_AUTHORITY_PATHS = new Set([
  '/v2/github/accounts/{accountLogin}',
  '/v2/github/app',
  '/v2/github/installations',
  '/v2/github/installations/{installationId}/repositories',
]);

/**
 * Compile one fully resolved OpenAPI schema.
 *
 * @param {JsonObject} bundle complete OpenAPI bundle
 * @param {JsonObject} schema root schema
 * @returns {Promise<import('ajv').ValidateFunction>} compiled validator
 */
async function compileResolvedSchema(bundle, schema) {
  const ajv = new Ajv2020({
    allErrors: true,
    strict: false,
    validateFormats: false,
  });
  return ajv.compile(
    /** @type {import('ajv').AnySchema} */ (
      await materializeReferences(schema, bundle, bundle, new Map())
    ),
  );
}

/**
 * Drop the two members the bundler lifts out of a `format: date-time` node
 * (LOCAL-56), so a bundled instant can be compared with its root contract.
 *
 * @param {JsonObject} schema one instant schema
 * @returns {JsonObject} the comparable remainder
 */
function withoutBundleLiftedKeys(schema) {
  return Object.fromEntries(
    Object.entries(schema).filter(
      ([key]) => key !== 'pattern' && key !== 'description',
    ),
  );
}

const PREVIEW_CONTEXT_OPERATION =
  'getOrganizationsByOrganizationIdPublicationsByPublicationIdContentPreviewContext';
const HOSTING_CHECK_OPERATION =
  'getOrganizationsByOrganizationIdPublicationsByPublicationIdSiteHostingCheck';

test('source fragments, bundle and catalog define the same operations plus health', async () => {
  const { bundle, catalog, sourceOperations } = await readProjections();
  const sourceIdentities = sourceOperations
    .map(({ method, path: route }) => `${method} ${route}`)
    .sort();
  const catalogIdentities = catalog.operations
    .map(({ method, path: route }) => `${method} ${route}`)
    .sort();
  assert.ok(sourceIdentities.length > 1);
  assert.equal(new Set(sourceIdentities).size, sourceIdentities.length);
  assert.deepEqual(bundleIdentities(bundle.paths), sourceIdentities);
  assert.deepEqual(catalogIdentities, sourceIdentities);
  assert.equal(
    catalog.operations.filter(({ path: route }) => route === '/internal/health')
      .length,
    1,
  );
  assert.equal(
    catalog.operations.filter(({ path: route }) => route.startsWith('/v2/'))
      .length,
    sourceIdentities.length - 1,
  );
});

test('the root tags name exactly the path fragments and every operation carries its fragment tag', async () => {
  const { catalog } = await readProjections();
  const root = /** @type {{tags: Array<{name: string}>}} */ (
    parseYaml(await readFile('openapi/source/root.yaml', 'utf8'))
  );
  const files = (await readdir('openapi/source'))
    .filter(
      (name) =>
        name.endsWith('.yaml') &&
        !['components.yaml', 'root.yaml'].includes(name),
    )
    .map((name) => name.replace(/\.yaml$/u, ''))
    .sort();
  assert.deepEqual(root.tags.map(({ name }) => name).sort(), files);
  for (const row of catalog.operations) {
    assert.ok(files.includes(row.sourceFragment), row.operationId);
  }
});

test('every operation uses mechanical unique naming and complete executable metadata', async () => {
  const { bundle, catalog } = await readProjections();
  const operationIds = [];
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    const expectedId = operationIdFor(row.method, row.path);
    operationIds.push(operation.operationId);
    assert.equal(operation.operationId, expectedId);
    assert.equal(row.operationId, expectedId);
    assert.equal(operation['x-gala-purpose'], row.purpose);
    assert.equal(operation['x-gala-capability-key'], row.capabilityKey);
    assert.deepEqual(
      [
        .../** @type {Array<{capabilityKey: string}>} */ (
          operation['x-gala-conditional-capabilities']
        ).map(({ capabilityKey }) => capabilityKey),
        .../** @type {Array<{capabilityKey: string}>} */ (
          operation['x-gala-conditional-capability-keys'] ?? []
        ).map(({ capabilityKey }) => capabilityKey),
      ],
      row.conditionalCapabilityKeys,
    );
    assert.equal(operation['x-gala-activation-gate'], row.activationGate);
    assert.ok(operation['x-gala-activation-guards'].length > 0);
    assert.ok(operation['x-gala-state-guards'].length > 0);
    assert.equal(typeof operation['x-gala-tenant-scope'], 'string');
    assert.equal(
      operation['x-gala-example-profile'],
      'NOMINAL_SUCCESS_AND_EACH_REACHABLE_PROBLEM',
    );
    assert.equal(typeof operation['x-gala-replay-identity'], 'string');
    assert.equal(typeof operation['x-gala-concurrency'], 'string');
    assert.ok(
      operation['x-gala-reachable-problems'].length > 0 ||
        row.path === '/internal/health' ||
        // SCHEMA-3.44.0: the public sharing document has no failure case.
        row.operationId === 'getPublicSharing',
    );
    assert.equal(
      operation['x-gala-nullability'],
      'required-and-nullable-are-explicit',
    );
    assert.deepEqual(operation.tags, [row.sourceFragment]);
  }
  assert.equal(new Set(operationIds).size, catalog.operations.length);
});

test('recovery-code regeneration declares both lifecycle families', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(bundle, 'post', '/v2/self/recovery-code-sets');
  assert.deepEqual(operation['x-gala-state-guards'], [
    'RecoveryCodeSet:ACTIVE -> SUPERSEDED',
    'RecoveryCode:AVAILABLE -> REVOKED',
  ]);
});

test('request and success components follow the frozen mechanical names', async () => {
  const { bundle, catalog } = await readProjections();
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    const stem = `${row.operationId.charAt(0).toUpperCase()}${row.operationId.slice(1)}`;
    if (operation.requestBody !== undefined) {
      assert.equal(
        operation.requestBody.content[
          OAUTH_FORM_REQUEST_OPERATIONS.includes(row.operationId)
            ? 'application/x-www-form-urlencoded'
            : 'application/json'
        ].schema.$ref,
        `#/components/schemas/${stem}Request`,
      );
      assert.ok(bundle.components.schemas[`${stem}Request`]);
    }
    const success = Object.entries(operation.responses).find(
      ([status]) => Number(status) < 400,
    );
    assert.ok(success);
    const [status, response] = success;
    if (BINARY_RESPONSE_OPERATIONS.includes(row.operationId)) {
      assert.deepEqual(
        Object.keys(response.content).sort(),
        [...(BINARY_RESPONSE_CONTENT_TYPES[row.operationId] ?? [])].sort(),
      );
      for (const entry of Object.values(response.content)) {
        assert.equal(entry.schema.type, 'string');
        assert.equal(entry.schema.format, 'binary');
      }
    } else if (EVENT_STREAM_RESPONSE_OPERATIONS.includes(row.operationId)) {
      assert.equal(
        response.content['text/event-stream'].schema.$ref,
        `#/components/schemas/${stem}Response`,
      );
      assert.equal(bundle.components.schemas[`${stem}Response`].type, 'string');
    } else if (!['204', '302', '303'].includes(status)) {
      assert.equal(
        response.content['application/json'].schema.$ref,
        `#/components/schemas/${stem}Response`,
      );
      assert.ok(bundle.components.schemas[`${stem}Response`]);
    }
  }
});

test('the published bundle is self-contained and every reference resolves', async () => {
  const { bundle } = await readProjections();
  const references = collectReferences(bundle);
  assert.ok(references.length > 300);
  for (const reference of references) {
    const [filename = '', fragment = ''] = reference.split('#');
    assert.equal(filename, '', reference);
    assert.notEqual(
      resolvePointer(bundle, `#${fragment}`),
      undefined,
      reference,
    );
  }
});

test('Gala JSON request bodies are closed and the raw GitHub callback is the sole provider-owned exception', async () => {
  const { bundle, catalog } = await readProjections();
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    if (operation.requestBody === undefined) continue;
    // SCHEMA-3.67.0: the OAuth routes are RFC 6749 / 7591 / 7009 bodies whose
    // 400 is the RFC error object; the dedicated 3.67.0 test covers them.
    if (OAUTH_ERROR_OPERATIONS.includes(row.operationId)) continue;
    // SCHEMA-3.79.0: a site API key may also send pictures with a post.
    assert.deepEqual(
      Object.keys(operation.requestBody.content),
      row.operationId === 'postSitePosts'
        ? ['application/json', 'multipart/form-data']
        : ['application/json'],
    );
    const reference =
      operation.requestBody.content['application/json'].schema.$ref;
    const schema = /** @type {JsonObject} */ (
      bundle.components.schemas[reference.split('/').at(-1)]
    );
    if (row.path === '/v2/callbacks/stripe') {
      assert.equal(schema.additionalProperties, true);
      const headerNames = /** @type {JsonObject[]} */ (operation.parameters)
        .filter((parameter) => parameter.in === 'header')
        .map((parameter) => parameter.name)
        .sort();
      assert.deepEqual(headerNames, ['Stripe-Signature']);
      assert.deepEqual(operation.security, [{ stripeWebhookSignature: [] }]);
      assert.deepEqual(Object.keys(operation.responses).sort(), [
        '200',
        '400',
        '413',
        '415',
        '503',
      ]);
      continue;
    }
    if (row.path === '/v2/callbacks/brevo') {
      // SCHEMA-3.32.0: Brevo posts one opaque event per call; an object or an
      // array of objects is accepted, authenticated by the shared token.
      const branches = /** @type {JsonObject[]} */ (schema.oneOf);
      assert.equal(branches.length, 2);
      assert.equal(branches[0]?.additionalProperties, true);
      assert.equal(branches[1]?.items.additionalProperties, true);
      const headerNames = /** @type {JsonObject[]} */ (operation.parameters)
        .filter((parameter) => parameter.in === 'header')
        .map((parameter) => parameter.name)
        .sort();
      assert.deepEqual(headerNames, ['X-Gala-Webhook-Token']);
      assert.deepEqual(operation.security, [{ brevoWebhookToken: [] }]);
      assert.deepEqual(Object.keys(operation.responses).sort(), [
        '202',
        '400',
        '401',
        '413',
        '415',
      ]);
      continue;
    }
    if (row.path === '/v2/callbacks/github/app') {
      assert.equal(schema.additionalProperties, true);
      const headerNames = /** @type {JsonObject[]} */ (operation.parameters)
        .filter((parameter) => parameter.in === 'header')
        .map((parameter) => parameter.name)
        .sort();
      assert.deepEqual(headerNames, ['X-GitHub-Delivery', 'X-GitHub-Event']);
      continue;
    }
    const branches = /** @type {JsonObject[]} */ (schema.oneOf ?? [schema]).map(
      (branch) => resolveLocalComponent(bundle, branch, 'schemas'),
    );
    assert.ok(
      branches.every((branch) => branch.additionalProperties === false),
      row.operationId,
    );
    assert.ok(
      operation['x-gala-reachable-problems'].includes('REQUEST_FIELD_UNKNOWN'),
      row.operationId,
    );
  }
});

test('every declared problem response uses RFC 9457 media and rate limits carry Retry-After', async () => {
  const { bundle, catalog } = await readProjections();
  const problem = resolveLocalComponent(
    bundle,
    bundle.components.schemas.Problem,
    'schemas',
  );
  assert.equal(problem.type, 'object');
  assert.equal(problem.additionalProperties, false);
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    for (const [status, rawResponse] of Object.entries(operation.responses)) {
      if (Number(status) < 400) continue;
      const response = resolveLocalComponent(bundle, rawResponse, 'responses');
      // SCHEMA-3.67.0: the OAuth routes answer 400 with the RFC error object.
      if (
        status === '400' &&
        OAUTH_ERROR_OPERATIONS.includes(row.operationId)
      ) {
        continue;
      }
      assert.deepEqual(Object.keys(response.content), [
        'application/problem+json',
      ]);
      assert.equal(
        response.content['application/problem+json'].schema.$ref,
        '#/components/schemas/Problem',
      );
      if (status === '429') {
        assert.equal(
          response.headers['Retry-After'].$ref,
          '#/components/headers/RetryAfter',
        );
      }
    }
  }
});

test('every operation carries exact scope, lifecycle, activation and validated examples', async () => {
  const { bundle, catalog } = await readProjections();
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    const stateGuarded = operation['x-gala-state-guards'][0] !== 'NONE';
    const activationGuarded =
      operation['x-gala-activation-guards'][0] !== 'NONE';
    assert.equal(
      operation['x-gala-reachable-problems'].includes('INVALID_SOURCE_STATE'),
      stateGuarded,
      row.operationId,
    );
    assert.equal(
      operation['x-gala-reachable-problems'].includes('CAPABILITY_UNAVAILABLE'),
      activationGuarded,
      row.operationId,
    );

    for (const rawParameter of operation.parameters) {
      const parameter = resolveLocalComponent(
        bundle,
        rawParameter,
        'parameters',
      );
      assert.notEqual(parameter.example, undefined, row.operationId);
      const ajv = new Ajv2020({ allErrors: true, strict: false });
      /** @type {import('ajv-formats').default} */ (
        /** @type {unknown} */ (formatsPlugin)
      )(ajv);
      const validateParameter = ajv.compile({
        ...parameter.schema,
        components: { schemas: bundle.components.schemas },
      });
      assert.equal(
        validateParameter(parameter.example),
        true,
        `${row.operationId}:${parameter.name}: ${JSON.stringify(validateParameter.errors)}`,
      );
    }
    const requestMedia = operation.requestBody?.content?.['application/json'];
    if (requestMedia !== undefined) {
      const validateRequest = await compileResolvedSchema(
        bundle,
        requestMedia.schema,
      );
      const requestExample = requestMedia.examples?.nominal?.value;
      assert.notEqual(requestExample, undefined, row.operationId);
      assert.equal(
        validateRequest(requestExample),
        true,
        `${row.operationId}: ${JSON.stringify(validateRequest.errors)}`,
      );
    }
    for (const [status, rawResponse] of Object.entries(operation.responses)) {
      const response = resolveLocalComponent(bundle, rawResponse, 'responses');
      const mediaType =
        Number(status) < 400 ? 'application/json' : 'application/problem+json';
      const media = response.content?.[mediaType];
      if (media === undefined) continue;
      const validateResponse = await compileResolvedSchema(
        bundle,
        media.schema,
      );
      const examples = Object.values(media.examples ?? {});
      assert.ok(examples.length > 0, `${row.operationId}:${status}`);
      for (const example of examples) {
        assert.equal(
          validateResponse(example.value),
          true,
          `${row.operationId}:${status}: ${JSON.stringify(validateResponse.errors)}`,
        );
        if (Number(status) >= 400) {
          const rule = HTTP_PROBLEM_EXAMPLE_RULES[example.value.code];
          assert.ok(rule, `${row.operationId}:${example.value.code}`);
          assert.ok(
            rule.statuses.includes(Number(status)),
            `${row.operationId}:${example.value.code}:${status}`,
          );
          assert.equal(
            example.value.retryable,
            rule.retryable,
            `${row.operationId}:${example.value.code}:retryable`,
          );
        }
      }
    }
  }
});

test('success categories enforce statuses and required response headers', async () => {
  const { bundle, catalog } = await readProjections();
  const expectedStatus = /** @type {Record<string, string>} */ ({
    query: '200',
    protocol: '200',
    create: '201',
    update: '200',
    delete: '204',
    async: '202',
    'receipt-exchange': '200',
    'oauth-callback': '303',
    'oauth-redirect': '302',
    'oauth-registration': '201',
    'provider-callback': '202',
    'billing-callback': '200',
  });
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    const category = String(operation['x-gala-success-category']);
    const status = expectedStatus[category];
    assert.ok(status, row.operationId);
    const response = operation.responses[status];
    assert.ok(response, row.operationId);
    assert.deepEqual(response.headers['X-Correlation-Id'], {
      $ref: '#/components/headers/XCorrelationId',
    });
    // SCHEMA-3.29.0: the preview-context read revalidates under `private, no-cache`.
    assert.deepEqual(response.headers['Cache-Control'], {
      $ref: [PREVIEW_CONTEXT_OPERATION, HOSTING_CHECK_OPERATION].includes(
        row.operationId,
      )
        ? '#/components/headers/CacheControlPrivateNoCache'
        : // SCHEMA-3.44.0: the public sharing document is cacheable.
          row.operationId === 'getPublicSharing'
          ? '#/components/headers/CacheControlPublicMaxAge300'
          : '#/components/headers/CacheControlNoStore',
    });
    assert.equal(
      response.headers.Location !== undefined,
      ['create', 'oauth-callback', 'oauth-redirect'].includes(category) ||
        // SCHEMA-3.86.0: the site key's publish names where to read it.
        row.operationId === 'postSitePublishes',
    );
    // SCHEMA-3.28.0: the overview read is a query that carries an ETag (it honours
    // If-None-Match with 304); every other ETag-bearing operation is an update.
    assert.equal(
      response.headers.ETag !== undefined,
      category === 'update' ||
        [
          'getOrganizationsByOrganizationIdPublicationsByPublicationIdOverview',
          PREVIEW_CONTEXT_OPERATION,
          HOSTING_CHECK_OPERATION,
        ].includes(row.operationId),
    );
  }
});

test('pagination, path parameters, replay headers and preconditions are explicit', async () => {
  const { bundle, catalog } = await readProjections();
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    const parameters = /** @type {JsonObject[]} */ (operation.parameters);
    for (const name of [...row.path.matchAll(/\{([^}]+)\}/gu)].map(
      (match) => match[1],
    )) {
      const parameter = parameters.find(
        (candidate) => candidate.in === 'path' && candidate.name === name,
      );
      assert.equal(parameter?.required, true, `${row.operationId}:${name}`);
    }
    assert.equal(
      parameters.some(
        (parameter) =>
          parameter.$ref === '#/components/parameters/IdempotencyKey',
      ),
      operation['x-gala-replay-identity'] === 'idempotency-key',
    );
    // An `If-Match` precondition belongs to exactly the operations whose
    // declared concurrency is a resource version the caller states: the
    // `if-match-*` classes, and `review-version`, which SCHEMA-2.8.0 gave the
    // header it had always implied by mapping STALE_AGGREGATE_VERSION.
    const statesAVersion =
      operation['x-gala-concurrency'].startsWith('if-match') ||
      (operation['x-gala-concurrency'] === 'review-version' &&
        operation['x-gala-success-category'] !== 'query');
    assert.equal(
      parameters.some(
        (parameter) => parameter.$ref === '#/components/parameters/IfMatch',
      ),
      statesAVersion,
      `${row.operationId}: If-Match presence`,
    );
  }
  assert.deepEqual(bundle.components.parameters.Limit.schema, {
    default: 25,
    maximum: 100,
    minimum: 1,
    type: 'integer',
  });
});

test('every collection rejects a cursor that contradicts hasMore', async () => {
  const { bundle } = await readProjections();
  const collections = Object.entries(bundle.components.schemas).filter(
    ([, schema]) =>
      schema.properties?.hasMore !== undefined &&
      schema.properties?.nextCursor !== undefined,
  );
  // SCHEMA-3.7.0 adds keyset collections for platform users, abuse cases and
  // webhook events; SCHEMA-3.30.0 adds the platform assistance requests;
  // SCHEMA-3.34.0 adds the Interview list; SCHEMA-3.43.0 the saved Today
  // posts.
  // SCHEMA-3.48.0 adds the operator interview list (29); 3.49.0 removes the two Prism lists (27).
  // SCHEMA-3.54.0 adds the unlinked paid subscriptions list (28).
  // SCHEMA-3.70.0 adds the operator held sites list (29).
  // SCHEMA-3.74.0 adds the content checks list (30).
  assert.equal(collections.length, 30);
  for (const [name, schema] of collections) {
    assert.deepEqual(
      [...schema.properties.nextCursor.type].sort(),
      ['null', 'string'],
      name,
    );
    const validate = compileIsolatedSchema({
      additionalProperties: false,
      allOf: schema.allOf,
      properties: {
        hasMore: { type: 'boolean' },
        items: { type: 'array' },
        nextCursor: schema.properties.nextCursor,
      },
      required: ['items', 'hasMore'],
      type: 'object',
    });
    assert.equal(validate({ hasMore: true, items: [] }), false, name);
    assert.equal(
      validate({ hasMore: true, items: [], nextCursor: 'next' }),
      true,
      name,
    );
    assert.equal(
      validate({ hasMore: false, items: [], nextCursor: 'next' }),
      false,
      name,
    );
    assert.equal(validate({ hasMore: false, items: [] }), true, name);
    // SCHEMA-2.6.0 (INFRA-E2E-2 follow-up): the API emits an explicit null on
    // the last page. Null and absent are both admitted there, and neither is
    // admitted while hasMore is true, so a strict validator and the running
    // API finally agree.
    assert.equal(
      validate({ hasMore: false, items: [], nextCursor: null }),
      true,
      name,
    );
    assert.equal(
      validate({ hasMore: true, items: [], nextCursor: null }),
      false,
      name,
    );
    // The length bounds constrain the string branch only.
    assert.equal(
      validate({ hasMore: true, items: [], nextCursor: '' }),
      false,
      name,
    );
  }
});

test('keyset list reads answer a bad cursor or limit with 400, never 422', async () => {
  const { bundle, catalog } = await readProjections();
  const keysetReads = catalog.operations.filter((row) => {
    const operation = operationAt(bundle, row.method, row.path);
    return /** @type {JsonObject[]} */ (operation.parameters)
      .map((parameter) =>
        resolveLocalComponent(bundle, parameter, 'parameters'),
      )
      .some(
        (parameter) => parameter.in === 'query' && parameter.name === 'cursor',
      );
  });
  assert.ok(
    keysetReads.length >= 15,
    'the keyset reads that predate reader interactions are still all present',
  );
  for (const row of keysetReads) {
    const operation = operationAt(bundle, row.method, row.path);
    const response = resolveLocalComponent(
      bundle,
      operation.responses['400'],
      'responses',
    );
    assert.deepEqual(
      response['x-gala-problem-codes'],
      ['VALIDATION_FAILED'],
      row.operationId,
    );
    assert.equal(
      operation.responses['422'],
      undefined,
      `${row.operationId} must not offer a second status for query validation`,
    );
  }
  // The two reads added in 2.5.0 and the publications list that predates them
  // are covered by exactly the same rule.
  for (const operationId of [
    'getGithubInstallations',
    'getGithubInstallationsByInstallationIdRepositories',
    'getOrganizationsByOrganizationIdPublications',
  ]) {
    assert.ok(
      keysetReads.some((row) => row.operationId === operationId),
      operationId,
    );
  }
});

test('component lifecycle states, PATCH bodies and required arrays are closed', async () => {
  const { bundle } = await readProjections();
  const duplicateRequired = /** @type {string[]} */ ([]);
  const broadStates = /** @type {string[]} */ ([]);
  /**
   * @param {unknown} value schema node
   * @param {string} pointer diagnostic pointer
   * @returns {void}
   */
  function inspect(value, pointer) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => inspect(item, `${pointer}/${index}`));
      return;
    }
    if (value === null || typeof value !== 'object') return;
    const schema = /** @type {JsonObject} */ (value);
    if (
      Array.isArray(schema.required) &&
      new Set(schema.required).size !== schema.required.length
    ) {
      duplicateRequired.push(pointer);
    }
    const state = schema.properties?.state;
    if (
      state !== undefined &&
      state.$ref === undefined &&
      state.enum === undefined &&
      schemaConstant(state) === undefined
    ) {
      broadStates.push(`${pointer}/properties/state`);
    }
    for (const [key, item] of Object.entries(schema)) {
      inspect(item, `${pointer}/${key}`);
    }
  }
  inspect(bundle.components.schemas, '#/components/schemas');
  assert.deepEqual(duplicateRequired, []);
  assert.deepEqual(broadStates, []);

  for (const [name, schema] of Object.entries(bundle.components.schemas)) {
    if (
      !name.startsWith('Patch') ||
      !name.endsWith('Request') ||
      schema.required?.length !== 0
    ) {
      continue;
    }
    assert.equal(compileIsolatedSchema(schema)({}), false, name);
  }
});

test('path and query validation always maps to 400 VALIDATION_FAILED', async () => {
  const { bundle, catalog } = await readProjections();
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    const parameters = /** @type {JsonObject[]} */ (operation.parameters).map(
      (parameter) => resolveLocalComponent(bundle, parameter, 'parameters'),
    );
    if (
      !parameters.some(
        (parameter) => parameter.in === 'path' || parameter.in === 'query',
      )
    ) {
      continue;
    }
    const response = resolveLocalComponent(
      bundle,
      operation.responses['400'],
      'responses',
    );
    assert.ok(
      response['x-gala-problem-codes'].includes('VALIDATION_FAILED'),
      row.operationId,
    );
  }
});

test('capability annotations are closed and only the nine documented conjunctions exist', async () => {
  const { bundle, catalog } = await readProjections();
  const conditionalRows = catalog.operations.filter(
    ({ conditionalCapabilityKeys }) => conditionalCapabilityKeys.length > 0,
  );
  assert.deepEqual(
    conditionalRows.map(({ path: route, conditionalCapabilityKeys }) => ({
      path: route,
      conditionalCapabilityKeys,
    })),
    [
      {
        path: '/v2/organizations/{organizationId}',
        conditionalCapabilityKeys: ['organization.lifecycle.manage'],
      },
      {
        path: '/v2/organizations/{organizationId}/publications/{publicationId}/changes:publish',
        conditionalCapabilityKeys: ['publication.schedule'],
      },
      {
        path: '/v2/organizations/{organizationId}/publications/{publicationId}/configuration-changes:plan',
        conditionalCapabilityKeys: [
          'publication.modules.manage',
          'publication.policy.manage',
        ],
      },
      {
        path: '/v2/organizations/{organizationId}/publications/{publicationId}/publishes',
        conditionalCapabilityKeys: ['publication.schedule'],
      },
      {
        path: '/v2/organizations/{organizationId}/publications/{publicationId}/repository-bindings/current',
        conditionalCapabilityKeys: ['publication.view'],
      },
      // SCHEMA-2.9.0: the reviews list and single read are admitted by
      // `publication.view` (LOCAL-45/50 pattern, API-CONSUME-2.8 carry-over).
      {
        path: '/v2/organizations/{organizationId}/publications/{publicationId}/reviews',
        conditionalCapabilityKeys: ['publication.view'],
      },
      {
        path: '/v2/organizations/{organizationId}/publications/{publicationId}/reviews/{reviewId}',
        conditionalCapabilityKeys: ['publication.view'],
      },
      {
        path: '/v2/organizations/{organizationId}/publications/{publicationId}/reviews/events',
        conditionalCapabilityKeys: ['publication.view'],
      },
      // SCHEMA-3.77.0: a site key saving with `publish` also needs publish.
      {
        path: '/v2/site/posts',
        conditionalCapabilityKeys: ['publication.publish'],
      },
    ],
  );
  for (const row of catalog.operations) {
    const dedicatedAuthority =
      row.path.startsWith('/v2/self/') ||
      row.path.startsWith('/v2/public/') ||
      row.path.startsWith('/v2/reader/') ||
      row.path.startsWith('/v2/oauth/') ||
      row.path.startsWith('/v2/session') ||
      row.path.startsWith('/v2/authentication/') ||
      row.path.startsWith('/v2/callbacks/') ||
      row.path.startsWith('/v2/workloads/') ||
      row.path.startsWith('/v2/membership-invitations/') ||
      // The GitHub reads are authorized by the signed-in principal's own
      // provider token, not by an organization capability, so each one is
      // named here individually. A prefix would silently admit a future
      // `/v2/github/...` operation that must carry a capability key.
      GITHUB_PRINCIPAL_AUTHORITY_PATHS.has(row.path) ||
      row.path === '/internal/health';
    assert.equal(
      row.capabilityKey === null,
      dedicatedAuthority,
      row.operationId,
    );
    const operation = operationAt(bundle, row.method, row.path);
    const dynamicCancellation =
      row.path ===
      '/v2/organizations/{organizationId}/operations/{operationId}:cancel';
    assert.equal(
      operation['x-gala-capability-resolution'],
      dynamicCancellation
        ? 'target-operation-current-capability-and-scope'
        : undefined,
      row.operationId,
    );
    if (row.capabilityKey !== null) {
      assert.equal(typeof operation['x-gala-capability-key'], 'string');
    }
  }
});

test('SCHEMA-2.7.1 conditional capability keys use the closed condition vocabulary and name real capability keys', async () => {
  const { bundle, catalog } = await readProjections();
  const primaryCapabilityKeys = new Set(
    catalog.operations
      .map(({ capabilityKey }) => capabilityKey)
      .filter((capabilityKey) => capabilityKey !== null),
  );
  // `organization.lifecycle.manage` (LOCAL-44) is the one reviewed forward
  // reference: this patch names it as a conditional admission for
  // `patchOrganizationsByOrganizationId` ahead of the companion `v2/api`
  // catalog change that grants it as a primary capability. Every other
  // conditional key here must already be a real, bound primary capability key
  // somewhere in this same catalog -- this set never grows without that
  // companion change landing first.
  const pendingForwardReferences = new Set(['organization.lifecycle.manage']);
  let sawEntry = false;
  for (const row of catalog.operations) {
    const operation = operationAt(bundle, row.method, row.path);
    const entries =
      /** @type {Array<{capabilityKey: string, condition: string}>} */ (
        operation['x-gala-conditional-capability-keys'] ?? []
      );
    for (const { capabilityKey, condition } of entries) {
      sawEntry = true;
      assert.ok(
        CONDITIONAL_CAPABILITY_KEY_CONDITIONS.includes(condition),
        `${row.operationId}: ${condition} is not in the closed condition vocabulary`,
      );
      assert.ok(
        CAPABILITY_KEY_PATTERN.test(capabilityKey),
        `${row.operationId}: ${capabilityKey} is not a mechanically valid capability key`,
      );
      assert.ok(
        primaryCapabilityKeys.has(capabilityKey) ||
          pendingForwardReferences.has(capabilityKey),
        `${row.operationId}: ${capabilityKey} is bound as neither a primary capability key nor a reviewed forward reference`,
      );
    }
  }
  assert.ok(
    sawEntry,
    'no operation declared x-gala-conditional-capability-keys',
  );
  assert.deepEqual(
    [...CONDITIONAL_CAPABILITY_KEY_CONDITIONS],
    ['field:desiredState', 'read-only'],
  );
});

test('DEC-097 receipt exchange is the closed synchronous union with exact new failures', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(
    bundle,
    'POST',
    '/v2/workloads/github/receipt-exchanges',
  );
  assert.ok(operation.responses['200']);
  assert.equal(operation.responses['200'].headers.Location, undefined);
  const requestReference =
    operation.requestBody.content['application/json'].schema.$ref;
  const request = /** @type {JsonObject} */ (
    bundle.components.schemas[requestReference.split('/').at(-1)]
  );
  assert.equal(request.oneOf.length, 2);
  const requestMembers = /** @type {JsonObject[]} */ (request.oneOf).map(
    (branch) => resolveLocalComponent(bundle, branch, 'schemas'),
  );
  const deploymentBranch = requestMembers.find(
    (branch) =>
      schemaConstant(branch.properties.purpose) === 'deployment-intent',
  );
  assert.ok(deploymentBranch);
  assert.equal(deploymentBranch.additionalProperties, false);
  // LOCAL-57: both members stay on the request but are optional, and each is
  // still confined to the adapter it belongs to.
  const validateDestinationFields = compileIsolatedSchema({
    allOf: deploymentBranch.allOf,
  });
  assert.ok(!deploymentBranch.required.includes('pagesBuildVersion'));
  assert.ok(!deploymentBranch.required.includes('spacesStagePrefix'));
  assert.equal(
    validateDestinationFields({ adapter: { adapterId: 'github-pages' } }),
    true,
  );
  assert.equal(
    validateDestinationFields({
      adapter: { adapterId: 'github-pages' },
      pagesBuildVersion: '0'.repeat(40),
    }),
    true,
  );
  assert.equal(
    validateDestinationFields({
      adapter: { adapterId: 'github-pages' },
      spacesStagePrefix: 'staging/',
    }),
    false,
  );
  assert.equal(
    validateDestinationFields({
      adapter: { adapterId: 'local-directory' },
      spacesStagePrefix: 'staging/',
    }),
    false,
  );
  const submissionArms = /** @type {JsonObject[]} */ (
    deploymentBranch.properties.verificationSubmission.oneOf
  ).map((branch) => resolveLocalComponent(bundle, branch, 'schemas'));
  assert.deepEqual(
    submissionArms.map((branch) => schemaConstant(branch.properties.state)),
    ['fit', 'unfit'],
  );
  assert.deepEqual(
    /** @type {JsonObject} */ (submissionArms[0]).properties.verificationEntries
      .maxItems,
    900,
  );
  const responseReference =
    operation.responses['200'].content['application/json'].schema.$ref;
  const response = /** @type {JsonObject} */ (
    bundle.components.schemas[responseReference.split('/').at(-1)]
  );
  assert.equal(response.oneOf.length, 3);
  const responseMembers = /** @type {JsonObject[]} */ (response.oneOf)
    .map((branch) => resolveLocalComponent(bundle, branch, 'schemas'))
    .flatMap((branch) =>
      branch.oneOf === undefined
        ? [branch]
        : /** @type {JsonObject[]} */ (branch.oneOf).map((nested) =>
            resolveLocalComponent(bundle, nested, 'schemas'),
          ),
    );
  assert.equal(responseMembers.length, 3);
  const capability = responseMembers.find(
    (branch) =>
      schemaConstant(branch.properties.state ?? {}) === 'capability-issued',
  );
  assert.ok(capability);
  assert.equal(capability.properties.capabilityGeneration.maximum, 20);
  assert.equal(capability.properties.reportingCapability.minLength, 43);
  assert.deepEqual(operation['x-gala-reachable-problems'], [
    'CAPABILITY_EXPIRED',
    'CAPABILITY_UNAVAILABLE',
    'DEPENDENCY_UNAVAILABLE',
    'DESTINATION_MUTATION_IN_PROGRESS',
    'INVALID_SOURCE_STATE',
    'PAGE_LOSS_GUARD',
    'RATE_LIMITED',
    'REQUEST_FIELD_UNKNOWN',
    'VALIDATION_FAILED',
    'VERIFICATION_EVIDENCE_LIMIT_EXCEEDED',
    'WORKLOAD_BINDING_INVALID',
    'WORKLOAD_REPLAYED',
  ]);
});

test('DEC-097 operation lookup exposes the three exact bounded representations', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(
    bundle,
    'GET',
    '/v2/organizations/{organizationId}/operations/{operationId}',
  );
  const response =
    bundle.components.schemas
      .GetOrganizationsByOrganizationIdOperationsByOperationIdResponse;
  assert.deepEqual(
    /** @type {JsonObject[]} */ (response.oneOf).map((branch) => branch.$ref),
    [
      '#/components/schemas/ManagedDeploymentOperationResponse',
      '#/components/schemas/ManagedReceiptEvidenceEntryResponse',
      '#/components/schemas/ActivationDetectionEvidenceResponse',
    ],
  );
  assert.deepEqual(
    /** @type {JsonObject[]} */ (operation.parameters)
      .filter((parameter) => parameter.in === 'query')
      .map((parameter) => parameter.name),
    [
      'managedSnapshotAfterSequence',
      'managedSnapshotLimit',
      'managedEvidenceReceiptId',
      'managedEvidenceEntryNumber',
      'activationDetectionAttemptNumber',
    ],
  );
  assert.deepEqual(operation['x-gala-query-constraints'], {
    coRequired: [['managedEvidenceReceiptId', 'managedEvidenceEntryNumber']],
    mutuallyExclusive: [
      ['managedEvidenceReceiptId', 'managedEvidenceEntryNumber'],
      ['managedSnapshotAfterSequence', 'managedSnapshotLimit'],
      ['activationDetectionAttemptNumber'],
    ],
  });
  assert.equal(
    bundle.components.schemas.ManagedDeploymentOperationResponse.properties
      .managedReceiptSnapshots.maxItems,
    100,
  );
  assert.equal(
    bundle.components.schemas.ManagedReceiptEvidenceEntryResponse.properties
      .managedReceiptEvidenceEntry.additionalProperties,
    false,
  );
  assert.deepEqual(
    bundle.components.schemas.ActivationDetectionEvidenceResponse.required,
    [
      'organizationId',
      'operationId',
      'activationDetectionPlanDigest',
      'activationDetectionObservation',
    ],
  );
});

test('DEC-097 transport fields reuse exact canonical scalar contracts', async () => {
  const { bundle } = await readProjections();
  const [receiptSchema, intentSchema] = await Promise.all([
    readFile('schemas/deployment-receipt.schema.json', 'utf8').then(JSON.parse),
    readFile('schemas/deployment-intent.schema.json', 'utf8').then(JSON.parse),
  ]);
  const receiptRequest =
    bundle.components.schemas.PostWorkloadsDeploymentReceiptsRequest;
  // LOCAL-56: the bundled instant is the root's contract with the `pattern`
  // lifted into the description, because a generated `OffsetDateTime` cannot
  // carry a `@Pattern` a validator can resolve. Everything else is identical,
  // and the root keeps the pattern.
  assert.ok(
    receiptSchema.$defs.rfc3339.pattern,
    'the root instant keeps its pattern',
  );
  const rootInstant = withoutBundleLiftedKeys(receiptSchema.$defs.rfc3339);
  for (const member of ['workflowStartedAt', 'workflowCompletedAt']) {
    const bundled = /** @type {JsonObject} */ (
      resolveLocalComponent(
        bundle,
        receiptRequest.properties[member],
        'schemas',
      )
    );
    assert.deepEqual(withoutBundleLiftedKeys(bundled), rootInstant, member);
    assert.match(
      String(bundled.description),
      /millisecond subset of RFC 3339/u,
      member,
    );
  }
  const exchange =
    bundle.components.schemas.PostWorkloadsGithubReceiptExchangesRequest;
  const exchangeBranches = /** @type {JsonObject[]} */ (exchange.oneOf).map(
    (branch) => resolveLocalComponent(bundle, branch, 'schemas'),
  );
  const deployment = exchangeBranches.find(
    (branch) =>
      schemaConstant(branch.properties.purpose) === 'deployment-intent',
  );
  assert.ok(deployment);
  assert.deepEqual(
    resolveLocalComponent(
      bundle,
      deployment.properties.frozenHandoffName,
      'schemas',
    ),
    intentSchema.$defs.plainLabel,
  );
  {
    const bundled = /** @type {JsonObject} */ (
      resolveLocalComponent(
        bundle,
        deployment.properties.effectiveArtifactExpiresAt,
        'schemas',
      )
    );
    assert.deepEqual(
      withoutBundleLiftedKeys(bundled),
      withoutBundleLiftedKeys(intentSchema.$defs.rfc3339),
    );
    assert.match(
      String(bundled.description),
      /millisecond subset of RFC 3339/u,
    );
  }
  const entry = bundle.components.schemas.VerificationPlanEntry;
  assert.deepEqual(
    resolveLocalComponent(bundle, entry.properties.path, 'schemas'),
    receiptSchema.$defs.repoRelativePath,
  );
  assert.deepEqual(
    resolveLocalComponent(bundle, entry.properties.publicRoute, 'schemas'),
    receiptSchema.$defs.canonicalRoute,
  );
  assert.equal(
    entry.properties.expectedContentType.pattern,
    '^[a-z0-9][a-z0-9!#$&^_.+-]{0,62}/[a-z0-9][a-z0-9!#$&^_.+-]{0,62}(?:; charset=utf-8)?$',
  );

  assert.doesNotThrow(() => validateRfc3339('2026-09-06T00:00:00.000Z'));
  assert.throws(() => validateRfc3339('2026-09-06T00:00:00Z'));
  assert.throws(() => validateRfc3339('2026-09-06T00:00:00.000+00:00'));
  assert.equal(
    validateGalaFormat('gala-repository-relative-path', '../secret'),
    false,
  );
  assert.equal(
    validateGalaFormat(
      'gala-repository-relative-path',
      'content/%2e%2e/secret',
    ),
    false,
  );
  assert.equal(validateGalaFormat('gala-canonical-route', '/a/../b'), false);
  assert.equal(validateGalaFormat('gala-canonical-route', '/a//b'), false);
  assert.equal(
    validateVerificationContentType('text/html; charset=utf-8'),
    'text/html; charset=utf-8',
  );
  assert.throws(
    () => validateVerificationContentType('Text/HTML'),
    /VERIFICATION_CONTENT_TYPE_INVALID/u,
  );
  assert.throws(
    () => validateVerificationContentType('text/html; charset=UTF-8'),
    /VERIFICATION_CONTENT_TYPE_INVALID/u,
  );
});

test('publication retirement is an acknowledged asynchronous consequence command', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(
    bundle,
    'DELETE',
    '/v2/organizations/{organizationId}/publications/{publicationId}',
  );
  assert.ok(operation.responses['202']);
  assert.equal(operation.responses['204'], undefined);
  assert.equal(operation['x-gala-success-category'], 'async');
  assert.equal(operation['x-gala-capability-key'], 'publication.retire');
  assert.equal(
    operation['x-gala-concurrency'],
    'if-match-and-consequence-digest',
  );
  assert.deepEqual(
    /** @type {JsonObject[]} */ (operation.parameters)
      .filter((parameter) => parameter.$ref)
      .map((parameter) => parameter.$ref),
    [
      '#/components/parameters/XCorrelationId',
      '#/components/parameters/IdempotencyKey',
      '#/components/parameters/IfMatch',
      '#/components/parameters/XCsrfToken',
    ],
  );
  const request =
    bundle.components.schemas
      .DeleteOrganizationsByOrganizationIdPublicationsByPublicationIdRequest;
  assert.deepEqual(request.required, [
    'consequencePreviewId',
    'consequenceDigest',
    'exportWindowAcknowledged',
    'irreversibleFenceAcknowledged',
  ]);
  assert.equal(
    schemaConstant(request.properties.exportWindowAcknowledged),
    true,
  );
  assert.equal(
    schemaConstant(request.properties.irreversibleFenceAcknowledged),
    true,
  );
});

test('kernel submission schemas reject server-owned fields and invalid evidence tuples', async () => {
  const { bundle } = await readProjections();
  const attemptSchema = bundle.components.schemas.KernelAttemptSubmission;
  const observationSchema =
    bundle.components.schemas.KernelObservationSubmission;
  assert.deepEqual(Object.keys(attemptSchema.properties).sort(), [
    'causationId',
    'completedAt',
    'destinationChanged',
    'evidenceDigest',
    'failureCode',
    'inputDigest',
    'kernelSequence',
    'outcome',
    'resultDigest',
    'retryable',
    'stage',
    'stageAttemptId',
    'startedAt',
  ]);
  assert.deepEqual(Object.keys(observationSchema.properties).sort(), [
    'destinationChanged',
    'evidenceDigest',
    'generationId',
    'kernelSequence',
    'observationClass',
    'observationId',
    'observedArtifactDigest',
    'observedAt',
    'outcome',
    'providerObjectIdDigest',
    'providerVersion',
    'stageAttemptId',
  ]);
  assert.deepEqual(
    Object.keys(bundle.components.schemas.KernelJournal.properties).sort(),
    ['attempts', 'observations'],
  );

  const attempt = {
    stageAttemptId: '018f0000-0000-7000-8000-000000000001',
    causationId: '018f0000-0000-7000-8000-000000000002',
    stage: 'staging',
    kernelSequence: 1,
    outcome: 'skipped',
    destinationChanged: 'no',
    inputDigest: `sha256:${'0'.repeat(64)}`,
    resultDigest: `sha256:${'1'.repeat(64)}`,
    retryable: false,
    evidenceDigest: `sha256:${'2'.repeat(64)}`,
  };
  const validateAttempt = compileIsolatedSchema(attemptSchema);
  assert.equal(
    validateAttempt(attempt),
    true,
    JSON.stringify(validateAttempt.errors),
  );
  assert.equal(
    validateAttempt({ ...attempt, attemptId: 'server-owned' }),
    false,
  );
  assert.equal(validateAttempt({ ...attempt, outcome: 'running' }), false);
  assert.equal(
    validateAttempt({ ...attempt, destinationChanged: 'yes' }),
    false,
  );

  const observation = {
    observationId: '018f0000-0000-7000-8000-000000000003',
    stageAttemptId: '018f0000-0000-7000-8000-000000000001',
    kernelSequence: 1,
    observationClass: 'request-not-started',
    outcome: 'rejected',
    destinationChanged: 'no',
    observedAt: '2026-09-14T00:00:00.000Z',
    evidenceDigest: `sha256:${'3'.repeat(64)}`,
  };
  const validateObservation = compileIsolatedSchema(observationSchema);
  assert.equal(
    validateObservation(observation),
    true,
    JSON.stringify(validateObservation.errors),
  );
  assert.equal(
    validateObservation({ ...observation, operationId: 'server-owned' }),
    false,
  );
  assert.equal(
    validateObservation({
      ...observation,
      providerVersion: 'not-allowed-for-this-class',
    }),
    false,
  );
});

test('preliminary route observations reject impossible status and digest combinations', async () => {
  const { bundle } = await readProjections();
  const validate = compileIsolatedSchema(
    bundle.components.schemas.ObservedRoute,
  );
  const base = { expectedDigest: '0'.repeat(64), route: '/index.html' };
  assert.equal(validate(base), true);
  assert.equal(validate({ ...base, observedStatus: 404 }), true);
  assert.equal(
    validate({
      ...base,
      observedDigest: '1'.repeat(64),
      observedStatus: 200,
    }),
    true,
  );
  assert.equal(
    validate({
      ...base,
      observedDigest: '1'.repeat(64),
      observedStatus: 404,
    }),
    false,
  );
});

test('DEC-097 deployment receipt is bounded and maps both new failures', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(
    bundle,
    'POST',
    '/v2/workloads/deployment-receipts',
  );
  assert.ok(operation.responses['202']);
  const requestReference =
    operation.requestBody.content['application/json'].schema.$ref;
  const request = /** @type {JsonObject} */ (
    bundle.components.schemas[requestReference.split('/').at(-1)]
  );
  assert.equal(request.additionalProperties, false);
  assert.equal(request.properties.runAttempt.maximum, 51);
  assert.equal(request.properties.observedRoutes.minItems, 0);
  assert.equal(request.properties.observedRoutes.maxItems, 16);
  assert.equal(
    request.properties.kernelJournal.$ref,
    '#/components/schemas/KernelJournal',
  );
  assert.deepEqual(
    bundle.components.schemas.PostWorkloadsDeploymentReceiptsResponse.allOf[1]
      .required,
    [
      'activationDetectionPlanDigest',
      'activationDetectionObservationCount',
      'managedReceiptSnapshotCount',
      'managedReceiptSnapshots',
    ],
  );
  assert.ok(
    operation.responses['401']['x-gala-problem-codes'].includes(
      'REPORTING_CAPABILITY_INVALID',
    ),
  );
  assert.ok(
    operation.responses['500']['x-gala-problem-codes'].includes(
      'RESPONSE_REPRESENTATION_LIMIT_EXCEEDED',
    ),
  );

  const base = {
    operationId: '018f0000-0000-7000-8000-000000000001',
    commandId: '018f0000-0000-7000-8000-000000000002',
    phase: 'accepted',
    resourceVersion: 0,
    statusUrl: '/v2/organizations/example/operations/example',
    attempts: [],
    blockers: [],
    recoveryActions: [],
    managedReceiptSnapshotCount: 0,
    managedReceiptSnapshots: [],
  };
  const validateStandard = await compileResolvedSchema(
    bundle,
    bundle.components.schemas.ManagedDeploymentOperationResponse,
  );
  assert.equal(
    validateStandard(base),
    true,
    JSON.stringify(validateStandard.errors),
  );
  assert.equal(
    validateStandard({
      ...base,
      nextManagedReceiptSnapshotSequence: 1,
    }),
    false,
  );
  assert.equal(
    validateStandard({
      ...base,
      managedReceiptSnapshotCount: 1,
    }),
    false,
  );

  const validateSubmission = await compileResolvedSchema(
    bundle,
    bundle.components.schemas.PostWorkloadsDeploymentReceiptsResponse,
  );
  const submission = {
    ...base,
    activationDetectionPlanDigest: `sha256:${'0'.repeat(64)}`,
    activationDetectionObservationCount: 0,
  };
  assert.equal(
    validateSubmission(submission),
    true,
    JSON.stringify(validateSubmission.errors),
  );
  const managedReceipt = JSON.parse(
    await readFile('examples/valid/deployment-receipt/canonical.json', 'utf8'),
  );
  assert.equal(validateSubmission({ ...submission, managedReceipt }), false);
});

test('bounded workload and webhook bodies declare 413 and 415 validation failures', async () => {
  const { bundle } = await readProjections();
  const operations = /** @type {Array<[string, string]>} */ ([
    ['POST', '/v2/workloads/github/receipt-exchanges'],
    ['POST', '/v2/workloads/deployment-receipts'],
    ['POST', '/v2/callbacks/github/app'],
  ]);
  for (const [method, route] of operations) {
    const operation = operationAt(bundle, method, route);
    for (const status of ['413', '415']) {
      const response = resolveLocalComponent(
        bundle,
        operation.responses[status],
        'responses',
      );
      assert.deepEqual(response['x-gala-problem-codes'], ['VALIDATION_FAILED']);
      assert.equal(
        response.content['application/problem+json'].schema.$ref,
        '#/components/schemas/Problem',
      );
    }
  }
});

test('GitHub OAuth callback exposes identity-provider reauthentication', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(bundle, 'GET', '/v2/callbacks/github/oauth');
  const response = resolveLocalComponent(
    bundle,
    operation.responses['401'],
    'responses',
  );

  assert.deepEqual(response['x-gala-problem-codes'], ['REAUTH_REQUIRED']);
  assert.ok(operation['x-gala-reachable-problems'].includes('REAUTH_REQUIRED'));
});

test('bundle and catalog digests bind exact deterministic bytes', async () => {
  const { bundleSource, catalog } = await readProjections();
  const generated = await createOpenApiArtifacts();
  assert.equal(generated.bundleSource, bundleSource);
  assert.equal(
    generated.catalogSource,
    await readFile('openapi/http-catalog.json', 'utf8'),
  );
  assert.equal(
    catalog.openApiDigest,
    `sha256:${createHash('sha256').update(bundleSource).digest('hex')}`,
  );
  const projection = /** @type {Record<string, unknown>} */ ({ ...catalog });
  delete projection.digest;
  assert.equal(
    catalog.digest,
    `sha256:${createHash('sha256')
      .update(canonicalizeJcsBytes(projection))
      .digest('hex')}`,
  );
});

test('reviewed OpenAPI Generator 7.25.0 option sets are serialized without CLI overrides', async () => {
  const [spring, typescript] = await Promise.all([
    readFile('openapi/generator/spring.json', 'utf8').then(JSON.parse),
    readFile('openapi/generator/typescript-fetch.json', 'utf8').then(
      JSON.parse,
    ),
  ]);
  assert.deepEqual(spring.additionalProperties, {
    library: 'spring-boot',
    interfaceOnly: true,
    useSpringBoot3: true,
    useTags: true,
    skipDefaultInterface: true,
    documentationProvider: 'none',
    useSwaggerUI: false,
    hideGenerationTimestamp: true,
    useBeanValidation: true,
    openApiNullable: true,
    dateLibrary: 'java8',
    disallowAdditionalPropertiesIfNotPresent: false,
    apiPackage: 'io.gala.api.generated',
    modelPackage: 'io.gala.api.generated.model',
    invokerPackage: 'io.gala.api.generated.invoker',
  });
  assert.deepEqual(typescript.additionalProperties, {
    supportsES6: true,
    useSingleRequestParameter: true,
    stringEnums: true,
    enumPropertyNaming: 'original',
    modelPropertyNaming: 'camelCase',
    paramNaming: 'camelCase',
    fileNaming: 'kebab-case',
    importFileExtension: '.js',
    withoutRuntimeChecks: false,
    validationAttributes: true,
    nullSafeAdditionalProps: true,
    disallowAdditionalPropertiesIfNotPresent: false,
  });
});

/**
 * Every response schema this release added an optional field to, paired with a
 * 2.4.2-era instance and that release's exact `required` list. The instances
 * are the bodies a 2.4.2 server produced: they were read from the 2.4.2 bundle
 * (the committed `nominal` examples) and completed to the 2.4.2 `required`
 * set for the two item schemas whose list examples were empty.
 */
const RELEASE_2_4_2_RESPONSES = Object.freeze([
  {
    schemaName: 'GetSessionResponse',
    required: [
      'principalId',
      'assurance',
      'authenticatedAt',
      'identityEpoch',
      'authorizationEpoch',
      'credentialEpoch',
      'organizations',
      'capabilities',
    ],
    instance: {
      assurance: 'SESSION',
      authenticatedAt: '2026-09-06T00:00:00.000Z',
      authorizationEpoch: 0,
      capabilities: [],
      credentialEpoch: 0,
      identityEpoch: 0,
      organizations: [],
      principalId: '018f0000-0000-7000-8000-000000000001',
    },
  },
  {
    schemaName: 'MembershipSummary',
    required: ['membershipId', 'version', 'state', 'principalId', 'roleId'],
    instance: {
      membershipId: '018f0000-0000-7000-8000-000000000001',
      principalId: '018f0000-0000-7000-8000-000000000002',
      roleId: '018f0000-0000-7000-8000-000000000003',
      state: 'ACTIVE',
      version: 0,
    },
  },
  {
    schemaName: 'GithubInstallationSummary',
    required: ['installationId', 'accountId', 'accountLogin'],
    instance: {
      accountId: '1',
      accountLogin: 'example',
      installationId: '1',
    },
  },
  {
    schemaName: 'GetOrganizationsByOrganizationIdResponse',
    required: ['organizationId', 'version', 'state', 'name', 'slug'],
    instance: {
      name: 'example',
      organizationId: '018f0000-0000-7000-8000-000000000001',
      slug: 'example',
      state: 'PROVISIONING',
      version: 0,
    },
  },
  {
    schemaName:
      'GetOrganizationsByOrganizationIdPublicationsByPublicationIdResponse',
    required: ['publicationId', 'version', 'state', 'name', 'slug'],
    instance: {
      name: 'example',
      publicationId: '018f0000-0000-7000-8000-000000000001',
      slug: 'example',
      state: 'PROVISIONING',
      version: 0,
    },
  },
  {
    schemaName:
      'GetOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryBindingsCurrentResponse',
    required: [
      'repositoryBindingId',
      'version',
      'state',
      'repositoryId',
      'installationId',
      'defaultBranch',
    ],
    instance: {
      defaultBranch: 'main',
      installationId: '1',
      repositoryBindingId: '018f0000-0000-7000-8000-000000000001',
      repositoryId: '1',
      state: 'PENDING',
      version: 0,
    },
  },
]);

test('a 2.5.0 validator still accepts a 2.4.2-era body for every read this release touched', async () => {
  const { bundle } = await readProjections();
  for (const { schemaName, required, instance } of RELEASE_2_4_2_RESPONSES) {
    const schema = bundle.components.schemas[schemaName];
    assert.ok(schema, schemaName);
    // Nothing added in 2.5.0 may become required, or a 2.4.2-era body stops
    // validating and the minor is a lie.
    assert.deepEqual(schema.required, required, schemaName);
    const validate = await compileResolvedSchema(bundle, schema);
    assert.equal(
      validate(instance),
      true,
      `${schemaName}: ${JSON.stringify(validate.errors)}`,
    );
  }
});

test('every field this release added to an existing response is optional and absent-tolerant', async () => {
  const { bundle } = await readProjections();
  const added = [
    { schemaName: 'GetSessionResponse', property: 'principal' },
    { schemaName: 'MembershipSummary', property: 'principal' },
    { schemaName: 'GithubInstallationSummary', property: 'observation' },
    {
      schemaName: 'GetOrganizationsByOrganizationIdResponse',
      property: 'callerCapabilities',
    },
    {
      schemaName:
        'GetOrganizationsByOrganizationIdPublicationsByPublicationIdResponse',
      property: 'callerCapabilities',
    },
    {
      schemaName:
        'GetOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryBindingsCurrentResponse',
      property: 'observedHead',
    },
    {
      schemaName:
        'GetOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryBindingsCurrentResponse',
      property: 'repositoryFullName',
    },
  ];
  for (const { schemaName, property } of added) {
    const schema = bundle.components.schemas[schemaName];
    assert.ok(schema, schemaName);
    assert.ok(schema.properties[property], `${schemaName}.${property}`);
    assert.ok(
      !schema.required.includes(property),
      `${schemaName}.${property} must stay optional`,
    );
  }
});

test('SCHEMA-2.6.0 declares the problems the API already answers', async () => {
  const { bundle } = await readProjections();
  const expected = [
    {
      method: 'get',
      path: '/v2/github/installations',
      status: '401',
      code: 'REAUTH_REQUIRED',
    },
    {
      method: 'get',
      path: '/v2/github/installations/{installationId}/repositories',
      status: '401',
      code: 'REAUTH_REQUIRED',
    },
    {
      method: 'get',
      path: '/v2/github/app',
      status: '503',
      code: 'CAPABILITY_UNAVAILABLE',
    },
  ];
  for (const { method, path: route, status, code } of expected) {
    const operation = operationAt(bundle, method, route);
    assert.ok(
      operation['x-gala-reachable-problems'].includes(code),
      `${method} ${route}: ${code} is not reachable`,
    );
    const response = resolveLocalComponent(
      bundle,
      operation.responses[status],
      'responses',
    );
    assert.ok(response, `${method} ${route}: ${status} is not declared`);
    assert.ok(
      response['x-gala-problem-codes'].includes(code),
      `${method} ${route}: ${status} does not carry ${code}`,
    );
    const example =
      response.content['application/problem+json'].examples[code].value;
    assert.equal(example.code, code);
    assert.equal(example.status, Number(status));
  }
});

test('PrincipalSummary admits an omitted and an explicitly null displayName', async () => {
  const { bundle } = await readProjections();
  const schema = bundle.components.schemas.PrincipalSummary;
  assert.deepEqual(schema.required, ['login']);
  assert.deepEqual([...schema.properties.displayName.type].sort(), [
    'null',
    'string',
  ]);
  const validate = await compileResolvedSchema(bundle, schema);
  // The generated Java serializer omits the member; the TypeScript client
  // writes an explicit null. Both are the same statement.
  assert.equal(validate({ login: 'octocat' }), true, 'omitted');
  assert.equal(
    validate({ login: 'octocat', displayName: null }),
    true,
    'explicit null',
  );
  assert.equal(
    validate({ login: 'octocat', displayName: 'The Octocat' }),
    true,
    'present',
  );
  assert.equal(validate({ displayName: null }), false, 'login stays required');
});

test('AuthenticatorSummary gains optional nullable createdAt and lastUsedAt', async () => {
  const { bundle } = await readProjections();
  const schema = bundle.components.schemas.AuthenticatorSummary;
  for (const property of ['createdAt', 'lastUsedAt']) {
    assert.ok(schema.properties[property], property);
    assert.equal(schema.properties[property].format, 'date-time');
    assert.deepEqual(
      [...schema.properties[property].type].sort(),
      ['null', 'string'],
      property,
    );
    assert.ok(!schema.required.includes(property), `${property} is optional`);
  }
  const validate = await compileResolvedSchema(bundle, schema);
  const base = {
    authenticatorId: '018f0000-0000-7000-8000-000000000001',
    version: 0,
    state: 'ACTIVE',
    kind: 'PASSKEY',
    label: 'Laptop',
  };
  assert.equal(validate(base), true, 'a 2.5.0-era body still validates');
  assert.equal(
    validate({ ...base, createdAt: null, lastUsedAt: null }),
    true,
    'null instants',
  );
  assert.equal(
    validate({
      ...base,
      createdAt: '2026-09-17T00:00:00.000Z',
      lastUsedAt: '2026-09-17T01:00:00.000Z',
    }),
    true,
    'present instants',
  );
  assert.equal(validate({ ...base, createdAt: 7 }), false, 'a non-string');
  // LOCAL-56: the bundle no longer carries the millisecond `pattern`, so what
  // is and is not an instant now rests entirely on `format: date-time` -- which
  // a validator with formats switched off (as here, and as OpenAPI Generator
  // emits by default) does not check at all. The canonical subset is still
  // enforced by this repository's own validators, which read the roots, and the
  // OpenAPI member states it in its description; the API must keep checking it.
  const root = JSON.parse(
    await readFile('schemas/problem.schema.json', 'utf8'),
  );
  assert.ok(root.$defs.rfc3339.pattern, 'the root still carries the pattern');
  const strict = new Ajv2020({ strict: false }).compile(root.$defs.rfc3339);
  assert.equal(strict('yesterday'), false);
  assert.equal(strict('2026-09-17T00:00:00Z'), false, 'second precision');
  assert.equal(strict('2026-09-17T00:00:00.000Z'), true);
});

test('the memberships read carries an optional publicationId filter', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(
    bundle,
    'get',
    '/v2/organizations/{organizationId}/memberships',
  );
  const parameters = /** @type {JsonObject[]} */ (operation.parameters).map(
    (parameter) => resolveLocalComponent(bundle, parameter, 'parameters'),
  );
  const filter = parameters.find(
    (parameter) =>
      parameter.in === 'query' && parameter.name === 'publicationId',
  );
  assert.ok(filter, 'publicationId filter is absent');
  assert.equal(filter.required, false);
  assert.equal(filter.schema.format, 'uuid');
  assert.match(operation.description, /publicationId/u);
  assert.match(operation.description, /AUTHORIZATION_DENIED/u);
  assert.ok(
    operation['x-gala-reachable-problems'].includes('AUTHORIZATION_DENIED'),
  );
  assert.equal(operation['x-gala-capability-key'], 'organization.members.view');
});

test('the membership-invitation list read is a keyset list defaulting to PENDING', async () => {
  const { bundle, catalog } = await readProjections();
  const route = '/v2/organizations/{organizationId}/membership-invitations';
  const operation = operationAt(bundle, 'get', route);
  assert.equal(
    operation.operationId,
    'getOrganizationsByOrganizationIdMembershipInvitations',
  );
  assert.equal(operation['x-gala-capability-key'], 'organization.members.view');
  assert.equal(operation['x-gala-success-category'], 'query');
  assert.equal(operation['x-gala-replay-identity'], 'safe-query');
  const parameters = /** @type {JsonObject[]} */ (operation.parameters).map(
    (parameter) => resolveLocalComponent(bundle, parameter, 'parameters'),
  );
  const names = parameters
    .filter((parameter) => parameter.in === 'query')
    .map((parameter) => parameter.name)
    .sort();
  assert.deepEqual(names, ['cursor', 'limit', 'state']);
  const state = parameters.find((parameter) => parameter.name === 'state');
  assert.ok(state, 'state filter is absent');
  assert.equal(state.required, false);
  assert.equal(state.schema.default, 'PENDING');
  assert.deepEqual(
    state.schema.enum,
    bundle.components.schemas.MembershipInvitationState.enum,
  );

  // The row carries exactly the single-invitation read's fields, so a list row
  // and a detail view can never disagree.
  const summary = bundle.components.schemas.MembershipInvitationSummary;
  const detail =
    bundle.components.schemas
      .GetOrganizationsByOrganizationIdMembershipInvitationsByInvitationIdResponse;
  assert.deepEqual(
    Object.keys(summary.properties).sort(),
    Object.keys(detail.properties).sort(),
  );
  assert.deepEqual([...summary.required].sort(), [...detail.required].sort());
  // SCHEMA-3.4.0: the row shows the inviter's own label so the inviter can
  // recognise it, but it stays an unverified note (LOCAL-34 G6): optional,
  // never required, and described as possession-based acceptance.
  assert.ok('recipient' in summary.properties);
  assert.ok(!summary.required.includes('recipient'));
  assert.match(
    String(summary.properties.recipient.description),
    /possession-based/u,
  );

  const response =
    bundle.components.schemas
      .GetOrganizationsByOrganizationIdMembershipInvitationsResponse;
  assert.equal(
    response.properties.items.items.$ref,
    '#/components/schemas/MembershipInvitationSummary',
  );
  assert.deepEqual([...response.properties.nextCursor.type].sort(), [
    'null',
    'string',
  ]);
  assert.ok(
    catalog.operations.some(
      (row) =>
        row.operationId ===
        'getOrganizationsByOrganizationIdMembershipInvitations',
    ),
  );
});

test('every statusUrl says it is an API path a client maps to its own route', async () => {
  const { bundle } = await readProjections();
  const descriptions = /** @type {string[]} */ ([]);
  /**
   * @param {unknown} value schema node
   * @returns {void}
   */
  function inspect(value) {
    if (Array.isArray(value)) {
      for (const item of value) inspect(item);
      return;
    }
    if (value === null || typeof value !== 'object') return;
    const schema = /** @type {JsonObject} */ (value);
    const statusUrl = schema.properties?.statusUrl;
    if (statusUrl !== undefined && typeof statusUrl.description === 'string') {
      descriptions.push(statusUrl.description);
    }
    for (const item of Object.values(schema)) inspect(item);
  }
  inspect(bundle.components.schemas);
  assert.ok(descriptions.length >= 4, 'statusUrl descriptions are missing');
  for (const description of descriptions) {
    assert.match(description, /API path under `\/v2\/\.\.\.`/u);
    assert.match(description, /routing table/u);
    assert.match(
      description,
      /\/organizations\/\{organizationId\}\/operations\/\{operationId\}/u,
    );
  }
});

test('workload unions carry explicit discriminator mappings a generated model can bind', async () => {
  const { bundle } = await readProjections();
  const operation = operationAt(
    bundle,
    'POST',
    '/v2/workloads/github/receipt-exchanges',
  );
  const unions = [
    {
      label: 'request',
      discriminant: 'purpose',
      media: operation.requestBody.content['application/json'],
    },
    {
      label: 'response',
      discriminant: 'kind',
      media: operation.responses['200'].content['application/json'],
    },
  ];
  for (const { label, discriminant, media } of unions) {
    const union = /** @type {JsonObject} */ (
      resolveLocalComponent(bundle, media.schema, 'schemas')
    );
    assert.equal(
      union.discriminator?.propertyName,
      discriminant,
      `${label} union discriminates on ${discriminant}`,
    );
    const mapping = /** @type {Record<string, string>} */ (
      union.discriminator.mapping
    );
    assert.ok(mapping, `${label} union declares an explicit mapping`);
    // Every member must be a bare $ref: OpenAPI Generator 7.25 can only emit a
    // named subtype for a member that has a component name.
    for (const member of /** @type {JsonObject[]} */ (union.oneOf)) {
      assert.deepEqual(
        Object.keys(member),
        ['$ref'],
        `${label} union members are bare component references`,
      );
    }
    assert.deepEqual(
      Object.values(mapping).slice().sort(),
      /** @type {JsonObject[]} */ (union.oneOf)
        .map((member) => member.$ref)
        .sort(),
      `${label} mapping covers exactly the union members`,
    );
    // Every arm is flat. An intermediate schema with a nested discriminator is
    // what the generator cannot resolve past, so neither union has one.
    for (const [wireValue, reference] of Object.entries(mapping)) {
      const mapped = /** @type {JsonObject} */ (
        resolveLocalComponent(bundle, { $ref: reference }, 'schemas')
      );
      assert.ok(mapped, `${label} mapping target ${reference} exists`);
      assert.equal(
        mapped.oneOf,
        undefined,
        `${reference} is a flat arm, not a nested union`,
      );
      assert.equal(
        schemaConstant(mapped.properties[discriminant]),
        wireValue,
        `${reference} pins ${discriminant} to ${wireValue}`,
      );
    }
    // A conforming example binds, and the union as a whole selects exactly one
    // member. The response discriminant is optional for forward compatibility,
    // so the example is only bound through the mapping when it carries one.
    const example = media.examples.nominal.value;
    const reference =
      example[discriminant] === undefined
        ? undefined
        : mapping[example[discriminant]];
    if (reference !== undefined) {
      const validateMapped = await compileResolvedSchema(bundle, {
        $ref: reference,
      });
      assert.ok(
        validateMapped(example),
        `${label} example binds to its mapped model: ${JSON.stringify(validateMapped.errors)}`,
      );
    }
    const matches = await Promise.all(
      /** @type {JsonObject[]} */ (union.oneOf).map(async (member) =>
        (await compileResolvedSchema(bundle, member))(example),
      ),
    );
    assert.equal(
      matches.filter(Boolean).length,
      1,
      `${label} example matches exactly one union member`,
    );
  }
  const requestUnion = /** @type {JsonObject} */ (
    resolveLocalComponent(
      bundle,
      operation.requestBody.content['application/json'].schema,
      'schemas',
    )
  );
  const responseUnion = /** @type {JsonObject} */ (
    resolveLocalComponent(
      bundle,
      operation.responses['200'].content['application/json'].schema,
      'schemas',
    )
  );
  // A 2.7.x-era body carries no `kind` and must still bind to exactly one arm.
  const submissionRecorded = {
    operationId: '019c0000-0000-7000-8000-000000000001',
    purpose: 'deployment-receipt',
    state: 'submission-recorded',
    statusUrl:
      '/v2/organizations/019c0000-0000-7000-8000-000000000001/operations/019c0000-0000-7000-8000-000000000002',
  };
  const validateReceiptArm = await compileResolvedSchema(bundle, {
    $ref: /** @type {Record<string, string>} */ (
      responseUnion.discriminator.mapping
    )['deployment-receipt-submission-recorded'],
  });
  assert.ok(
    validateReceiptArm(submissionRecorded),
    `submission-recorded binds: ${JSON.stringify(validateReceiptArm.errors)}`,
  );
  const responseMatches = await Promise.all(
    /** @type {JsonObject[]} */ (responseUnion.oneOf).map(async (member) =>
      (await compileResolvedSchema(bundle, member))(submissionRecorded),
    ),
  );
  assert.equal(
    responseMatches.filter(Boolean).length,
    1,
    'a 2.7.x body without `kind` still selects exactly one arm',
  );
  assert.equal(
    /** @type {Record<string, string>} */ (requestUnion.discriminator.mapping)[
      'deployment-intent'
    ],
    '#/components/schemas/ReceiptExchangeDeploymentIntentRequest',
  );
  // The nested verification-submission union is named and discriminated too.
  const intentRequest = /** @type {JsonObject} */ (
    resolveLocalComponent(
      bundle,
      { $ref: '#/components/schemas/ReceiptExchangeDeploymentIntentRequest' },
      'schemas',
    )
  );
  const submission = intentRequest.properties.verificationSubmission;
  assert.equal(submission.discriminator?.propertyName, 'state');
  assert.deepEqual(submission.discriminator.mapping, {
    fit: '#/components/schemas/VerificationSubmissionFit',
    unfit: '#/components/schemas/VerificationSubmissionUnfit',
  });
  for (const member of /** @type {JsonObject[]} */ (submission.oneOf)) {
    assert.deepEqual(Object.keys(member), ['$ref']);
  }
});

test('SCHEMA-3.66.0: a post plan suggestion may be a DRAFT with no source ref', async () => {
  const { bundle } = await readProjections();
  const source = /** @type {JsonObject} */ (
    bundle.components.schemas.PostPlanSuggestion.properties.source
  );
  assert.deepEqual(source.properties.kind.enum, ['FACT', 'ANSWER', 'DRAFT']);
  // `ref` stays defined but is optional, so a 3.65 body that sends it validates.
  assert.deepEqual(source.required, ['kind']);
  assert.equal(source.properties.ref.type, 'string');
});

test('SCHEMA-3.65.1: the publication newsletter is two named variants discriminated on mode', async () => {
  const { bundle } = await readProjections();
  const union = /** @type {JsonObject} */ (
    bundle.components.schemas.PortablePublicationNewsletter
  );
  assert.equal(union.discriminator?.propertyName, 'mode');
  assert.deepEqual(union.discriminator.mapping, {
    galascribe: '#/components/schemas/PortablePublicationNewsletterGalascribe',
    link: '#/components/schemas/PortablePublicationNewsletterLink',
  });
  // Every member is a bare component reference, so a client generator can name
  // each variant (an inline member becomes an unnamed `OneOf` class).
  for (const member of /** @type {JsonObject[]} */ (union.oneOf)) {
    assert.deepEqual(Object.keys(member), ['$ref']);
  }
  assert.deepEqual(
    Object.values(union.discriminator.mapping).sort(),
    /** @type {JsonObject[]} */ (union.oneOf)
      .map((member) => member.$ref)
      .sort(),
  );
  const link = bundle.components.schemas.PortablePublicationNewsletterLink;
  const galascribe =
    bundle.components.schemas.PortablePublicationNewsletterGalascribe;
  assert.equal(schemaConstant(link.properties.mode), 'link');
  assert.equal(schemaConstant(galascribe.properties.mode), 'galascribe');
  // `mode` stays optional in link mode: a file without it is still valid.
  assert.equal(link.required.includes('mode'), false);
  assert.equal(galascribe.required.includes('mode'), true);
  const linkBody = {
    url: 'https://news.example.com/',
    title: 'Subscribe',
    text: 'New posts by email.',
  };
  const galascribeBody = {
    mode: 'galascribe',
    title: 'Subscribe',
    text: 'New posts by email.',
    emailContent: 'card',
    replyToOwner: false,
  };
  const validateLink = await compileResolvedSchema(bundle, {
    $ref: union.discriminator.mapping.link,
  });
  const validateGalascribe = await compileResolvedSchema(bundle, {
    $ref: union.discriminator.mapping.galascribe,
  });
  /** @type {Array<[string, JsonObject, [boolean, boolean]]>} */
  const cases = [
    ['mode galascribe', galascribeBody, [false, true]],
    ['mode link', { ...linkBody, mode: 'link' }, [true, false]],
    ['no mode (means link)', linkBody, [true, false]],
  ];
  for (const [label, value, [asLink, asGalascribe]] of cases) {
    assert.equal(validateLink(value), asLink, `${label}: link variant`);
    assert.equal(
      validateGalascribe(value),
      asGalascribe,
      `${label}: galascribe variant`,
    );
  }
  assert.match(String(union.description), /absent/u);
});

test('repository-change summaries carry an optional closed GitHub pull-request projection', async () => {
  const { bundle } = await readProjections();
  const summary = bundle.components.schemas.RepositoryChangeSummary;
  assert.equal(
    summary.properties.pullRequest.$ref,
    '#/components/schemas/GithubPullRequestSummary',
  );
  assert.equal(summary.required.includes('pullRequest'), false);

  const validate = await compileResolvedSchema(bundle, summary);
  const value = {
    changeId: '018f0000-0000-7000-8000-000000000001',
    version: 0,
    state: 'COMMITTED',
    kind: 'CONFIGURATION',
    paths: ['gala/publication.json'],
    createdByPrincipalId: '018f0000-0000-7000-8000-000000000002',
    createdAt: '2026-09-29T00:00:00.000Z',
    pullRequest: {
      number: 42,
      url: 'https://github.com/rathnasgala2/example/pull/42',
      headRef: 'gala/candidate/018f0000-0000-7000-8000-000000000001',
      baseRef: 'main',
      headRevision: `sha1:${'a'.repeat(40)}`,
      state: 'OPEN',
      observedAt: '2026-09-29T00:00:01.000Z',
    },
  };
  assert.equal(validate(value), true, JSON.stringify(validate.errors));
  assert.equal(
    validate({
      ...value,
      pullRequest: { ...value.pullRequest, state: 'DRAFT' },
    }),
    false,
  );
  assert.equal(
    validate({
      ...value,
      pullRequest: {
        ...value.pullRequest,
        url: 'https://example.com/rathnasgala2/example/pull/42',
      },
    }),
    false,
  );
  assert.equal(
    validate({
      ...value,
      pullRequest: { ...value.pullRequest, providerNodeId: 'server-only' },
    }),
    false,
  );
});

test('PortableProblemDocument matches problem.schema.json on shape and bounds (SCH-M18)', async () => {
  // The whole-bundle regeneration byte-check (above) proves the committed
  // bundle matches today's generator; it does not prove the generator's
  // projection from schemas/problem.schema.json onto PortableProblemDocument
  // is itself faithful. This compares the promoted component directly
  // against its source root: same property set, same required set, and the
  // same bound values on every property whose constraint is expressed
  // directly on the property (not behind a further $ref this test does not
  // chase).
  const { bundle } = await readProjections();
  const root = /** @type {JsonObject} */ (
    JSON.parse(await readFile('schemas/problem.schema.json', 'utf8'))
  );
  const component = /** @type {JsonObject} */ (
    bundle.components.schemas.PortableProblemDocument
  );
  assert.equal(
    bundle.components.schemas.Problem.$ref,
    '#/components/schemas/PortableProblemDocument',
  );

  assert.deepEqual(
    Object.keys(component.properties).sort(),
    Object.keys(root.properties).sort(),
  );
  assert.deepEqual([...component.required].sort(), [...root.required].sort());
  assert.equal(component.additionalProperties, root.additionalProperties);

  assert.equal(
    schemaConstant(component.properties.schemaId),
    root.properties.schemaId.const,
  );
  assert.equal(
    schemaConstant(component.properties.schemaVersion),
    root.properties.schemaVersion.const,
  );
  assert.equal(component.properties.status.type, root.properties.status.type);
  assert.equal(
    component.properties.status.minimum,
    root.properties.status.minimum,
  );
  assert.equal(
    component.properties.status.maximum,
    root.properties.status.maximum,
  );
  assert.equal(
    component.properties.retryable.type,
    root.properties.retryable.type,
  );
  assert.equal(component.properties.errors.type, root.properties.errors.type);
  assert.equal(
    component.properties.errors.minItems,
    root.properties.errors.minItems,
  );
  assert.equal(
    component.properties.errors.maxItems,
    root.properties.errors.maxItems,
  );
  for (const member of /** @type {const} */ (['title', 'detail'])) {
    assert.deepEqual(
      component.properties[member]['x-gala-graphemeLength'],
      root.properties[member]['x-gala-graphemeLength'],
    );
  }
});

test('README.md quotes no operation count (SCH-L1)', async () => {
  const readme = await readFile('README.md', 'utf8');
  assert.ok(
    !/\b\d+ MVP\s+operations\b/u.test(readme),
    'README.md quotes a literal MVP operation count; the fragments are the only source of the operation set',
  );
  assert.ok(
    !/\(\d+ catalog\s+rows/u.test(readme),
    'README.md quotes a literal catalog row count',
  );
});

test('SCHEMA-3.5.0: the DNS connection contract is closed and complete', async () => {
  const bundle = parseYaml(await readFile('openapi/openapi.yaml', 'utf8'));
  const schemas = bundle.components.schemas;
  const base =
    '/v2/organizations/{organizationId}/publications/{publicationId}/domains/{domainId}';
  assert.deepEqual(schemas.DnsProvider.enum, ['CLOUDFLARE']);
  assert.deepEqual(schemas.DnsIntent.enum, ['ADD', 'REMOVE', 'PROXY']);
  assert.deepEqual(schemas.DnsPlanAction.enum, [
    'CREATE',
    'KEEP',
    'REPLACE',
    'DELETE',
    'PROXY_ON',
  ]);
  assert.deepEqual(schemas.DnsConnectionOutcomeCode.enum, [
    'CANCELLED',
    'ZONE_NOT_FOUND',
    'ZONE_AMBIGUOUS',
    'SCOPE_DECLINED',
    'PROVIDER_FAILED',
    'STATE_INVALID',
    'EXPIRED',
  ]);
  const offer = schemas.DnsProviderOffer;
  assert.equal(offer.properties.intents.uniqueItems, true);
  assert.equal(offer.properties.intents.minItems, 1);
  assert.equal(offer.properties.intents.maxItems, 3);
  const dns = schemas.DomainBinding.properties.dns;
  assert.ok(!dns.required.includes('providers'));
  assert.equal(
    dns.properties.providers.items.$ref,
    '#/components/schemas/DnsProviderOffer',
  );
  const codes = (/** @type {any} */ operation) =>
    [...operation['x-gala-reachable-problems']].sort();
  const start = bundle.paths[`${base}/dns-connections`].post;
  assert.ok(codes(start).includes('DNS_CONNECTION_NOT_APPLICABLE'));
  assert.ok(codes(start).includes('DNS_PROVIDER_NOT_CONFIGURED'));
  assert.ok(codes(start).includes('RATE_LIMITED'));
  assert.equal(start['x-gala-capability-key'], 'publication.settings.manage');
  const read = bundle.paths[`${base}/dns-connections/{connectionId}`].get;
  assert.equal(read['x-gala-capability-key'], 'publication.view');
  assert.ok(codes(read).includes('DNS_CONNECTION_NOT_FOUND'));
  const apply =
    bundle.paths[`${base}/dns-connections/{connectionId}:apply`].post;
  for (const code of [
    'DNS_CONNECTION_NOT_CONFIRMABLE',
    'DNS_CONNECTION_EXPIRED',
    'DNS_PROVIDER_REJECTED',
  ]) {
    assert.ok(codes(apply).includes(code), code);
  }
  const discard =
    bundle.paths[`${base}/dns-connections/{connectionId}:discard`].post;
  assert.ok(codes(discard).includes('DNS_CONNECTION_NOT_CONFIRMABLE'));
  const callback = bundle.paths['/v2/callbacks/cloudflare/oauth'].get;
  assert.deepEqual(Object.keys(callback.responses).sort(), ['303', '400']);
  assert.deepEqual(callback.security, []);
});

test('SCHEMA-3.6.0: proxy stage 2, account picker and reviewer comments', async () => {
  const bundle = parseYaml(await readFile('openapi/openapi.yaml', 'utf8'));
  const schemas = bundle.components.schemas;
  assert.deepEqual(schemas.DnsIntent.enum, ['ADD', 'REMOVE', 'PROXY']);
  assert.ok(schemas.DnsPlanAction.enum.includes('PROXY_ON'));
  assert.ok(
    schemas.DomainCertificate.properties.state.enum.includes('PROXIED'),
  );
  const binding = schemas.DomainBinding;
  assert.deepEqual(binding.properties.proxy.required, ['provider', 'since']);
  assert.ok(!binding.required.includes('proxy'));
  assert.equal(
    schemas.DomainDnsObservation.properties.viaProxy.type,
    'boolean',
  );
  assert.ok(!schemas.DomainDnsObservation.required.includes('viaProxy'));
  assert.match(schemas.DomainNextStep.description, /TURN_ON_CLOUDFLARE_PROXY/);
  const github = schemas.PostAuthenticationGithubTransactionsRequest;
  assert.equal(github.properties.selectAccount.default, false);
  assert.deepEqual(github.required, ['purpose']);
  const decide =
    schemas.PostOrganizationsByOrganizationIdPublicationsByPublicationIdReviewsByReviewIdDecideRequest;
  assert.equal(decide.properties.comment.minLength, 1);
  assert.equal(decide.properties.comment.maxLength, 4000);
  assert.ok(!decide.required.includes('comment'));
  for (const name of [
    'ReviewSummary',
    'PostOrganizationsByOrganizationIdPublicationsByPublicationIdReviewsByReviewIdDecideResponse',
  ]) {
    const properties = schemas[name].properties;
    for (const key of [
      'comment',
      'decidedAt',
      'decidedBy',
      'requestedAt',
      'requestedBy',
    ]) {
      assert.ok(properties[key], `${name}.${key}`);
      assert.ok(!schemas[name].required.includes(key), `${name}.${key}`);
    }
  }
  const change =
    schemas.SitePendingChange ??
    Object.values(schemas).find((schema) =>
      schema.properties?.review?.enum?.includes('CHANGES_REQUESTED'),
    );
  assert.ok(change.properties.review.enum.includes('NEEDS_RE_REVIEW'));
  for (const key of [
    'reviewComment',
    'reviewDecidedAt',
    'reviewDecidedBy',
    'pullRequestUrl',
  ]) {
    assert.ok(change.properties[key], key);
    assert.ok(!change.required.includes(key), key);
  }
  const decideOperation =
    bundle.paths[
      '/v2/organizations/{organizationId}/publications/{publicationId}/reviews/{reviewId}:decide'
    ].post;
  assert.ok(
    decideOperation.responses['400']['x-gala-problem-codes'].includes(
      'VALIDATION_FAILED',
    ),
  );
});

test('SCHEMA-3.7.0: platform console exposes only implemented projections', async () => {
  const bundle = parseYaml(await readFile('openapi/openapi.yaml', 'utf8'));
  const schemas = bundle.components.schemas;
  /**
   * @param {string} method
   * @param {string} path
   * @returns {JsonObject}
   */
  const operation = (method, path) => bundle.paths[path][method];

  const capabilities = new Map([
    ['getPlatformOverview', 'platform.users.view'],
    ['getPlatformUsers', 'platform.users.view'],
    ['getPlatformAttention', 'platform.users.view'],
    ['getPlatformUsersByPersonId', 'platform.users.view'],
    ['getPlatformUsage', 'platform.users.view'],
    [
      'postPlatformOrganizationsByOrganizationIdOperationsByOperationIdCancel',
      'platform.users.manage',
    ],
    [
      'postPlatformOrganizationsByOrganizationIdPublicationImportsByImportIdRetry',
      'platform.users.manage',
    ],
    [
      'putPlatformOrganizationsByOrganizationIdPublicationsByPublicationIdState',
      'platform.users.manage',
    ],
    ['putPlatformUsersByPersonIdState', 'platform.users.manage'],
    ['getPlatformOauthClients', 'platform.oauth.clients.manage'],
    ['postPlatformOauthClients', 'platform.oauth.clients.manage'],
    [
      'postPlatformOauthClientsByOauthClientIdRevoke',
      'platform.oauth.clients.manage',
    ],
    ['getPlatformAbuseCases', 'platform.abuse.view'],
    ['getPlatformAbuseCasesByCommentId', 'platform.abuse.view'],
    ['postPlatformAbuseCasesByCommentIdDecide', 'platform.abuse.remediate'],
    ['getPlatformCaches', 'platform.caches.view'],
    ['postPlatformCachesByCacheIdEvict', 'platform.caches.manage'],
    ['getPlatformPlans', 'platform.plans.view'],
    ['putPlatformPlansByPlanKey', 'platform.plans.manage'],
    ['getPlatformWebhookEvents', 'platform.webhooks.view'],
    ['getPlatformWebhookEventsByEventId', 'platform.webhooks.view'],
    ['getPlatformWebhookDeliveryFailures', 'platform.webhooks.view'],
  ]);
  for (const [operationId, capability] of capabilities) {
    const row = Object.values(bundle.paths)
      .flatMap((pathItem) => Object.values(pathItem))
      .find((candidate) => candidate?.operationId === operationId);
    assert.equal(row?.['x-gala-capability-key'], capability, operationId);
  }

  assert.deepEqual(schemas.PlatformPersonState.enum, [
    'ACTIVE',
    'SUSPENDED',
    'RESTRICTED',
    'CLOSING',
    'CLOSED',
  ]);
  const user = schemas.PlatformUser.properties;
  assert.ok(user.personId && user.state && user.planTiers);
  // SCHEMA-3.31.0: the agreed address itself, nullable, beside the on-file flag.
  assert.equal(user.contactEmail.maxLength, 320);
  assert.deepEqual(user.contactEmail.type, ['string', 'null']);
  assert.ok(schemas.PlatformUser.required.includes('contactEmail'));
  for (const invented of [
    'subscriptionStatus',
    'interactions',
    'planKey',
    'traffic',
  ]) {
    assert.equal(user[invented], undefined, invented);
  }

  const abuseSummary = schemas.PlatformAbuseCaseSummary.properties;
  assert.equal(abuseSummary.body, undefined);
  assert.equal(abuseSummary.reportReasons, undefined);
  const abuseDetail = schemas.PlatformAbuseCaseDetail.properties;
  for (const evidence of ['body', 'contentId', 'parentId', 'reportReasons']) {
    assert.ok(abuseDetail[evidence], evidence);
  }
  assert.deepEqual(
    /** @type {JsonObject[]} */ (abuseDetail.parentId.oneOf)
      .map((branch) => branch.type)
      .sort(),
    ['null', 'string'],
  );

  assert.deepEqual(schemas.PlatformOauthClient.properties.state.enum, [
    'DRAFT',
    'REVOKED',
  ]);
  const createResponse = schemas.PostPlatformOauthClientsResponse;
  assert.ok(!createResponse.required.includes('clientSecret'));
  assert.deepEqual([...createResponse.properties.clientSecret.type].sort(), [
    'null',
    'string',
  ]);

  assert.deepEqual(schemas.PlatformOperatorReasonCode, {
    description:
      'Non-sensitive operator reason code recorded in the audit event.',
    maxLength: 80,
    minLength: 1,
    pattern: '^[A-Z][A-Z0-9_]{0,79}$',
    type: 'string',
  });
  for (const name of [
    'PostPlatformOauthClientsRequest',
    'PostPlatformOauthClientsByOauthClientIdRevokeRequest',
    'PostPlatformAbuseCasesByCommentIdDecideRequest',
    'PostPlatformCachesByCacheIdEvictRequest',
    'PutPlatformPlansByPlanKeyRequest',
  ]) {
    assert.deepEqual(schemas[name].properties.reason, {
      $ref: '#/components/schemas/PlatformOperatorReasonCode',
    });
    assert.ok(schemas[name].required.includes('reason'), name);
  }

  const cacheEvict = operation('post', '/v2/platform/caches/{cacheId}:evict');
  assert.equal(schemas.PlatformCache.properties.ttlSeconds.minimum, 1);
  assert.equal(
    operation('get', '/v2/platform/caches').responses['200'].content[
      'application/json'
    ].examples.nominal.value.items[0].ttlSeconds,
    300,
  );
  const planUpdate = operation('put', '/v2/platform/plans/{planKey}');
  const oauthRevoke = operation(
    'post',
    '/v2/platform/oauth-clients/{oauthClientId}:revoke',
  );
  for (const mutation of [cacheEvict, planUpdate, oauthRevoke]) {
    const references = /** @type {JsonObject[]} */ (mutation.parameters).map(
      (parameter) => parameter.$ref,
    );
    assert.ok(references.includes('#/components/parameters/IdempotencyKey'));
    assert.ok(references.includes('#/components/parameters/IfMatch'));
    assert.ok(references.includes('#/components/parameters/XCsrfToken'));
  }

  const webhook = schemas.PlatformWebhookEvent.properties;
  for (const field of [
    'eventId',
    'organizationId',
    'eventType',
    'providerRepositoryId',
    'pullRequestNumber',
    'workflowRunId',
    'status',
    'attemptCount',
    'attemptLimit',
    'resultCode',
    'firstSeenAt',
    'processedAt',
    'updatedAt',
  ]) {
    assert.ok(webhook[field], field);
  }
  assert.equal(webhook.messageId, undefined);
  assert.equal(webhook.version, undefined);

  assert.match(
    operation('get', '/v2/platform/audit-events').description,
    /trailing seven days/,
  );
  assert.match(
    operation('get', '/v2/platform/webhook-events').description,
    /trailing seven days/,
  );
});

test('3.12.0 OpenAPI additions: publicationProfile, brandMark, create description, summary', async () => {
  const { bundle } = await readProjections();
  const check = async (/** @type {string} */ name) =>
    compileResolvedSchema(bundle, {
      $ref: `#/components/schemas/${name}`,
    });
  const profile = await check('ContentChangePublicationProfileEntry');
  const social = { type: 'github', uri: 'https://github.com/example' };
  assert.equal(profile({}), true);
  assert.equal(profile({ description: null, defaultImageRef: null }), true);
  assert.equal(profile({ crawlers: null }), true);
  assert.equal(
    profile({
      title: 'Site',
      description: 'Tagline',
      defaultLanguage: 'en',
      socialLinks: [social],
      defaultImageRef: 'assets/brand/card.png',
      crawlers: { ai: 'block' },
    }),
    true,
  );
  assert.equal(profile({ socialLinks: Array(32).fill(social) }), true);
  assert.equal(profile({ socialLinks: Array(33).fill(social) }), false);
  assert.equal(profile({ defaultImageRef: 'assets/other/card.png' }), false);
  assert.equal(profile({ title: null }), false);
  assert.equal(profile({ canonicalBase: 'https://example.com/' }), false);
  const profileProps =
    bundle.components.schemas.ContentChangePublicationProfileEntry.properties;
  assert.deepEqual(profileProps.title['x-gala-graphemeLength'], {
    minimum: 1,
    maximum: 120,
  });
  assert.equal(
    profileProps.description.oneOf[0]['x-gala-graphemeLength'].maximum,
    300,
  );

  const appearance = await check('ContentChangeAppearanceEntry');
  const base = { themeId: 'default', colorModeDefault: 'system' };
  assert.equal(appearance(base), true);
  assert.equal(
    appearance({ ...base, brandMark: 'assets/brand/mark.png' }),
    true,
  );
  assert.equal(appearance({ ...base, brandMark: null }), true);
  assert.equal(
    appearance({ ...base, brandMark: 'assets/other/mark.png' }),
    false,
  );

  const selected = await check('PublicationAppearanceSelected');
  const read = {
    themeId: 'default',
    themePackage: '@rathnasgala2/theme-default@^4.0.0',
    colorModeDefault: 'system',
  };
  assert.equal(selected(read), true);
  assert.equal(selected({ ...read, brandMark: 'assets/brand/mark.png' }), true);
  assert.equal(selected({ ...read, brandMark: 'mark.png' }), false);

  const create = await check(
    'PostOrganizationsByOrganizationIdPublicationsRequest',
  );
  assert.equal(create({ name: 'n', slug: 's', description: 'Tagline' }), true);
  assert.equal(create({ name: 'n', slug: 's', description: 7 }), false);
  assert.deepEqual(
    bundle.components.schemas
      .PostOrganizationsByOrganizationIdPublicationsRequest.properties
      .description['x-gala-graphemeLength'],
    { minimum: 1, maximum: 300 },
  );

  const summary = await check('ContentPublicationSummary');
  const full = {
    authors: [],
    defaultLanguage: 'en',
    theme: '@rathnasgala2/theme-default@^4.0.0',
    title: 'Site',
    description: 'Tagline',
    socialLinks: [],
  };
  assert.equal(summary(full), true);
  assert.equal(summary({ ...full, crawlers: { ai: 'allow' } }), true);
  const withoutTitle = Object.fromEntries(
    Object.entries(full).filter(([key]) => key !== 'title'),
  );
  assert.equal(summary(withoutTitle), false);
});

test('SCHEMA-3.16.0: the analytics and policy settings operations mirror the interaction settings ones', async () => {
  const { bundle } = await readProjections();
  const base =
    '/v2/organizations/{organizationId}/publications/{publicationId}';
  const prefix = 'OrganizationsByOrganizationIdPublicationsByPublicationId';
  const interaction = bundle.paths[`${base}/interaction-settings`];
  for (const { slug, name } of [
    { slug: 'analytics-settings', name: 'AnalyticsSettings' },
    { slug: 'policy-settings', name: 'PolicySettings' },
  ]) {
    const item = bundle.paths[`${base}/${slug}`];
    assert.deepEqual(Object.keys(item).sort(), ['get', 'put'], slug);
    assert.equal(item.get.operationId, `get${prefix}${name}`);
    assert.equal(item.put.operationId, `put${prefix}${name}`);
    for (const method of ['get', 'put']) {
      const operation = item[method];
      const precedent = interaction[method];
      // The same tag, security, capability, guards and Problem responses as
      // the interaction-settings operation of the same method.
      for (const member of [
        'tags',
        'security',
        'x-gala-api-key-scope',
        'x-gala-concurrency',
        'x-gala-activation-gate',
        'x-gala-activation-guards',
        'x-gala-reachable-problems',
        'x-gala-replay-identity',
        'x-gala-state-guards',
        'x-gala-success-category',
        'x-gala-tenant-scope',
      ]) {
        assert.deepEqual(operation[member], precedent[member], member);
      }
      // The reads need the view capability the interaction read needs; the
      // writes change site settings, so they need the site admin capability
      // the domain operations use.
      assert.equal(
        operation['x-gala-capability-key'],
        method === 'get' ? 'publication.view' : 'publication.settings.manage',
        `${slug} ${method} capability`,
      );
      // 3.17.0: the policy read also lists a 422 VALIDATION_FAILED Problem,
      // answered when gala/publication.json names a policy file that is
      // missing at the head (the interaction read has no such file to miss).
      // It is the same Problem response the interaction write lists.
      const extraStatuses =
        slug === 'policy-settings' && method === 'get' ? ['422'] : [];
      assert.deepEqual(
        Object.keys(operation.responses),
        [...Object.keys(precedent.responses), ...extraStatuses].sort(),
        `${slug} ${method}`,
      );
      for (const [status, response] of Object.entries(operation.responses)) {
        if (status === '200') continue;
        assert.deepEqual(
          response,
          extraStatuses.includes(status)
            ? interaction.put.responses[status]
            : precedent.responses[status],
          status,
        );
      }
      assert.deepEqual(
        operation.parameters,
        precedent.parameters,
        `${slug} ${method} parameters`,
      );
    }
    const requestRef = (/** @type {string} */ method) =>
      item[method].requestBody?.content['application/json'].schema.$ref;
    const responseRef = (/** @type {string} */ method) =>
      item[method].responses['200'].content['application/json'].schema.$ref;
    assert.equal(
      responseRef('get'),
      `#/components/schemas/Get${prefix}${name}Response`,
    );
    assert.equal(
      requestRef('put'),
      `#/components/schemas/Put${prefix}${name}Request`,
    );
    assert.equal(
      responseRef('put'),
      `#/components/schemas/Put${prefix}${name}Response`,
    );
  }

  const check = async (/** @type {string} */ name) =>
    compileResolvedSchema(bundle, {
      $ref: `#/components/schemas/${name}`,
    });
  const envelope = { openChange: null, setUp: true };

  const analyticsRead = await check(`Get${prefix}AnalyticsSettingsResponse`);
  const off = {
    ...envelope,
    enabled: false,
    provider: 'google-analytics-4',
    measurementId: null,
    consentPolicy: 'opt-in',
  };
  assert.equal(analyticsRead(off), true);
  assert.equal(
    analyticsRead({ ...off, enabled: true, measurementId: 'G-ABC123XYZ' }),
    true,
  );
  assert.equal(analyticsRead({ ...off, measurementId: 'G-abc' }), false);
  assert.equal(analyticsRead({ ...off, provider: 'plausible' }), false);
  assert.equal(analyticsRead({ ...off, consentPolicy: 'opt-out' }), false);
  assert.equal(analyticsRead({ ...off, setUp: undefined }), false);
  assert.equal(analyticsRead({ ...off, extra: 1 }), false);

  const analyticsWrite = await check(`Put${prefix}AnalyticsSettingsRequest`);
  assert.equal(analyticsWrite({ enabled: false }), true);
  assert.equal(
    analyticsWrite({ enabled: true, measurementId: 'G-ABCD' }),
    true,
  );
  assert.equal(
    analyticsWrite({ enabled: true, measurementId: 'G-ABCDEFGHIJKL' }),
    true,
  );
  assert.equal(analyticsWrite({ enabled: true }), false);
  assert.equal(
    analyticsWrite({ enabled: true, measurementId: 'G-ABC' }),
    false,
  );
  assert.equal(
    analyticsWrite({ enabled: true, measurementId: 'G-ABCDEFGHIJKLM' }),
    false,
  );
  assert.equal(
    analyticsWrite({ enabled: true, measurementId: 'g-abc123' }),
    false,
  );
  assert.equal(analyticsWrite({ measurementId: 'G-ABC123XYZ' }), false);
  assert.equal(
    analyticsWrite({
      enabled: true,
      measurementId: 'G-ABC123XYZ',
      provider: 'google-analytics-4',
    }),
    false,
  );

  const page = { title: 'Terms', markdown: '## About\n\nText.' };
  const policyRead = await check(`Get${prefix}PolicySettingsResponse`);
  assert.equal(policyRead({ ...envelope, source: 'DEFAULT' }), true);
  assert.equal(
    policyRead({ ...envelope, source: 'FILE', terms: page, privacy: page }),
    true,
  );
  // The pairing of source with the pages is the API's to enforce; the schema
  // stays a plain object so generated clients can bind it.
  assert.equal(policyRead({ ...envelope, source: 'FILE', terms: page }), true);
  assert.equal(
    bundle.components.schemas[`Get${prefix}PolicySettingsResponse`].allOf,
    undefined,
  );
  assert.equal(policyRead({ ...envelope, source: 'OTHER' }), false);
  assert.equal(policyRead({ source: 'DEFAULT' }), false);

  const policyWrite = await check(`Put${prefix}PolicySettingsRequest`);
  assert.equal(policyWrite({ terms: page, privacy: page }), true);
  assert.equal(policyWrite({ terms: page }), false);
  assert.equal(
    policyWrite({ terms: page, privacy: { ...page, markdown: '' } }),
    false,
  );
  assert.equal(
    policyWrite({
      terms: { ...page, markdown: 'x'.repeat(131_072) },
      privacy: page,
    }),
    true,
  );
  assert.equal(
    policyWrite({
      terms: { ...page, markdown: 'x'.repeat(131_073) },
      privacy: page,
    }),
    false,
  );
  assert.equal(
    policyWrite({ terms: { ...page, title: undefined }, privacy: page }),
    false,
  );
  assert.deepEqual(
    bundle.components.schemas.SitePolicyPage.properties.title[
      'x-gala-graphemeLength'
    ],
    { minimum: 1, maximum: 80 },
  );

  // The limit is bytes as stored in the repository: maxLength counts
  // characters, so only the byte keyword refuses a multibyte body the API's
  // text-file reader could never read back.
  const ajv = new Ajv2020({
    allErrors: true,
    strict: false,
    validateFormats: false,
  });
  ajv.addKeyword({
    keyword: 'x-gala-utf8ByteLength',
    schemaType: 'object',
    type: 'string',
    validate: galaUtf8ByteLength,
  });
  const byteBounded = ajv.compile(
    /** @type {import('ajv').AnySchema} */ (
      await materializeReferences(
        { $ref: `#/components/schemas/Put${prefix}PolicySettingsRequest` },
        bundle,
        bundle,
        new Map(),
      )
    ),
  );
  assert.deepEqual(
    bundle.components.schemas.SitePolicyPage.properties.markdown[
      'x-gala-utf8ByteLength'
    ],
    { minimum: 1, maximum: 131_072 },
  );
  const euro = '\u20ac';
  const withMarkdown = (/** @type {string} */ markdown) => ({
    terms: { ...page, markdown },
    privacy: page,
  });
  assert.equal(byteBounded(withMarkdown('x'.repeat(131_072))), true);
  assert.equal(byteBounded(withMarkdown('x'.repeat(131_073))), false);
  assert.equal(byteBounded(withMarkdown(euro.repeat(43_690))), true);
  assert.equal(byteBounded(withMarkdown(euro.repeat(43_691))), false);
  assert.equal(policyWrite(withMarkdown(euro.repeat(50_000))), true);
  assert.equal(byteBounded(withMarkdown(euro.repeat(50_000))), false);
  assert.equal(byteBounded(withMarkdown('')), false);
});

test('3.19.0 OpenAPI additions: staggered release setting, listing and home members, problem codes', async () => {
  const { bundle } = await readProjections();
  const check = async (/** @type {string} */ name) =>
    compileResolvedSchema(bundle, {
      $ref: `#/components/schemas/${name}`,
    });

  const read = await check('StaggeredReleaseSetting');
  assert.equal(read({ enabled: false, timezone: null }), true);
  assert.equal(read({ enabled: false, timezone: 'America/Los_Angeles' }), true);
  assert.equal(read({ enabled: true, timezone: 'UTC' }), true);
  assert.equal(read({ enabled: true, timezone: 'Etc/GMT+5' }), true);
  assert.equal(
    read({ enabled: true, timezone: 'America/Argentina/Buenos_Aires' }),
    true,
  );
  assert.equal(read({ enabled: true, timezone: null }), false);
  assert.equal(read({ enabled: false }), false);
  assert.equal(read({ timezone: null }), false);
  assert.equal(read({ enabled: 'yes', timezone: null }), false);
  assert.equal(read({ enabled: false, timezone: 'Los Angeles' }), false);
  assert.equal(read({ enabled: false, timezone: 'Pacific' }), false);
  assert.equal(
    read({ enabled: false, timezone: null, offsetMinutes: 0 }),
    false,
  );

  const publishing = await check('PublishingPolicy');
  const policy = {
    requireReview: false,
    galascribeMerges: true,
    staggeredRelease: { enabled: false, timezone: null },
  };
  assert.equal(publishing(policy), true);
  assert.equal(
    publishing({
      ...policy,
      staggeredRelease: { enabled: true, timezone: 'America/Los_Angeles' },
    }),
    true,
  );
  assert.equal(
    publishing({ requireReview: false, galascribeMerges: true }),
    false,
  );
  assert.equal(
    publishing({
      ...policy,
      staggeredRelease: { enabled: true, timezone: null },
    }),
    false,
  );
  assert.equal(
    bundle.components.schemas.PublishingPolicy.properties.staggeredRelease.$ref,
    '#/components/schemas/StaggeredReleaseSetting',
  );
  const patchRequest =
    bundle.components.schemas
      .PatchOrganizationsByOrganizationIdPublicationsByPublicationIdRequest;
  // A PATCH request body is compiled on its own, so the update shape is
  // inline rather than a component; it must not drift from the read shape's
  // timezone rules.
  const update =
    patchRequest.properties.publishingPolicy.properties.staggeredRelease;
  assert.equal(update.additionalProperties, false);
  assert.deepEqual(update.required, ['enabled']);
  assert.equal(
    update.properties.timezone.pattern,
    bundle.components.schemas.StaggeredReleaseTimezone.pattern,
  );
  assert.equal(
    update.properties.timezone.maxLength,
    bundle.components.schemas.StaggeredReleaseTimezone.maxLength,
  );
  const patch = await check(
    'PatchOrganizationsByOrganizationIdPublicationsByPublicationIdRequest',
  );
  assert.equal(patch({ publishingPolicy: { requireReview: true } }), true);
  assert.equal(
    patch({
      publishingPolicy: {
        staggeredRelease: { enabled: true, timezone: 'Europe/London' },
      },
    }),
    true,
  );
  assert.equal(
    patch({ publishingPolicy: { staggeredRelease: { enabled: false } } }),
    true,
  );
  assert.equal(
    patch({ publishingPolicy: { staggeredRelease: { enabled: true } } }),
    false,
  );
  assert.equal(
    patch({
      publishingPolicy: { staggeredRelease: { enabled: true, timezone: null } },
    }),
    false,
  );
  assert.equal(
    patch({
      publishingPolicy: {
        staggeredRelease: { enabled: false, timezone: 'Europe/London' },
      },
    }),
    true,
  );
  assert.equal(patch({ publishingPolicy: { staggeredRelease: {} } }), false);
  assert.equal(
    patch({
      publishingPolicy: {
        staggeredRelease: { enabled: true, timezone: 'x'.repeat(65) },
      },
    }),
    false,
  );
  assert.equal(
    patch({
      publishingPolicy: {
        staggeredRelease: { enabled: true, timezone: 'Los Angeles' },
      },
    }),
    false,
  );
  const publicationRead = await check(
    'GetOrganizationsByOrganizationIdPublicationsByPublicationIdResponse',
  );
  const publication = {
    publicationId: '019c0000-0000-7000-8000-000000000001',
    version: 1,
    state: 'ACTIVE',
    name: 'Site',
    slug: 'site',
  };
  assert.equal(publicationRead(publication), true);
  assert.equal(
    publicationRead({ ...publication, publishingPolicy: policy }),
    true,
  );
  assert.equal(
    publicationRead({
      ...publication,
      publishingPolicy: { requireReview: false, galascribeMerges: true },
    }),
    false,
  );

  const summary = await check('ContentInventoryItemSummary');
  const item = {
    contentId: '019c0000-0000-7000-8000-000000000001',
    title: 'A draft',
    slug: 'a-draft',
    status: 'DRAFT',
    language: 'en',
    createdAt: '2026-10-24T12:00:00.000Z',
  };
  assert.equal(summary(item), true);
  assert.equal(summary({ ...item, publishAfter: '2026-11-03' }), true);
  assert.equal(summary({ ...item, publishAfter: null }), true);
  assert.equal(summary({ ...item, publishAfter: '2026-11-3' }), false);
  assert.equal(
    summary({ ...item, publishAfter: '2026-11-03T00:00:00Z' }),
    false,
  );
  assert.equal(summary({ ...item, publishAfter: 20261103 }), false);

  const site = await check(
    'GetOrganizationsByOrganizationIdPublicationsByPublicationIdSiteResponse',
  );
  const home = {
    url: null,
    state: 'NEVER_PUBLISHED',
    pendingChanges: [],
    attention: [],
    // SCHEMA-3.24.0: required on every site read.
    liveUpdate: {
      state: 'UNKNOWN',
      servedCommit: null,
      headCommit: null,
      waiting: { authorCommits: 0, galascribeCommits: 0, truncated: false },
      unreviewed: false,
      restored: false,
      publishing: false,
    },
  };
  assert.equal(site(home), true);
  assert.equal(site({ ...home, nextRelease: null }), true);
  assert.equal(
    site({
      ...home,
      nextRelease: { slug: 'a-draft', publishAfter: '2026-11-03' },
    }),
    true,
  );
  assert.equal(site({ ...home, nextRelease: { slug: 'a-draft' } }), false);
  assert.equal(
    site({
      ...home,
      nextRelease: { slug: 'A Draft', publishAfter: '2026-11-03' },
    }),
    false,
  );
  assert.equal(
    site({
      ...home,
      nextRelease: { slug: 'a-draft', publishAfter: 'tomorrow' },
    }),
    false,
  );

  // SCHEMA-3.61.0: nextRelease.title is optional and a string.
  const next = { slug: 'a-draft', publishAfter: '2026-12-11' };
  assert.equal(site({ ...home, nextRelease: next }), true);
  assert.equal(
    site({ ...home, nextRelease: { ...next, title: 'A draft title' } }),
    true,
  );
  assert.equal(site({ ...home, nextRelease: { ...next, title: 7 } }), false);

  // SCHEMA-3.59.0: releaseHold is optional and nullable.
  const hold = {
    reasonCode: 'WAITING_REVIEW',
    since: '2026-11-30T10:00:00.000Z',
    owedPosts: 2,
  };
  assert.equal(site({ ...home, releaseHold: null }), true);
  assert.equal(site({ ...home, releaseHold: hold }), true);
  assert.equal(
    site({ ...home, releaseHold: { ...hold, reasonCode: 'SOMETHING_NEW' } }),
    true,
  );
  assert.equal(
    site({ ...home, releaseHold: { ...hold, reasonCode: 'waiting' } }),
    false,
  );
  assert.equal(
    site({ ...home, releaseHold: { ...hold, reasonCode: '' } }),
    false,
  );
  assert.equal(
    site({ ...home, releaseHold: { ...hold, owedPosts: 0 } }),
    false,
  );
  assert.equal(
    site({ ...home, releaseHold: { reasonCode: 'GAVE_UP', owedPosts: 1 } }),
    false,
  );
  assert.equal(site({ ...home, releaseHold: { ...hold, extra: 1 } }), false);

  assert.deepEqual(HTTP_PROBLEM_EXAMPLE_RULES.STAGGERED_RELEASE_DISABLED, {
    statuses: [409],
    retryable: false,
  });
  assert.deepEqual(HTTP_PROBLEM_EXAMPLE_RULES.PUBLISH_AFTER_ON_PUBLISHED_POST, {
    statuses: [422],
    retryable: false,
  });
  const plan = operationAt(
    bundle,
    'post',
    '/v2/organizations/{organizationId}/publications/{publicationId}/content-changes:plan',
  );
  assert.equal(
    plan['x-gala-reachable-problems'].includes('STAGGERED_RELEASE_DISABLED'),
    true,
  );
  assert.equal(
    plan['x-gala-reachable-problems'].includes(
      'PUBLISH_AFTER_ON_PUBLISHED_POST',
    ),
    true,
  );
  assert.deepEqual(
    Object.keys(
      plan.responses['409'].content['application/problem+json'].examples,
    ),
    [
      'COMMAND_REPLAY_CONFLICT',
      'INVALID_SOURCE_STATE',
      'STAGGERED_RELEASE_DISABLED',
      'TRANSFER_PENDING',
    ],
  );
  assert.deepEqual(plan.responses['422']['x-gala-problem-codes'], [
    'PUBLISH_AFTER_ON_PUBLISHED_POST',
    'VALIDATION_FAILED',
  ]);
});

test('SCHEMA-3.23.0: the audience operations, their authentication, capabilities and success statuses', async () => {
  const { bundle } = await readProjections();
  const orgPub =
    '/v2/organizations/{organizationId}/publications/{publicationId}';
  /** @type {Array<[string, string, string, string, string | null, string | null, string | null]>} */
  const table = [
    [
      'get',
      `${orgPub}/contact-form-settings`,
      'browserSession',
      '200',
      'publication.view',
      null,
      null,
    ],
    [
      'put',
      `${orgPub}/contact-form-settings`,
      'browserSession',
      '200',
      'publication.settings.manage',
      null,
      null,
    ],
    [
      'get',
      `${orgPub}/contact-messages`,
      'browserSession',
      '200',
      'publication.audience.read',
      null,
      null,
    ],
    [
      'post',
      `${orgPub}/contact-messages:export`,
      'browserSession',
      '200',
      'publication.audience.export',
      null,
      'RECENT_AUTHENTICATION',
    ],
    [
      'delete',
      `${orgPub}/contact-messages/{messageId}`,
      'browserSession',
      '204',
      'publication.audience.manage',
      null,
      null,
    ],
    [
      'patch',
      `${orgPub}/contact-messages/{messageId}`,
      'browserSession',
      '200',
      'publication.audience.manage',
      null,
      null,
    ],
    [
      'get',
      `${orgPub}/followers`,
      'browserSession',
      '200',
      'publication.audience.read',
      null,
      null,
    ],
    [
      'get',
      `${orgPub}/newsletter-issues`,
      'browserSession',
      '200',
      'publication.audience.read',
      null,
      null,
    ],
    [
      'get',
      `${orgPub}/newsletter-settings`,
      'browserSession',
      '200',
      'publication.view',
      null,
      null,
    ],
    [
      'put',
      `${orgPub}/newsletter-settings`,
      'browserSession',
      '200',
      'publication.settings.manage',
      null,
      null,
    ],
    [
      'get',
      `${orgPub}/newsletter-subscribers`,
      'browserSession',
      '200',
      'publication.audience.read',
      null,
      null,
    ],
    [
      'post',
      `${orgPub}/newsletter-subscribers:export`,
      'browserSession',
      '200',
      'publication.audience.export',
      null,
      'RECENT_AUTHENTICATION',
    ],
    [
      'delete',
      `${orgPub}/newsletter-subscribers/{subscriberId}`,
      'browserSession',
      '204',
      'publication.audience.manage',
      null,
      null,
    ],
    [
      'get',
      `${orgPub}/sharing-settings`,
      'browserSession',
      '200',
      'publication.view',
      null,
      null,
    ],
    [
      'put',
      `${orgPub}/sharing-settings`,
      'browserSession',
      '200',
      'publication.settings.manage',
      null,
      null,
    ],
    [
      'get',
      '/v2/public/newsletter-confirmations/{token}',
      'public',
      '200',
      null,
      null,
      null,
    ],
    [
      'post',
      '/v2/public/newsletter-confirmations/{token}:confirm',
      'public',
      '200',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/public/newsletter-subscriptions/{token}',
      'public',
      '200',
      null,
      null,
      null,
    ],
    [
      'post',
      '/v2/public/newsletter-subscriptions/{token}:resubscribe',
      'public',
      '200',
      null,
      null,
      null,
    ],
    [
      'post',
      '/v2/public/newsletter-subscriptions/{token}:unsubscribe',
      'public',
      '200',
      null,
      null,
      null,
    ],
    [
      'post',
      '/v2/public/notification-unsubscribes/{token}',
      'public',
      '200',
      null,
      null,
      null,
    ],
    [
      'delete',
      '/v2/public/publications/{publicationId}/authors/{authorId}/follow',
      'readerBearer',
      '200',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/public/publications/{publicationId}/authors/{authorId}/follow',
      'none+readerBearer',
      '200',
      null,
      null,
      null,
    ],
    [
      'put',
      '/v2/public/publications/{publicationId}/authors/{authorId}/follow',
      'readerBearer',
      '200',
      null,
      null,
      null,
    ],
    [
      'post',
      '/v2/public/publications/{publicationId}/contact-messages',
      'public',
      '202',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/public/publications/{publicationId}/interaction-counts',
      'public',
      '200',
      null,
      null,
      null,
    ],
    [
      'post',
      '/v2/public/publications/{publicationId}/newsletter-subscriptions',
      'public',
      '202',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/self/following-feed',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
    ['get', '/v2/self/follows', 'browserSession', '200', null, null, null],
    [
      'delete',
      '/v2/self/follows/{publicationId}/{authorId}',
      'browserSession',
      '204',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/self/notification-preferences',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
    [
      'put',
      '/v2/self/notification-preferences',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/self/notifications',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
    [
      'post',
      '/v2/self/notifications:mark-read',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/self/notifications/unread-count',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
    [
      'delete',
      '/v2/self/postal-address',
      'browserSession',
      '204',
      null,
      null,
      null,
    ],
    [
      'get',
      '/v2/self/postal-address',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
    [
      'put',
      '/v2/self/postal-address',
      'browserSession',
      '200',
      null,
      null,
      null,
    ],
  ];
  assert.equal(table.length, 38);
  for (const [
    method,
    route,
    security,
    status,
    capabilityKey,
    keyScope,
    assurance,
  ] of table) {
    const operation = operationAt(bundle, method, route);
    const label = `${method} ${route}`;
    const kinds =
      /** @type {JsonObject[]} */ (operation.security)
        .map((requirement) => Object.keys(requirement)[0] ?? 'none')
        .join('+') || 'public';
    assert.equal(kinds, security, label);
    assert.ok(operation.responses[status], label);
    assert.equal(operation['x-gala-capability-key'], capabilityKey, label);
    assert.equal(operation['x-gala-api-key-scope'] ?? null, keyScope, label);
    assert.equal(operation['x-gala-assurance-class'] ?? null, assurance, label);
    const references = /** @type {JsonObject[]} */ (operation.parameters).map(
      (parameter) => parameter.$ref,
    );
    // A session write carries the CSRF token; a reader, token or public call
    // does not. Only the repository-writing settings carry an Idempotency-Key.
    const sessionWrite =
      security.startsWith('browserSession') && method !== 'get';
    assert.equal(
      references.includes('#/components/parameters/XCsrfToken'),
      sessionWrite,
      label,
    );
    assert.equal(
      references.includes('#/components/parameters/IdempotencyKey'),
      method === 'put' && route.endsWith('-settings'),
      label,
    );
    assert.equal(
      references.includes('#/components/parameters/IfMatch'),
      false,
      label,
    );
  }
  // The three audience capabilities exist and are used by exactly the list,
  // manage and export operations.
  const byCapability = (/** @type {string} */ key) =>
    table
      .filter((row) => row[4] === key)
      .map((row) => `${row[0]} ${row[1].replace(orgPub, '')}`);
  assert.equal(byCapability('publication.audience.read').length, 4);
  assert.equal(byCapability('publication.audience.manage').length, 3);
  assert.equal(byCapability('publication.audience.export').length, 2);
  // An export is a UTF-8 CSV download and a recent-authentication step-up.
  for (const route of [
    `${orgPub}/contact-messages:export`,
    `${orgPub}/newsletter-subscribers:export`,
  ]) {
    const operation = operationAt(bundle, 'post', route);
    const ok = operation.responses['200'];
    assert.deepEqual(Object.keys(ok.content), ['text/csv']);
    assert.equal(ok.content['text/csv'].schema.format, 'binary');
    assert.equal(
      ok.headers['Content-Disposition'].$ref,
      '#/components/headers/ContentDispositionAttachment',
    );
    assert.equal(operation['x-gala-action-grant'], 'none');
    assert.deepEqual(
      operation['x-gala-reachable-problems'].includes('REAUTH_REQUIRED'),
      true,
    );
    assert.equal(operation.requestBody, undefined);
  }
  // A writer of the repository follows the interaction-settings pattern.
  for (const segment of [
    'contact-form-settings',
    'newsletter-settings',
    'sharing-settings',
  ]) {
    const read = operationAt(bundle, 'get', `${orgPub}/${segment}`);
    const write = operationAt(bundle, 'put', `${orgPub}/${segment}`);
    assert.equal(read.tags[0], 'interaction-settings');
    assert.equal(write.tags[0], 'interaction-settings');
    assert.equal(
      read['x-gala-reachable-problems'].includes('DEPENDENCY_UNAVAILABLE'),
      true,
    );
    assert.deepEqual(write['x-gala-state-guards'], [
      'Publication:ACTIVE',
      'RepositoryBinding:ACTIVE',
      'RepositoryChange:REQUESTED -> PLANNED',
    ]);
    assert.equal(
      write['x-gala-concurrency'],
      'expected-git-head-and-binding-epoch',
    );
    assert.equal(
      write.responses['200'].content['application/json'].schema.$ref,
      `#/components/schemas/Put${read.operationId.slice(3)}Response`,
    );
    const response =
      bundle.components.schemas[`Put${read.operationId.slice(3)}Response`];
    assert.equal(
      response.properties.change.$ref,
      '#/components/schemas/PostOrganizationsByOrganizationIdPublicationsByPublicationIdContentChangesPlanResponse',
    );
  }
});

test('SCHEMA-3.23.0: the new problem codes are declared with their statuses', async () => {
  const { bundle } = await readProjections();
  const orgPub =
    '/v2/organizations/{organizationId}/publications/{publicationId}';
  const follow =
    '/v2/public/publications/{publicationId}/authors/{authorId}/follow';
  /** @type {Array<[string, string, string, string]>} */
  const expected = [
    ['put', follow, '409', 'FOLLOWS_DISABLED'],
    ['put', follow, '404', 'AUTHOR_NOT_FOUND'],
    ['delete', follow, '404', 'AUTHOR_NOT_FOUND'],
    ['get', follow, '404', 'AUTHOR_NOT_FOUND'],
    [
      'post',
      '/v2/public/publications/{publicationId}/newsletter-subscriptions',
      '409',
      'NEWSLETTER_UNAVAILABLE',
    ],
    [
      'post',
      '/v2/public/publications/{publicationId}/newsletter-subscriptions',
      '409',
      'NEWSLETTER_FULL',
    ],
    [
      'post',
      '/v2/public/publications/{publicationId}/newsletter-subscriptions',
      '429',
      'RATE_LIMITED',
    ],
    [
      'post',
      '/v2/public/newsletter-confirmations/{token}:confirm',
      '410',
      'TOKEN_EXPIRED',
    ],
    [
      'post',
      '/v2/public/newsletter-confirmations/{token}:confirm',
      '409',
      'NEWSLETTER_FULL',
    ],
    [
      'post',
      '/v2/public/newsletter-subscriptions/{token}:resubscribe',
      '409',
      'NEWSLETTER_FULL',
    ],
    ['put', `${orgPub}/newsletter-settings`, '422', 'POSTAL_ADDRESS_REQUIRED'],
    ['put', `${orgPub}/newsletter-settings`, '422', 'VALIDATION_FAILED'],
    [
      'post',
      '/v2/public/publications/{publicationId}/contact-messages',
      '409',
      'CONTACT_FORM_UNAVAILABLE',
    ],
    [
      'post',
      '/v2/public/publications/{publicationId}/contact-messages',
      '429',
      'RATE_LIMITED',
    ],
    ['put', `${orgPub}/contact-form-settings`, '409', 'PLAN_REQUIRED'],
    ['put', `${orgPub}/contact-form-settings`, '409', 'CONTACT_ROUTE_IN_USE'],
  ];
  for (const [method, route, status, code] of expected) {
    const operation = operationAt(bundle, method, route);
    const response = operation.responses[status];
    assert.ok(response, `${method} ${route} ${status}`);
    assert.ok(
      response['x-gala-problem-codes'].includes(code),
      `${method} ${route} ${code}`,
    );
    assert.ok(operation['x-gala-reachable-problems'].includes(code));
    const example =
      response.content['application/problem+json'].examples[code].value;
    assert.equal(example.status, Number(status));
    assert.equal(
      example.type,
      `urn:gala:problem:${code.toLowerCase().replaceAll('_', '-')}`,
    );
    assert.ok(
      HTTP_PROBLEM_EXAMPLE_RULES[code]?.statuses.includes(Number(status)),
    );
  }
  // The postal-address and plan refusals point at the member that caused them.
  const postal = operationAt(bundle, 'put', `${orgPub}/newsletter-settings`)
    .responses['422'];
  assert.deepEqual(
    postal.content['application/problem+json'].examples.POSTAL_ADDRESS_REQUIRED
      .value.errors,
    [{ code: 'POSTAL_ADDRESS_REQUIRED', pointer: '/mode' }],
  );
  const plan = operationAt(bundle, 'put', `${orgPub}/contact-form-settings`)
    .responses['409'];
  assert.deepEqual(
    plan.content['application/problem+json'].examples.PLAN_REQUIRED.value
      .errors,
    [{ code: 'PLAN_REQUIRED', pointer: '/enabled' }],
  );
  // The route refusal points at `enabled` too: turning the form on is what
  // would take over a page the author already wrote at /contact/.
  assert.deepEqual(
    plan.content['application/problem+json'].examples.CONTACT_ROUTE_IN_USE.value
      .errors,
    [{ code: 'CONTACT_ROUTE_IN_USE', pointer: '/enabled' }],
  );
});

test('SCHEMA-3.23.0: notification categories are one closed enum shared by inbox rows and preferences', async () => {
  const { bundle } = await readProjections();
  const schemas = bundle.components.schemas;
  const categories = [
    'comments',
    'messages',
    'publishing',
    'audience',
    'replies',
    'following',
  ];
  assert.deepEqual(schemas.NotificationCategory.enum, categories);
  assert.deepEqual(schemas.NotificationCadence.enum, [
    'instant',
    'daily',
    'off',
  ]);
  for (const name of ['NotificationItem', 'NotificationPreference']) {
    assert.equal(
      schemas[name].properties.category.$ref,
      '#/components/schemas/NotificationCategory',
      name,
    );
  }
  const list = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/NotificationPreferenceList',
  });
  const all = categories.map((category) => ({ cadence: 'daily', category }));
  assert.equal(list(all), true);
  assert.equal(list([...all].reverse()), true);
  assert.equal(list(all.slice(1)), false);
  assert.equal(list([...all.slice(1), all[1]]), false);
  assert.equal(list(all.map((row) => ({ ...row, cadence: 'weekly' }))), false);
  assert.equal(
    list(
      all.map((row, i) => (i === 0 ? { ...row, category: 'billing' } : row)),
    ),
    false,
  );
  const preferences = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PutSelfNotificationPreferencesRequest',
  });
  assert.equal(preferences({ categories: all, timeZone: null }), true);
  assert.equal(
    preferences({ categories: all, timeZone: 'Europe/London' }),
    true,
  );
  assert.equal(preferences({ categories: all, timeZone: 'London' }), false);
  assert.equal(preferences({ categories: all }), false);
  assert.equal(
    preferences({ categories: all, timeZone: null, emailAvailable: true }),
    false,
  );

  const markRead = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PostSelfNotificationsMarkReadRequest',
  });
  const id = '018f0000-0000-7000-8000-000000000001';
  assert.equal(markRead({ ids: [id] }), true);
  assert.equal(markRead({ all: true }), true);
  assert.equal(markRead({}), false);
  assert.equal(markRead({ ids: [] }), false);
  assert.equal(markRead({ all: false }), false);
  assert.equal(markRead({ ids: [id], all: true }), false);
  assert.equal(markRead({ ids: [id, id] }), false);
  assert.equal(
    markRead({
      ids: Array.from(
        { length: 101 },
        (_, i) => `018f0000-0000-7000-8000-${String(i).padStart(12, '0')}`,
      ),
    }),
    false,
  );

  const address = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PostalAddress',
  });
  assert.equal(address('Rathnas LLC'), true);
  assert.equal(address('A\nB\nC\nD\nE'), true);
  assert.equal(address('A\nB\nC\nD\nE\nF'), false);
  assert.equal(address(''), false);
  assert.equal(address('A\n\nB'), false);
  assert.equal(address('x'.repeat(301)), false);
});

test('SCHEMA-3.23.0: newsletter, contact, sharing and count shapes are closed and mode-aware', async () => {
  const { bundle } = await readProjections();
  const orgPubStem = 'OrganizationsByOrganizationIdPublicationsByPublicationId';
  const compile = (/** @type {string} */ name) =>
    compileResolvedSchema(bundle, { $ref: `#/components/schemas/${name}` });

  const newsletter = await compile(
    `PutOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterSettingsRequest`,
  );
  const card = {
    emailContent: 'card',
    mode: 'galascribe',
    replyToOwner: false,
    text: 'New posts by email.',
    title: 'Subscribe',
  };
  assert.equal(newsletter({ mode: 'off' }), true);
  assert.equal(
    newsletter({
      mode: 'link',
      text: 'Read more',
      title: 'Newsletter',
      url: 'https://news.example.com/',
    }),
    true,
  );
  assert.equal(newsletter(card), true);
  assert.equal(
    newsletter({
      mode: 'galascribe',
      emailContent: 'full',
      replyToOwner: true,
      text: 'x',
      title: 'y',
    }),
    true,
  );
  assert.equal(
    newsletter({ mode: 'link', title: 'Newsletter', text: 'Read more' }),
    false,
  );
  assert.equal(newsletter({ ...card, emailContent: undefined }), false);
  assert.equal(newsletter({ ...card, replyToOwner: undefined }), false);
  assert.equal(newsletter({ ...card, emailContent: 'html' }), false);
  assert.equal(newsletter({ ...card, mode: 'rss' }), false);
  assert.equal(newsletter({ ...card, extra: 1 }), false);
  assert.equal(newsletter({}), false);

  const sharing = await compile('SharingTargets');
  const all = [
    'copy-link',
    'native',
    'x',
    'bluesky',
    'linkedin',
    'facebook',
    'hacker-news',
    'whatsapp',
    'telegram',
    'reddit',
    'email',
  ];
  assert.equal(sharing([]), true);
  assert.equal(sharing(['copy-link']), true);
  assert.equal(sharing(all), true);
  assert.equal(sharing([...all, 'x']), false);
  assert.equal(sharing(['x', 'x']), false);
  assert.equal(sharing(['mastodon']), false);

  const contact = await compile(
    'PostPublicPublicationsByPublicationIdContactMessagesRequest',
  );
  const message = {
    elapsedMs: 18000,
    email: 'reader@example.com',
    message: 'Hello',
    name: 'Ada',
    trap: '',
  };
  assert.equal(contact(message), true);
  assert.equal(
    contact({ ...message, phone: '+1 555 0100', website: 'example.com' }),
    true,
  );
  assert.equal(contact({ ...message, trap: undefined }), false);
  assert.equal(contact({ ...message, elapsedMs: undefined }), false);
  assert.equal(contact({ ...message, elapsedMs: -1 }), false);
  assert.equal(contact({ ...message, message: '' }), false);
  assert.equal(contact({ ...message, message: 'x'.repeat(5001) }), false);
  assert.equal(contact({ ...message, extra: 1 }), false);

  const subscribe = await compile(
    'PostPublicPublicationsByPublicationIdNewsletterSubscriptionsRequest',
  );
  assert.equal(subscribe({ email: 'reader@example.com', trap: '' }), true);
  assert.equal(subscribe({ email: 'reader@example.com' }), false);
  assert.equal(
    subscribe({ email: 'reader@example.com', trap: '', extra: 1 }),
    false,
  );

  const contentIds = /** @type {JsonObject[]} */ (
    operationAt(
      bundle,
      'get',
      '/v2/public/publications/{publicationId}/interaction-counts',
    ).parameters
  ).find((parameter) => parameter.name === 'contentIds');
  assert.ok(contentIds);
  assert.equal(contentIds.in, 'query');
  assert.equal(contentIds.required, true);
  assert.equal(contentIds.style, 'form');
  assert.equal(contentIds.explode, false);
  assert.equal(contentIds.schema.minItems, 1);
  assert.equal(contentIds.schema.maxItems, 50);
  const counts = await compile('PublicCountsItem');
  const some = { display: '3', label: 'At least 3 comments', lowerBound: 3 };
  assert.equal(
    counts({
      comments: some,
      contentId: '018f0000-0000-7000-8000-000000000001',
      reactions: null,
    }),
    true,
  );
  assert.equal(
    counts({
      comments: null,
      contentId: '018f0000-0000-7000-8000-000000000001',
    }),
    false,
  );

  // Lists use the interaction family's keyset page: `nextCursor` is string or null.
  for (const name of [
    'GetSelfNotificationsResponse',
    'GetSelfFollowingFeedResponse',
    `GetOrganizationsByOrganizationIdPublicationsByPublicationIdFollowersResponse`,
    `GetOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterSubscribersResponse`,
    `GetOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterIssuesResponse`,
    `GetOrganizationsByOrganizationIdPublicationsByPublicationIdContactMessagesResponse`,
  ]) {
    const schema = bundle.components.schemas[name];
    assert.deepEqual(
      [...schema.properties.nextCursor.type].sort(),
      ['null', 'string'],
      name,
    );
    assert.ok(schema.required.includes('nextCursor'), name);
    assert.ok(schema.required.includes('items'), name);
    assert.equal(schema.additionalProperties, false, name);
  }
  assert.ok(orgPubStem.length > 0);
});

test('SCHEMA-3.23.0: plans carry the newsletter allowance and the contact-form switch', async () => {
  const { bundle } = await readProjections();
  const schemas = bundle.components.schemas;
  const plan = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PlatformPlan',
  });
  assert.equal(
    plan({
      collaboratorLimit: 1,
      contactForm: false,
      listen: false,
      newsletterSubscriberLimit: 50,
      planKey: 'FREE',
      publicationLimit: 1,
    }),
    true,
  );
  assert.equal(
    plan({
      collaboratorLimit: 0,
      contactForm: true,
      listen: true,
      newsletterSubscriberLimit: 0,
      planKey: 'PRO',
      publicationLimit: 10,
    }),
    true,
  );
  assert.equal(
    plan({
      listen: false,
      newsletterSubscriberLimit: 50,
      planKey: 'FREE',
      publicationLimit: 1,
    }),
    false,
  );
  assert.equal(
    plan({
      contactForm: false,
      listen: false,
      planKey: 'FREE',
      publicationLimit: 1,
    }),
    false,
  );
  assert.equal(
    plan({
      contactForm: false,
      listen: false,
      newsletterSubscriberLimit: -1,
      planKey: 'FREE',
      publicationLimit: 1,
    }),
    false,
  );
  assert.equal(
    plan({
      contactForm: 'no',
      listen: false,
      newsletterSubscriberLimit: 50,
      planKey: 'FREE',
      publicationLimit: 1,
    }),
    false,
  );
  // SCHEMA-3.30.0: `collaboratorLimit` is required in a read, and negative is refused.
  assert.equal(
    plan({
      contactForm: false,
      listen: false,
      newsletterSubscriberLimit: 50,
      planKey: 'FREE',
      publicationLimit: 1,
    }),
    false,
  );
  assert.equal(
    plan({
      collaboratorLimit: -1,
      contactForm: false,
      listen: false,
      newsletterSubscriberLimit: 50,
      planKey: 'FREE',
      publicationLimit: 1,
    }),
    false,
  );
  // The defaults are documented on the members and shown in the examples.
  for (const member of ['contactForm', 'newsletterSubscriberLimit']) {
    assert.match(
      schemas.PlatformPlan.properties[member].description,
      /FREE 50 and no contact form, PRO 500 and a contact form, BUSINESS 2000 and a contact form/u,
    );
  }
  const listing = operationAt(bundle, 'get', '/v2/platform/plans').responses[
    '200'
  ].content['application/json'].examples.nominal.value.items;
  assert.deepEqual(
    listing.map((/** @type {JsonObject} */ item) => [
      item.planKey,
      item.newsletterSubscriberLimit,
      item.contactForm,
    ]),
    [
      ['FREE', 50, false],
      ['PRO', 500, true],
      ['BUSINESS', 2000, true],
    ],
  );
  // A write may leave either new member out (it keeps its value), but the
  // existing required members stay required.
  const request = schemas.PutPlatformPlansByPlanKeyRequest;
  assert.deepEqual(request.required, ['publicationLimit', 'reason']);
  assert.deepEqual(request.properties.contactForm.type, 'boolean');
  assert.equal(request.properties.newsletterSubscriberLimit.minimum, 0);
});

test('SCHEMA-3.27.0: FollowState carries an optional non-negative integer followers', async () => {
  const { bundle } = await readProjections();
  const state = bundle.components.schemas.FollowState;
  assert.deepEqual(state.required, ['following']);
  assert.equal(state.additionalProperties, false);
  assert.deepEqual(state.properties.followers, {
    minimum: 0,
    type: 'integer',
  });
  assert.match(state.description, /^SCHEMA-3\.27\.0:/u);
  const validate = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/FollowState',
  });
  assert.equal(validate({ following: true }), true);
  assert.equal(validate({ following: false, followers: 0 }), true);
  assert.equal(validate({ following: true, followers: 3 }), true);
  assert.equal(validate({ following: true, followers: -1 }), false);
  assert.equal(validate({ following: true, followers: 1.5 }), false);
  assert.equal(validate({ following: true, followers: '3' }), false);
  assert.equal(validate({ followers: 3 }), false);
  const follow =
    '/v2/public/publications/{publicationId}/authors/{authorId}/follow';
  for (const method of ['get', 'put', 'delete']) {
    assert.match(
      operationAt(bundle, method, follow).description,
      /`followers`/u,
      method,
    );
  }
});

test('SCHEMA-3.26.0: the Listen settings mirror the contact-form settings and plans carry listen', async () => {
  const { bundle } = await readProjections();
  const schemas = bundle.components.schemas;
  const orgPub =
    '/v2/organizations/{organizationId}/publications/{publicationId}';
  const read = operationAt(bundle, 'get', `${orgPub}/listen-settings`);
  const write = operationAt(bundle, 'put', `${orgPub}/listen-settings`);
  const contactRead = operationAt(
    bundle,
    'get',
    `${orgPub}/contact-form-settings`,
  );
  const contactWrite = operationAt(
    bundle,
    'put',
    `${orgPub}/contact-form-settings`,
  );
  assert.equal(
    read.operationId,
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdListenSettings',
  );
  assert.equal(
    write.operationId,
    'putOrganizationsByOrganizationIdPublicationsByPublicationIdListenSettings',
  );
  // The same extensions and security as the contact-form pair: session only,
  // the interaction-settings tag, the same capabilities, concurrency, guards
  // and replay identity.
  for (const {
    listen,
    contact,
  } of /** @type {{listen: JsonObject, contact: JsonObject}[]} */ ([
    { listen: read, contact: contactRead },
    { listen: write, contact: contactWrite },
  ])) {
    assert.deepEqual(listen.tags, ['interaction-settings']);
    assert.deepEqual(listen.security, [{ browserSession: [] }]);
    assert.equal(listen['x-gala-api-key-scope'], undefined);
    for (const key of [
      'x-gala-capability-key',
      'x-gala-concurrency',
      'x-gala-activation-gate',
      'x-gala-activation-guards',
      'x-gala-state-guards',
      'x-gala-replay-identity',
      'x-gala-success-category',
      'x-gala-tenant-scope',
      'x-gala-example-profile',
      'x-gala-nullability',
    ]) {
      assert.deepEqual(
        listen[key],
        contact[key],
        `${listen.operationId} ${key}`,
      );
    }
    assert.deepEqual(
      listen.parameters.map((/** @type {JsonObject} */ p) => p.$ref ?? p.name),
      contact.parameters.map((/** @type {JsonObject} */ p) => p.$ref ?? p.name),
    );
    assert.deepEqual(
      Object.keys(listen.responses),
      Object.keys(contact.responses),
    );
  }
  assert.equal(read['x-gala-capability-key'], 'publication.view');
  assert.equal(write['x-gala-capability-key'], 'publication.settings.manage');
  assert.deepEqual(read['x-gala-reachable-problems'], [
    ...contactRead['x-gala-reachable-problems'],
  ]);
  assert.deepEqual(
    write['x-gala-reachable-problems'],
    contactWrite['x-gala-reachable-problems'].filter(
      (/** @type {string} */ code) => code !== 'CONTACT_ROUTE_IN_USE',
    ),
  );
  assert.ok(
    read['x-gala-reachable-problems'].includes('DEPENDENCY_UNAVAILABLE'),
  );
  // Turning Listen on without the entitlement is 409 PLAN_REQUIRED pointed at
  // `enabled`; there is no route-collision refusal.
  const conflict = write.responses['409'];
  assert.deepEqual(conflict['x-gala-problem-codes'], [
    'COMMAND_REPLAY_CONFLICT',
    'INVALID_SOURCE_STATE',
    'PLAN_REQUIRED',
    'TRANSFER_PENDING',
  ]);
  assert.deepEqual(
    conflict.content['application/problem+json'].examples.PLAN_REQUIRED.value
      .errors,
    [{ code: 'PLAN_REQUIRED', pointer: '/enabled' }],
  );
  assert.equal(
    conflict.content['application/problem+json'].examples.PLAN_REQUIRED.value
      .status,
    409,
  );
  // The read: `enabled`, the read-only `planAllows`, `openChange` and `setUp`.
  assert.equal(
    read.responses['200'].content['application/json'].schema.$ref,
    '#/components/schemas/GetOrganizationsByOrganizationIdPublicationsByPublicationIdListenSettingsResponse',
  );
  const settings = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/ListenSettings',
  });
  const nominal = {
    enabled: false,
    openChange: null,
    planAllows: false,
    setUp: true,
  };
  assert.equal(settings(nominal), true);
  assert.equal(settings({ ...nominal, enabled: true, planAllows: true }), true);
  assert.deepEqual(
    read.responses['200'].content['application/json'].examples.nominal.value,
    nominal,
  );
  for (const member of Object.keys(nominal)) {
    const missing = { ...nominal };
    delete (/** @type {Record<string, unknown>} */ (missing)[member]);
    assert.equal(settings(missing), false, `${member} is required`);
  }
  assert.equal(settings({ ...nominal, enabled: 'yes' }), false);
  assert.equal(settings({ ...nominal, planAllows: null }), false);
  assert.equal(settings({ ...nominal, fields: {} }), false);
  // The write body is exactly `{ enabled: boolean }`, and it answers `change`.
  const request = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PutOrganizationsByOrganizationIdPublicationsByPublicationIdListenSettingsRequest',
  });
  assert.equal(request({ enabled: true }), true);
  assert.equal(request({ enabled: false }), true);
  assert.equal(request({}), false);
  assert.equal(request({ enabled: 'true' }), false);
  assert.equal(request({ enabled: true, planAllows: true }), false);
  assert.deepEqual(
    write.requestBody.content['application/json'].examples.nominal.value,
    { enabled: true },
  );
  assert.equal(
    schemas
      .PutOrganizationsByOrganizationIdPublicationsByPublicationIdListenSettingsResponse
      .properties.change.$ref,
    '#/components/schemas/PostOrganizationsByOrganizationIdPublicationsByPublicationIdContentChangesPlanResponse',
  );
  // Plans carry the entitlement beside the contact-form switch: required in a
  // plan the server returns, optional on the write (absent keeps the value).
  assert.ok(schemas.PlatformPlan.required.includes('listen'));
  assert.equal(schemas.PlatformPlan.properties.listen.type, 'boolean');
  assert.match(
    schemas.PlatformPlan.properties.listen.description,
    /FREE no\s+Listen, PRO and BUSINESS Listen/u,
  );
  const request2 = schemas.PutPlatformPlansByPlanKeyRequest;
  assert.deepEqual(request2.required, ['publicationLimit', 'reason']);
  assert.equal(request2.properties.listen.type, 'boolean');
  const listing = operationAt(bundle, 'get', '/v2/platform/plans').responses[
    '200'
  ].content['application/json'].examples.nominal.value.items;
  assert.deepEqual(
    listing.map((/** @type {JsonObject} */ item) => [
      item.planKey,
      item.contactForm,
      item.listen,
    ]),
    [
      ['FREE', false, false],
      ['PRO', true, true],
      ['BUSINESS', true, true],
    ],
  );
});

test('SCHEMA-3.23.1: a notification target is an App path or, for kind site, an https address', async () => {
  const { bundle } = await readProjections();
  const target = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/NotificationTarget',
  });
  assert.equal(target({ kind: 'comments', url: '/sites/abc/comments' }), true);
  assert.equal(
    target({ kind: 'site', url: 'https://blog.example.com/hello/' }),
    true,
  );
  assert.equal(
    target({
      kind: 'site',
      url: 'https://blog.example.com/hello/#comment-3',
    }),
    true,
  );
  assert.equal(target({ kind: 'site', url: 'https://blog.example.com' }), true);
  assert.equal(
    target({ kind: 'site', url: '//blog.example.com/hello/' }),
    false,
  );
  assert.equal(
    target({ kind: 'site', url: 'http://blog.example.com/' }),
    false,
  );
  assert.equal(target({ kind: 'site', url: 'https:///hello/' }), false);
  assert.equal(target({ kind: 'site', url: 'https://' }), false);
  assert.equal(target({ kind: 'site', url: 'javascript:alert(1)' }), false);
  assert.equal(
    target({ kind: 'site', url: 'https://blog.example.com/a b' }),
    false,
  );
  assert.match(
    bundle.components.schemas.NotificationTarget.description,
    /except for kind `site`/u,
  );
  const rows = operationAt(bundle, 'get', '/v2/self/notifications').responses[
    '200'
  ].content['application/json'].examples.nominal.value.items;
  assert.ok(
    rows.some(
      (/** @type {JsonObject} */ row) =>
        row.target.kind === 'site' && row.target.url.startsWith('https://'),
    ),
  );
});

test('SCHEMA-3.23.1: the contact-messages list carries the site-wide counts', async () => {
  const { bundle } = await readProjections();
  const schemas = bundle.components.schemas;
  const response =
    schemas.GetOrganizationsByOrganizationIdPublicationsByPublicationIdContactMessagesResponse;
  assert.ok(response.required.includes('counts'));
  assert.equal(
    response.properties.counts.$ref,
    '#/components/schemas/ContactMessageCounts',
  );
  const counts = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/ContactMessageCounts',
  });
  assert.equal(counts({ handled: 0, new: 0 }), true);
  assert.equal(counts({ handled: 12, new: 3 }), true);
  assert.equal(counts({ new: 3 }), false);
  assert.equal(counts({ handled: 1 }), false);
  assert.equal(counts({ handled: -1, new: 0 }), false);
  assert.equal(counts({ handled: 1.5, new: 0 }), false);
  assert.equal(counts({ handled: 1, new: 0, total: 1 }), false);
  const list = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/GetOrganizationsByOrganizationIdPublicationsByPublicationIdContactMessagesResponse',
  });
  assert.equal(list({ items: [], nextCursor: null }), false);
  assert.equal(
    list({ counts: { handled: 0, new: 0 }, items: [], nextCursor: null }),
    true,
  );
  const example = operationAt(
    bundle,
    'get',
    '/v2/organizations/{organizationId}/publications/{publicationId}/contact-messages',
  ).responses['200'].content['application/json'].examples.nominal.value;
  assert.deepEqual(example.counts, { handled: 0, new: 1 });
  assert.equal(list(example), true);
});

test('SCHEMA-3.24.0: the site read carries a required liveUpdate', async () => {
  const { bundle } = await readProjections();
  const schemas = bundle.components.schemas;
  const response =
    schemas.GetOrganizationsByOrganizationIdPublicationsByPublicationIdSiteResponse;
  assert.ok(response.required.includes('liveUpdate'));
  assert.equal(
    response.properties.liveUpdate.$ref,
    '#/components/schemas/SiteLiveUpdate',
  );
  const liveUpdate = schemas.SiteLiveUpdate;
  assert.deepEqual(liveUpdate.required, [
    'state',
    'servedCommit',
    'headCommit',
    'waiting',
    'unreviewed',
    'restored',
    'publishing',
  ]);
  assert.deepEqual(liveUpdate.properties.state.enum, [
    'CURRENT',
    'BEHIND',
    'UNKNOWN',
  ]);
  const validate = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/SiteLiveUpdate',
  });
  const sha1 = `sha1:${'a'.repeat(40)}`;
  const sha256 = `sha256:${'b'.repeat(64)}`;
  const valid = {
    state: 'BEHIND',
    servedCommit: sha1,
    headCommit: sha256,
    waiting: { authorCommits: 2, galascribeCommits: 0, truncated: false },
    unreviewed: true,
    restored: false,
    publishing: false,
  };
  assert.equal(validate(valid), true);
  assert.equal(
    validate({
      ...valid,
      state: 'UNKNOWN',
      servedCommit: null,
      headCommit: null,
      waiting: { authorCommits: 0, galascribeCommits: 0, truncated: false },
      unreviewed: false,
    }),
    true,
  );
  assert.equal(validate({ ...valid, state: 'STALE' }), false);
  assert.equal(validate({ ...valid, headCommit: 'a'.repeat(40) }), false);
  assert.equal(validate({ ...valid, servedCommit: 'sha1:abc' }), false);
  assert.equal(
    validate({
      ...valid,
      waiting: { authorCommits: -1, galascribeCommits: 0, truncated: false },
    }),
    false,
  );
  assert.equal(
    validate({
      ...valid,
      waiting: { authorCommits: 1.5, galascribeCommits: 0, truncated: false },
    }),
    false,
  );
  assert.equal(
    validate({ ...valid, waiting: { authorCommits: 1, galascribeCommits: 0 } }),
    false,
  );
  assert.equal(validate({ ...valid, extra: true }), false);
  for (const member of Object.keys(valid)) {
    const rest = /** @type {JsonObject} */ ({ ...valid });
    delete rest[member];
    assert.equal(validate(rest), false, member);
  }
  const route =
    '/v2/organizations/{organizationId}/publications/{publicationId}/site';
  const read = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/GetOrganizationsByOrganizationIdPublicationsByPublicationIdSiteResponse',
  });
  const example = operationAt(bundle, 'get', route).responses['200'].content[
    'application/json'
  ].examples.nominal.value;
  assert.equal(example.liveUpdate.state, 'BEHIND');
  assert.equal(read(example), true);
  const withoutLiveUpdate = { ...example };
  delete withoutLiveUpdate.liveUpdate;
  assert.equal(read(withoutLiveUpdate), false);
  // The commit members reuse the deployment intent's prefixed object id.
  const commitSchema = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PortableDeploymentIntentGitObjectId',
  });
  assert.equal(commitSchema(sha1), true);
  assert.equal(commitSchema('a'.repeat(40)), false);
  assert.equal(
    liveUpdate.properties.headCommit.oneOf[0].$ref,
    '#/components/schemas/PortableDeploymentIntentGitObjectId',
  );
  assert.equal(
    liveUpdate.properties.servedCommit.oneOf[0].$ref,
    '#/components/schemas/PortableDeploymentIntentGitObjectId',
  );
});

test('SCHEMA-3.24.0: site:publish-update publishes the head as a person press', async () => {
  const { bundle, catalog } = await readProjections();
  const route =
    '/v2/organizations/{organizationId}/publications/{publicationId}/site:publish-update';
  const operation = operationAt(bundle, 'post', route);
  assert.equal(
    operation.operationId,
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdate',
  );
  const refs = operation.parameters
    .map((/** @type {JsonObject} */ parameter) => parameter.$ref)
    .filter(Boolean);
  assert.ok(refs.includes('#/components/parameters/IdempotencyKey'));
  assert.ok(refs.includes('#/components/parameters/XCsrfToken'));
  // SCHEMA-3.81.0: a `publish` key may call it too.
  assert.deepEqual(operation.security, [
    { browserSession: [] },
    { adminApiKey: [] },
  ]);
  assert.equal(operation['x-gala-api-key-scope'], 'publish');
  assert.equal(operation['x-gala-capability-key'], 'publication.publish');
  assert.equal(operation['x-gala-assurance-class'], 'RECENT_AUTHENTICATION');
  assert.equal(operation['x-gala-action-grant'], 'none');
  assert.equal(operation['x-gala-replay-identity'], 'idempotency-key');
  assert.equal(operation['x-gala-success-category'], 'async');
  const row = /** @type {JsonObject | undefined} */ (
    catalog.operations.find(
      (/** @type {JsonObject} */ candidate) =>
        candidate.operationId === operation.operationId,
    )
  );
  assert.ok(row);
  assert.equal(row.capabilityKey, 'publication.publish');
  assert.equal(row.assuranceClass, 'RECENT_AUTHENTICATION');
  // The request body is the head the person confirmed.
  const request = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PostOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdateRequest',
  });
  assert.equal(request({ headCommit: `sha1:${'c'.repeat(40)}` }), true);
  assert.equal(request({}), false);
  assert.equal(request({ headCommit: 'c'.repeat(40) }), false);
  assert.equal(
    request({ headCommit: `sha1:${'c'.repeat(40)}`, changeIds: [] }),
    false,
  );
  assert.equal(
    operation.requestBody.content['application/json'].schema.$ref,
    '#/components/schemas/PostOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdateRequest',
  );
  assert.equal(
    request(
      operation.requestBody.content['application/json'].examples.nominal.value,
    ),
    true,
  );
  // 202 is the accepted-operation shape changes:publish returns.
  const accepted =
    bundle.components.schemas[
      'PostOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdateResponse'
    ];
  const changes =
    bundle.components.schemas
      .PostOrganizationsByOrganizationIdPublicationsByPublicationIdChangesPublishResponse;
  assert.deepEqual(accepted, changes);
  assert.equal(
    operation.responses['202'].content['application/json'].schema.$ref,
    '#/components/schemas/PostOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdateResponse',
  );
  const response = await compileResolvedSchema(bundle, {
    $ref: '#/components/schemas/PostOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdateResponse',
  });
  assert.equal(
    response(
      operation.responses['202'].content['application/json'].examples.nominal
        .value,
    ),
    true,
  );
  // Problems.
  const codes = (/** @type {string} */ status) =>
    resolveLocalComponent(bundle, operation.responses[status], 'responses')[
      'x-gala-problem-codes'
    ];
  assert.deepEqual(codes('401'), [
    'AUTHENTICATION_REQUIRED',
    'REAUTH_REQUIRED',
  ]);
  assert.deepEqual(codes('403'), ['AUTHORIZATION_DENIED']);
  assert.deepEqual(codes('409'), [
    'ALREADY_LIVE',
    'COMMAND_REPLAY_CONFLICT',
    'HEAD_MOVED',
    'NOT_SET_UP',
    'PUBLISH_IN_PROGRESS',
  ]);
  for (const code of [
    'ALREADY_LIVE',
    'HEAD_MOVED',
    'NOT_SET_UP',
    'PUBLISH_IN_PROGRESS',
  ]) {
    assert.ok(operation['x-gala-reachable-problems'].includes(code), code);
    const example =
      operation.responses['409'].content['application/problem+json'].examples[
        code
      ].value;
    assert.equal(example.status, 409);
    assert.equal(example.code, code);
    assert.equal(
      example.type,
      `urn:gala:problem:${code.toLowerCase().replaceAll('_', '-')}`,
    );
  }
  // The description states the approval and the restore consequences.
  assert.match(operation.description, /counts as approval/u);
  assert.match(operation.description, /liveUpdate\.unreviewed/u);
  assert.match(operation.description, /replaces a restored version/u);
});

test('SCHEMA-3.63.0: author photo, website read and menu links', async () => {
  const bundle = parseYaml(await readFile('openapi/openapi.yaml', 'utf8'));
  const schemas = bundle.components.schemas;
  const base =
    '/v2/organizations/{organizationId}/publications/{publicationId}';
  const stem = 'OrganizationsByOrganizationIdPublicationsByPublicationId';
  const authorRead = schemas[`Get${stem}AuthorSettingsResponse`];
  assert.ok(authorRead.required.includes('photoSupported'));
  assert.equal(authorRead.properties.photoSupported.type, 'boolean');
  const authorWrite = schemas[`Put${stem}AuthorSettingsByAuthorIdRequest`];
  assert.deepEqual(authorWrite.required, ['displayName', 'biography']);
  assert.equal(
    authorWrite.properties.photo.$ref,
    '#/components/schemas/AuthorPhotoChange',
  );
  const photo = schemas.AuthorPhotoChange;
  assert.deepEqual(photo.properties.action.enum, ['set', 'remove', 'keep']);
  assert.deepEqual(photo.required, ['action']);
  assert.ok(!photo.properties.contentType.enum.includes('application/pdf'));
  assert.ok(!photo.properties.contentType.enum.includes('image/svg+xml'));
  const menu = bundle.paths[`${base}/menu-links`];
  assert.equal(menu.get.operationId, `get${stem}MenuLinks`);
  assert.equal(menu.put.operationId, `put${stem}MenuLinks`);
  assert.equal(schemas.MenuLink.properties.url.maxLength, 2000);
  assert.equal(
    schemas[`Put${stem}MenuLinksRequest`].properties.links.maxItems,
    4,
  );
  const profile = bundle.paths[`${base}/site-profile/from-website`].post;
  assert.equal(profile.operationId, `post${stem}SiteProfileFromWebsite`);
  assert.equal(
    profile['x-gala-capability-key'],
    bundle.paths[`${base}/menu-links`].put['x-gala-capability-key'],
  );
  assert.deepEqual(
    schemas[`Post${stem}SiteProfileFromWebsiteResponse`].properties.source.enum,
    ['MODEL', 'FALLBACK', 'NONE'],
  );
});

test('SCHEMA-3.64.0: ads settings, author create, embeds and a proxy domain', async () => {
  const { bundle } = await readProjections();
  const base =
    '/v2/organizations/{organizationId}/publications/{publicationId}';
  const stem = 'OrganizationsByOrganizationIdPublicationsByPublicationId';
  const check = async (/** @type {string} */ name) =>
    compileResolvedSchema(bundle, { $ref: `#/components/schemas/${name}` });

  // Ads settings mirror the analytics pair.
  const ads = bundle.paths[`${base}/ads-settings`];
  assert.deepEqual(Object.keys(ads).sort(), ['get', 'put']);
  assert.equal(ads.get.operationId, `get${stem}AdsSettings`);
  assert.equal(ads.put.operationId, `put${stem}AdsSettings`);
  const adsRead = await check(`Get${stem}AdsSettingsResponse`);
  const off = {
    enabled: false,
    provider: 'google-adsense',
    publisherId: null,
    openChange: null,
    setUp: true,
  };
  assert.equal(adsRead(off), true);
  assert.equal(
    adsRead({ ...off, enabled: true, publisherId: 'ca-pub-1234567890123456' }),
    true,
  );
  assert.equal(adsRead({ ...off, publisherId: 'ca-pub-123' }), false);
  assert.equal(adsRead({ ...off, provider: 'other' }), false);
  assert.equal(adsRead({ ...off, extra: 1 }), false);
  const adsWrite = await check(`Put${stem}AdsSettingsRequest`);
  assert.equal(adsWrite({ enabled: false }), true);
  assert.equal(
    adsWrite({ enabled: true, publisherId: 'ca-pub-1234567890123456' }),
    true,
  );
  assert.equal(adsWrite({ enabled: true }), false);
  assert.equal(adsWrite({ enabled: true, publisherId: 'ca-pub-1' }), false);
  assert.equal(
    adsWrite({ enabled: true, publisherId: 'ca-pub-12345678901234567' }),
    false,
  );
  assert.equal(adsWrite({ publisherId: 'ca-pub-1234567890123456' }), false);
  assert.equal(
    adsWrite({
      enabled: false,
      provider: 'google-adsense',
    }),
    false,
  );

  // Author create.
  const create = bundle.paths[`${base}/author-settings`].post;
  assert.equal(create.operationId, `post${stem}AuthorSettings`);
  assert.equal(
    create['x-gala-capability-key'],
    bundle.paths[`${base}/author-settings/{authorId}`].put[
      'x-gala-capability-key'
    ],
  );
  const createRequest = await check(`Post${stem}AuthorSettingsRequest`);
  assert.equal(createRequest({ displayName: 'Ada Writer' }), true);
  assert.equal(createRequest({}), false);
  assert.deepEqual(
    bundle.components.schemas[`Post${stem}AuthorSettingsRequest`].properties
      .displayName['x-gala-graphemeLength'],
    { minimum: 1, maximum: 120 },
  );
  assert.equal(createRequest({ displayName: 'Ada', biography: 'x' }), false);
  const createResponse = await check(`Post${stem}AuthorSettingsResponse`);
  assert.equal(
    createResponse({
      id: '018f0000-0000-7000-8000-000000000001',
      displayName: 'Ada Writer',
      biography: '',
    }),
    true,
  );
  assert.equal(createResponse({ displayName: 'Ada', biography: '' }), false);

  // Publication profile `embeds`.
  const entry = await check('ContentChangePublicationProfileEntry');
  assert.equal(
    entry({ embeds: { allowedOrigins: ['https://example.com'] } }),
    true,
  );
  assert.equal(entry({ embeds: null }), true);
  assert.equal(entry({ embeds: { allowedOrigins: [] } }), false);
  assert.equal(
    entry({ embeds: { allowedOrigins: ['https://example.com/x'] } }),
    false,
  );

  // Custom domain with a path behind the owner's proxy.
  const domainRequest = await check(`Post${stem}DomainsRequest`);
  assert.equal(domainRequest({ hostname: 'example.com' }), true);
  assert.equal(
    domainRequest({ hostname: 'example.com', path: '/blog/' }),
    true,
  );
  assert.equal(
    domainRequest({ hostname: 'example.com', path: '/a/b-c/d.e/' }),
    true,
  );
  for (const path of [
    '/',
    'blog/',
    '/blog',
    '/Blog/',
    '/a/../',
    '/./',
    '/a//b/',
    '/.a/',
  ]) {
    assert.equal(domainRequest({ hostname: 'example.com', path }), false, path);
  }
  assert.equal(
    domainRequest({ hostname: 'example.com', path: `/${'a'.repeat(199)}/` }),
    false,
  );
  const binding = bundle.components.schemas.DomainBinding;
  assert.ok(binding.required.includes('connection'));
  assert.ok(binding.required.includes('publicBase'));
  assert.ok(!binding.required.includes('originBase'));
  assert.deepEqual(bundle.components.schemas.DomainConnection.enum, [
    'pages',
    'proxy',
  ]);
  assert.deepEqual(
    bundle.components.schemas.DomainProxyCheckFailure.properties.reason.enum,
    ['PROXY_UNREACHABLE', 'PROXY_WRONG_CONTENT', 'PROXY_REDIRECTED'],
  );
  const domainPost = bundle.paths[`${base}/domains`].post;
  assert.ok(domainPost['x-gala-reachable-problems'].includes('PATH_INVALID'));
  assert.ok(
    domainPost.responses['422']['x-gala-problem-codes'].includes(
      'PATH_INVALID',
    ),
  );
});

test('SCHEMA-3.65.0: the post plan operations and the plan interview kinds', async () => {
  const bundle = parseYaml(await readFile('openapi/openapi.yaml', 'utf8'));
  const schemas = bundle.components.schemas;
  const base =
    '/v2/organizations/{organizationId}/publications/{publicationId}';
  const stem = 'OrganizationsByOrganizationIdPublicationsByPublicationId';
  const interviewCapability =
    bundle.paths[`${base}/interviews`].post['x-gala-capability-key'];
  assert.equal(interviewCapability, 'publication.source.write');
  /** @type {[string, string, string][]} */
  const expected = [
    ['/post-plan-policy', 'get', `get${stem}PostPlanPolicy`],
    ['/post-plan', 'get', `get${stem}PostPlan`],
    ['/post-plan', 'post', `post${stem}PostPlan`],
    ['/post-plan/reading', 'put', `put${stem}PostPlanReading`],
    ['/post-plan/questions', 'post', `post${stem}PostPlanQuestions`],
    ['/post-plan/review', 'put', `put${stem}PostPlanReview`],
    [
      '/post-plan/posts/{postId}/answers',
      'put',
      `put${stem}PostPlanPostsByPostIdAnswers`,
    ],
    [
      '/post-plan/posts/{postId}:draft',
      'post',
      `post${stem}PostPlanPostsByPostIdDraft`,
    ],
    ['/post-plan', 'delete', `delete${stem}PostPlan`],
  ];
  for (const [route, method, operationId] of expected) {
    const operation = bundle.paths[`${base}${route}`][method];
    assert.equal(operation.operationId, operationId);
    assert.equal(operation['x-gala-capability-key'], interviewCapability);
  }
  const draft = bundle.paths[`${base}/post-plan/posts/{postId}:draft`].post;
  assert.deepEqual(draft.responses['429']['x-gala-problem-codes'], [
    'QUOTA_EXHAUSTED',
  ]);
  assert.ok(draft.responses['429'].headers['Retry-After']);
  assert.ok(
    draft['x-gala-reachable-problems'].includes('BUDGET_EXHAUSTED') &&
      draft['x-gala-reachable-problems'].includes('PLAN_REQUIRED') &&
      draft['x-gala-reachable-problems'].includes('CAPABILITY_UNAVAILABLE'),
  );
  assert.ok(bundle.paths[`${base}/post-plan`].delete.responses['204']);
  assert.deepEqual(schemas.PostPlanState.enum, [
    'READING',
    'CONFIRM_READING',
    'AWAITING_QUESTIONS',
    'REVIEWING',
    'PLAN_REVIEW',
    'ACTIVE',
    'FAILED',
  ]);
  assert.deepEqual(schemas.PostPlanPostState.enum, [
    'QUEUED',
    'ASKING',
    'NEEDS_ANSWERS',
    'READY',
    'DRAFTING',
    'DRAFT_READY',
    'FAILED',
  ]);
  assert.ok(schemas.PostPlan.required.includes('version'));
  assert.deepEqual(
    bundle.paths[`${base}/post-plan/review`].put['x-gala-state-guards'],
    ['PostPlan:PLAN_REVIEW', 'PostPlan:ACTIVE'],
  );
  assert.ok(schemas.PostPlan.required.includes('failure'));
  assert.ok(schemas.PostPlanPost.required.includes('failure'));
  assert.equal(schemas.PostPlanQuestions.properties.lines.maxItems, 200);
  assert.equal(schemas.PostPlanReading.properties.facts.maxItems, 120);
  assert.equal(schemas.PostPlanCreate.oneOf.length, 2);
  assert.equal(
    schemas.PostPlanReview.properties.cadence.$ref,
    '#/components/schemas/PostPlanCadence',
  );
  assert.deepEqual(
    schemas.PostPlanCadence.properties.weekdays.uniqueItems,
    true,
  );
  assert.ok(schemas.InterviewCaptureKind.enum.includes('PLAN'));
  assert.ok(schemas.InterviewUnitKind.enum.includes('PLAN_POST'));
  assert.ok(!schemas.InterviewCaptureRequestKind.enum.includes('PLAN'));
  assert.equal(
    schemas.InterviewCaptureRequest.properties.kind.$ref,
    '#/components/schemas/InterviewCaptureRequestKind',
  );
  assert.equal(
    schemas.InterviewCreate.properties.capture.$ref,
    '#/components/schemas/InterviewCaptureRequest',
  );
  assert.equal(schemas.Interview.properties.plannedDate.format, 'date');
  assert.equal(schemas.InterviewListItem.properties.plannedDate.format, 'date');
  assert.ok(!schemas.Interview.required.includes('plannedDate'));
});

test('SCHEMA-3.67.0: the OAuth connector operations, scopes and connected apps', async () => {
  const { bundle, catalog } = await readProjections();
  const rows = /** @type {JsonObject[]} */ (catalog.operations);
  /**
   * @param {string} operationId operation ID
   * @returns {JsonObject} its catalog row
   */
  const rowOf = (operationId) => {
    const row = rows.find((candidate) => candidate.operationId === operationId);
    assert.ok(row, operationId);
    return row;
  };
  /** @type {Array<[string, string, string, string, string]>} */
  const expected = [
    [
      'getOauthAuthorize',
      'GET',
      '/v2/oauth/authorize',
      'oauth-redirect',
      '302',
    ],
    [
      'getOauthAuthorizationRequestsByRequestId',
      'GET',
      '/v2/oauth/authorization-requests/{requestId}',
      'query',
      '200',
    ],
    [
      'postOauthAuthorizationRequestsByRequestIdApprove',
      'POST',
      '/v2/oauth/authorization-requests/{requestId}:approve',
      'protocol',
      '200',
    ],
    [
      'postOauthAuthorizationRequestsByRequestIdDeny',
      'POST',
      '/v2/oauth/authorization-requests/{requestId}:deny',
      'protocol',
      '200',
    ],
    ['postOauthToken', 'POST', '/v2/oauth/token', 'protocol', '200'],
    [
      'postOauthRegister',
      'POST',
      '/v2/oauth/register',
      'oauth-registration',
      '201',
    ],
    ['postOauthRevoke', 'POST', '/v2/oauth/revoke', 'delete', '204'],
    ['getSelfConnectedApps', 'GET', '/v2/self/connected-apps', 'query', '200'],
    [
      'postSelfConnectedAppsByConnectionIdRevoke',
      'POST',
      '/v2/self/connected-apps/{connectionId}:revoke',
      'delete',
      '204',
    ],
  ];
  for (const [operationId, method, route, category, status] of expected) {
    const row = rowOf(operationId);
    assert.equal(row.method, method);
    assert.equal(row.path, route);
    assert.equal(row.capabilityKey, null);
    assert.equal(row.assuranceClass, 'SESSION');
    assert.equal(row.actionGrant, 'none');
    assert.equal(row.apiKeyScope, null);
    const operation = operationAt(bundle, method, route);
    assert.equal(operation['x-gala-success-category'], category);
    assert.ok(operation.responses[status], operationId);
  }
  /** @type {Array<[string, number]>} */
  const securityCounts = [
    ['getOauthAuthorize', 0],
    ['postOauthToken', 0],
    ['postOauthRegister', 0],
    ['postOauthRevoke', 0],
    ['postOauthAuthorizationRequestsByRequestIdApprove', 1],
    ['getSelfConnectedApps', 1],
  ];
  for (const [operationId, count] of securityCounts) {
    const row = rowOf(operationId);
    const operation = operationAt(bundle, String(row.method), String(row.path));
    assert.equal(operation.security.length, count, operationId);
  }
  for (const operationId of [
    'postOauthToken',
    'postOauthRegister',
    'postOauthRevoke',
  ]) {
    const row = rowOf(operationId);
    const operation = operationAt(bundle, String(row.method), String(row.path));
    assert.equal(
      operation.responses['400'].content['application/json'].schema.$ref,
      '#/components/schemas/OAuthError',
    );
  }
  assert.deepEqual(bundle.components.schemas.ConnectorScope.enum, [
    'read',
    'content:write',
    'publish',
    'comments',
  ]);
  const base = 'OrganizationsByOrganizationIdPublicationsByPublicationId';
  assert.equal(rowOf(`get${base}ContentDocuments`).apiKeyScope, 'read');
  assert.equal(rowOf(`get${base}PostPlan`).apiKeyScope, 'content:write');
  assert.equal(rowOf(`get${base}PostPlanPolicy`).apiKeyScope, 'content:write');
});

test('SCHEMA-3.68.0: the organization model key operations and the policy modelSource', async () => {
  const { bundle, catalog } = await readProjections();
  const rows = /** @type {JsonObject[]} */ (catalog.operations);
  const route = '/v2/organizations/{organizationId}/model-key';
  const stem = 'OrganizationsByOrganizationIdModelKey';
  /** @type {Array<[string, string, string, string]>} */
  const expected = [
    ['get', `get${stem}`, 'query', '200'],
    ['put', `put${stem}`, 'protocol', '200'],
    ['delete', `delete${stem}`, 'delete', '204'],
  ];
  for (const [method, operationId, category, success] of expected) {
    const operation = bundle.paths[route][method];
    assert.equal(operation.operationId, operationId);
    assert.equal(
      operation['x-gala-capability-key'],
      'organization.settings.manage',
    );
    assert.equal(operation['x-gala-success-category'], category);
    assert.ok(operation.responses[success], operationId);
    // Session only: no admin API key, no scope, no step-up beyond the session.
    assert.deepEqual(operation.security, [{ browserSession: [] }]);
    assert.equal(operation['x-gala-api-key-scope'], undefined);
    const row = rows.find((candidate) => candidate.operationId === operationId);
    assert.ok(row, operationId);
    assert.equal(row.apiKeyScope, null);
    assert.equal(row.assuranceClass, 'SESSION');
    assert.equal(row.capabilityKey, 'organization.settings.manage');
  }
  const put = bundle.paths[route].put;
  assert.deepEqual(put.responses['422']['x-gala-problem-codes'], [
    'MODEL_KEY_REJECTED',
  ]);
  assert.deepEqual(put.responses['503']['x-gala-problem-codes'], [
    'PROVIDER_UNAVAILABLE',
  ]);
  assert.deepEqual(
    bundle.paths[route].get.responses['404']['x-gala-problem-codes'],
    ['MODEL_KEY_NOT_FOUND', 'RESOURCE_NOT_FOUND'],
  );
  assert.ok(bundle.paths[route].delete.responses['404']);
  const schemas = bundle.components.schemas;
  assert.deepEqual(schemas.ModelKeyProvider.enum, ['ANTHROPIC']);
  assert.deepEqual(schemas.ModelSource.enum, ['OWN_KEY', 'PLATFORM', 'NONE']);
  assert.deepEqual(schemas.OrganizationModelKey.properties.state.enum, [
    'ACTIVE',
    'REFUSED',
  ]);
  assert.deepEqual(
    Object.keys(schemas.OrganizationModelKey.properties).sort(),
    ['addedAt', 'hint', 'provider', 'refusedAt', 'state'],
  );
  assert.deepEqual(schemas.OrganizationModelKey.required, [
    'provider',
    'hint',
    'state',
    'addedAt',
  ]);
  const apiKey = schemas.OrganizationModelKeyRequest.properties.apiKey;
  assert.equal(apiKey.writeOnly, true);
  assert.equal(apiKey.minLength, 20);
  assert.equal(apiKey.maxLength, 400);
  assert.deepEqual(schemas.OrganizationModelKeyRequest.required, [
    'provider',
    'apiKey',
  ]);
  for (const policy of ['PostPlanPolicy', 'InterviewPolicy']) {
    assert.equal(
      schemas[policy].properties.modelSource.$ref,
      '#/components/schemas/ModelSource',
    );
    assert.ok(!schemas[policy].required.includes('modelSource'), policy);
  }
});

test('SCHEMA-3.70.0: Google sign-in, the held repository and the held sites operator tools', async () => {
  const { bundle, catalog } = await readProjections();
  const rows = /** @type {JsonObject[]} */ (catalog.operations);
  const github = bundle.paths['/v2/authentication/github/transactions'].post;
  const google = bundle.paths['/v2/authentication/google/transactions'].post;
  assert.equal(google.operationId, 'postAuthenticationGoogleTransactions');
  assert.deepEqual(google.security, github.security);
  assert.deepEqual(google.parameters, github.parameters);
  assert.deepEqual(
    bundle.components.schemas.PostAuthenticationGoogleTransactionsRequest
      .properties.purpose,
    bundle.components.schemas.PostAuthenticationGithubTransactionsRequest
      .properties.purpose,
  );
  const callback = bundle.paths['/v2/callbacks/google/sign-in'].get;
  assert.equal(callback.operationId, 'getCallbacksGoogleSignIn');
  assert.deepEqual(callback.security, []);
  assert.ok(callback.responses['303']);
  const schemas = bundle.components.schemas;
  assert.deepEqual(schemas.SignInProvider.enum, ['github', 'google']);
  assert.deepEqual(schemas.PrincipalSummary.required, ['login']);
  for (const name of ['PrincipalSummary', 'GetSelfAuthenticatorsResponse']) {
    assert.equal(
      schemas[name].properties.signInProvider.$ref,
      '#/components/schemas/SignInProvider',
    );
    assert.ok(!schemas[name].required.includes('signInProvider'), name);
  }
  const held =
    bundle.paths[
      '/v2/organizations/{organizationId}/publications/{publicationId}/held-repository'
    ].post;
  assert.equal(
    held['x-gala-capability-key'],
    'publication.integrations.manage',
  );
  assert.ok(held.responses['202']);
  assert.deepEqual(held.security, [{ browserSession: [] }]);
  const codes = {
    403: 'HELD_SITE_ACCOUNT_RESTRICTED',
    409: 'HELD_SITE_ALREADY_EXISTS',
    429: 'HELD_SITE_DAILY_CAP_REACHED',
    503: 'HELD_SITE_UNAVAILABLE',
  };
  for (const [status, code] of Object.entries(codes)) {
    assert.ok(held.responses[status]['x-gala-problem-codes'].includes(code));
  }
  /** @type {Array<[string, string, string]>} */
  const operators = [
    ['/v2/platform/held-sites', 'get', 'getPlatformHeldSites'],
    [
      '/v2/platform/held-sites/{publicationId}:take-down',
      'post',
      'postPlatformHeldSitesByPublicationIdTakeDown',
    ],
  ];
  for (const [route, method, operationId] of operators) {
    const operation = bundle.paths[route][method];
    assert.equal(operation.operationId, operationId);
    assert.equal(
      operation['x-gala-capability-key'],
      'platform.heldsites.manage',
    );
    assert.deepEqual(operation.security, [{ browserSession: [] }]);
    const row = rows.find((candidate) => candidate.operationId === operationId);
    assert.ok(row, operationId);
    assert.equal(row.capabilityKey, 'platform.heldsites.manage');
  }
});
