import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

import { Ajv2020 } from 'ajv/dist/2020.js';
import formatsPlugin from 'ajv-formats';

import { materializeFixture } from '../scripts/generate-fixture-corpus.mjs';
import {
  canonicalizeJcs,
  canonicalizeJcsBytes,
} from '../src/internal/canonical-jcs.js';
import { validateGalaFormat } from '../src/internal/format-validators.js';
import { graphemeLength17 } from '../src/internal/unicode17.js';

// SCHEMA-3.8.0: the reviewed hashes below include the additive Editorial
// package admission across build/deployment artifacts and the immutable
// composition/theme-contract immutable-ID roots' closed generation-4 branches.
const T03_SCHEMA_HASHES = {
  'adapter-capability':
    // SCHEMA-2.10.0 LOCAL-62: x-gala-decision-phase annotations on every
    // capabilityDecision member plus the Pages required-set relaxation.
    // Review fix: the capabilityDecision description previously claimed
    // decisionDigest is "computed over the issuance-phase record only" with
    // deploy-phase members "never part of that digest input" -- false: the
    // reference projector (src/internal/digest-profiles.js) and the shipped
    // capability-decision-github-pages vector both include deploy-phase
    // members in the digest input when present. Corrected to state actual
    // behavior and flag LOCAL-62(b) (phase-scoped digest enforcement) as
    // still open, not silently closed by this annotation alone.
    //
    // 2026-09-25 code-discipline review, SCH-C3: destinationIdentity's
    // baseUrl gained the same 2048-byte cap the deployment-* roots already
    // had, positiveInt64/githubPositiveDecimal gained real upper bounds, and
    // githubRepositoryCoordinate was reconciled to the description-bearing,
    // ASCII-length-checked form -- see schemas:shared-defs:check.
    //
    // 3.17.0: destinationIdentity gains the optional verificationBaseUrl (the
    // address a deploy is verified at while it differs from the build base;
    // inside the capability decision record, so inside decisionDigest when
    // present). Additive; the deployment-* roots move with it.
    '1960be4e81ce18d0b57ab0ca6e531931fe32ae3d486f9fc2efd86d752981c0e1',
  appearance:
    // 2026-09-25 code-discipline review, SCH-C3: colorMode and
    // semanticTokens reconciled to the build-input root's wording/shape.
    //
    // SCHEMA-3.3.0: optional closed attribution { showMadeWith } (new
    // $defs/attribution, shared byte-for-byte with build-input). Additive.
    //
    // 3.10.0 (reviewed 2026-10-12): $defs/semanticTokens, which only admitted
    // `{}`, becomes the closed publication palette (optional accent, canvas
    // and text, each {light, dark} of lowercase #rrggbb); `{}` stays valid.
    // Shared byte-for-byte with build-input. Additive.
    //
    // Unreleased (reviewed 2026-12-23): optional `mediaColor`, `theme` or
    // `original`. Additive.
    '0fc49c1cc714cd0270db8d7acd0a0c6b0e86a982cbe85e1d3f6f3b9ff7fbb3f3',
  'artifact-manifest':
    // SCHEMA-2.10.0: $comment updated to note the standalone build-provenance
    // root alongside the unchanged internal #/$defs/buildProvenance nesting.
    //
    // 2026-09-25 code-discipline review, SCH-C3: positiveInt64,
    // githubPositiveDecimal and githubRepositoryCoordinate reconciled (see
    // adapter-capability above); githubActionsArtifactId now delegates to
    // githubPositiveDecimal by $ref instead of repeating its body;
    // renderPolicyIdentity/reproducibleBuildRecord renamed to
    // manifestRenderPolicyIdentity/manifestReproducibleBuildRecord to
    // disambiguate from the deployment-* roots' record-shaped variants.
    //
    // SCHEMA-2.17.0: manifestRoute/manifestAsset's shared mediaType enum
    // (MANIFEST_MEDIA_TYPES) gains image/gif, audio/mpeg, audio/mp4,
    // audio/ogg, audio/wav, video/mp4, video/webm for pass-through media
    // referenced from article bodies. Additive (enum widened); the
    // byte-identical build-provenance.schema.json copy moves with it.
    //
    // 3.32.0 (reviewed 2026-11-03): MANIFEST_MEDIA_TYPES gains application/pdf
    // for PDF file downloads attached to a post (the build-provenance copy
    // moves with it). Additive (enum widened).
    '9bcf0c1ca8ad36e4cd29b3a0ab706480c3263b4be2abc04e85ee4c80a03956fe',
  author: '86774ba476ba5a11b298bdca0d949d2584bd698d375e4b5dbeac6203d5133730',
  'build-input':
    // 2026-09-25 code-discipline review, SCH-C3: adapterIdentity renamed to
    // authoredAdapterIdentity (build-input's closed 3-adapter enum is
    // deliberately narrower than the open plainLabel the capability/record
    // roots use); colorMode, semanticTokens, navigationItem, navigationLeaf,
    // githubPositiveDecimal, positiveInt64 and renderPolicyIdentity
    // reconciled with their sibling roots (see adapter-capability and
    // artifact-manifest above).
    //
    // SCHEMA-2.17.0: contentBuildRecord gains the optional media array
    // (new $defs/contentBuildMediaFile: path, sourceDigest, mediaType,
    // byteLength, the same closed media types as artifact-manifest's
    // widened list minus SVG, per-mediaType byteLength bound). Additive
    // (new optional property, new $defs entry).
    //
    // SCHEMA-3.3.0: appearanceNormalized gains the optional attribution and
    // contentFrontmatterNormalized admits kind edition with the closed
    // edition block (new $defs attribution and contentEdition, shared with
    // appearance and content-frontmatter). Additive.
    //
    // 3.10.0 (reviewed 2026-10-12): the same $defs/semanticTokens palette
    // body as appearance (see above). Additive.
    //
    // 3.12.0 (reviewed 2026-10-13): contentFrontmatterNormalized gains the
    // optional closed seo block (new $defs/contentSeo, shared with
    // content-frontmatter). Additive.
    //
    // 3.16.0: the analytics module (see schema CHANGELOG) and the optional
    // closed policies member (new $defs/policiesNormalized and
    // policyPageNormalized: a title and a renderableBody per page). Additive.
    //
    // 3.21.0 (reviewed 2026-10-27): the normalized frontmatter gains the
    // optional translationOf slug and its article-only rule. Additive.
    //
    // 3.22.0 (reviewed 2026-10-27): the normalized publication gains the
    // optional sharing and contactForm members (new $defs/sharing and
    // $defs/contactFormNormalized, the latter carrying the optional rendered
    // intro), its newsletter becomes the shared link-or-Galascribe union
    // (new $defs/newsletter), and the embedded interactions config gains the
    // optional follows member. Additive.
    //
    // 3.25.0 (reviewed 2026-10-29): the content record gains the optional deleteDate (new $defs/deleteDate) and the normalized publication gains the optional listing, aiRights and performance members (new $defs). Additive.
    //
    // 3.26.0 (reviewed 2026-10-30): the normalized publication gains the optional listen switch (new $defs/listen, shared with publication) and the normalized frontmatter gains the optional article-only listen member (new $defs/contentListenNormalized and $defs/listenAudio, the resolved audio file as its own definition). Additive.
    //
    // 3.32.0 (reviewed 2026-11-03): newsletter.welcome and afterSignupUrl,
    // $defs/recommendation and the normalized publication's recommendations,
    // application/pdf in the content build media types (10 MiB bound) and
    // comments.likes in the embedded interactions configuration. Additive.
    //
    // 3.44.0 (reviewed 2026-11-07): the normalized publication's sharing member
    // becomes $defs/resolvedSharing (the share target `threads`, up to 12
    // targets, optional reddit.community and x.via copied from the platform).
    // Additive.
    //
    // 3.53.0 (reviewed 2026-11-22): the normalized publication's listen member becomes the new $defs/listenNormalized and admits the optional podcast object (enabled, category, explicit, cover as a resolved file {path, sourceDigest}, description, ownerEmail). Additive.
    //
    // 3.55.0 (reviewed 2026-11-23): the optional article-only summary and faq members (new $defs/contentFaq). Additive.
    //
    // 3.56.0 (reviewed 2026-11-26): the normalized publication's optional postAction (new $defs/postAction, $defs/postActionUrl) and the content record's optional article-only action (new $defs/contentAction), and the interactions config's follows.publicCount. Additive.
    //
    // 3.56.1 (reviewed 2026-11-26): the post action union is flattened into named definitions (postActionFollow, postActionNewsletter, postActionLink, postActionNone). No instance changes.
    //
    // 3.58.0 (reviewed 2026-11-28): the optional `savedPosts` member of interactionsConfig (absent counts as false). Additive.
    //
    // Unreleased (reviewed 2026-12-06): the normalized author's optional `formerNames` (an author's earlier display names, newest last). Additive.
    //
    // 3.64.0 (reviewed 2026-12-15): the normalized publication's optional embeds, the content record's optional social and embed, and the modules.ads selection (new $defs/embeds, contentSocial, contentEmbed, adsConfig). Additive.
    //
    // 3.65.1 (reviewed 2026-12-15): the newsletter union is flattened into named definitions (newsletterLink, newsletterGalascribe). No instance changes.
    //
    // 3.72.0 (reviewed 2026-12-23): the normalized appearance's optional `mediaColor`, `theme` or `original`. Additive.
    //
    // 3.82.0 (reviewed 2026-12-29): the normalized publication's optional `translations` (new $defs/publicationTranslation) and the normalized policies' optional `translations` (new $defs/policyPageTranslationNormalized, policiesTranslationNormalized). Additive.
    'db66b4dce54b5cbb22ff44bb3253862301f896aba00370d0f2aed12dd7cdb29f',
  'content-frontmatter':
    // SCHEMA-3.3.0: kind admits edition, with the closed edition block
    // required exactly when kind is edition (new $defs/contentEdition).
    // Additive.
    //
    // 3.12.0 (reviewed 2026-10-13): the optional closed seo block (new
    // $defs/contentSeo, shared with build-input). Additive.
    //
    // 3.19.0 (reviewed 2026-10-24): the optional publishAfter member (new
    // $defs/publishAfterDate, a YYYY-MM-DD string). Additive; build-input does
    // not carry it because a draft is never built.
    //
    // 3.21.0 (reviewed 2026-10-27): the optional translationOf slug and its
    // article-only, never-with-edition rule. Additive.
    //
    // 3.25.0 (reviewed 2026-10-29): the optional deleteDate member (new $defs/deleteDate, same format as publishAfterDate). Additive.
    //
    // 3.26.0 (reviewed 2026-10-30): the optional article-only listen member (new $defs/contentListen: audio path ending in .mp3 or .m4a, durationSeconds 1 to 10800, format) and its shape rule. Additive.
    //
    // 3.53.0 (reviewed 2026-11-22): the optional newsletterTag and newsletterSubjectB members. Additive.
    //
    // 3.55.0 (reviewed 2026-11-23): the optional article-only summary and faq members (new $defs/contentFaq). Additive.
    //
    // 3.56.0 (reviewed 2026-11-26): the optional article-only action member (new $defs/postAction, $defs/postActionUrl, $defs/contentAction). Additive.
    //
    // 3.56.1 (reviewed 2026-11-26): the post action union is flattened into named definitions (postActionFollow, postActionNewsletter, postActionLink, postActionNone). No instance changes.
    //
    // 3.64.0 (reviewed 2026-12-15): the optional announcement, social and embed members (new $defs/contentSocial, contentEmbed). Additive.
    '773e7a5421052d03b2614e115855435fdb49ff65b7a35de608f9b2c4359315a3',
  'deployment-intent':
    // 2026-09-25 code-discipline review, SCH-C3: int64/nonNegativeInt64
    // description reconciled and positiveInt64 gained a real upper bound
    // (see artifact-manifest above); renderPolicyIdentity/
    // reproducibleBuildRecord renamed to recordRenderPolicyIdentity/
    // recordReproducibleBuildRecord to disambiguate from the manifest
    // roots' const-named-policy variants.
    //
    // 3.17.0: destinationIdentity gains the optional verificationBaseUrl (see
    // adapter-capability above). Additive.
    '79c86afd723661ea2259ea9b159716eb3ddaf886f381232efef0e2d695a6a0dc',
  'deployment-observation':
    // 2026-09-25 code-discipline review, SCH-C3: see deployment-intent above
    // (int64/nonNegativeInt64/positiveInt64/renderPolicyIdentity).
    //
    // 3.17.0: destinationIdentity gains the optional verificationBaseUrl (see
    // adapter-capability above). Additive.
    'ccc2b9343609bb5fad573e11f7469e90e33049b28deab2c6389f661784610d59',
  'deployment-receipt':
    // 2026-09-25 code-discipline review, SCH-C3: see deployment-intent above
    // (int64/nonNegativeInt64/positiveInt64/renderPolicyIdentity/
    // reproducibleBuildRecord).
    //
    // 3.17.0: destinationIdentity gains the optional verificationBaseUrl (see
    // adapter-capability above). Additive.
    //
    // 3.25.0 (reviewed 2026-10-29): the optional performance summary (new $defs/deploymentPerformance). Additive.
    '1436c48d27e27a5aaf14d1f6ec6d64aa8650b9d708cfcc722618f30a8db9024d',
  lock: 'f965a4a94129a8cb6edae5a06ebab94f93c94dbcc9c7aa945c19d58840ebdf37',
  navigation:
    // 2026-09-25 code-discipline review, SCH-C3: navigationItem/
    // navigationLeaf reconciled to build-input's leaner if/then/else form
    // and const-based empty-children shape (same validation outcome, one
    // fewer diagnostic-code path for the same violation).
    '41ceb495e2e9949a6d96b5ccaa47f6f9e7b35b7bf4f600da26bb7b2e838e0f8e',
  'public-generation-marker':
    'de1a21327cd07eb11af5d04a323f05025f29d200a6d11034ab37ede99dff2093',
  publication:
    // 3.16.0: the optional closed policies member (new $defs/policyPage and
    // publicationPolicies: a title and a repo-relative Markdown body per
    // page, the body a path ending in .md). Additive.
    //
    // 3.22.0 (reviewed 2026-10-27): the optional closed sharing member (new
    // $defs/sharing), the optional closed contactForm member (new
    // $defs/contactForm) and `newsletter` becoming a union of the unchanged
    // link shape (now with an optional `mode: "link"`) and the Galascribe
    // shape (new `oneOf` in $defs/newsletter). Additive: every 3.21 file
    // still validates.
    //
    // 3.25.0 (reviewed 2026-10-29): the optional closed listing, aiRights and performance members (new $defs). Additive.
    //
    // 3.26.0 (reviewed 2026-10-30): the optional closed listen member (new $defs/listen). Additive.
    //
    // 3.32.0 (reviewed 2026-11-03): newsletter.welcome and afterSignupUrl, and
    // the top-level recommendations with $defs/recommendation (shared
    // byte-for-byte with build-input). Additive.
    //
    // 3.44.0 (reviewed 2026-11-07): $defs/sharing admits the share target
    // `threads` (12 targets at most) and says an absent member means the
    // platform default share set. Additive.
    //
    // 3.53.0 (reviewed 2026-11-22): $defs/listen admits the optional podcast object (cover is a repository-relative path; build-input carries the resolved-file form as $defs/listenNormalized). Additive.
    //
    // 3.56.0 (reviewed 2026-11-26): the optional postAction member (new $defs/postAction, $defs/postActionUrl). Additive.
    //
    // 3.56.1 (reviewed 2026-11-26): the post action union is flattened into named definitions (postActionFollow, postActionNewsletter, postActionLink, postActionNone). No instance changes.
    //
    // 3.64.0 (reviewed 2026-12-15): the optional embeds member (new $defs/embeds). Additive.
    //
    // 3.65.1 (reviewed 2026-12-15): the newsletter union is flattened into named definitions (newsletterLink, newsletterGalascribe). No instance changes.
    //
    // 3.82.0 (reviewed 2026-12-29): the optional `translations` member (new $defs/publicationTranslation). Additive.
    '172d8e8bf475f1e7005e8744eda520de1315f9d0af2bac5fd810e695f1adc17c',
  repository:
    'f641eac15252642b225e0ee58bea4f83d4cf7d706929dfff9148dfdaa0788486',
  'template-composition':
    'b7e9b04d7c305b46a5c2e9a6a2fa86e6b5bbcd15251433f63b354e0b185fd93c',
  'theme-contract':
    // 2026-09-25 code-discipline review, SCH-C3: positiveInt64 gained a real
    // upper bound (see artifact-manifest above).
    //
    // 3.10.0 (reviewed 2026-10-12): optional closed `palette` {profile,
    // follow[]} (new $defs/paletteFollow, keyed by the 40 palette-drivable
    // tokens from src/palette.js) and a contract-4 theme may declare
    // templateRange ^4.1.0 as well as ^4.0.0. Additive.
    //
    // 3.16.0: contractVersion admits 4.1.0 wherever it admitted 4.0.0 (the
    // generation-4 branch and the Editorial pin), and a 4.1.0 contract
    // declares templateRange ^4.4.0. A widening of two const members.
    '88dcc38ae1cd06ad2acbd77a745453dec2beb4f2ef063bf4070b712904110507',
};

