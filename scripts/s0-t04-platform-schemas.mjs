/**
 * Create the three S0-T04 platform schemas.
 *
 * @param {object} language schema construction language
 * @param {Function} language.rootSchema root-schema constructor
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.arrayOf bounded-array constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, Record<string, unknown>>} schemas by output filename
 */
export function createPlatformSchemas(language) {
  const { rootSchema, ref, arrayOf, closedObject, graphemeBound } = language;

  const int64 = {
    type: 'string',
    pattern: '^(?:0|-?[1-9][0-9]*)$',
    format: 'gala-int64',
    description:
      'Canonical signed 64-bit decimal string; range is checked by the semantic validator.',
  };

  const problemUrn = {
    type: 'string',
    format: 'uri',
    pattern: '^urn:gala:problem:[a-z0-9]+(?:-[a-z0-9]+)*$',
  };

  const problemHttpsType = {
    allOf: [ref('urlHttps')],
    type: 'string',
    pattern: '^https://[^#]+$',
  };

  const problemCode = {
    allOf: [ref('plainLabel')],
    type: 'string',
    pattern: '^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$',
  };

  const serviceOrigin = {
    allOf: [ref('urlHttps')],
    type: 'string',
    pattern: '^https://[^/?#]+$',
    description:
      'Absolute credential-free HTTPS origin with no path, query or fragment.',
  };

  const publicRecoveryBase = {
    allOf: [ref('urlHttps')],
    type: 'string',
    pattern: '^https://[^/?#]+/account/recover$',
  };

  const transactionalLinkBase = {
    allOf: [ref('urlHttps')],
    type: 'string',
    pattern: '^https://[^/?#]+/t$',
  };

  const runtimePayloadDigest = {
    type: 'string',
    pattern: '^sha256:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$',
    description:
      'Tagged SHA-256 encoded as the canonical 43-character base64url representation without padding.',
  };

  const fieldError = closedObject(
    {
      pointer: { type: 'string', minLength: 1, maxLength: 1024 },
      code: ref('problemCode'),
      reason: {
        type: 'string',
        enum: [
          'AUTHOR_EDITED',
          'BRANCH_PROTECTION',
          'REPOSITORY_ARCHIVED',
          'INSTALLATION_SUSPENDED',
          'WORKFLOWS_PERMISSION_MISSING',
          'AUTHORIZATION_LOST',
          'FORBIDDEN',
        ],
        description:
          "SCHEMA-3.9.0, optional: why a REPOSITORY_NEEDS_UPDATE error needs the author. AUTHOR_EDITED: a managed file was changed in a way only the author may resolve. BRANCH_PROTECTION: GitHub refused Galascribe's own commit. REPOSITORY_ARCHIVED: the repository is archived. INSTALLATION_SUSPENDED: the GitHub App installation is suspended. WORKFLOWS_PERMISSION_MISSING: the installation has not accepted the workflows permission. AUTHORIZATION_LOST: Galascribe lost its GitHub authorization. FORBIDDEN: GitHub refused for another permission reason. Absent from older servers and for other codes; a client shows a generic sentence for a value it does not know.",
      },
      paths: {
        type: 'array',
        items: { type: 'string', minLength: 1, maxLength: 512 },
        minItems: 0,
        maxItems: 50,
        description:
          'SCHEMA-3.9.0, optional: the managed repository file paths the error is about, as the App lists them. Absent from older servers.',
      },
    },
    ['pointer', 'code'],
  );

  const registeredEventPayload = closedObject(
    {
      transitionId: ref('stableId'),
      commandId: ref('stableId'),
      fromState: ref('plainLabel'),
      toState: ref('plainLabel'),
      transitionedAt: ref('rfc3339'),
      reasonCode: ref('plainLabel'),
      evidenceDigest: ref('digest'),
    },
    ['transitionId', 'commandId', 'fromState', 'toState', 'transitionedAt'],
    {
      $comment:
        'DEC-101 keeps aggregate identity, type and version exclusively in the envelope. S0-T08 binds this closed transition shape to each registered MVP action.',
    },
  );

  return {
    'problem.schema.json': rootSchema(
      'problem',
      {
        type: ref('problemType'),
        title: graphemeBound(ref('plainText'), 1, 120),
        status: { type: 'integer', minimum: 400, maximum: 599 },
        code: ref('problemCode'),
        detail: graphemeBound(ref('plainText'), 0, 500),
        instance: ref('canonicalRoute'),
        correlationId: ref('stableId'),
        operationId: ref('stableId'),
        retryable: { type: 'boolean' },
        errors: arrayOf(ref('fieldError'), 0, 100),
        expectedBase: {
          allOf: [ref('urlHttps')],
          maxLength: 2_048,
          description:
            'SCHEMA-3.17.0, optional, carried by a CANONICAL_BASE_MISMATCH problem and absent from every other: the address the site is served from right now and so the canonical base its publication profile must carry (the active custom domain once the domain redirects the project path, otherwise the github.io address).',
        },
        profileBase: {
          type: 'string',
          maxLength: 2_048,
          description:
            'SCHEMA-3.17.0, optional, carried by a CANONICAL_BASE_MISMATCH problem and absent from every other: the canonical base the publication profile (`gala/publication.json`) carries now, as written. A string rather than an https URL because the mismatch can be a value that is not one (for example an http address).',
        },
        domainState: {
          type: 'string',
          minLength: 1,
          maxLength: 80,
          description:
            "SCHEMA-3.17.0, optional, carried by a CANONICAL_BASE_MISMATCH problem and absent from every other: the state of the site's custom-domain binding that decided `expectedBase` (a `DomainBindingState` value such as `CERTIFICATE_PENDING` or `ACTIVE`), absent when the site has no custom domain. A client shows a value it does not know as is.",
        },
        changeIds: {
          ...arrayOf(ref('stableId'), 1, 20, true),
          description:
            "SCHEMA-3.35.0, optional, carried by a CANONICAL_BASE_MISMATCH problem and absent from every other: the ids of the waiting changes whose saved copy of `gala/publication.json` carries a different site address than the one the site is served at, in request order (the same id format as the publish request's `changeIds`). Present only when the server could not rewrite those changes' address itself right now (publish again in a moment) or when main itself still carries the old address.",
        },
        platformMessage: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description:
            "SCHEMA-3.37.0, optional, carried by a SYNDICATION_CREDENTIAL_REJECTED problem and absent from every other: the platform's own words for why it refused the credential, at most 500 characters, for the author to read as the platform's message (for example `Bad credentials`). It never contains the credential.",
        },
        postCount: {
          type: 'integer',
          minimum: 1,
          description:
            'SCHEMA-3.82.0, optional, carried by an AUTHOR_IN_USE problem and absent from every other: how many posts name the author.',
        },
        details: {
          type: 'object',
          description:
            'SCHEMA-3.25.1, optional, carried by a PAGE_LOSS_GUARD problem and absent from every other: the counts behind the refusal, the same members as the `PageLossGuardDetails` operation `reasonDetails`. The candidate build has fewer pages than the last successful deployment; `lostPageCount` is `previousPageCount - candidatePageCount` and `permittedLoss` is the loss the platform settings allow.',
          required: [
            'previousPageCount',
            'candidatePageCount',
            'lostPageCount',
            'permittedLoss',
          ],
          properties: {
            previousPageCount: { type: 'integer', minimum: 0 },
            candidatePageCount: { type: 'integer', minimum: 0 },
            lostPageCount: { type: 'integer', minimum: 0 },
            permittedLoss: { type: 'integer', minimum: 0 },
          },
          additionalProperties: false,
        },
        remedy: graphemeBound(
          {
            ...ref('plainText'),
            description:
              'SCHEMA-3.17.0, optional, carried by a CANONICAL_BASE_MISMATCH problem and absent from every other: one sentence, written for the author, saying what resolves the mismatch. A client may render it verbatim.',
          },
          1,
          500,
        ),
      },
      [
        'type',
        'title',
        'status',
        'code',
        'detail',
        'correlationId',
        'retryable',
        'errors',
      ],
      {
        problemType: {
          oneOf: [ref('problemHttpsType'), ref('problemUrn')],
        },
        problemHttpsType,
        problemUrn,
        problemCode,
        fieldError,
      },
    ),
    'event-envelope.schema.json': rootSchema(
      'event-envelope',
      {
        eventId: ref('stableId'),
        eventType: ref('plainLabel'),
        eventVersion: {
          type: 'integer',
          minimum: 1,
          maximum: 2_147_483_647,
        },
        occurredAt: ref('rfc3339'),
        producer: ref('plainLabel'),
        aggregateType: ref('plainLabel'),
        aggregateId: ref('stableId'),
        aggregateVersion: ref('int64'),
        organizationId: ref('stableId'),
        publicationId: ref('stableId'),
        correlationId: ref('stableId'),
        causationId: ref('stableId'),
        payloadSchemaId: ref('urn'),
        payloadVersion: {
          type: 'integer',
          minimum: 1,
          maximum: 2_147_483_647,
        },
        payload: ref('registeredEventPayload'),
      },
      [
        'eventId',
        'eventType',
        'eventVersion',
        'occurredAt',
        'producer',
        'aggregateType',
        'aggregateId',
        'aggregateVersion',
        'correlationId',
        'causationId',
        'payloadSchemaId',
        'payloadVersion',
        'payload',
      ],
      { int64, registeredEventPayload },
      {
        $comment:
          'S0-T08 enforces action registration, payload-schema identity, version and organization/publication scope requiredness.',
      },
    ),
    'public-runtime-origins.schema.json': rootSchema(
      'public-runtime-origins',
      {
        environment: ref('plainLabel'),
        generation: ref('stableId'),
        appOrigin: ref('serviceOrigin'),
        apiOrigin: ref('serviceOrigin'),
        schemaDocsOrigin: ref('serviceOrigin'),
        publicRecoveryBase: ref('publicRecoveryBase'),
        transactionalLinkBase: ref('transactionalLinkBase'),
        sourceCatalogGeneration: ref('stableId'),
        sourceCatalogDigest: ref('digest'),
        appArtifactDigest: ref('digest'),
        issuedAt: ref('rfc3339'),
        expiresAt: ref('rfc3339'),
        payloadDigest: ref('runtimePayloadDigest'),
      },
      [
        'environment',
        'generation',
        'appOrigin',
        'apiOrigin',
        'schemaDocsOrigin',
        'publicRecoveryBase',
        'transactionalLinkBase',
        'sourceCatalogGeneration',
        'sourceCatalogDigest',
        'appArtifactDigest',
        'issuedAt',
        'expiresAt',
        'payloadDigest',
      ],
      {
        serviceOrigin,
        publicRecoveryBase,
        transactionalLinkBase,
        runtimePayloadDigest,
      },
      {
        $comment:
          'The semantic validator enforces a positive validity window of at most 300 seconds, the self-excluding payload digest and exact App artifact/environment/generation binding on every use.',
      },
    ),
  };
}
