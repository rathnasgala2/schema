import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

/** @typedef {Record<string, any>} JsonObject */

const bundle = /** @type {JsonObject} */ (
  parseYaml(await readFile('openapi/openapi.yaml', 'utf8'))
);

test('3.87.0 delivery failures: a fixed window whose counts add up', () => {
  const operation = bundle.paths['/v2/platform/webhook-delivery-failures'].get;
  assert.equal(operation.operationId, 'getPlatformWebhookDeliveryFailures');
  assert.equal(operation['x-gala-capability-key'], 'platform.webhooks.view');
  assert.deepEqual(
    operation.parameters.filter(
      (/** @type {JsonObject} */ parameter) => parameter.in === 'query',
    ),
    [],
  );

  const response =
    bundle.components.schemas.GetPlatformWebhookDeliveryFailuresResponse;
  assert.equal(response.additionalProperties, false);
  assert.deepEqual(
    [...response.required].sort(),
    Object.keys(response.properties).sort(),
  );
  assert.equal(response.properties.byStatus.maxItems, 50);

  const examples =
    operation.responses['200'].content['application/json'].examples;
  assert.deepEqual(Object.keys(examples).sort(), ['empty', 'nominal']);
  for (const { value } of Object.values(examples)) {
    const codes = value.byStatus.map(
      (/** @type {JsonObject} */ row) => row.statusCode,
    );
    assert.deepEqual(
      codes,
      [...codes].sort((left, right) => left - right),
    );
    assert.equal(
      value.total,
      value.waiting +
        value.redelivered +
        value.redeliveryFailed +
        value.notRetryable,
    );
    assert.equal(
      value.total,
      value.byStatus.reduce(
        (/** @type {number} */ sum, /** @type {JsonObject} */ row) =>
          sum + row.count,
        0,
      ),
    );
  }
});