const ADVERSARIAL_CATEGORIES = [
  'active-content',
  'cyclic-references',
  'duplicate-keys',
  'oversized-fields',
  'oversized-files',
  'path-traversal',
  'reserved-extension-keys',
  'symlink-escape',
  'unicode-case-fold-collision',
  'unknown-module',
  'unknown-schema-major',
  'unsafe-urls',
  'yaml-aliases',
  'yaml-exponential-expansion',
];

const fixtureFiles = new Map();
const fixtureCasesById = new Map();

test('common format validators preserve baseline path and text semantics', () => {
  assert.equal(validateGalaFormat('gala-repository-relative-path', 'a.'), true);
  assert.equal(
    validateGalaFormat('gala-repository-relative-path', 'a%20b'),
    true,
  );
  assert.equal(
    validateGalaFormat('gala-repository-relative-path', 'a/%2e%2e/b'),
    false,
  );
  assert.equal(validateGalaFormat('gala-plain-text', 'a\nb'), true);
  assert.equal(validateGalaFormat('gala-plain-label', 'a\nb'), false);
});

/**
 * Resolve one local JSON Pointer.
 *
 * @param {unknown} root root document
 * @param {string} pointer local pointer
 * @returns {unknown} resolved value
 */
function resolvePointer(root, pointer) {
  if (pointer === '#') return root;
  return pointer
    .slice(2)
    .split('/')
    .map((token) => token.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce(
      (value, token) => /** @type {Record<string, unknown>} */ (value)[token],
      root,
    );
}

/**
 * Collect custom Gala format names from a schema.
 *
 * @param {unknown} value schema node
 * @param {Set<string>} formats destination set
 * @returns {void}
 */
function collectCustomFormats(value, formats) {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((entry) => collectCustomFormats(entry, formats));
    return;
  }
  const record = /** @type {Record<string, unknown>} */ (value);
  if (typeof record.format === 'string' && record.format.startsWith('gala-')) {
    formats.add(record.format);
  }
  Object.values(record).forEach((entry) =>
    collectCustomFormats(entry, formats),
  );
}

