# `@rathnasgala2/schemas`

**Part of [Galascribe](https://galascribe.com)**, blog publishing software and a
Markdown publishing platform for a site you own: you write in an editor, every
post is a Markdown file in your own GitHub repository, and the site is published
to GitHub Pages on your own domain, with scheduled posts, RSS feeds, six
built-in themes and search. This repository is the JSON Schemas and API contract
that Galascribe's tools share.
[What Galascribe does](https://app.galascribe.com/features) ·
[Markdown publishing platform](https://app.galascribe.com/markdown-publishing-platform)

The Galascribe schema package is the sole authority for portable JSON Schemas,
the OpenAPI contract, generated validators, and generated consumer types. It
does not contain API business behavior, UI code, publication rendering, or
infrastructure configuration.

This repository contains all 23 S0-T04 JSON Schema roots: the six author-source
contracts, the eleven composition/build/deployment contracts (SCHEMA-2.10.0 adds
`build-provenance`, `urn:gala:metadata:build-provenance:2.0.0`, a pure addition
nested identically at `artifact-manifest`'s internal `#/$defs/buildProvenance`
and published standalone for direct validation), and the three platform
contracts (`problem`, `event-envelope`, and `public-runtime-origins`).

**URN namespace rule (SCH-M8):** every root's `$id` is
`urn:gala:schema:<contract>:2.0.0` except `build-provenance`, which is
`urn:gala:metadata:<contract>:2.0.0`. `urn:gala:metadata:` is for a root whose
canonical home is as a record _embedded in_ another root's envelope
(`build-provenance` is `artifact-manifest`'s `#/$defs/buildProvenance`,
published standalone only so the API can validate the record directly at the
workload boundary) and that is published standalone purely as a secondary,
already-embedded convenience -- not for every root that happens to describe
metadata-shaped content in general (`artifact-manifest` itself is
metadata-shaped too, and stays `urn:gala:schema:`, because it has no other
root's envelope it is first and foremost a member of).
`src/internal/validator-core.js` special-cases this one root's namespace at
`contractFromSchemaId`; the next metadata-shaped root should apply this same
test before picking a namespace, so the exception does not grow without a rule
behind it. Every `$defs` name shared by more than one root is byte-identical
everywhere it appears (`npm run schemas:shared-defs:check`, SCH-C3); a name
whose meaning deliberately differs by root role is not shared -- it gets a
distinct name instead (`authoredAdapterIdentity` vs. `adapterIdentity`,
`manifestRenderPolicyIdentity` vs. `recordRenderPolicyIdentity`). The package
also carries the deterministic full valid, boundary, invalid-with-code,
unknown-field, and adversarial fixture corpus. Of the adversarial corpus's
fourteen categories, four (`path-traversal`, `reserved-extension-keys`,
`unknown-schema-major`, `unsafe-urls`) are enforced by the shipped validator
itself and are asserted against `validateGalaDocument`/`validateGalaFormat`, not
a test-only reimplementation; the other ten document a _consumer's_
responsibility (render-time sanitization, filesystem resolution, a real
repository's file listing, YAML parser configuration, and the like) that no JSON
Schema validator operating on one already-parsed instance value can decide on
its own -- see `scripts/validator-parity.mjs`'s
`CONTRACT_LEVEL_ADVERSARIAL_CATEGORIES`/`CONSUMER_LEVEL_ADVERSARIAL_CATEGORIES`
for the exact split and the reason for each. S0-T03 owns the internal semantic
validators and active domain-separated digest profiles required by DEC-097
through DEC-099; S0-T04 adds DEC-100 through DEC-102. S0-T05 exposes the
fail-closed `validateGalaDocument` API and validates the complete committed
corpus through Ajv 8.20.0 on Node 24 and Networknt 2.0.1 on Java 21. Both
engines normalize through the committed shared diagnostic map, and any
acceptance or diagnostic-code divergence fails verification. A separate
committed exact-result snapshot rejects mutually shared extra diagnostics. The
same gate also executes 1,995 shared DEC-099 scalar vectors, including all 766
pinned Unicode 17 grapheme-conformance rows, and raw RFC 8785 number and string
spellings that have not first been normalized by Node. S0-T06 generates strict
TypeScript root types and validators for the exact 23 roots (the codegen path
also generated a Java 21 records/Networknt registry tree until SCH-C4/SCH-H5
removed it as unconsumed -- see "Package layout"). The schema inventory adds the
separately owned OpenAPI contract as the twenty-fourth identity and carries
DEC-091's domain-separated `sourceDesignRevision`. S0-T07 materializes the
reviewed OpenAPI 3.1 source fragments, deterministic bundle, and digest-bound
HTTP catalog for the MVP operations plus `/internal/health`. The operation set
is defined only by the source fragments; no document or test quotes a count of
it (the earlier per-release tallies were removed because they drifted). The
bundle includes the accepted DEC-097 receipt-exchange and deployment-receipt
amendments and serializes the fixed OpenAPI Generator 7.25.0 option sets. Every
operation also declares its tenant scope, lifecycle and activation guards, maps
every reachable problem, and carries schema-validated nominal and problem
examples. S0-T08 projects the exact 19 admitted transition families into 77
independently identified event actions (SCHEMA-2.11.0 adds the
`github_installation` family so the worker-only compare-and-set writer can
retire into the sole aggregate gateway). Each action binds its aggregate and
organization or publication scope, exact predecessor/target states, the closed
DEC-101 payload, the transactional outbox producer, and a non-empty registered
consumer set. S5-T00 materialized document 07's App semantic component catalog
and document 14's App route registry (S5 brief section 4) as
`docs/catalogs/app-components.json` and `docs/catalogs/app-routes.json`; since
3.15.0 they describe only the App's current UI (one registered component, 44
routes). Every `apiOperationIds` entry is validated against
`openapi/openapi.yaml`, every `componentIds`/`contentKeyIds` entry against the
component catalog, and `capabilityKeys` are projected from
`openapi/http-catalog.json`. S4-T01 adds the separately generated `fixtures/s4/`
deployment/certification consumer-fixture family (deployment-intent,
deployment-observation, deployment-receipt, public-generation-marker, and
adapter-capability rows for `local-directory`, `github-pages`, and `do-spaces`)
alongside the existing `fixtures/s2/` family, each with its own manifest.
LOCAL-21 admits a 21st App route, `/invitations/accept` (`routeId`
`invitations.accept`), an ordinary `SESSION_REQUIRED` `APP` route (not
`TRANSACTIONAL_LINK`: it is served by the App origin after sign-in, unlike the
deferred `/t/**` template family) that calls
`postMembershipInvitationsByTokenAccept`; its non-enumerating failure states
collapse onto that operation's single declared `INVALID_SOURCE_STATE` problem,
which covers an expired, already-used or unknown token alike.

SCHEMA-2.17.0 (design `scrap/20260928_write-preview-publish.md` section 9) is
media in articles: a cover image, and images, sound and video referenced from an
article's body, both pass-through -- copied unchanged into the built site, no
resizing and no derived formats for in-text media (the cover image still goes
through the renderer's existing, unrelated resizing pipeline).
`build-input.schema.json`'s `contentBuildRecord` gains an optional `media` array
(new `$defs` entry `contentBuildMediaFile`: `path`, `sourceDigest`, `mediaType`,
`byteLength`; up to 200 entries) of files the article body refers to;
`mediaType` is a closed image/audio/video list (SVG stays refused, an SVG can
carry script) and `byteLength` is bounded per category (image 5 MiB, audio 20
MiB, video 50 MiB) via an `allOf`/`if`/`then` chain keyed on an explicit `enum`
per category rather than a `pattern`-matched prefix, since the fixture generator
cannot synthesize an unconstrained `pattern` string.
`artifact-manifest.schema.json`'s `manifestAsset`/`manifestRoute` (and the
byte-identical `build-provenance.schema.json` copy, sharing one JS-source
`MANIFEST_MEDIA_TYPES` constant) admit the same seven added types for the site's
own built assets. On the OpenAPI side, `content-changes:plan`'s
`ContentChangeAssetEntry` admits the same eleven types (still no SVG) with a
per-category `bytesBase64` bound; `assets` grows from 20 to 40 items and 20 MiB
to 100 MiB per change, documents unchanged (20, 1 MiB each).
`GET .../content/assets` serves eleven types, growing from the five it served
before (the `200` response's declared content-type list stays at the published
twelve, `image/svg+xml` included, since removing an already-shipped value is not
additive; no server version has ever answered with it -- a stored SVG is refused
with the declared `422` on read exactly as on write, since it can carry script
and this operation answers `Content-Disposition: inline` from the application's
own origin). The new `206` response's content-type list is the eleven
actually-served types, SVG correctly absent. The operation now declares
`Accept-Ranges: bytes` and honours a single-range `Range` request header for
sound and video: `206` with `Content-Range` for a satisfiable range, the new
`416` (`VALIDATION_FAILED`) with `Content-Range: bytes */<total>` for an
unsatisfiable one -- both fit the existing generator machinery with no
special-casing, so no prose-only fallback was needed here. New shared OpenAPI
components: headers `AcceptRanges`/`ContentRange`, parameter `Range`.

SCHEMA-2.16.0 corrects a fault SCHEMA-2.14.0 introduced:
`POST .../repository-changes/{changeId}:bring-up-to-date`'s
`x-gala-state-guards` admitted only `REQUESTED|PLANNED|AWAITING_CONFIRMATION`,
and its `409` wording said an already-committed change was refused -- which
defeated the operation's purpose, since a person's saved change IS committed (it
carries a `proposedRevision`, and it was reviewed and approved) and it is
exactly that change a publish refuses `SOURCE_OUT_OF_DATE`. The guard now also
admits `COMMITTED`:
`RepositoryChange:REQUESTED|PLANNED|AWAITING_CONFIRMATION|COMMITTED -> PLANNED (new change)`.
Not admitted, and now stated as such: a change with a commit in flight
(`COMMIT_REQUESTED`/`COMMITTING`/`UNKNOWN_RECONCILING`), one that already failed
or was cancelled (`FAILED_NO_CHANGE`/`CANCELLED`), or one already published. Two
smaller additions travel in the same release: `GET .../repository/setup`
declares `503 CAPABILITY_UNAVAILABLE`/`DEPENDENCY_UNAVAILABLE` exactly as
`POST .../repository:set-up` already does, since both depend on the same
configured GitHub App identity; and repository creation's operation description
now states that with `startFrom: USER_TEMPLATE` an unreachable
`rathnasgala2/user-template` GitHub template is the existing
`503 DEPENDENCY_UNAVAILABLE` this operation has declared since 2.13.0 (no new
status was needed).

SCHEMA-2.15.0 closes a Content-list gap SCHEMA-2.14.0 left: with `kind` the only
fact the inventory carried about a flat file, a row could not show title, kind,
status or last-changed, and a client could not check web-address uniqueness,
without one round trip per row. `ContentInventoryItem` gains two optional
members, exactly one of which the server returns on every item from this version
on: `summary` (`ContentInventoryItemSummary` --
`contentId`/`title`/`slug`/`status`/`language`/`createdAt` required,
`updatedAt`/`publishedAt` optional; `status` is the new closed
`ContentItemStatus`, `DRAFT`/`PUBLISHED`/`UNLISTED`/`ARCHIVED`) when the header
block the server now reads for every listed path parses, or `unreadable`
(`ContentInventoryItemUnreadable`, `{reason}`, the new closed
`ContentItemUnreadableReason`: `HEADER_MISSING`/`HEADER_UNPARSABLE`/
`HEADER_INVALID`/`TOO_LARGE`) when it does not. `kind` itself now comes from the
header when `summary` is present, from the content root as before when it is
not. This is stated in the operation description rather than schema- enforced,
because a `oneOf` requiring one of the two would make a pre-2.15.0 item -- one
with neither field, valid until now -- invalid; member types reuse
`content-frontmatter.schema.json`'s `$defs`, matching how
`ContentFrontmatter`/`ContentPublicationSummary` already do. `GET .../content`
also gains its own `limit` bound (`ContentLimit`): default 50 in place of the
shared default of 25, the existing 100 maximum kept unchanged since lowering a
maximum is never additive; the server may return fewer items than `limit` even
when more are available.

SCHEMA-2.14.0 (design `scrap/20260928_write-preview-publish.md` section 3) is
additive, closing the write/preview/publish content journey. Nine operations
join the contract under
`/v2/organizations/{organizationId}/publications/{publicationId}`:
`GET .../content` (bounded git-trees inventory at the main branch head,
`items[].kind` ARTICLE/PAGE derived from the content root, never from parsing
the file; the required `publication` object -- `defaultLanguage`, `theme`, and
up to 200 `authors` -- is read from `gala/repository.json`,
`gala/appearance.json` and `gala/authors/` at the same main head and returned on
every page, not only the first, carrying no personal data beyond what each
author file itself publishes), `GET .../content/documents` and
`GET .../content/assets` (one document or one binary image, `revision` omitted
meaning the main head and otherwise enforced against the database -- the main
head, this publication's own `RepositoryChange`'s `proposedRevision` or
`baseRevision`, or its own published revision -- never accepted on the caller's
assertion), `GET`/single-read `.../repository-changes` (list and read proposed
changes across every plan kind, modelled on the reviews list and read),
`POST .../repository-changes/{changeId}:bring-up-to-date` (a file-level
three-way merge from blob ids only, never a text merge: every path merging
cleanly plans a new change and returns `201`; any path conflicting writes
nothing and returns `409 INVALID_SOURCE_STATE` naming each conflicting path, so
the App merges the text itself in the browser from the document read and submits
a new `content-changes:plan`), `POST .../repository:set-up` and
`GET .../repository/setup` (add the user template repository's missing files to
an already-linked repository, never overwriting a path that exists with
different content), and `POST .../publishes/{publishId}:update-default-branch`
(retry moving the linked repository's default branch forward after GitHub
refused it). `content-changes:plan` is extended, additively: the 2.13.0
single-document shape (`path`, `contentDigest`, `expectedHead`) stays accepted,
and a new batch shape (`baseRevision` plus `documents[]`/`assets[]`, each entry
`PUT` or `DELETE`, up to 20 of each, a document capped at 1 MiB and an asset at
5 MiB) plans up to 20 MiB in one change; every path is checked against a closed
safety pattern that makes `gala/`, `gala.lock.json`, `.github/`,
dot-directories, absolute paths, `..` segments, backslashes and control
characters unrepresentable, and every asset write names its `contentType` from
the same five-member closed list the asset read serves (`image/svg+xml` is
deliberately not among them). A stale `expectedHead`/`baseRevision` is
`409 INVALID_SOURCE_STATE` carrying the live main head on the new
`X-Gala-Current-Head` response header, so the App can merge without ever holding
a commit id itself; `bring-up-to-date`'s file-level conflict reuses the same
header, with one `errors[]` entry per conflicting path
(`code: CONTENT_CONFLICT`, `pointer` a JSON Pointer under `/documents/` or
`/assets/`). `RepositoryChangeSummary` gains `baseRevision` (required for a
`CONTENT`-kind change), `proposedRevision` (absent until the commit exists), and
`broughtUpToDateFromChangeId`. `POST .../publishes` gains the declared refusal
`SOURCE_OUT_OF_DATE` (an `errors[].code` on the same `409 INVALID_SOURCE_STATE`,
pointed at `/sourceRevision`, described in prose alongside the existing
`/scheduledFor` cause since the generator admits one example per problem code
per operation): a publish is refused unless the current default-branch head is
an ancestor of the revision being published, which is what a verified publish's
own worker then fast-forwards the default branch to, non-forced, retryable
through `update-default-branch` when GitHub reports the branch protected
(`BLOCKED_BY_PROTECTION`) or moved since (`DIVERGED`) -- the site stays live
either way. `DeploymentSummary` gains the optional `defaultBranchUpdate` block
(`state` PENDING/UPDATED/BLOCKED_BY_PROTECTION/DIVERGED/FAILED, optional
`updatedAt`), and repository creation's `startFrom` (`USER_TEMPLATE`, the
default, or `EMPTY`) chooses whether the created repository generates from the
`rathnasgala2/user-template` GitHub template. `docs/catalogs/app-routes.json`'s
Content route gains the new operation ids and its `screenJob` no longer says the
screen is unavailable; the Source route gains the two set-up operations and
Releases gains the default-branch retry. The 15-component App semantic catalog
and its shared closed state vocabulary already cover every state this journey
needs, so `catalog-sources/app-components.json` is unchanged. The 80-domain
digest inventory, every existing operation id, schema, enum member and required
field are unchanged; a consumer pinned to 2.13.0 changes nothing but the package
version to move to 2.14.0.

SCHEMA-2.7.1 (LOCAL-50) adds the optional operation-level vendor extension
`x-gala-conditional-capability-keys`: an array of `{capabilityKey, condition}`
pairs naming an alternate capability key that also admits the operation, next to
the operation's primary `x-gala-capability-key`, under one closed `condition`
(currently `read-only` -- the key admits the operation as a pure read, granting
nothing the primary key's write would -- or `field:<name>` -- the key
additionally admits one named request-body field of the same write, alongside
the primary key). It is additive to, and distinct from, the existing required
`x-gala-conditional-capabilities` extension (`{capabilityKey, when}`, free-text
`when`), which names which capability governs which optional branch of a single
operation's request content. Both extensions project their capability keys into
the same generated `conditionalCapabilityKeys` array on the operation's
`openapi/http-catalog.json` row (legacy entries first, then closed-vocabulary
entries); no operation uses both extensions today. This patch applies the new
extension to
`getOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryBindingsCurrent`
(`publication.view`, `read-only` -- the read is admitted by the view capability;
bind/revoke stay `publication.integrations.manage`) and
`patchOrganizationsByOrganizationId` (`organization.lifecycle.manage`,
`field:desiredState` -- `organization.settings.manage` stays the primary key
governing `name`/`slug`).

SCHEMA-2.9.0 (LOCAL-60, design
`scrap/20260918_intent-request-derivation-design.md`) is an additive minor on
the request side and a vocabulary closure on the retained side. The workload
receipt-exchange intent request carries only what the workflow can honestly
hold: `destination` is the request-side
`ReceiptExchangeIntentRequestDestination` (`environment` and `targetDigest`
optional and api-derived; `providerBinding` admitted per adapter -- Pages
coordinates, the two `local-directory` evidence digests, nothing for Spaces
until C2), `rebuildRecord` is the request-side
`ReceiptExchangeIntentRequestRebuildRecord` (`policyReleaseId`,
`buildPolicyDecisionDigest`, `packageReleaseCatalogDigest`,
`destinationCapabilityDigest` optional and api-derived) and
`capabilityDecisionDigest` is optional and api-derived; a present value that
disagrees with the api's derivation is `422 VALIDATION_FAILED` (the LOCAL-57
rule). `provenanceDigest`/`sbomDigest` stay required. The retained
`deployment-intent` document is unchanged except that
`destinationIdentity.environment` is now the closed per-adapter vocabulary
`github-pages` | `do-spaces` | `local-directory` (LOCAL-60a), enforced by
`adapterId` in every root that carries it. The package ships and exports
`parity/digest-record-vectors.json`, eleven DEC-097 record golden vectors for
`destinationProviderBinding`, `destinationMutationKey`, `capabilityDecision` and
`buildPolicyDecision`, each also a cross-language parity case. The 80-domain
inventory is unchanged.

SCHEMA-2.9.1 is an additive patch: the package gains the Node-only
`./frozen-envelope` subpath (`validateFrozenEnvelope`, described under "Browser
safety" below) so a deploy-side consumer stops importing
`src/internal/frozen-envelope.js` by file path. No root, digest domain, vector,
`required` set or catalog changes.

SCHEMA-2.10.0 (LOCAL-63, plan
`scrap/20260918_c2-publication-destination-plan.md` section 2) is an additive
minor closing the C2 publication-destination packet. Two new operations join the
contract: `GET`/`PUT .../publications/{publicationId}/destination`, the
publication's single deployment-destination sub-resource for all three MVP
adapters. The sub-resource always exists: `state: UNSET` with `version: 0` is
the honest representation of "not chosen yet", so `PUT` uses the required
`If-Match` header uniformly (`"0"` means create) with no `If-None-Match` special
case and no separate create operation; `state: SET` means the author chose a
destination that has not yet been fixed by a publish, and `state: LOCKED` means
the first accepted publish fixed it permanently (a new destination requires a
new publication). The response's `providerBinding` is a discriminated union
keyed on `adapterId` (`github-pages`: `owner`/`repository`/`repositoryId`
derived from the live repository binding; `do-spaces`: the complete DEC-097
provider binding including its two pre-authorized control-plane digests;
`local-directory`: absent), and the GET response additionally carries
`admittedRegions`, the exact accepted DigitalOcean Spaces region catalog, so a
client never hard-codes provider facts. `publication.view` admits the `GET`;
`publication.settings.manage` admits the `PUT`. The `PUT` request forbids
`providerBinding` for `github-pages`/`local-directory` and requires
`region`/`servedBucket`/`stagingBucket` for `do-spaces`; a bucket already bound
to another Gala destination is refused `409 INVALID_SOURCE_STATE` pointed at the
conflicting member (DigitalOcean bucket names are globally unique, so this
reveals only what DigitalOcean itself already reveals), a locked destination
refuses every `PUT`, and region/bucket-equality/forbidden-`providerBinding`
violations are `422 VALIDATION_FAILED`.
`postOrganizationsByOrganizationIdPublicationsByPublicationIdPublishes` gains
the state guard `PublicationDestination:SET|LOCKED` to its existing "admitted
destination" activation guard. The workload receipt-exchange intent request is
byte-unchanged from 2.9.0: Spaces `providerBinding` stays forbidden on the
request because the destination record is now server-owned and the api renders
the retained `providerBinding` from it; a test pins this byte-for-byte (3.17.0
re-pins that digest for the optional `destination.verificationBaseUrl` and
asserts the Spaces rule directly, so the rule no longer rides on the digest
alone). LOCAL-62 is resolved: every `$defs.capabilityDecision` member in
`adapter-capability` now carries `x-gala-decision-phase: issuance|deploy`,
`pagesActionsArtifactByteCount`/`pagesActionsArtifactDigest` move out of the
Pages-conditional `required` set (deploy-phase evidence the artifact-build step
produces after authorization, not before), and the schema description states
that the intent's `capabilityDecisionDigest` is computed over the issuance-phase
record only -- a `required`-set relaxation on a record root is MINOR, not MAJOR,
under this package's stated compatibility policy (`docs/COMPATIBILITY.md`,
mechanically enforced by `npm run compatibility:check`; every 2.9.x-valid
`capabilityDecision` record, Pages included, stays valid, since 2.9.x always
supplied both fields where 2.10.0 now only asks for them optionally). The
package adds its twentieth JSON Schema root, `build-provenance`
(`urn:gala:metadata:build-provenance:2.0.0`), the exact closed 27-member
`buildProvenance:2.0.0` envelope object DEC-097 section 2 defines (`schemaId`
through `secretInputs`); it is a pure addition, modelled on the nested,
byte-identical `#/$defs/buildProvenance` copy `artifact-manifest` has carried
internally since before 2.10.0, and the existing `buildProvenance` digest
profile (`GALA-BUILD-PROVENANCE-V2`) now has a published root to validate
against. `parity/digest-record-vectors.json` gains five vectors:
`spaces-website-configuration-root` and `-docs-base-path` (basePath `/` and
`/docs/`), `spaces-control-plane-binding`, `spaces-region-catalog`, and
`destination-provider-binding-do-spaces-realistic` (chained on the first three,
using DEC-097's real virtual-host origin spellings), each computed with an
independent byte-level oracle exactly as the existing eleven were, taking the
DEC-097 record vector count from 11 to 16 and the 80-domain digest inventory's
accepted/tampered parity case count from 182 to 192.
`catalog-sources/app-routes.json` adds the two new operation ids to the
publication Settings and Overview routes; no new route and no new capability key
(both `publication.view` and `publication.settings.manage` already existed).

SCHEMA-2.8.1 (PUBLISH-S4-4b plus two App-consumer corrections) is an additive
patch: the package gains the `./digest-profiles` subpath described under
"Browser safety" below so a consumer computes contract digests through the same
frozen profiles the validators use; the `ManagedDeploymentOperationResponse` arm
of the operation read admits the optional `kind`/`subject` members exactly as
`OperationDetailResponse` does (a strict validator no longer rejects, and a
generated parser no longer drops, a 2.8.0 api's managed-deployment operation
body); and the single deployment read `getDeploymentsByGenerationId` is bound to
the Releases route in `docs/catalogs/app-routes.json`. No root schema, digest
domain or golden vector changes.

SCHEMA-2.8.0 (LOCAL-51, LOCAL-52, LOCAL-54 through LOCAL-57) is additive. The
workload receipt-exchange intent request no longer _requires_
`pagesBuildVersion` or `spacesStagePrefix`: the API derives both
deterministically from identifiers it mints, so a workflow that cannot compute
them omits them and a disagreeing value is refused `422 VALIDATION_FAILED`; the
retained deployment-intent document still carries both as required,
server-derived members. `destinationIdentity` gains an optional closed
`providerBinding` naming the destination's provider coordinates per adapter, and
`POST /v2/organizations` declares the duplicate-slug `409 INVALID_SOURCE_STATE`
it has always answered, `repository-changes:plan` names the two digests its
confirm is fenced on, and no `format: date-time` member in the bundle carries a
`pattern` any longer -- a generated `OffsetDateTime` cannot carry one, and the
requirement moves into each member's description while all twenty-three JSON
Schema roots keep enforcing it. Two reads join the contract --
`GET .../publications/{publicationId}/reviews` (keyset, optional `state` filter,
rows of the new `ReviewSummary`, which the single review read is now defined as)
and `GET .../deployments/{generationId}` -- taking the MVP operation count from
71 to 73. `POST .../publishes` names the `publishId` it accepted and
`POST .../reviews` names the `reviewId` it created (byte-equal to `operationId`
and `commandId`, LOCAL-16); both operation reads gain an optional closed
`subject` and `kind`; `DeploymentSummary` gains optional `activation` and
`verification` evidence whose closed enums map one-for-one onto DEC-097's
deployment generation machine. `POST .../reviews` admits a `repositoryChangeId`
in place of client-computed `validationEvidenceDigest`/ `policyDigest`, and
`:decide` takes `If-Match`. Two optional operation-level extensions,
`x-gala-assurance-class` and `x-gala-action-grant`, state assurance per
operation rather than per capability key, so the review decision can be a
step-up while the review read is not. On the JSON Schema side, the activation
fence becomes a single `$defs/generationFence` referenced at all five carriers
-- one string schema with one combined pattern rather than a two-member `oneOf`
of two string schemas, which OpenAPI Generator 7.25 renders as an empty marker
interface -- with the finding code `EXPECTED_GENERATION_FENCE_INVALID`, and
`adapter-capability` admits an optional `callClassBinding` block bound by its
own `callClassBindingDigest` under the new
`GALA-PROVIDER-CALL-CLASS-BINDING-V2\0` domain -- deliberately _not_ folded into
`requestTemplateCatalogDigest`, whose domain DEC-097 section 8 closes, so every
digest computed under 2.7.x stays valid. Two further generator-shape fixes land
in the same release: `verificationSubmission` becomes the named, discriminated
pair `VerificationSubmissionFit`/`VerificationSubmissionUnfit`, and the
receipt-exchange response union flattens from two members with a nested `state`
discriminator to three members keyed on a new optional `kind` constant, with
`purpose` untouched on the wire.

## Prerequisites

- Node.js 24.18.0
- npm 11.16.0
- Java 21 (only for the cross-language parity development gate)

Both versions are enforced by `package.json`; `.nvmrc` and `.node-version` carry
the same Node pin.

## Commands

```sh
npm ci
npm run verify
npm run schemas:generate
npm run fixtures:generate
npm run diagnostics:generate
npm run parity-expectations:generate
npm run parity:check
npm run declarations:generate
npm run codegen:generate
npm run codegen:check
npm run openapi:generate
npm run openapi:check
npm run events:generate
npm run events:check
npm run app-catalogs:generate
npm run app-catalogs:check
npm run licenses:check
npm run sbom:check
npm run browser-safety:check
npm pack --dry-run
```

`npm run verify` checks deterministic schema, diagnostic-map, exact parity
expectation, and generated TypeScript/Java/schema-inventory generation; verifies
the deterministic OpenAPI bundle/catalog; builds declarations; and runs
formatting, lint, type, architecture, duplication, workflow-pin, test, full
cross-language parity, license, SBOM, and critical vulnerability gates.
`codegen:check` performs two isolated clean builds and requires both generated
trees and the committed tree to be byte-identical.

## CI and Dependabot

`ci.yml` runs on every pull request and on push to `main`. A pull request opened
by `dependabot[bot]` runs no CI job by default -- every job needs a `gate` job
whose condition skips it for that actor. To run CI on a Dependabot PR anyway
(for example, before merging it by hand), add the `ci:run` label to the pull
request and re-run the workflow.

### Browser safety

The `.` export (`validateGalaDocument`/`GALA_SCHEMA_IDS`, `src/index.js`) is
consumed at runtime by the App's Vite dev/build pipeline, so it must run in a
browser: no `node:*` import, no `Buffer`/`process` reference, and no
`eval()`/`Function()`/non-literal dynamic `import()` may be reachable from it.

Both `.` and `./runtime-origins` bind precompiled Ajv standalone ESM validators
(`generated/browser/validator-core.mjs` and
`generated/browser/runtime-origins-validator-core.mjs`, from
`codegen/generate-contracts.ts`'s `generateBrowserValidatorCore`), with real
Gala format and `x-gala-*` keyword semantics compiled directly into the
generated validator functions' source. Neither export calls `ajv.compile()` or
otherwise invokes `new Function()` at import or at validation time, so a
consumer does not need `'unsafe-eval'` in its Content-Security-Policy to load or
use either export. `src/internal/schema-validator.js` still builds a real,
runtime-compiled Ajv registry, but only `scripts/validator-parity.mjs` (the
Node-only fixture and cross-language parity tooling) uses it.

Two gates enforce browser safety:

- `npm run browser-safety:check` (`scripts/check-browser-safety.mjs`, wired into
  `npm run build`/`npm run verify`) statically walks the `.`,
  `./runtime-origins` and `./digest-profiles` exports' import graphs (`.js`,
  `.mjs` and `.json` files alike) and fails on any reachable Node-builtin
  import, `Buffer`/`process` reference, `eval()`/`Function()`/`new Function()`
  call, or dynamic `import()` with a non-literal specifier. The same walk weighs
  each entry point's package-owned module closure — the reachable sources plus
  the `.json` documents they import, which is what a bundler inlines — and fails
  `./runtime-origins` if it exceeds its declared 1,250,000-byte cap.
  `./generated/typescript` is a declared export subpath but is intentionally
  excluded from this walk: `validateGeneratedDocument` now delegates directly to
  `.`'s exact precompiled validator (SCH-M5, no more CommonJS structural core,
  no more `node:module`'s `createRequire`), so its runtime is already plain ESM
  with no reachable Node builtin, but every consumer today reaches it only
  through `import type` (erased at compile time, never entering a runtime
  browser bundle), so it has no declared closure byte cap yet — that is a
  follow-up once a real runtime consumer exists.
- `npm test` (via `test/browser-smoke.test.js`) spawns
  `scripts/browser-smoke.mjs` under `node --experimental-vm-modules`, which
  links the real `.` export's ESM source inside a genuine jsdom-realm `vm`
  context (no `Buffer`, `process`, `require`, or `module`) and calls
  `validateGalaDocument` against a real fixture, proving the export actually
  executes in a browser-shaped global environment, not just that Node happens to
  be able to parse it.

`Buffer`-based code (`node:crypto`'s `createHash`, `Buffer.from`/`compare`/
`concat`, etc.) reachable from `.` is replaced by `src/internal/bytes.js`
(browser-safe byte helpers) and `src/internal/sha256.js` (a pure-JS synchronous
SHA-256, verified byte-identical to `node:crypto`'s `createHash('sha256')`,
needed because `crypto.subtle.digest` is Promise-only and many call sites here
are synchronous). `frozen-envelope.js` (a real export, Node-only by design) is
not reachable from `.` and keeps using `node:*`/`Buffer` freely; the
DEC-097/098/099 semantic validators (`build-artifact-semantics.js`,
`theme-composition-semantics.js`, `deployment-record-semantics.js`,
`deployment-stage-semantics.js`, `managed-evidence-journal.js`) have no export
at all and live in `scripts/internal-semantics/` (SCH-H6), not `src/`, so they
are Node-only repository tooling by construction rather than shipped product
code that happens to be unreachable.

The public package API is intentionally small:

```js
import { GALA_SCHEMA_IDS, validateGalaDocument } from '@rathnasgala2/schemas';

const result = validateGalaDocument(GALA_SCHEMA_IDS[0], candidate);
```

A browser client that needs only the public runtime-origins contract imports the
narrow subpath instead, which carries that one schema, that one contract's slice
of the diagnostic map, and none of the SPDX licence list or the other eighteen
contracts:

```js
import {
  RUNTIME_ORIGINS_SCHEMA_ID,
  validateRuntimeOriginsDocument,
} from '@rathnasgala2/schemas/runtime-origins';
```

It produces byte-identical diagnostics to the `.` export for that identity and
fails closed on every other, and its package-owned module closure is roughly a
sixth of the root export's. It still carries the Unicode 17 tables and the IANA
language subtag registry, because this contract's `gala-bcp47`,
`gala-plain-label` and `gala-plain-text` formats genuinely consult them; only
SPDX, the other contracts and the rest of the diagnostic map are absent.

A consumer that has to _produce_ a contract digest (an adapter's
`callClassBindingDigest` or `requestTemplateCatalogDigest`, for example) imports
the read-only digest-profile surface instead of re-deriving the domain string
and the projection by hand:

```js
import {
  ACTIVE_DIGEST_DOMAINS,
  ACTIVE_DIGEST_PROFILES,
  digestDomainSeparatedJcs,
} from '@rathnasgala2/schemas/digest-profiles';

const callClassBindingDigest =
  ACTIVE_DIGEST_PROFILES.providerCallClassBinding.digest(rows);
// equivalently, for a value already projected:
digestDomainSeparatedJcs(ACTIVE_DIGEST_DOMAINS.providerCallClassBinding, rows);
```

Every profile object and each of its four function members is frozen
(SCHEMA-2.9.0). The DEC-097 record vectors a second implementer reproduces are
in `parity/digest-record-vectors.json`, importable as
`@rathnasgala2/schemas/parity/digest-record-vectors.json`.

The subpath exports exactly `ACTIVE_DIGEST_DOMAIN_COUNT` (80),
`ACTIVE_DIGEST_DOMAINS` (profile name to terminal-NUL domain string),
`ACTIVE_DIGEST_PROFILES` (profile name to a frozen
`{domain, project, preimage, digest, digestBytes}` profile),
`digestDomainSeparatedJcs(domain, value)` and
`domainSeparatedJcsPreimage(domain, value)`. They are the validator's own frozen
inventory objects, not copies, so a digest computed through them is
byte-identical to the one the contract checks; the export-name set and the
80-profile inventory are pinned by `test/t11-digest-profiles-export.test.js`.
The entry point reaches only `bytes.js`, `sha256.js` and `canonical-jcs.js`, and
is walked by the browser-safety gate like the other JavaScript entry points.

A deploy-side consumer that receives the frozen envelope as bytes (the workflow
carrier) validates them through the Node-only subpath:

```js
import { validateFrozenEnvelope } from '@rathnasgala2/schemas/frozen-envelope';

const { artifactDigest, manifestDigest, provenanceDigest, sbomDigest } =
  validateFrozenEnvelope(envelopeBytes);
```

It exports exactly `validateFrozenEnvelope` (SCHEMA-2.9.1): the identical
function the `.` export's build-artifact semantics apply, returning the
zero-copy record views, the parsed manifest/provenance/SBOM documents and every
retained digest, and throwing a `TypeError` whose `code` is one stable
`FROZEN_ENVELOPE_*` code. Because it compares byte strings through `Buffer` it
is not a browser entry point and is not walked by the browser-safety gate; its
seven-file package-owned closure, the export-name set, and a packed-tarball
resolution round trip are pinned by `test/t12-frozen-envelope-export.test.js`.

Generated consumers use the explicit subpath:

```js
import {
  GENERATED_SCHEMA_IDS,
  validateGeneratedDocument,
} from '@rathnasgala2/schemas/generated/typescript';
```

Unknown schema identities and major versions reject closed. Invalid results
contain stable code, severity, JSON Pointer, actual-value class, rule identity,
remediation, and documentation URL fields without including authored values.

## Package layout

- `src/` — JavaScript ESM runtime package surface, checked from JSDoc;
  `index.js` is the twenty-three-contract `.` export (through
  `internal/browser-schema-validator.js`) and `runtime-origins.js` the narrow
  single-contract browser export, both bound to precompiled standalone
  validators (SCH-C2) through `internal/validator-core.js`'s
  `createPrecompiledValidatorSuite`; `internal/schema-validator.js` is the
  separate runtime-compiled (`ajv.compile()`) registry used only by the
  Node-only fixture and parity tooling; `digest-profiles.js` is the read-only
  `./digest-profiles` re-export of `internal/digest-profiles.js`;
  `frozen-envelope.js` is the Node-only `./frozen-envelope` re-export of
  `internal/frozen-envelope.js`.
- `site-policy-defaults.json` — the default Terms and Privacy text of a site
  (`{ terms, privacy }`, each `{ title, markdown }`), the
  `./site-policy-defaults` export (SCHEMA-3.16.0). The one source for the
  template's fallback, the App's "Reset to default" and the user-template seed
  files; the API never carries the text.
- `types/` — declaration output emitted from `src/`.
- `schemas/` — 23 committed Draft 2020-12 contracts.
- `compatibility/baseline-schemas/` — the last-released `schemas/*.schema.json`,
  refreshed only at release time (`npm run compatibility:baseline:update`);
  `npm run compatibility:check` diffs the current committed schemas against it
  and fails on a breaking change per `docs/COMPATIBILITY.md` (SCH-C5).
- `diagnostics/` — generated shared rule-to-diagnostic normalization map, its
  per-contract narrow projections (today `public-runtime-origins`, for the
  narrow browser export), and `parity-expectations.json` (SCH-M17): the
  JS-computed expected result for every parity case. `npm run parity:check`
  (which spawns the Java harness) diffs the Java-computed actual result against
  this file, which is genuine cross-language evidence. Plain `npm test` never
  spawns Java, so `test/t05-parity-corpus.test.js`'s use of the same file is a
  same-language regression snapshot -- JS re-checked against its own prior
  committed output -- not cross-language coverage by itself; do not read a green
  fast test suite as proof of Java parity.
- `examples/valid/` — canonical valid roots and rule-level accepted vectors.
  Exported as `./examples/*` (SCH-H7): the sibling `template` repo already
  resolved this directory by walking the installed package, so this declares the
  contract that already existed instead of leaving it undeclared.
- `fixtures/` — boundary, invalid-with-code, unknown-field, and adversarial
  vectors plus their coverage manifest; `fixtures/s2/` and `fixtures/s4/` are
  separately bound, generated consumer-fixture families with their own
  manifests. Exported as `./fixtures/*` (SCH-H7), for the same reason.
- `codegen/` — TypeScript deterministic generator and the hash-bound DEC-091
  design manifest reconstructed from the accepted merged design snapshot.
- `generated/browser/` — the real Ajv standalone ESM validator cores `.` and
  `./runtime-origins` bind (SCH-C2): real Gala format and `x-gala-*` keyword
  semantics compiled directly into the generated functions' source, no runtime
  `ajv.compile()`.
- `generated/typescript/` — strict root types and an ESM API
  (`validateGeneratedDocument`) that delegates directly to the `.` export's
  exact precompiled validator; it no longer also runs a separate, weaker
  standalone structural core in parallel (SCH-M5) -- that used a second 2.73 MB
  Ajv standalone CommonJS core whose result could never disagree with the exact
  one, so it added no assertion and doubled the work.
- `docs/catalogs/schema-inventory.json` — exact 23 JSON Schema roots plus the
  materialized OpenAPI identity.
- `docs/COMPATIBILITY.md` — the compatibility policy `compatibility:check`
  enforces mechanically.
- `catalog-sources/internal-event-actions.json` — reviewed 19-family transition,
  aggregate, scope, producer, and consumer source ledger.
- `docs/catalogs/internal-event-actions.json` — generated digest-bound catalog
  of all 77 admitted transition actions and their closed payload schemas.
- `catalog-sources/app-components.json` and `catalog-sources/app-routes.json` —
  reviewed document 07/14 component and route source ledgers for the S5 App
  control plane.
- `docs/catalogs/app-components.json` — generated digest-bound catalog of the
  one registered semantic App component (`ValidationSummary`) and the per-screen
  title/summary/status/recovery content-key inventory for every registered
  route.
- `docs/catalogs/app-routes.json` — generated digest-bound catalog of the 44
  routes the App's current UI mounts (3.15.0 dropped the retired UI's rows and
  its components), each with its derived `routeId`/`screenId`, `componentIds`,
  `contentKeyIds`, `apiOperationIds` validated against `openapi/openapi.yaml`
  (the operations the App's page for the route reaches through its API
  wrappers), and `capabilityKeys` projected from `openapi/http-catalog.json`.
- `openapi/source/` — reviewed, complete OpenAPI root, component, and path
  fragments, one fragment per tag, grouped by resource or by feature
  (SCHEMA-3.3.0 adds `publication-transfers`, `domains`, `prism` and `platform`;
  SCHEMA-3.13.0 adds `claims`); the root tags name exactly the fragments on
  disk. A build input, not part of the npm payload (SCH-H7: `!openapi/source/`
  in `package.json`'s `files`) -- a consumer reads the materialized
  `openapi/openapi.yaml` instead.
- `openapi/openapi.yaml` — deterministic OpenAPI 3.1 bundle for the MVP
  operations plus health.
- `openapi/http-catalog.json` — generated digest-bound method/path/purpose and
  capability inventory, including `conditionalCapabilityKeys` (SCHEMA-2.7.1) and
  the per-operation `assuranceClass`/`actionGrant` pair (SCHEMA-2.8.0) and the
  admin API key scope `apiKeyScope` (SCHEMA-3.13.0, `null` when a key is always
  refused; `npm run api-key-scopes:check` proves no human-only operation carries
  one); it is not a parallel transport authority.
- `openapi/generator/` — serialized Spring and TypeScript Fetch options for
  OpenAPI Generator 7.25.0. Also a build input excluded from the npm payload
  (SCH-H7).
- `scripts/` — repository verification and supply-chain tooling.
- `scripts/internal-semantics/` — the DEC-097/098/099 semantic validators
  (`build-artifact-semantics.js`, `theme-composition-semantics.js`,
  `deployment-record-semantics.js`, `deployment-stage-semantics.js`,
  `managed-evidence-journal.js`) plus two small build-time helpers
  (`public-runtime-origins.js`, `http-problem-contract.js`); moved out of `src/`
  (SCH-H6) because none of them has a declared export or any consumer outside
  their own `test/t03-*.test.js` and the fixture/OpenAPI generators -- they are
  repository tooling, not shipped product code.
- `parity/java/` — test-only checksum-pinned Gradle 8.14.5/Java 21 Networknt
  harness; it is not part of the npm package payload. It is also not a Java
  consumer's starting point: a Java consumer of this package generates its own
  request/response types from `openapi/openapi.yaml` (the `api` repository does
  this with the OpenAPI Generator Gradle plugin). A Java consumer that wants
  Ajv-equivalent JSON Schema _validation_, not just generated types, must
  reproduce this harness's own Networknt configuration --
  `formatAssertionsEnabled(true)`, `ECMAScriptRegularExpressionFactory`, and the
  `gala-*` format/`x-gala-*` keyword implementations in
  `parity/java/src/main/java/io/gala/schema/parity/Gala*.java` -- since the
  package does not ship a self-configuring Java registry (SCH-C4/SCH-H5: the
  package previously shipped one, `generated/java/**`, that accepted a
  caller-supplied `SchemaRegistryConfig` and so silently validated weaker than
  Ajv whenever that config omitted this pinning; it had no consumer in any
  sibling repository and was removed rather than fixed, since a Java consumer
  needing this list can read it here).
- `parity/*.json` — shared scalar and raw RFC 8785 number inputs consumed by
  both parity implementations without transmitting expected results to Java;
  `parity/digest-record-vectors.json` (SCHEMA-2.9.0, shipped and exported) is
  the DEC-097 record golden-vector set for the four destination/policy digest
  domains the API derives at intent issuance.
- `test/` — Node native tests.

## Architecture sources

The controlling sources currently exist only in the enclosing eleven-repository
workspace. Their workspace-relative paths are:

- `orchestration/slice-briefs/S0-executable-contracts.md`
- `orchestration/decisions/DEC-093-eleven-repository-workspace-and-rathnasgala2-namespace.md`
- `orchestration/decisions/DEC-094-javascript-esm-public-packages.md`
- `orchestration/decisions/DEC-096-mvp-scope-fence-and-per-slice-contract-materialization.md`
- `orchestration/decisions/DEC-097-mvp-composition-build-and-deployment-contract-closure.md`
- `orchestration/decisions/DEC-098-s0-t03-record-and-digest-closure.md`
- `orchestration/decisions/DEC-099-portable-scalar-and-pinned-data-profile-closure.md`
- `orchestration/decisions/DEC-100-problem-type-identity-closure.md`
- `orchestration/decisions/DEC-101-event-transition-payload-version-authority.md`
- `orchestration/decisions/DEC-102-public-runtime-origin-digest-and-binding-closure.md`
- `orchestration/WORKSPACE.md`

Public immutable links will replace these paths when the product owner assigns
the orchestration corpus a canonical public location.

## License

Apache License 2.0. See `LICENSE`, `NOTICE`, and `THIRD_PARTY_LICENSES.json`.