/**
 * Audit a very large homogeneous array recipe without asking AJV to perform
 * quadratic uniqueItems comparisons across hundreds of thousands of objects.
 * Count constraints are checked exactly, representative elements are compiled
 * against their real item schemas, and unique recipes are fully materialized
 * once to prove their canonical identities are distinct.
 *
 * @param {Record<string, unknown>} fixture fixture case
 * @param {Record<string, unknown>} root owning root schema
 * @param {Ajv2020} ajv configured validator
 * @returns {boolean} whether the original array schema accepts the recipe
 */
function auditLargeArrayRecipe(fixture, root, ajv) {
  const recipe = /** @type {Record<string, unknown>} */ (fixture.recipe);
  const schemaPointer = String(recipe.schemaPointer);
  const schema = /** @type {Record<string, unknown>} */ (
    resolvePointer(root, schemaPointer)
  );
  const length = Number(recipe.length);
  if (
    (typeof schema.minItems === 'number' && length < schema.minItems) ||
    (typeof schema.maxItems === 'number' && length > schema.maxItems)
  ) {
    return false;
  }
  assert.equal(
    schema.contains,
    undefined,
    `${schemaPointer} is not homogeneous`,
  );
  const prefixItems = Array.isArray(schema.prefixItems)
    ? schema.prefixItems
    : [];
  let values;
  if (schema.uniqueItems === true) {
    values = /** @type {unknown[]} */ (materializeFixture(fixture, root));
    assert.equal(values.length, length);
    assert.equal(
      new Set(values.map((value) => canonicalizeJcs(value))).size,
      length,
      `${schemaPointer} recipe is not unique`,
    );
  } else {
    const sampleLength = Math.min(
      length,
      Math.max(prefixItems.length, Math.min(3, length)),
    );
    values = /** @type {unknown[]} */ (
      materializeFixture(
        {
          recipe: {
            kind: 'schema-array-count',
            schemaPointer,
            length: sampleLength,
          },
        },
        root,
      )
    );
  }
  const indexes = [0, Math.floor(values.length / 2), values.length - 1].filter(
    (value, index, all) => value >= 0 && all.indexOf(value) === index,
  );
  return indexes.every((index) => {
    const childPointer =
      index < prefixItems.length
        ? `${schemaPointer}/prefixItems/${index}`
        : `${schemaPointer}/items`;
    if (resolvePointer(root, childPointer) === false) return false;
    const validator = ajv.getSchema(`${root.$id}${childPointer}`);
    assert.ok(validator, `validator ${childPointer} is absent`);
    return validator(values[index]);
  });
}

/**
 * Parse a committed JSON file.
 *
 * @param {string} filePath repository-relative path
 * @returns {Promise<any>} parsed JSON
 */
async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, 'utf8'));
}

/**
 * Parse one committed JSON fixture at most once.
 *
 * @param {string} filePath repository-relative path
 * @returns {Promise<any>} parsed JSON
 */
async function readFixtureFile(filePath) {
  if (!fixtureFiles.has(filePath)) {
    fixtureFiles.set(filePath, await readJson(filePath));
  }
  return fixtureFiles.get(filePath);
}

/**
 * Resolve one fixture case through a per-file identity index.
 *
 * @param {string} filePath repository-relative path
 * @param {string} caseId fixture identity
 * @returns {Promise<any>} fixture case, or undefined
 */
async function findFixture(filePath, caseId) {
  if (!fixtureCasesById.has(filePath)) {
    const cases = await readFixtureFile(filePath);
    fixtureCasesById.set(
      filePath,
      new Map(
        cases.map((/** @type {any} */ fixture) => [fixture.caseId, fixture]),
      ),
    );
  }
  return fixtureCasesById.get(filePath).get(caseId);
}

test('fixture manifest covers exactly twenty-two roots and every rule class', async () => {
  const manifest = await readJson('fixtures/manifest.json');
  assert.equal(manifest.schemaVersion, '1.0.0');
  assert.equal(manifest.contractVersion, '2.0.0');
  assert.equal(manifest.fixtureRecipeVersion, '1.0.0');
  assert.equal(manifest.schemas.length, 23);
  assert.deepEqual(
    manifest.schemas.map((/** @type {any} */ entry) => entry.contract),
    [
      ...manifest.schemas.map((/** @type {any} */ entry) => entry.contract),
    ].sort(),
  );
  assert.equal(
    new Set(manifest.rules.map((/** @type {any} */ entry) => entry.ruleId))
      .size,
    manifest.rules.length,
  );
  assert.ok(manifest.rules.length > 1_000);

  const allowedNotApplicable = new Set([
    'FALSE_SCHEMA_ACCEPTS_NO_INSTANCE',
    'FINITE_UNIQUE_ITEM_DOMAIN_BELOW_BOUNDARY',
    'FORMAT_REDUNDANT_WITH_SIBLING_RULES',
    'STRING_DOMAIN_EXCLUDES_DECLARED_BOUNDARY',
    'ZERO_LOWER_BOUND_REJECTS_NO_INSTANCE',
  ]);
  for (const rule of manifest.rules) {
    for (const fixtureClass of [
      'valid',
      'boundary',
      'invalid',
      'unknownField',
    ]) {
      const coverage = rule[fixtureClass];
      assert.ok(coverage, `${rule.ruleId} lacks ${fixtureClass} coverage`);
      if (coverage.notApplicable !== undefined) {
        assert.equal(
          allowedNotApplicable.has(coverage.notApplicable),
          true,
          `${rule.ruleId} has an unrecognized non-applicability reason`,
        );
      } else {
        assert.equal(typeof coverage.file, 'string');
        assert.equal(typeof coverage.caseId, 'string');
        await access(coverage.file);
        const fixture = await findFixture(coverage.file, coverage.caseId);
        assert.ok(fixture, `${coverage.caseId} is absent`);
        assert.ok(
          fixture.coveredRuleIds.includes(rule.ruleId),
          `${coverage.caseId} does not name ${rule.ruleId}`,
        );
      }
    }
  }
});

test('invalid fixture files use the required schema and exact-code layout', async () => {
  const manifest = await readJson('fixtures/manifest.json');
  for (const rule of manifest.rules) {
    if (rule.invalid.notApplicable !== undefined) continue;
    assert.match(
      rule.invalid.file,
      new RegExp(
        `^fixtures/invalid/${rule.contract}/[A-Z][A-Z0-9_]+/cases\\.json$`,
        'u',
      ),
    );
    const fixture = await findFixture(rule.invalid.file, rule.invalid.caseId);
    assert.ok(fixture, `${rule.invalid.caseId} is absent`);
    assert.deepEqual(fixture.expectedCodes, [rule.invalid.expectedCode]);
  }
});

test('each root has committed full-document valid, boundary and unknown-field fixtures', async () => {
  const manifest = await readJson('fixtures/manifest.json');
  for (const schemaEntry of manifest.schemas) {
    assert.match(
      schemaEntry.validExample,
      new RegExp(
        `^examples/valid/${schemaEntry.contract}/canonical\\.json$`,
        'u',
      ),
    );
    await access(schemaEntry.validExample);
    await access(schemaEntry.boundaryFixture);
    await access(schemaEntry.unknownFieldFixture);
    const example = await readJson(schemaEntry.validExample);
    const schemaBytes = await readFile(
      `schemas/${schemaEntry.contract}.schema.json`,
    );
    assert.equal(example.schemaId, schemaEntry.schemaId);
    assert.equal(example.schemaVersion, '2.0.0');
    assert.equal(
      createHash('sha256').update(schemaBytes).digest('hex'),
      schemaEntry.schemaSha256,
    );
  }
});

test('the required adversarial corpus is exact, closed and physically present', async () => {
  const manifest = await readJson('fixtures/manifest.json');
  assert.deepEqual(
    manifest.adversarial.map((/** @type {any} */ entry) => entry.category),
    ADVERSARIAL_CATEGORIES,
  );
  assert.equal(
    new Set(
      manifest.adversarial.map((/** @type {any} */ entry) => entry.category),
    ).size,
    ADVERSARIAL_CATEGORIES.length,
  );
  for (const fixture of manifest.adversarial) {
    assert.equal(typeof fixture.expectedCode, 'string');
    assert.match(fixture.expectedCode, /^[A-Z][A-Z0-9_]+$/u);
    await access(fixture.file);
  }
});

test('all preexisting schema bytes match their reviewed locks', async () => {
  for (const [contract, expectedHash] of Object.entries(T03_SCHEMA_HASHES)) {
    const bytes = await readFile(`schemas/${contract}.schema.json`);
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      expectedHash,
    );
  }
});

test('every materialized fixture has its declared structural truth', async () => {
  const manifest = await readJson('fixtures/manifest.json');
  const schemas = new Map();
  const customFormats = new Set();
  for (const schemaEntry of manifest.schemas) {
    const schema = await readJson(
      `schemas/${schemaEntry.contract}.schema.json`,
    );
    schemas.set(schemaEntry.contract, schema);
    collectCustomFormats(schema, customFormats);
  }
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  /** @type {import('ajv-formats').default} */ (
    /** @type {unknown} */ (formatsPlugin)
  )(ajv);
  /**
   * @param {number} value measured value
   * @param {{minimum?: number, maximum?: number}} bounds inclusive bounds
   * @returns {boolean} whether the value is in range
   */
  const withinBounds = (value, bounds) =>
    (bounds.minimum === undefined || value >= bounds.minimum) &&
    (bounds.maximum === undefined || value <= bounds.maximum);
  ajv.addKeyword({
    keyword: 'x-gala-asciiByteLength',
    schemaType: 'object',
    type: 'string',
    validate: (
      /** @type {{minimum?: number, maximum?: number}} */ bounds,
      /** @type {string} */ value,
    ) =>
      [...value].every((character) => character.charCodeAt(0) <= 0x7f) &&
      withinBounds(value.length, bounds),
  });
  ajv.addKeyword({
    keyword: 'x-gala-utf8ByteLength',
    schemaType: 'object',
    type: 'string',
    validate: (
      /** @type {{minimum?: number, maximum?: number}} */ bounds,
      /** @type {string} */ value,
    ) => withinBounds(Buffer.byteLength(value, 'utf8'), bounds),
  });
  ajv.addKeyword({
    keyword: 'x-gala-graphemeLength',
    schemaType: 'object',
    type: 'string',
    validate: (
      /** @type {{minimum?: number, maximum?: number}} */ bounds,
      /** @type {string} */ value,
    ) => withinBounds(graphemeLength17(value), bounds),
  });
  ajv.addKeyword({
    keyword: 'x-gala-maxCanonicalBytes',
    schemaType: 'number',
    validate: (/** @type {number} */ maximum, /** @type {unknown} */ value) =>
      canonicalizeJcsBytes(value).byteLength <= maximum,
  });
  ajv.addKeyword({
    keyword: 'x-gala-maximum',
    schemaType: ['number', 'string'],
    validate: (
      /** @type {number | string} */ maximum,
      /** @type {unknown} */ value,
    ) => {
      try {
        if (
          typeof value !== 'string' &&
          typeof value !== 'number' &&
          typeof value !== 'bigint' &&
          typeof value !== 'boolean'
        ) {
          return false;
        }
        return BigInt(value) <= BigInt(maximum);
      } catch {
        return false;
      }
    },
  });
  for (const formatName of customFormats) {
    ajv.addFormat(formatName, {
      type: 'string',
      validate: (value) => validateGalaFormat(formatName, value),
    });
  }
  for (const root of schemas.values()) ajv.addSchema(root);
  const validators = new Map();
  for (const [contract, root] of schemas) {
    const pointers = new Set();
    for (const rule of manifest.rules) {
      if (rule.contract !== contract) continue;
      for (const fixtureClass of [
        'valid',
        'boundary',
        'invalid',
        'unknownField',
      ]) {
        const coverage = rule[fixtureClass];
        if (coverage.notApplicable !== undefined) continue;
        const fixture = await findFixture(coverage.file, coverage.caseId);
        assert.ok(fixture, `${coverage.caseId} is absent`);
        pointers.add(fixture.validationPointer ?? fixture.schemaPointer);
      }
    }
    for (const pointer of [...pointers].sort()) {
      const validator = ajv.getSchema(`${root.$id}${pointer}`);
      assert.ok(validator, `validator ${contract}:${pointer} is absent`);
      validators.set(`${contract}:${pointer}`, validator);
    }
  }
  const failures = [];
  const auditedCases = new Set();
  for (const rule of manifest.rules) {
    const root = schemas.get(rule.contract);
    assert.ok(root, `schema ${rule.contract} is absent`);
    for (const fixtureClass of [
      'valid',
      'boundary',
      'invalid',
      'unknownField',
    ]) {
      const coverage = rule[fixtureClass];
      if (coverage.notApplicable !== undefined) continue;
      const fixture = await findFixture(coverage.file, coverage.caseId);
      assert.ok(fixture, `${coverage.caseId} is absent`);
      const pointer = fixture.validationPointer ?? fixture.schemaPointer;
      const validator = validators.get(`${rule.contract}:${pointer}`);
      assert.ok(validator, `validator ${rule.contract}:${pointer} is absent`);
      const expected = fixtureClass === 'valid' || fixtureClass === 'boundary';
      const auditKey = `${rule.contract}:${coverage.file}:${coverage.caseId}:${expected}`;
      if (auditedCases.has(auditKey)) continue;
      auditedCases.add(auditKey);
      const largeArrayRecipe =
        Number(fixture.recipe?.length ?? 0) > 1_000 &&
        (fixture.recipe?.kind === 'schema-array-boundary' ||
          fixture.recipe?.kind === 'schema-array-count');
      let accepted;
      if (largeArrayRecipe) {
        accepted = auditLargeArrayRecipe(fixture, root, ajv);
      } else {
        const instance = materializeFixture(fixture, root);
        if (
          fixtureClass === 'boundary' &&
          (fixture.recipe?.kind === 'schema-array-boundary' ||
            fixture.recipe?.kind === 'schema-string-boundary')
        ) {
          const materializedLength =
            typeof instance === 'string' || Array.isArray(instance)
              ? instance.length
              : undefined;
          assert.equal(
            materializedLength,
            fixture.recipe.length,
            `${fixture.caseId} does not exercise its declared boundary`,
          );
        }
        accepted = validator(instance);
      }
      if (fixtureClass === 'invalid' && rule.keyword === 'format') {
        assert.equal(accepted, false, `${fixture.caseId} must reject`);
        assert.ok(
          validator.errors?.every(
            (/** @type {any} */ error) => error.keyword === 'format',
          ),
          `${fixture.caseId} does not isolate its format rule`,
        );
      }
      if (accepted !== expected && failures.length < 40) {
        failures.push({
          ruleId: rule.ruleId,
          fixtureClass,
          caseId: fixture.caseId,
          expected,
          errors: validator.errors
            ?.slice(0, 3)
            .map((/** @type {any} */ error) => ({
              instancePath: error.instancePath,
              keyword: error.keyword,
              schemaPath: error.schemaPath,
            })),
        });
      }
    }
  }
  assert.deepEqual(failures, []);
});
