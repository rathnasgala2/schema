# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.88.0] - 2027-01-01

A script that holds a site key can tell "wait and send again" from "a person
must act". The change is additive for responses, but two operations now answer
new `409` codes where they answered `403 AUTHORIZATION_DENIED`.

### Changed

- `postSitePublishes` (`POST /v2/site/publishes`) declares four more `409`
  codes: `RESTORED_VERSION_LIVE` (a person restored an earlier version, or a
  restore is under way), `SCHEDULE_PENDING` (a scheduled publish has not run
  yet), `HEAD_NOT_FORWARD` (`headCommit` does not continue from the commit the
  live site was built from) and `TRANSFER_PENDING` (the transfer of the site to
  another owner is pending).
- `postSitePosts` (`POST /v2/site/posts`) declares `409 RESTORED_VERSION_LIVE`
  and `409 SCHEDULE_PENDING`. The post is kept as a draft and is not published.
- `403 AUTHORIZATION_DENIED` stays on both operations, for a key that may only
  save drafts and for a site that requires review.

## [3.87.0] - 2027-01-01

Operators can see the GitHub deliveries that failed, which the webhook event
list cannot show. The change is additive.

### Added

- `getPlatformWebhookDeliveryFailures`
  (`GET /v2/platform/webhook-delivery-failures`, capability
  `platform.webhooks.view`): the GitHub App deliveries GitHub recorded as failed
  in the last 24 hours, by status code and by what became of them (`waiting`,
  `redelivered`, `redeliveryFailed`, `notRetryable`). It takes no query
  parameters.

## [3.86.0] - 2027-01-01

A script that holds a site key can publish what was pushed to the repository
with git. The change is additive.

### Added

- `postSitePublishes` (`POST /v2/site/publishes`): publishes the current head of
  the default branch when the live site is behind it. It takes the site key, a
  required `Idempotency-Key` and `headCommit`, and answers `202` with
  `publishId` and `Location`. The key needs `PUBLISH` access.

### Changed

- The description of `postSitePosts` says that with `publish` true, while the
  live version is a restored one, a restore is under way or a publish is
  scheduled, the answer is `403 AUTHORIZATION_DENIED`: the post is saved as a
  draft, or, when the restore or schedule came while the publish was running, is
  left on the main branch marked to publish. It also says this route does not
  check that the head contains what is live.
- The description of `getSitePublishesByPublishId` says which publish operations
  the status read answers for and which ids answer `404`.

## [3.85.0] - 2027-01-01

A connected app's ability to start a blog needs proof of which words the person
approved. Both changes are additive.

### Added

- An optional `consentVersion` query parameter (1 or more) on
  `postOauthAuthorizationRequestsByRequestIdApprove`: the version of the consent
  wording the page showed the person. The API records the lower of this and its
  current version, and records 2 when it is absent.
- `consentVersion` (required, 1 or more) on each item of
  `GET /v2/self/connected-apps`: the consent wording version the connection was
  approved under.

## [3.84.0] - 2026-12-30

An interview or video ended because the plan allowed no AI says so. Additive.

### Added

- `PLAN_NOT_ALLOWED` in `InterviewFailure.code` (an Interview's `failure` and
  its editor panel's) and in `VideoFailureCode`: for a day the organization's
  plan allowed no AI model, so the work was never started and its unit was given
  back. A client that switches over either list must handle the new value.

## [3.83.0] - 2026-12-29

One own-domain reminder per writer. Additive.

### Added

- `GET` and `POST /v2/platform/domain-reminders` (`getPlatformDomainReminders`,
  `postPlatformDomainReminders`; capability `platform.reminders.send`), for an
  operator API key only.
- The API key scope `reminders:send` in `PlatformApiKeyScope`. A key with it may
  call those two operations and no other.
- Schemas `DomainReminderCandidate` and the request and response schemas of the
  two operations; problem code `DOMAIN_REMINDER_NOT_DUE` (`409`).
- Regenerated the OpenAPI bundle, the HTTP catalog, the schema inventory, the
  licence inventory and the SBOM.

## [3.82.0] - 2026-12-29

Why a build failed, removing an author, and a translated site name, tagline,
Terms and Privacy. Additive.

### Added

- `buildProblems` (1 to 5 `BuildProblem`: `code`, and optional `reasonCode`,
  `path`, `line`) on both operation reads that carry `reasonDetails`, present
  only when `reason` is `BUILD_FAILED` and the build named its problem.
- `DELETE .../author-settings/{authorId}`, with the problem codes `LAST_AUTHOR`
  and `AUTHOR_IN_USE` (`409`) and the problem member `postCount`.
- `translations` (title and description per language) in
  `publication.schema.json`, the build input's publication and the
  `publicationProfile` member of `content-changes:plan`.
- Translated site pages as sibling files `gala/theme-pages/about.<language>.md`,
  `terms.<language>.md` and `privacy.<language>.md`: `translations` on the
  policy settings read and write (`SitePolicyTranslation`) and on the build
  input's `policies`.

### Changed

- Regenerated the OpenAPI bundle, the HTTP catalog, the app route and component
  catalogs, the schema inventory, the licence inventory and the SBOM.

## [3.81.0] - 2026-12-27

Site care through a connector, and a writer's question to the Galascribe team.
Additive.

### Added

- The connector and API key scope `comments`, on the comment moderation queue
  (`GET .../moderation/queue`) and the moderator's decision
  (`POST .../moderation/comments/{commentId}:decide`). `ConnectorScope`,
  `PlatformApiKeyScope` and the `scope` patterns of `getOauthAuthorize` and the
  token response carry it; an admin API key is not offered it.
- `AssistanceRequestKind` `QUESTION`, carried in `note` (required for this kind,
  `400 VALIDATION_FAILED` at `/note`). Included in every plan; each question is
  its own request; at most three open per site, then `422 VALIDATION_FAILED`.

### Changed

- A key with `read` may call `GET .../publications/{publicationId}/site` and
  `GET .../content/documents/history`; a key with `publish` may call
  `POST .../site:publish-update`; a key with `content:write` may open an
  assistance request and call `POST .../domains/{domainId}:check`.
- A key with `read` may also call `GET .../menu-links` and `GET .../appearance`;
  a key with `content:write` may call `PUT .../menu-links`.
- The connector scope arrays admit four entries.

## [3.80.0] - 2026-12-26

Trusted websites: a site's owner lists websites of their own, and readers can
sign in, like, comment and vote there too. Additive.

### Added

- `GET` and
  `POST /v2/organizations/{organizationId}/publications/{publicationId}/trusted-websites`
  and `DELETE .../trusted-websites/{trustedWebsiteId}`, with the
  `TrustedWebsite` schema. They need `publication.settings.manage` and a browser
  session; adding also needs a recent sign-in. A site has at most 10. Every plan
  has them.

### Changed

- The `postReaderAuthorizations` description, which also says when
  `RETURN_URL_NOT_ALLOWED` is answered: the return address is under the blog's
  address or on one of the site's trusted websites.
- The `getPublicPublicationsByPublicationIdInteractionCounts` description now
  says that an id that is not a live post of the site is answered with zero
  counts. It said the id was left out.
- Regenerated the OpenAPI bundle, the HTTP catalog, the app route and component
  catalogs, the schema inventory, the licence inventory and the SBOM.

## [3.79.0] - 2026-12-26

A site API key can send pictures with a post. Additive: the JSON request is
unchanged.

### Added

- `multipart/form-data` as a second request content type of `postSitePosts`,
  with the `PostSitePostsMultipartRequest` schema: the fields of the JSON
  request and up to 10 `photos`.
- `photos` on the `postSitePosts` answer, always present and empty when none was
  sent: each picture's `name` as sent and the `path` it was saved at
  (`SitePostPhoto`).

### Changed

- The `postSitePosts` description says that a picture address on another
  website, or a picture file the site does not have and the request did not
  send, is refused with `422 VALIDATION_FAILED` and nothing is saved.
- Regenerated the OpenAPI bundle, the HTTP catalog, the schema inventory, the
  licence inventory and the SBOM.

Code generated with openapi-generator 7.25.0 needs the global property
`skipFormModel=false`. Without it the Java and TypeScript clients import
`PostSitePostsMultipartRequest` and do not generate it.

## [3.78.0] - 2026-12-25

A site API key can be made with no end date. Additive for requests: a request
without the new field means what it did. A reader must accept a null end date,
which only a key made with the new field has.

### Added

- `neverExpires` (boolean, default false) on the request that creates a site API
  key. When it is true, `expiresInDays` is ignored.

### Changed

- `expiresAt` of a listed, new or revoked site API key, and `keyExpiresAt` of
  `getSite`, are null for a key that never expires.
- Regenerated the OpenAPI bundle, the HTTP catalog, the licence inventory and
  the SBOM.

## [3.77.0] - 2026-12-25

Site API keys: a signed-in person makes a key for one site, and a script uses it
to read that site, save posts and publish. Additive: no existing operation,
field, enum value or requirement changes meaning.

### Added

- Three operations on
  `/v2/organizations/{organizationId}/publications/{publicationId}/api-keys`
  (tag `organizations`, capability `publication.settings.manage`, browser
  session only): `GET` lists the keys, `POST` creates one and returns its
  `secret` once (recent authentication, `409 PLAN_REQUIRED` on the Free plan)
  and `POST .../{apiKeyId}:revoke` revokes one (recent authentication).
- Four operations for the key holder (tag `site`): `getSite` (`GET /v2/site`),
  `getSitePosts` and `postSitePosts` (`GET` and `POST /v2/site/posts`) and
  `getSitePublishesByPublishId` (`GET /v2/site/publishes/{publishId}`).
- Security scheme `siteApiKey` (`Authorization: Bearer gsk_...`). Only the four
  `/v2/site` operations declare it, and they accept nothing else.
- Parameter `OptionalIdempotencyKey`, and the replay identity
  `idempotency-key-or-body` of `postSitePosts`.
- Schemas `SiteApiKey`, `SiteApiKeyAccess`, `SiteApiKeyState` (`ACTIVE`,
  `EXPIRED`, `REVOKED`, `STOPPED`), `SitePost`, `SitePostStatus` and the request
  and response schemas of the seven operations.
- The answer of `postSitePosts` carries `status` (`DRAFT`, `PUBLISHING` or
  `SCHEDULED`) and `postUrl` (the post's web address, or null).
- A listed or newly created key carries `state` and `createdByName` (the display
  name of the person who made it, or null).

### Changed

- `api-key-scopes:check` refuses an operator key scope on the site key
  management operations.
- Regenerated the OpenAPI bundle, the HTTP catalog, the App catalogs, the schema
  inventory, the licence inventory and the SBOM.

## [3.76.0] - 2026-12-24

One caller-scoped read for the site moves into every organization the caller
administers. The App's Home screen no longer lists the caller's organizations
and reads each one's `INCOMING` publication transfers. Additive: no existing
operation, field, enum value or requirement changes meaning.

### Added

- `getSelfPublicationTransfers` (`GET /v2/self/publication-transfers`, tag
  `self`, browser session, no tenant scope): the site moves into organizations
  where the caller holds `organization.publications.admin`, any state, newest
  first by `createdAt`, at most 50 across all those organizations. Response
  `GetSelfPublicationTransfersResponse` (`items` of `PublicationTransfer`, no
  cursor); problem `AUTHENTICATION_REQUIRED` only. It replaces one `INCOMING`
  list read per administered organization.

## [3.75.0] - 2026-12-24

Content checks for pictures: the classifier can fetch a picture's bytes from the
API, and the operator can look at a flagged picture. The API never stores a
customer's picture; it reads the bytes from the writer's own repository when
asked. Additive: no existing operation, field, enum value or requirement changes
meaning.

### Added

- Two values in `ContentCheckKind` (now 16): `SITE_PICTURE` (a picture in a post
  published on a site under the platform's own domain) and `NEWSLETTER_PICTURE`
  (a picture shown in a newsletter email). For these kinds `text` is a short
  context line (where the picture is used and its alt text).
- The schema `ContentCheckPicture` (`mediaType` one of `image/png`,
  `image/jpeg`, `image/webp`, `image/gif`, `image/avif`; `bytes` 1 to 5242880)
  and the optional member `picture` on `ContentCheckClaim` and
  `ContentCheckSummary`, present exactly when the check is of a picture kind.
- `getPlatformContentChecksByCheckIdPicture`
  (`GET /v2/platform/content-checks/{checkId}/picture`, key scope
  `moderation:check`, capability `platform.contentchecks.classify`): the raw
  picture bytes with the picture's media type; `404` for an unknown check or one
  that is not a picture check, `409 STALE_CONTENT_CHECK` when the check is not
  leased to a claim, `503 PROVIDER_UNAVAILABLE` when the bytes cannot be read
  from the writer's repository now. A key with `moderation:check` may now also
  call this operation.
- `getPlatformContentChecksByCheckIdPictureView`
  (`GET /v2/platform/content-checks/{checkId}/picture-view`, browser session,
  capability `platform.contentchecks.view`): the same bytes for any picture
  check whatever its status, with `Cache-Control: no-store`; `404` and
  `503 PROVIDER_UNAVAILABLE` as above.
- Regenerated the OpenAPI bundle, the HTTP catalog, the schema inventory, the
  licence inventory and the SBOM.

## [3.74.0] - 2026-12-24

Content checks: customer-written text waits in a queue until an outside
classifier clears it, before it is shown or emailed. Additive: no existing
operation, field, enum value or requirement changes meaning.

### Added

- Four operations on `/v2/platform/content-checks` (tag `platform`):
  `getPlatformContentChecks` (`GET`, query `status`, default `FLAGGED`, cursor
  paging, `counts` with `pending`, `flagged`, `oldestPendingAt` and
  `lastVerdictAt`; capability `platform.contentchecks.view`),
  `postPlatformContentChecksClaims` (`POST .../claims`, `{ limit }` 1 to 20,
  `{ items, leaseSeconds }`, an empty list is a normal answer),
  `postPlatformContentChecksByCheckIdVerdict` (`POST .../{checkId}/verdict`,
  `{ outcome, labels, model }`, `204`, `404`, `409 STALE_CONTENT_CHECK`) and
  `postPlatformContentChecksByCheckIdDecision` (`POST .../{checkId}/decision`,
  `{ decision, note? }`, `204`, `404`, `409 STALE_CONTENT_CHECK`; capability
  `platform.contentchecks.manage`).
- The API key scope `moderation:check` in `PlatformApiKeyScope`. A key with it
  may call `postPlatformContentChecksClaims` and
  `postPlatformContentChecksByCheckIdVerdict` (capability
  `platform.contentchecks.classify`), and no other operation.
- Schemas `ContentCheckKind` (14 values), `ContentCheckStatus` (`PENDING`,
  `FLAGGED`, `CLEAR`, `RELEASED`, `REMOVED`), `ContentCheckClaim`,
  `ContentCheckSummary`, `ContentCheckCounts` and the request and response
  schemas of the four operations.
- Problem code `STALE_CONTENT_CHECK` (409).
- The value `PENDING_CHECK` in `CommentOwnState.state`: the reader's own comment
  waits for the automatic check and is hidden from everyone else.
- Regenerated the OpenAPI bundle, the HTTP catalog, the schema inventory, the
  licence inventory and the SBOM.

## [3.73.0] - 2026-12-23

Personal drafts: a person who signed in with Google and has not connected GitHub
may keep up to five unpublished posts on the server. Additive: no existing
operation, field, enum value or requirement changes.

### Added

- Five operations on `/v2/self/drafts` (browser session, tag `self`): `GET`
  (`getSelfDrafts`,
  `{ drafts: [{ id, title, updatedAt, bodyBytes }], limit, used }`, newest
  first), `POST` (`postSelfDrafts`, `201` with the draft and a `Location`,
  `Idempotency-Key`), `GET /v2/self/drafts/{draftId}`
  (`getSelfDraftsByDraftId`), `PUT /v2/self/drafts/{draftId}`
  (`putSelfDraftsByDraftId`, body `{ title, body, expectedUpdatedAt }`,
  `Idempotency-Key`) and `DELETE /v2/self/drafts/{draftId}`
  (`deleteSelfDraftsByDraftId`, always `204`, also for an unknown, deleted or
  another person's id). A draft is text only, readable and writable only by its
  person and never public. An id that is unknown or another person's is
  `404 RESOURCE_NOT_FOUND` on read and write, never revealing which.
- Schemas `PersonalDraft`, `PersonalDraftSummary`, `PersonalDraftTitle` (the
  post title limits, 1 to 200 characters of plain text) and `PersonalDraftBody`
  (Markdown, at most 1048576 characters, the text limit of a post), and the
  request and response schemas of the five operations.
- Problem codes `PERSONAL_DRAFT_LIMIT_REACHED` (409, the person already keeps
  the limit), `PERSONAL_DRAFTS_CLOSED` (409, the person has a GitHub account
  connected: their writing belongs in their blog) and `STALE_PERSONAL_DRAFT`
  (409, `expectedUpdatedAt` does not match, for example two tabs).
  `POST /v2/self/drafts` also declares `503 CAPABILITY_UNAVAILABLE` (switched
  off on this server) and `422 VALIDATION_FAILED`; a `body` that contains a
  `data:` address is the field error `PICTURES_NOT_ALLOWED` at `/body`.
- `POST /v2/organizations` (`postOrganizations`) declares
  `409 GITHUB_CONNECTION_REQUIRED`: the person has no GitHub account connected.
  A blog, and any paid plan, needs one; a person who signed in with Google keeps
  personal drafts until they connect GitHub.
- The optional boolean `githubConnected` on `PrincipalSummary` (the session
  read): true when the person has a GitHub sign-in connected. Absent on servers
  that do not report it.
- Regenerated the OpenAPI bundle, the HTTP catalog, the schema inventory, the
  licence inventory and the SBOM.

## [3.72.0] - 2026-12-23

The appearance contract takes one optional key, in the file and in the API.
Additive: no field is required, removed or tightened; a file without the key is
unchanged.

### Added

- `appearance` takes an optional `mediaColor`, `theme` or `original`. `theme`
  (the default when the key is absent) shows pictures with the theme's own
  treatment; the Storybook theme shows them in grey. `original` shows a post's
  pictures in their own colours. Regenerated the appearance fixtures, the
  diagnostics, the parity expectations, the TypeScript types and the browser
  validator.
- The API carries the value both ways. `ContentChangeAppearanceEntry` (the
  `appearance` object of the content-changes plan request) takes an optional
  `mediaColor`, `theme` or `original`; when left out the site's current value is
  kept. `PublicationAppearanceSelected` (the selected appearance the API returns
  for a site, also at a revision) takes the same optional `mediaColor`, left out
  when the site's file has no such key, which means `theme`. Regenerated the
  OpenAPI bundle and the HTTP catalog.
- The build input carries it to the renderer. `appearanceNormalized` takes the
  same optional `mediaColor`; without it a renderer refused the key as an
  unknown field. Regenerated the build-input schema, its validator and types.

## [3.71.0] - 2026-12-23

The contract now describes what the API does for Google sign-in and the held
first-site repository. Additive: no operation, schema, enum value, required
field or pointer is added, removed or tightened; only responses and
descriptions.

### Added

- `postAuthenticationGoogleTransactions` declares `503 CAPABILITY_UNAVAILABLE`
  (sign-in with Google is not configured on the server). Its description names
  the `422` field error `PURPOSE_NOT_SUPPORTED` at `/purpose` (purposes `LINK`
  and `RECOVERY`) and says the limit on new Google sign-ups is not applied at
  the start: a refused sign-up is answered at the callback as
  `outcome=rejected`.
- `getCallbacksGoogleSignIn` describes the success `303` (the transaction's
  continuation path on the App, no `outcome`) and each failure `303` to
  `/sign-in?outcome=denied|email_not_verified|rejected|error` and when each
  applies. `signed_in` is not an `outcome` value the server sends.
- The held-repository operation's description names `503 HELD_SITE_UNAVAILABLE`
  when the total limit (`heldSites.totalLimit`) is reached, the
  `400 VALIDATION_FAILED` field error `RESERVED_PUBLICATION_NAME` at `/slug`,
  `HELD_SITE_ACCOUNT_RESTRICTED` for a person whose site was taken down, and
  `409 INVALID_SOURCE_STATE` with `SITE_TAKEN_DOWN` at `/reason`.

### Corrected

- The 3.70.0 entry lists the platform setting key `heldSites.perPersonLimit`.
  The server never implemented it and does not define it; it is not a setting.
  The key the server defines is `heldSites.totalLimit` (default 500). The 3.70.0
  text stays as released.
- `AuthenticatorSummary.kind` has no Google value on purpose: the server never
  reports a Google link as an authenticator row; it reports it only through
  `signInProvider`.

## [3.70.0] - 2026-12-22

A person can sign in with Google, and Galascribe can keep a first site's
repository for a person who has no GitHub account until they move it to their
own. Additive: no existing operation, schema, enum value, required field or
pointer changes.

### Added

- `POST /v2/authentication/google/transactions`
  (`postAuthenticationGoogleTransactions`) starts Google's OpenID Connect
  authorization-code flow with the scopes `openid email profile`. Request and
  response mirror the GitHub transaction (`purpose`, `continuationId`,
  `selectAccount`; `transactionId`, `authorizationUrl`, `expiresAt`).
- `GET /v2/callbacks/google/sign-in` (`getCallbacksGoogleSignIn`), the browser
  redirect Google returns to (`code`, `state`, `error`, `iss`, `scope`, all
  optional). It answers `303` to the App's `/sign-in` with an `outcome`. The
  outcome is described in prose, not a contract enum, so the new outcome
  `email_not_verified` (the Google account's email address is not verified)
  changes no schema.
- The optional property `signInProvider` (`github` or `google`, schema
  `SignInProvider`) on `PrincipalSummary` (the session read) and on
  `GetSelfAuthenticatorsResponse`. `login` stays required; for a Google-only
  person the server supplies a generated label in it.
- `POST /v2/organizations/{organizationId}/publications/{publicationId}/held-repository`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdHeldRepository`,
  `202`, `publication.integrations.manage`, `Idempotency-Key`): Galascribe keeps
  this site's repository for the person until they move it to their own GitHub
  account. The response is the repository set-up read's shape. New problems
  `HELD_SITE_UNAVAILABLE` (503, the feature is switched off),
  `HELD_SITE_ALREADY_EXISTS` (409), `HELD_SITE_DAILY_CAP_REACHED` (429) and
  `HELD_SITE_ACCOUNT_RESTRICTED` (403).
- Operator tools under the new capability key `platform.heldsites.manage`:
  `GET /v2/platform/held-sites` (`getPlatformHeldSites`, a cursor list) and
  `POST /v2/platform/held-sites/{publicationId}:take-down`
  (`postPlatformHeldSitesByPublicationIdTakeDown`, `202`).
- The App route `/write` ("Start writing", public) in the route catalogue.
- Platform setting keys the server defines for this feature (settings are keyed
  by `PlatformSettingKey`, so no schema changes): `heldSites.enabled` (0 or 1,
  default 0), `heldSites.perPersonLimit` (default 1), `heldSites.dailyLimit`
  (default 25) and `heldSites.googleSignupsPerAddressHourlyLimit` (default 5).

## [3.69.0] - 2026-12-22

A seventh reader theme, Storybook, an e-reader reading view. It exists only in
generation 4. Additive: every document that validated before still validates,
and no existing theme's rules or composition change.

### Added

- The theme identity `storybook` (package `@rathnasgala2/theme-storybook`) in
  `AppearanceThemeId`, the theme package enums of the build input, lock,
  artifact manifest, build provenance, deployment intent and deployment receipt
  schemas, the theme contract `themeId` and package rules, and the theme catalog
  example. A generation-4 contract only: a storybook contract with a
  pre-generation-4 `contractVersion` is rejected, as for `editorial`.
- The `template-composition` profile `reader`, owned only by `storybook`:
  `homeLayout` `library`, `articleLayout` `book`, `authorLayout` `biography`,
  `listingLayout` `library`, `headerLayout` `compact`, `footerLayout` `compact`,
  `mediaRatio` `landscape`, `density` `spacious`.
- The article layout `book`, the home layout `library` and the listing layout
  `library`, each valid only in the `reader` profile. Fields from different
  profiles still cannot be mixed: `storybook` is valid only with `reader`, and
  `reader` only with `storybook`.
- The appearance read's `catalog` array admits seven entries instead of six
  (`maxItems` 7), so the catalog can list Storybook.
- Regenerated valid, boundary, invalid and unknown-field fixtures for the
  affected roots, plus the diagnostics, parity expectations, TypeScript types
  and browser validator. The `schemaId` and `schemaVersion` of
  `template-composition` and `theme-contract` stay `2.0.0` (additive enum
  members never change them).

### Security

- Development dependency `parse5` (reached through `jsdom`) is held at 8.1.1
  through an exact npm override, past GHSA-wp8c-jm64-5g84, which `npm audit`
  reports at level high for 8.0.1.

## [3.68.0] - 2026-12-17

An organization may store its own Anthropic API key, and every model feature
(post plan, interviews, site profile reading, video scripts, comment moderation)
then runs on that key. The key is stored encrypted, is never returned, and is
used only for this organization's model calls. Additive: no existing operation,
schema or code changes meaning.

### Added

- Three `organizations` operations on
  `/v2/organizations/{organizationId}/model-key`: `GET` answers
  `OrganizationModelKey` (`404 MODEL_KEY_NOT_FOUND` when there is no key); `PUT`
  takes `OrganizationModelKeyRequest` and stores or replaces the key, after the
  server checks it with the provider (`422 MODEL_KEY_REJECTED` when the provider
  refuses it, `503 PROVIDER_UNAVAILABLE` when the check could not run, and
  nothing is saved); `DELETE` answers `204`, or `404 MODEL_KEY_NOT_FOUND` when
  there was none. All three need `organization.settings.manage`, are
  session-only (an admin API key never reaches them) and send no `If-Match`.
- `OrganizationModelKey`: `provider`, `hint` (the last four characters only),
  `state` (`ACTIVE`, or `REFUSED` when the provider later rejected the key
  during use), `addedAt` and the optional `refusedAt`. No field carries the key.
  `OrganizationModelKeyRequest.apiKey` is write-only, 20 to 400 characters.
- `ModelKeyProvider` (`ANTHROPIC`) and `ModelSource` (`OWN_KEY`, `PLATFORM`,
  `NONE`).
- `PostPlanPolicy` and `InterviewPolicy` gain the optional `modelSource`:
  `OWN_KEY` when the organization's own key runs the feature and no allowance is
  counted, `PLATFORM` when Galascribe's configured model does, `NONE` when there
  is no model.
- Problem codes `MODEL_KEY_NOT_FOUND` (404) and `MODEL_KEY_REJECTED` (422).

## [3.67.0] - 2026-12-17

The contract for connecting a person's own Claude to their sites. Galascribe
becomes an OAuth 2.0 authorization server (authorization code with PKCE S256,
rotated refresh tokens, dynamic client registration) so a connector can act as
the person who approved it. This release is the contract only; no API or App
code ships here. Additive: no existing operation, schema or code changes
meaning.

### Added

- Seven `oauth` operations. `GET /v2/oauth/authorize` answers 302 to the App
  consent route or to the client's redirect with an OAuth error.
  `GET /v2/oauth/authorization-requests/{requestId}` reads a pending request for
  the signed-in person; `POST ...:approve` and `...:deny` answer the redirect
  URL (with `code` and `state`, or `error=access_denied`).
  `POST /v2/oauth/token` (form), `POST /v2/oauth/register` (RFC 7591 JSON) and
  `POST /v2/oauth/revoke` (form) are public and answer the RFC 6749 error object
  (`OAuthError`) on 400.
- `GET /v2/self/connected-apps` and
  `POST /v2/self/connected-apps/{connectionId}:revoke`: the apps a person
  connected, and how they disconnect one.
- `ConnectorScope`: `read`, `content:write`, `publish` (never `demo:setup`).
- Success categories `oauth-redirect` (302) and `oauth-registration` (201), the
  `x-gala-oauth-error-codes` response extension, and the `OAuthRedirectLocation`
  header.
- App routes `/connect/claude` (consent) and, on `/account`, the connected apps.
- `GetOauthAuthorizationRequestsByRequestIdResponse` gains the required boolean
  `recentSignIn`: true when the caller's sign-in is at most 10 minutes old, so
  Allow will be accepted without a fresh sign-in. The approve operation's 401
  also documents `REAUTH_REQUIRED`.

### Changed

- API key scope `read` on `GET .../content/documents`, and `content:write` on
  `GET .../post-plan` and `GET .../post-plan-policy`. The `post-plan` tag is now
  key-reachable. A connector token carries the same scopes.

## [3.66.0] - 2026-12-16

A starting answer for a post plan ask can now be a draft the model wrote itself.
`PostPlanSuggestion.source.kind` gains `DRAFT`: a starting answer that is not
taken from the writer's site or from an earlier answer. The app shows it with
the label "Not from your site". `source.ref` stays in the schema and is no
longer required: it is present for `FACT` and `ANSWER` and absent for `DRAFT`.
Additive for a reader that handles an unknown kind; a 3.65 client that always
sends or reads `ref` still validates every body it validated before.

### Changed

- `PostPlanSuggestion.source.kind` is `FACT`, `ANSWER` or `DRAFT`; `source.ref`
  is optional (`required: [kind]`).

## [3.65.1] - 2026-12-15

A patch for client generators. `PortablePublicationNewsletter` (the `newsletter`
member of `gala/publication.json`, in the publication document the preview
context returns) was a `oneOf` of two inline objects with no discriminator. A
generator turned it into an empty marker interface plus the unnamed classes
`PortablePublicationNewsletterOneOf` and `PortablePublicationNewsletterOneOf1`,
and a Jackson client could not read it. The union is now flat and named, as the
post action is: `$defs/newsletterLink` and `$defs/newsletterGalascribe`, with
`newsletter` a `oneOf` of the two. The OpenAPI bundle names them
`PortablePublicationNewsletterLink` and
`PortablePublicationNewsletterGalascribe` and carries
`discriminator: { propertyName: mode, mapping: { link, galascribe } }`. No
instance changes: the same documents validate and the same diagnostics are
reported, and the wire format is the same.

Consumers: the generated classes `PortablePublicationNewsletterOneOf` and
`PortablePublicationNewsletterOneOf1` are gone; use
`PortablePublicationNewsletterLink` and
`PortablePublicationNewsletterGalascribe`. An absent `mode` still means link
mode (every file written before 3.22 has no `mode`), and `mode` stays optional
in the link variant. OpenAPI 3.1 has no default mapping and the Spring generator
emits no `defaultImpl`, so a Jackson client reads `mode: "link"` and
`mode: "galascribe"` from the generated `@JsonTypeInfo` but must still treat an
absent `mode` as link on its own. The `typescript-fetch` reader returns an
object without `mode` unchanged, which has the link shape.

### Changed

- `PortablePublicationNewsletter` is a discriminated `oneOf` of the named
  `PortablePublicationNewsletterLink` and
  `PortablePublicationNewsletterGalascribe` (no member added, removed or
  re-typed).

## [3.65.0] - 2026-12-15

The contract for the post plan: a writer tells the service what they sell (or
gives a website), checks what was read, lists the questions their readers ask,
keeps and orders the planned posts, answers each post's asks and asks for the
draft. Additive: every new member is optional on existing schemas, nothing
existing changes meaning. Nine new operations, one new tag (`post-plan`), no new
capability and no new problem code.

### Added

- `GET .../post-plan-policy`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdPostPlanPolicy`):
  `{ enabled, modelConfigured, planAllowed, requiredTier, quota, budgetAvailable }`.
  `quota` (`PostPlanQuota`) is the sibling of the interview quota with a
  calendar month as its `period` (the first day) and `renewsAt`.
- `GET`, `POST` and `DELETE .../post-plan`, `PUT .../post-plan/reading`,
  `POST .../post-plan/questions` and `PUT .../post-plan/review`: the plan
  (`PostPlan`, one per site, `404 RESOURCE_NOT_FOUND` when none) moves
  `READING`, `CONFIRM_READING`, `AWAITING_QUESTIONS`, `REVIEWING`,
  `PLAN_REVIEW`, `ACTIVE` or `FAILED`. A worker reads the site (`READING`) and
  reviews the uploaded questions (`REVIEWING`). A failed read is `FAILED`; the
  writer deletes the plan and creates it again. A failed review returns the plan
  to `AWAITING_QUESTIONS` with `failure` set and the lines kept.
  `PUT .../post-plan/review` is allowed in `PLAN_REVIEW` and `ACTIVE`.
  `PostPlan.failure` and `PostPlanPost.failure` are required and nullable; a
  non-null `failure` can accompany `AWAITING_QUESTIONS` (plan) and `QUEUED` or
  `READY` (post). A post whose asking failed repeatedly is `FAILED`; the writer
  can drop it in the review. Every write that changes the plan carries the
  plan's `version`; a stale one is `412 STALE_AGGREGATE_VERSION`, a command in
  the wrong state `409 INVALID_SOURCE_STATE`. `POST .../post-plan` takes exactly
  one of `websiteUrl` or `offerText` and answers `201`. Every tier may start and
  review a plan; only the draft operation is refused below `PRO`.
- `PUT .../post-plan/posts/{postId}/answers` saves the writer's answers to one
  post's asks; `POST .../post-plan/posts/{postId}:draft` starts the interview
  that writes it and answers `202` with the post in `DRAFTING` and
  `draft.interviewId`. It can answer `409 PLAN_REQUIRED`, `429 QUOTA_EXHAUSTED`
  (with `Retry-After`), `503 BUDGET_EXHAUSTED` and `503 CAPABILITY_UNAVAILABLE`.
- Schemas `PostPlan`, `PostPlanPost`, `PostPlanAsk`, `PostPlanQuestion`,
  `PostPlanCadence`, `PostPlanState` and `PostPlanPostState`, with the request
  bodies `PostPlanCreate`, `PostPlanReading`, `PostPlanQuestions`,
  `PostPlanReview` and `PostPlanAnswers`.
- `InterviewCaptureKind` gains `PLAN` and `InterviewUnitKind` gains `PLAN_POST`;
  `Interview` and `InterviewListItem` gain an optional `plannedDate`, the plan
  date of the post the interview drafts.
- App route `/sites/{organizationId}/{publicationId}/post-plan`.

### Changed

- The create-interview request no longer shares the response's capture schema:
  `InterviewCreate.capture` is `InterviewCaptureRequest`, whose `kind` is the
  new `InterviewCaptureRequestKind` (`NOTE`, `VOICE`, `LINK`, `ARTICLE`). A
  request naming `PLAN` is `400 VALIDATION_FAILED`; the accepted request is
  unchanged.

## [3.64.0] - 2026-12-15

The contract for the jo4 migration features: per-post social overrides, a post
embed, an announcement switch, allowed embed origins, Google AdSense settings, a
custom domain served by the owner's own reverse proxy under a path, and creating
a second author. Additive: every new member is optional, nothing existing
changes meaning. One new root schema (`ads-config`, the 23rd), three new
operations, one new problem code (`PATH_INVALID`), no new capability.

### Added

- `content-frontmatter` and the build-input front matter: `social`, a closed
  object with at least one of `title` (plain text, 1 to 200 graphemes, replaces
  `og:title` and `twitter:title` only), `description` (1 to 500 graphemes,
  replaces `og:description` and `twitter:description` only) and `shareUrl` (an
  https URL the share buttons share instead of the post's own address).
  `seo.title` and `seo.description` keep their meaning.
- `content-frontmatter` and the build-input front matter: `embed`, a closed
  object
  `{ url (https, required), title (plain text, 1 to 120 graphemes, required), width (integer 120 to 1600), height (integer 80 to 1600) }`,
  one framed widget after the post body. Its origin must be in the publication's
  `embeds.allowedOrigins` (checked at build and by the API, not by the schema).
- `content-frontmatter`: `announcement`, `eligible` or `suppressed`
  (author-source only, like `newsletter`). `suppressed` means the post is never
  announced, whenever it becomes published.
- `publication` and the build-input publication: `embeds`, a closed object with
  `allowedOrigins`, 1 to 16 unique https origins with no path, query or
  credentials (`^https://[a-z0-9.-]+(:[0-9]{1,5})?$`).
- `ContentChangePublicationProfileEntry` takes `embeds` (object sets, `null`
  clears, absent keeps).
- New root `schemas/ads-config.schema.json`
  (`urn:gala:schema:ads-config:2.0.0`), the file `gala/modules/ads.json`:
  `{ schemaId, schemaVersion, provider: "google-adsense", publisherId: "ca-pub-" and 16 digits }`.
  The build-input `modules.ads.config` carries the same document.
- `GET` and `PUT .../ads-settings`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdAdsSettings`,
  `putOrganizationsByOrganizationIdPublicationsByPublicationIdAdsSettings`), the
  sibling of the analytics settings: read
  `{ enabled, provider, publisherId, openChange, setUp }`; save
  `{ enabled, publisherId }` (removes the file when `enabled` is false). API key
  scopes `read` and `content:write`.
- `POST .../domains` takes an optional `path` (2 to 200 characters, starts and
  ends with `/`, lower-case segments, no dot segments): the site is served under
  `https://<hostname><path>` by the owner's reverse proxy; Galascribe sets no
  Pages custom domain and checks no DNS. New problem code `PATH_INVALID` (422)
  for a `path` on a `galascribe.com` address or an invalid path.
- The domain view (`DomainBinding`) answers a required `connection` (`pages` or
  `proxy`) and a required `publicBase`, and `originBase` for a `proxy` domain
  (the GitHub Pages address the proxy fetches from). A `proxy` domain is
  `ROUTING_PENDING` with next step `POINT_PROXY_AT_ORIGIN` until it answers,
  then `ACTIVE`, and `DEGRADED` if a later check fails. An optional
  `checkFailure.reason` (`PROXY_UNREACHABLE`, `PROXY_WRONG_CONTENT`,
  `PROXY_REDIRECTED`) says why the last check of a `proxy` domain failed.
- `POST .../author-settings`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdAuthorSettings`):
  creates an author from `{ displayName }` and answers the new author as the
  author settings read shows it (`SiteAuthor`, with `id`).
- App route catalog: the ads settings pair is bound to Settings and the ads
  settings read to Domain; the author create to Settings and Posts (import);
  Posts also binds the preview-context read, the content change plan, the change
  read and the change confirm that the import dialog calls.

## [3.63.0] - 2026-12-13

An author photo on the author settings, a read of the writer's existing website,
and menu links. `schemas/publication.schema.json` and
`schemas/navigation.schema.json` are untouched, so no template or publish
toolchain pin moves. Additive: three new operations, one optional request
member, one new response member, no new capability (menu links and the website
read use `publication.settings.manage`, the menu links read uses
`publication.view`), no new problem codes.

### Added

- `PUT .../author-settings/{authorId}` takes an optional `photo`
  (`AuthorPhotoChange`):
  `{"action":"set","contentType","bytesBase64", "contentDigest"}`,
  `{"action":"remove"}` or `{"action":"keep"}`; an omitted `photo` keeps the
  photo. Images are PNG, JPEG, WebP, GIF or AVIF up to 5 MiB decoded, with the
  same member patterns and limits as a content change asset. The field-error
  code `AUTHOR_PHOTO_NEEDS_SITE_UPDATE` (`422 VALIDATION_FAILED` at `/photo`) is
  documented for a site that cannot take a photo yet.
- `GET .../author-settings` answers a required `photoSupported` boolean: false
  when the site cannot take an author photo yet, so the app hides the picker.
- `POST .../site-profile/from-website`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdSiteProfileFromWebsite`):
  reads a website and suggests `siteName`, `tagline`, up to 4 `menuLinks`,
  `aboutMarkdown`, `authorBio` and `suggestedImageUrl`, with `source` `MODEL`,
  `FALLBACK` or `NONE`. A suggestion only; nothing is written to the site.
- `GET .../menu-links` and `PUT .../menu-links` (`MenuLink`): the links in the
  site's header to the writer's other pages, stored as `external` items of
  `gala/navigation.json`; 0 to 4 links, an empty list removes them all.

## [3.62.0] - 2026-12-05

Three operator reads for launch support and usage, and four operator actions.
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves. Additive: seven new operations, no new problem codes. The
three reads use `platform.users.view`; the four writes use the new workforce
capability `platform.users.manage`.

### Added

- `GET /v2/platform/attention` (`GetPlatformAttentionResponse`,
  `PlatformAttentionItem`, `PlatformAttentionKind`): what needs an operator now,
  newest condition first, at most 200 rows; query `hours` (1 to 168, default
  24).
- `GET /v2/platform/users/{personId}` (`GetPlatformUsersByPersonIdResponse`,
  `PlatformPersonOrganization`, `PlatformPersonSite`, `PlatformPersonEvent`,
  `PlatformJourneyStep`): one person end to end, reusing `PlatformUser` for the
  person row. `404 RESOURCE_NOT_FOUND` for an unknown person.
- `GET /v2/platform/usage` (`GetPlatformUsageResponse`, `PlatformUsageCohort`,
  `PlatformUsageTotals`, `PlatformUsageAdoption`, `PlatformUsageFailure`,
  `PlatformUsageFeature`, `PlatformFailureStep`): sign-up cohorts per day in a
  zone, feature adoption and failures; query `days` (1 to 90, default 14) and
  `zone` (IANA name, default `America/Los_Angeles`; unknown is `400`).
- `PlatformPersonEvent` gains `organizationId` and `subjectId`, both required
  and nullable (null for `SIGN_IN`): the organization the event belongs to and
  the id of the thing it is about (operation, import, interview, video,
  assistance request or domain).
- Four operator writes under the new capability `platform.users.manage` (recent
  authentication, CSRF, `Idempotency-Key`, a required `reason`, one audit event
  each: `platform_operation.cancel`, `platform_publication_import.retry`,
  `platform_publication.state`, `platform_person.state`). Each changes database
  rows only and reuses the owner-facing rule, with the operator as the actor:
  - `POST /v2/platform/organizations/{organizationId}/operations/{operationId}:cancel`
    (`postPlatformOrganizationsByOrganizationIdOperationsByOperationIdCancel`).
  - `POST /v2/platform/organizations/{organizationId}/publication-imports/{importId}:retry`
    (`postPlatformOrganizationsByOrganizationIdPublicationImportsByImportIdRetry`).
  - `PUT /v2/platform/organizations/{organizationId}/publications/{publicationId}/state`
    (`putPlatformOrganizationsByOrganizationIdPublicationsByPublicationIdState`),
    `desiredState` `ACTIVE` or `PAUSED`.
  - `PUT /v2/platform/users/{personId}/state`
    (`putPlatformUsersByPersonIdState`,
    `PutPlatformUsersByPersonIdStateResponse`), `desiredState` `ACTIVE` or
    `SUSPENDED`.

## [3.61.0] - 2026-12-05

Additive contract fields only.

### Added

- The site read's `nextRelease` (`SiteNextRelease`) gains an optional `title`,
  the scheduled draft's own title (1 to 200 characters), so a client no longer
  rebuilds it from the slug. It is absent when the server cannot read it; every
  earlier response still validates.
- The build input's normalized author gains an optional `formerNames`: the
  author's earlier display names, newest last (at most 20, each bounded like
  `displayName`, no duplicates). The server records them in the author file
  under `extensions["com.galascribe.former-names"]`; an absent member means
  none, so every earlier build input still validates.

## [3.60.0] - 2026-12-05

Contract additions for the author settings page. Every change is additive, so
every 3.59 payload and configuration still validates.

- New `GET .../publications/{publicationId}/author-settings` lists the site's
  authors (`SiteAuthor`: `id`, `displayName`, `biography` and, when the file has
  one, `avatarRef`) in the order `gala/publication.json` lists them, with
  `setUp` and `openChange`, the not-yet-published change that writes an author
  file, or null.
- New `PUT .../publications/{publicationId}/author-settings/{authorId}` saves
  one author's `displayName` (1 to 120 graphemes) and `biography` (0 to 2000) as
  one repository change and returns that `change`. Every other member of the
  author file is kept as it is, and a second author is never created. An
  `authorId` may name an author path that `gala/publication.json` lists whose
  file is missing: the file is created at that path. A site that lists no author
  path is refused `422 VALIDATION_FAILED` at `/authorId`.

### Security

- Development dependency `tar` is pinned to 8.1.3 or newer through an npm
  override, past the node-tar advisories that `npm audit` reports for 7.x.

## [3.59.0] - 2026-12-01

Contract additions so the App can say why dated posts are held. Every change is
additive and optional, so every 3.58 payload and configuration still validates.

- The site read (`GET .../site`) gains optional, nullable `releaseHold`
  (`SiteReleaseHold`): present only while dated posts or dated removals are due
  and Galascribe has not carried them out; `null` or absent otherwise.
  `reasonCode` is an open set (1 to 120 characters, `^[A-Z][A-Z0-9_]*$`; a
  client shows a general sentence for one it does not know). Known today:
  `WAITING_REVIEW`, `PUBLISH_IN_FLIGHT`, `ROLLED_BACK`, `SCHEDULE_PENDING`,
  `OPEN_CHANGE`, `RETRY_BACKOFF` and `GAVE_UP`. `since` is when the hold began
  and `owedPosts` (at least 1) how many dated posts or removals are owed.
- `NotificationItem` names two more kinds, `release-overdue` and
  `release-waiting-review`, in the `publishing` category. `kind` stays an open
  slug.

## [3.58.0] - 2026-11-28

Contract additions for the persona-smoke fixes. Every change is additive and
optional, so every 3.57 payload and configuration still validates.

- The content-changes plan response gains optional `openChangeWarnings` (at most
  20 of `{changeId, author: SiteActor, path}`): another person's waiting change
  also writes that document. The plan was still accepted. Absent or empty counts
  as none.
- New operation `POST .../newsletter-issues:send-test`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterIssuesSendTest`,
  capability `publication.audience.manage`, Idempotency-Key and CSRF token),
  request `{contentId}`, `202` `{state: QUEUED}`. It sends the issue email of
  that post only to the caller's own contact email. Refusals:
  `409 NEWSLETTER_UNAVAILABLE`, `409 CONTACT_EMAIL_ABSENT` (existing codes),
  `404 RESOURCE_NOT_FOUND`, `429 RATE_LIMITED`.
- New operation
  `POST .../newsletter-subscribers/{subscriberId}:resend-confirmation`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterSubscribersBySubscriberIdResendConfirmation`,
  capability `publication.audience.manage`, Idempotency-Key and CSRF token),
  `204`. Refusals: `404 RESOURCE_NOT_FOUND`, new code
  `409 NEWSLETTER_SUBSCRIBER_NOT_PENDING`, `429 RATE_LIMITED` when three
  confirmation emails already went to the address within a day.
- `CommentView` and `CommentViewLevel1` to `3` gain optional `byTeam`: the
  commenter is a member of the site's team. Absent counts as false; never
  present on a removed or deleted comment.
- `GET .../appearance` gains the optional `revision` query parameter, with the
  schema and meaning of the one on `GET .../content/preview-context`.
- `OperationSummary` and `ManagedDeploymentOperationResponse` gain optional
  `actor: SiteActor` (absent for operations no person started). The content
  document history entry gains optional `authorDisplayName` beside
  `authorLogin`.
- `SitePendingChange` gains optional `status: ContentItemStatus`, present only
  for `POST` and `PAGE` entries whose document header could be read: the status
  the document will have after the change.
- `interactions-config` (and so `build-input`'s `interactionsConfig`) gains
  optional boolean `savedPosts`, default false: the "Save for later" control is
  shown only when the member is `true`. A site without the member no longer gets
  the control, because the platform has no page that lists saved posts yet; the
  platform will write `true` when it has one. No `$id` or schema version
  changes.

## [3.57.0] - 2026-11-27

IndexNow settings for a site. Two operations on
`/v2/organizations/{organizationId}/publications/{publicationId}/indexnow-settings`:
`GET` (capability `publication.view`) and `PUT` (capability
`publication.settings.manage`, Idempotency-Key and CSRF token, request
`{enabled}`), both answering `IndexnowSettings`: `enabled`, `keyLocation` (the
public address of the site's key file, null until the site has a public address)
and `last` (absent until a first submission: `at`, `urlCount`, `outcome`, and
`retryAt` for an outcome that is retried). `outcome` is `SUBMITTED`,
`NOTHING_CHANGED`, `KEY_NOT_VISIBLE`, `RATE_LIMITED`, `REFUSED` or
`UNREACHABLE`. The setting is held by Galascribe, not in the repository, saves
at once, and is available on every plan (no `PLAN_REQUIRED`). No JSON Schema
file changes and no union is introduced.

## [3.56.2] - 2026-11-26

A patch for client generators. The three post-action unions in the OpenAPI
document (`PortablePublicationPostAction`,
`PortableContentFrontmatterContentAction` and the `postAction` member of the
post-action settings write, which also allows null) now carry an OpenAPI
`discriminator` on `kind` with an explicit mapping (`follow`, `newsletter`,
`link`, and `none` for the front matter). Generated clients then pick the member
by `kind`; before, they took the first member that has a `kind` and dropped
`label` and `url` of a `link`. The keyword is added to the OpenAPI bundle only;
the JSON Schema files are unchanged, so no instance changes: the same documents
validate and the same diagnostics are reported.

## [3.56.1] - 2026-11-26

A patch for client generators. `$defs/contentAction` was a `oneOf` whose branch
was another `oneOf` (`$defs/postAction`), which the typescript-fetch generator
cannot emit. The union is now flat: new definitions `postActionFollow`,
`postActionNewsletter`, `postActionLink` and `postActionNone`; `postAction` is a
`oneOf` of the first three and `contentAction` a `oneOf` of all four. No
instance changes: the same documents validate and the same diagnostics are
reported.

## [3.56.0] - 2026-11-26

The end-of-post action and an opt-in public follower count. Additive: every
3.55.0 document still validates and nothing existing changes meaning.

### Added

- `publication` and the `build-input` publication record: optional `postAction`,
  the one action shown after each post. A union on `kind`: `follow` and
  `newsletter` (each with optional `heading`, a single-line label of 1 to 80
  graphemes, and `text`, plain text of 1 to 280 graphemes) and `link` (the same
  two members plus a required `label`, 1 to 40 graphemes, and a required `url`).
  Every object is closed. New definitions `$defs/postAction` and
  `$defs/postActionUrl` (an absolute `https://` URL without credentials, or a
  site path starting with a single `/`, with no whitespace or control character,
  at most 2048 characters). An absent member means no block.
- `content-frontmatter` and the `build-input` content record: optional `action`,
  a post's own override: any `postAction` shape, or `{ "kind": "none" }` to show
  no block on that post. Allowed only when `kind` is `article`, the same shape
  rule as `summary`. New definition `$defs/contentAction`. Absent means the
  site's `postAction`.
- `interactions-config` (and `build-input.modules.interactions.config`):
  optional `follows.publicCount` boolean, meaningful with `follows.enabled`
  true. Absent means false.
- HTTP: `FollowState.publicFollowers` (`PublicCount`, the DEC-036 lower-bound
  bucket of the author's followers), present for every caller when the live
  generation's interactions file has `follows.enabled` and `follows.publicCount`
  true; an anonymous answer carrying it is
  `Cache-Control: public, max-age=<interactions.publicCounts.freshnessSeconds>`.
  `followers` (exact) stays team-only. `GET` and `PUT`
  `/v2/organizations/{organizationId}/publications/{publicationId}/post-action-settings`
  (`PostActionSettings`: `postAction?`, `followsEnabled`, `newsletterEnabled`,
  `openChange`, `setUp`; the request is `{ postAction: PostAction | null }`,
  `null` removes the member). The interaction-settings reads and writes carry
  `follows.publicCount` through the shared interactions-config schema.

## [3.55.0] - 2026-11-23

Two optional article front-matter fields. Additive: every 3.54.0 document still
validates and nothing existing changes meaning.

### Added

- `content-frontmatter` and the `build-input` content record: `summary` (plain
  text, 1 to 500 graphemes) and `faq` (1 to 20 items, each a closed
  `{ question, answer }` object with both members required; `question` is plain
  text of 1 to 200 graphemes, `answer` plain text of 1 to 1000 graphemes and may
  contain line feeds). Both are allowed only when `kind` is `article`, the same
  shape rule as `listen`. New definition `$defs/contentFaq` in both schemas.

## [3.54.0] - 2026-11-22

Three contract additions, no existing operation, field, code or enum value
changes meaning.

### Added

- Problem code `TRANSFER_UNAVAILABLE` (409, not retryable) on
  `POST /v2/organizations/{organizationId}/publications/{publicationId}/transfers:preview`,
  `POST .../publications/{publicationId}/transfers` and
  `POST /v2/organizations/{organizationId}/publication-transfers/{transferId}:accept`:
  moving a site is not available on this installation; nothing was changed.
- `POST /v2/organizations/{organizationId}/publication-imports/{importId}:retry`
  (`postOrganizationsByOrganizationIdPublicationImportsByImportIdRetry`): runs
  the conversion again for an import whose `:convert` failed and left it
  `FAILED` after the publication was created and bound. No request body; same
  capability (`organization.publications.create`), headers and problems as
  `:convert`; answers `202` with the import view
  (`PostOrganizationsByOrganizationIdPublicationImportsByImportIdRetryResponse`).
  `409 IMPORT_NOT_READY` when the import is not a failed conversion that can be
  run again.
- `GET /v2/platform/billing/unlinked-subscriptions`
  (`getPlatformBillingUnlinkedSubscriptions`, `platform.billing.manage`):
  operators list paid subscriptions linked to no organization, keyset-paged
  (`GetPlatformBillingUnlinkedSubscriptionsResponse` of
  `PlatformUnlinkedSubscription`: `subscriptionId`, `status`, `plan`,
  `createdAt`, `updatedAt` and optional `reason`
  `PlatformUnlinkedSubscriptionReason` `NO_MATCH`, `AMBIGUOUS` or `UNKNOWN`). No
  payer email or other personal data. No new App route: the row is shown on an
  existing page.

## [3.53.0] - 2026-11-22

The audience program: subscriber tags, email sequences, subject A/B tests, a
referral program, outbound webhooks, poll votes and the podcast feed setting.
Additive: no member is removed, renamed or made required in a request, and every
existing fixture still validates. A site on the Free plan can use tags and
polls; sequences, A/B tests, referrals and webhooks need the new plan
entitlement `audienceAutomation` (a write without it is `409 PLAN_REQUIRED`;
reads still work). No new capability: each owner operation reuses the capability
of its nearest neighbour.

### Added

- Tags (`publication.audience.read` for the list, `publication.settings.manage`
  to change, `publication.audience.manage` to tag subscribers): `GET` and
  `POST /v2/organizations/{organizationId}/publications/{publicationId}/newsletter-tags`,
  `PUT .../newsletter-tags/{tagId}` (`{ name, readerSelectable }`, both
  required; the slug never changes), `DELETE .../newsletter-tags/{tagId}`,
  `POST .../newsletter-subscribers:tag`
  (`{ subscriberIds (1..500), add, remove }`). The subscriber list takes `tag`
  and each row carries `tags`; the import request takes `tags`; the public
  signup request takes `tag`; the issue read carries `tag`.
- Sequences: `GET` and `POST .../newsletter-sequences`, `GET`, `PUT` and
  `DELETE .../newsletter-sequences/{sequenceId}` (the `PUT` replaces name,
  trigger and the whole step list at `version`), `POST ...:activate` and
  `...:pause`. At most 5 sequences of at most 10 steps; trigger `CONFIRMED` or
  `TAG_ADDED`; per-sequence people counts and per-step sent, opened, clicked.
  `triggerTag` is always present on the read and is a slug or `null`. Create,
  read, replace, `:activate` and `:pause` answer the `NewsletterSequence`
  component directly. `:activate` answers `400 VALIDATION_FAILED` with an error
  at `/triggerTag` when the tag that starts the sequence was deleted.
- Plan entitlement `audienceAutomation` on `GET /v2/platform/plans` and
  `PUT /v2/platform/plans/{planKey}` (the plan response carries it).
- Subject A/B test: front matter `newsletterSubjectB` (1..200 graphemes) and
  `abTest` on the issue read (`state` `NONE`, `TESTING`, `DECIDED`, `NOT_RUN` or
  `STOPPED`; `notRunReason` is `PLAN` or `LIST_TOO_SMALL` and present only when
  `NOT_RUN`; `winner`, per-variant numbers that count the two test slices only,
  `decideAfter`).
- Referrals: `GET` and `PUT .../newsletter-referral-program` (enabled, at most 5
  milestones), `GET .../newsletter-referrers` (top 20), public signup `ref`, and
  `referral` on the by-token subscription view.
- Webhooks (tag `syndication`): `GET` and `POST .../webhooks` (the create
  answers the signing secret once), `GET`, `PUT` and
  `DELETE .../webhooks/{webhookId}`, `POST ...:pause`, `:resume`,
  `:rotate-secret`, `:test`, `GET .../webhook-deliveries?webhookId=` and
  `POST .../webhook-deliveries/{deliveryId}:retry`. `:test` and `:retry` answer
  the `WebhookDelivery` component, whose `responseStatus` and `nextAttemptAt`
  are always present and may be `null`; `:test` can answer `429 RATE_LIMITED`.
  The webhooks read answers `200` with `planAllows` on every plan. Events
  `subscriber.confirmed`, `subscriber.unsubscribed`, `post.published`,
  `comment.created` (and `ping`).
- Poll votes:
  `GET /v2/public/publications/{publicationId}/contents/{contentId}/polls` and
  `PUT .../polls/{pollId}/vote` (`{ option }`, a reader bearer token). The
  account export file also carries the person's poll votes.
- Podcast: `listen.podcast` (`enabled`, `category`, `explicit`, `cover`,
  optional `description` and `ownerEmail`) in `gala/publication.json` and in the
  normalized `build-input` publication, carried by the Listen settings read and
  write. The two shapes differ only in `cover`: the author writes a
  repository-relative path string (`$defs/listen` in the publication schema),
  and the normalized input carries the resolved file `{ path, sourceDigest }`
  with a `sha256:` digest (new `$defs/listenNormalized` in the build-input
  schema, `cover` is `$defs/resolvedFile`). The Listen settings operations keep
  the path string.
- Front matter `newsletterTag` (send to one tag) and `newsletterSubjectB`.
- The issue list now includes issues that were not sent: each issue optionally
  carries `state` (`PENDING`, `SENDING`, `COMPLETE`, `SKIPPED`, `STOPPED`) and,
  when skipped or stopped, `reason` (an open string; the eleven values stored
  today are documented on the member, and a consumer treats an unknown value as
  "not sent, reason not listed"). `PENDING` issues are not listed; a skipped
  issue's `sentAt` is the time it was skipped and its counts are zero.
- Problem codes `NEWSLETTER_TAG_EXISTS`, `NEWSLETTER_TAG_LIMIT`,
  `NEWSLETTER_TAG_NOT_FOUND`, `NEWSLETTER_SEQUENCE_EMPTY`,
  `NEWSLETTER_SEQUENCE_LIMIT`, `NEWSLETTER_SEQUENCE_NOT_FOUND`,
  `NEWSLETTER_SEQUENCE_VERSION_CONFLICT`, `WEBHOOK_DELIVERY_NOT_FOUND`,
  `WEBHOOK_DELIVERY_NOT_RETRYABLE`, `WEBHOOK_LIMIT`, `WEBHOOK_NOT_FOUND` and
  `WEBHOOK_URL_REJECTED`; the plan refusal reuses `PLAN_REQUIRED`.
- App routes
  `/sites/{organizationId}/{publicationId}/audience/sequences/{sequenceId}` and
  `/sites/{organizationId}/{publicationId}/settings/webhooks`.

### Changed

- `PlatformPlan` carries the new optional response member `audienceAutomation`
  (a 3.52 server omits it; absent reads as false).
- The template and publish toolchain pins move:
  `schemas/publication.schema.json` and `schemas/build-input.schema.json` gain
  `listen.podcast`, and `schemas/content-frontmatter.schema.json` gains two
  members.

## [3.52.0] - 2026-11-19

Affiliate attribution: an operator creates partners with a referral code and
reads who they referred. No commission ledger, no amounts. Additive;
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves.

### Added

- `POST /v2/self/affiliate-referral` (`{ code }`, tag `self`, no capability):
  `204` for every well-formed request from a signed-in caller, whether the code
  was recorded, already attributed, unknown, disabled or not eligible;
  `400 VALIDATION_FAILED` for a code that does not match
  `^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$`. Uses the `delete` success category, the
  only one that answers `204`.
- Operator routes (capability `platform.billing.manage`, tag `platform`): `GET`
  and `POST /v2/platform/affiliate-partners` (newest first, at most 200; `201`),
  `GET` and `PUT /v2/platform/affiliate-partners/{partnerId}`.
- Components `AffiliateCode`, `AffiliatePartner`, `AffiliatePartnerDetail`,
  `AffiliatePartnerStatus`, `AffiliateReferral`, `AffiliateSubscription` and the
  generated request and response schemas of the five operations.
- Problem code `AFFILIATE_CODE_TAKEN` (409): the code was used before, also by a
  disabled partner.
- App routes `/platform/affiliates` and `/platform/affiliates/{partnerId}`.

## [3.51.0] - 2026-11-16

Video arrives: a short vertical video made from a live post. Additive;
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves.

### Added

- Author routes under
  `/v2/organizations/{organizationId}/publications/{publicationId}` (capability
  `publication.source.write`, tag `video`): `GET /video-policy`, `GET /videos`
  (newest first, at most 50), `POST /videos` (`{ contentId }`, `201`),
  `GET /videos/{videoId}` and `POST /videos/{videoId}:cancel`. One unit of the
  weekly allowance is reserved at create, settled when the video is `READY` and
  released when it is `CANCELLED` or `FAILED`.
- Studio routes for the machine caller that makes the videos, in tag
  `workloads`: `POST /v2/workloads/video-renders:claim` (`200` with a job, `204`
  when nothing is queued) and
  `POST /v2/workloads/video-renders/{videoId}:heartbeat`, `:complete` and
  `:fail` (`204`). They use the new `videoWorkerToken` bearer security scheme; a
  deployment without a worker token answers `404`.
- Components `VideoPolicy`, `Video`, `VideoState`, `VideoFailure`,
  `VideoFailureCode`, `VideoScript`, `VideoFile`, `VideoCreate`, `VideoList`,
  `VideoRenderJob`, `VideoRenderClaim`, `VideoRenderHeartbeat`,
  `VideoRenderComplete` and `VideoRenderFail`, with the request and response
  components every operation needs. `VideoPolicy.plan` and `.quota` have the
  member shapes of `InterviewPolicy`.
- Problem codes `VIDEO_POST_NOT_LIVE`, `VIDEO_ALREADY_RUNNING` (both `409`) and
  `VIDEO_STATE_CONFLICT` (`409`). `PLAN_REQUIRED`, `QUOTA_EXHAUSTED`,
  `CAPABILITY_UNAVAILABLE` and `BUDGET_EXHAUSTED` are reused as the Interview
  routes use them.
- App routes `/sites/{organizationId}/{publicationId}/videos` and
  `/sites/{organizationId}/{publicationId}/videos/{videoId}` (62 routes).
- Inbox notification kinds `video-ready` and `video-failed` (category
  `publishing`) are documented on `NotificationItem`; `kind` stays an open slug.
  Platform setting keys `video.enabled`, `video.weeklyUnitsPerBasicOrganization`
  and `video.weeklyUnitsPerProOrganization` need no schema change: setting keys
  are pattern-validated strings the API defines.

## [3.50.0] - 2026-11-15

### Added

- `GET /v2/github/accounts/{accountLogin}` (`getGithubAccountsByAccountLogin`)
  resolves a GitHub account name to its numeric id and whether it is an
  organization or a personal account (`GetGithubAccountsByAccountLoginResponse`,
  `GithubAccountType`), read with the caller's stored GitHub user access token.
  It is a safe, replayable query that writes nothing, used to open GitHub's
  installation page for one named organization. An unknown name is
  `404 RESOURCE_NOT_FOUND`; a token GitHub no longer accepts is
  `401 REAUTH_REQUIRED`.

## [3.49.0] - 2026-11-13

The Editor arrives and Prism retires. `schemas/publication.schema.json` is
untouched, so no template or publish toolchain pin moves. Saved Prism editions
still validate: `PortableContentFrontmatterContentEdition` and `kind: edition`
stay in the content front-matter schema.

### Removed (breaking)

- Every Prism operation: the five publication operations under
  `/v2/organizations/{organizationId}/publications/{publicationId}/prism-generations`
  (create, list, read, `:accept`, `:cancel`, `:reject`),
  `GET .../generation-policy`, `GET /v2/platform/prism-generations` and
  `POST /v2/platform/prism-generations:export`; the `prism` tag and
  `openapi/source/prism.yaml`.
- The schemas `PrismEditionKind`, `PrismGenerationState`, `PrismGeneration`,
  `PlatformPrismGeneration`, `GetPlatformPrismGenerationsResponse` and the
  `Prism*` request and response schemas of the removed operations, including
  `GetOrganizationsByOrganizationIdPublicationsByPublicationIdGenerationPolicyResponse`.
- The `platform.prism` app route and its content keys; the platform setting keys
  `prism.generationModel` and `prism.monthlyUnits`.

### Added

- `InterviewCaptureKind` gains `ARTICLE`: a post already on the site that the
  Editor reviews. `InterviewCapture.articlePath` names the post when `text` is
  empty; `text` is now required unless `kind` is `ARTICLE` with an
  `articlePath`. An `ARTICLE` room skips the question stage and moves from
  `CAPTURED` straight to `WRITING` on `:start`.
- `Interview` and `InterviewListItem` carry a required `unitKind`
  (`InterviewUnitKind`: `INTERVIEW` or `EDITOR`).
- `InterviewPolicy` carries a required `editorQuota` with the shape of `quota`.
- `OrganizationPlan` carries required `siteLimit`, `siteCount`,
  `siteLimitSource` (`PLAN` or `OVERRIDE`) and `supportUrl`.
- Problem code `PUBLICATION_CAP_EXCEEDED` (HTTP 422, detail text unchanged:
  "This organization has reached its limit of N active publications..."),
  attached to `POST /v2/organizations/{organizationId}/publications`. It
  replaces the generic `VALIDATION_FAILED` for the site cap.
- Platform settings: `editor.weeklyUnitsPerBasicOrganization`,
  `editor.weeklyUnitsPerProOrganization` and
  `publication.organizationSiteLimit`.

## [3.48.0] - 2026-11-13

Operators read interviews. `schemas/publication.schema.json` is untouched, so no
template or publish toolchain pin moves. Additive: two new operations, no new
problem codes.

### Added

- `GET /v2/platform/interviews` (`GetPlatformInterviewsResponse`,
  `PlatformInterviewListItem`): every Interview on the platform, newest first,
  one keyset page at a time, with the person who asked for it, its model-call
  count (failed calls included) and its spend; filters `state` and
  `organizationId`. Capability `platform.interview.view`.
- `GET /v2/platform/interviews/{interviewId}`
  (`GetPlatformInterviewsByInterviewIdResponse`, `PlatformInterviewDecision`,
  `PlatformInterviewModelCall`): one Interview end to end whatever its
  organization: the author's `Interview` with its turns, draft and panel, the
  author's decisions on its points, and every model call with purpose, model,
  outcome, tokens, cost, latency, HTTP status and clipped error detail.
  `404 RESOURCE_NOT_FOUND` for an unknown id.
- App routes `/platform/interviews` and `/platform/interviews/{interviewId}`.

## [3.47.0] - 2026-11-08

The author's decisions on a ready draft. `schemas/publication.schema.json` is
untouched, so no template or publish toolchain pin moves. Additive: one new
operation, no new problem codes.

### Added

- `POST .../interviews/{interviewId}/decisions` (`InterviewDecision`): the
  author's decision on one open point of the draft, `APPLY` (an option in the
  passage's place), `CUSTOM` (their own words; empty cuts the passage) or
  `DISMISS`. Only while `DRAFT_READY`; idempotent per `Idempotency-Key`.
- `Interview.working` (`InterviewDraft`): the draft as the author is finishing
  it, from `DRAFT_READY`; `Interview.points` (`InterviewPoint`): the decisions
  only the author can make, each anchored on a verbatim passage of
  `working.body` while `OPEN`, with up to three ready replacements;
  `Interview.readiness` (`InterviewReadiness`): open points, final reads made,
  and whether the last read found nothing more.
- Enums `InterviewPointKind` (`EDIT`, `QUESTION`, `CLAIM`),
  `InterviewPointState` (`OPEN`, `APPLIED`, `DISMISSED`, `STALE`) and
  `InterviewDecisionAction`.

## [3.46.0] - 2026-11-07

The Interview expert panel, the question budget and the author's angle.
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves. Additive: no new routes, operations or problem codes.

### Added

- `Interview.panel` (`InterviewPanel`): after `DRAFT_READY` four or five
  editors, chosen by post kind, each review the draft once (`reviews`: verdict,
  strengths, up to five findings anchored on a verbatim quote, one lesson) and
  one revised draft follows (`revision`, with every change named by its editor).
  `state` is `PENDING`, `RUNNING`, `READY`, `SKIPPED` or `FAILED`; the original
  draft stays usable when the panel fails.
- `InterviewListItem.panel` (`InterviewPanelSummary`): the panel's state and the
  editors' lessons.
- `InterviewProgress.questionsAsked` and `questionBudget` (required): the
  interviewer now works inside a question budget; RECAP and CLOSING turns do not
  count.
- `InterviewProfile.angle` (optional, up to 300 characters): what the author
  says that nobody else in their niche says.
- Enums `InterviewPanelState`, `InterviewPostKind`, `InterviewReviewerRole`,
  `InterviewReviewVerdict`, `InterviewFindingSeverity`; objects
  `InterviewFinding`, `InterviewPanelReview`, `InterviewRevision`.

## [3.45.0] - 2026-11-07

Back to the platform default: the sharing-settings endpoint can now remove a
site's own share list. Additive.

### Changed

- `PUT .../sharing-settings`: request `targets` is required and nullable; `null`
  removes the `sharing` member of `gala/publication.json` so the site follows
  the platform default share set.
- `GET .../sharing-settings`: response `targets` is nullable; `null` when the
  site has no `sharing` member (platform default), the site's own list otherwise
  (an explicit empty list stays `[]`). New `platformDefault` examples on both.

## [3.44.0] - 2026-11-07

One sharing list: the platform keeps one catalogue of share targets and one
default set, every site starts on the platform default, and a site may choose
its own list. Additive, except that an absent `publication.sharing` now means
the platform default set instead of Copy link only.

### Added

- `GET /v2/public/sharing` (`getPublicSharing`, no authentication,
  `Cache-Control: public, max-age=300`) answering `PublicSharingDocument`:
  `networks` (the ordered catalogue), `defaults` (the set an undecided site
  shows), `reddit.community` and `x.via`. New header component
  `CacheControlPublicMaxAge300`.
- The share target `threads` (after `bluesky`) in the `publication` and
  `build-input` schemas and the `SharingTarget` component; `targets` holds up to
  12 members.
- `build-input` `publication.sharing` may carry `reddit.community` and `x.via`,
  copied from the platform document. It is now `$defs/resolvedSharing`, because
  `$defs/sharing` must stay byte-identical across roots.

### Changed

- An absent `publication.sharing` member means the platform's default share set,
  resolved at build time by the toolchain from `GET /v2/public/sharing` (it was
  Copy link only); `targets` present is the site's own ordered list.
  `build-input` `targets` is already resolved.
- The platform settings `sharing.networks`, `sharing.defaults`,
  `sharing.redditCommunity` and `sharing.xVia` back the document; setting keys
  are free-form strings in the contract, so no enumeration changes.

## [3.43.0] - 2026-11-06

Today, Galascribe's finite daily feed: a signed-in reader gets at most
`feed.itemsPerDay` picks once a day at their local drop hour, with a reason on
every card; a visitor gets one network-wide public drop. Additive.

### Added

- `today.yaml`: reader routes under `/v2/self/today` (the drop, item actions
  `:open` `:save` `:dismiss` `:done` answering `202`, saved posts, profile,
  mutes), the public `GET /v2/public/today` and `/v2/public/today/topics`,
  `POST /v2/reader/signals` (reader bearer; debounced, batched, idempotent
  reading signals, `202`), the site's `today-settings` and `today-stats`
  (`publication.settings.manage` / `publication.audience.read`) and the operator
  `today-metrics`, `today-topics` and `today-exclusions` (`platform.today.view`
  / `platform.today.manage`).
- Components `TodayDrop`, `TodayItem`, `TodayPostCard`, `TodayReason`,
  `TodayProfile`, `TodayMute`, `TodayTopic`, `PlatformTodayTopic`,
  `PublicTodayDrop`, `ReaderSignalEvent`, `PublicationTodaySettings`,
  `PublicationTodayStats`, `PublicationTodayExclusion`, `PlatformTodayMetrics`
  and their enums.
- Problem codes `TODAY_DISABLED` and `TODAY_NOT_PUBLIC` (404),
  `SIGNALS_NOT_CONSENTED` (403), `TODAY_MUTE_DUPLICATE` (409),
  `TODAY_TOPIC_UNKNOWN` (422).
- App routes `today` (public), `today.settings`,
  `sites.by-organization-id.by-publication-id.settings.audience.today` and
  `platform.today`.
- Platform settings the API defines for Today (`feed.*` and
  `retention.readingSignalDays`) travel through the existing
  `putPlatformSettingsByKey`; the contract names no new setting operation.

## [3.42.0] - 2026-11-05

Operator plan grants: an operator moves an organization to Basic (`PRO`) or Pro
(`BUSINESS`) without Stripe, with an optional end date. Additive; the new
required properties have the API as their only producer.

### Added

- `PUT` and `DELETE /v2/platform/organizations/{organizationId}/plan-grant`
  (`platform.billing.manage`), with `PlanGrant`, `PlanSource`,
  `PlatformUserOrganization` and
  `PutPlatformOrganizationsByOrganizationIdPlanGrantRequest`.
- Problem codes `PLAN_SUBSCRIBED` and `PLAN_COLLABORATORS_PRESENT` (409).
- `PlatformUser.organizations`; `OrganizationPlan.source` and
  `OrganizationPlan.grantExpiresAt`.
- The Users route lists the two operations, so `platform.billing.manage` is
  reachable from it.

## [3.41.0] - 2026-11-06

Connect X through OAuth 2.0 with Galascribe's own X app.
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves.

### Removed (breaking)

- `SyndicationCredentialX` and its entry in the `SyndicationCredential` oneOf
  and discriminator mapping. No X connection was ever made with it, so there is
  no migration; `SyndicationConnectionKind` keeps `x`. `replace-credential` on
  an `x` connection no longer carries a credential: an X connection is
  reconnected through `x:authorize`.

### Added

- `POST /v2/organizations/{organizationId}/publications/{publicationId}/syndication-connections/x:authorize`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdSyndicationConnectionsXAuthorize`)
  answers `201 SyndicationXAuthorization` (`authorizationUrl`, `expiresAt`);
  `409 PLAN_REQUIRED`, `409 SYNDICATION_CONNECTION_LIMIT`, `429 RATE_LIMITED`
  and the new `503 SYNDICATION_X_NOT_CONFIGURED`.
- `GET /v2/callbacks/x/oauth` (`getCallbacksXOauth`): `303` to
  `/settings/syndication?x=<connectionId>` or `?xError=<code>` with `DENIED`,
  `EXPIRED`, `LIMIT`, `REJECTED` or `UNAVAILABLE`.
- `SyndicationConnection.allowance` (`SyndicationWeeklyAllowance`: `limit`,
  `remaining`, `period`, `renewsAt`), present when `kind` is `x`.
- The documented attention code `REAUTHORIZE` and delivery failure code
  `WEEKLY_ALLOWANCE_SPENT`.
- The `settings/syndication` route in `docs/catalogs/app-routes.json` lists the
  two new operations.

## [3.40.0] - 2026-11-05

Three more syndication platforms: WordPress, Ghost and X. Additive;
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves.

### Added

- `SyndicationConnectionKind` gains `wordpress`, `ghost` and `x`; `hashnode`
  stays in the enum for existing connections.
- `SyndicationCredentialWordpress` (`siteUrl`, `username`,
  `applicationPassword`), `SyndicationCredentialGhost` (`siteUrl`,
  `adminApiKey`) and `SyndicationCredentialX` (`apiKey`, `apiKeySecret`,
  `accessToken`, `accessTokenSecret`), each in the `SyndicationCredential` oneOf
  and discriminator mapping.
- `SyndicationConnectionOptions.wordpress` and `.ghost`, each
  `{ publishAsDraft }` like `devto`.

## [3.39.0] - 2026-11-05

Interview on the Basic plan with a weekly allowance.
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves.

### Changed

- `InterviewPolicy.plan.requiredTier` is now `PRO` (sold as Basic): the lowest
  tier that includes Interview.
- `InterviewPolicy.quota.period` is the UTC week for every plan, as its Monday
  (`YYYY-MM-DD`), no longer a month; `quota` gains required `renewsAt`, the
  first instant of the next UTC week.
- The Interview plan and allowance wording: the plan must be `PRO` or above
  (`409 PLAN_REQUIRED` below `PRO`), the allowance is the organization's weekly
  allowance (2 on Basic, 5 on Pro by default), and the platform's spend cap is
  described as optional and monthly.

## [3.38.0] - 2026-11-05

Syndication follow-up. Additive: two operation kinds and two problem codes; no
existing request or response changes, and `schemas/publication.schema.json` is
untouched, so no template or publish toolchain pin moves.

### Added

- `OperationKind` members `syndication_send` (a manual syndication send filed
  from Settings) and `syndication_retry` (a retry of one syndication delivery).
- Problem code `SYNDICATION_CONNECTION_NOT_ACTIVE` (409, not retryable, type
  `urn:gala:problem:syndication-connection-not-active`) on the manual-send and
  retry operations: the connection named is paused or needs attention, and
  nothing is filed. A manual send no longer files `SKIPPED` deliveries for such
  a connection.
- Problem code `SYNDICATION_DELIVERY_NOT_RETRYABLE` (409, not retryable, type
  `urn:gala:problem:syndication-delivery-not-retryable`) on the retry operation:
  the delivery is not `FAILED` or `SKIPPED`. It no longer answers the unchanged
  delivery.

## [3.37.0] - 2026-11-05

Syndication: a publication announces each live post to dev.to, Hashnode,
Bluesky, Mastodon, Telegram and Discord. Additive: new paths, components, one
tag, six problem codes and one optional problem member; no existing request or
response changes, and `schemas/publication.schema.json` is untouched, so no
template or publish toolchain pin moves.

### Added

- Tag `syndication` and eleven operations under
  `/v2/organizations/{organizationId}/publications/{publicationId}/`. Reads need
  `publication.view`; every mutation needs `publication.settings.manage` and
  carries `Idempotency-Key` and `X-CSRF-TOKEN`.
  - `syndication-connections`: `GET` (list, at most 12), `POST` (connect, `201`,
    checks the credential with the platform before saving it sealed).
  - `syndication-connections/{connectionId}`: `GET`, `DELETE` (`204`, destroys
    the credential).
  - `syndication-connections/{connectionId}:pause`, `:resume`, `:verify` and
    `:replace-credential` (`POST`, `200`, answer the connection).
  - `syndication-deliveries`: `GET` (newest 50), `POST` (file a manual delivery
    of an earlier live post to chosen connections, `202`).
  - `syndication-deliveries/{deliveryId}:retry` (`POST`, `202`).
- Components `SyndicationConnectionKind`, `SyndicationConnectionStatus`,
  `SyndicationDeliveryStatus`, `SyndicationDeliveryRequester`,
  `SyndicationCredential` (a `kind`-discriminated union of six arms, one per
  platform, secrets `writeOnly`), `SyndicationConnectionOptions`,
  `SyndicationConnectionCreate`, `SyndicationConnection` (the credential is
  never returned; `accountLabel` is the platform account name),
  `SyndicationConnectionList`, `SyndicationDelivery`, `SyndicationDeliveryList`,
  `SyndicationManualSend`, `SyndicationReplaceCredential` and their helpers.
- Problem codes `SYNDICATION_CREDENTIAL_REJECTED` (422),
  `SYNDICATION_PLATFORM_UNAVAILABLE` (503, retryable),
  `SYNDICATION_CONNECTION_LIMIT` (409), `SYNDICATION_CONNECTION_NOT_FOUND`
  (404), `SYNDICATION_DELIVERY_NOT_FOUND` (404) and `SYNDICATION_POST_NOT_LIVE`
  (409).
- Optional problem member `platformMessage` (1 to 500 characters) on
  `422 SYNDICATION_CREDENTIAL_REJECTED`: the platform's own words for refusing
  the credential. It never contains the credential.
- App route `/sites/{organizationId}/{publicationId}/settings/syndication` bound
  to the new operations.

## [3.36.0] - 2026-11-05

The content inventory summary names a post's series. Additive: two new optional
members on `ContentInventoryItemSummary`; `schemas/publication.schema.json` is
untouched, so no template or publish toolchain pin moves.

### Added

- Optional `series` on `ContentInventoryItemSummary`: the header's `series` name
  (the front matter's plain label), present only when the header names one, so
  the editor's series picker can list the site's series without reading every
  document.
- Optional `seriesOrder` on `ContentInventoryItemSummary`: the header's
  `seriesOrder` (integer 1 to 1000000), present only with `series`.

## [3.35.0] - 2026-11-04

Discard a waiting change, and name the changes behind a canonical-base refusal.
Additive: one new operation, one new problem code and one new optional problem
member; `schemas/publication.schema.json` is untouched, so no template or
publish toolchain pin moves.

### Added

- `POST /v2/organizations/{organizationId}/publications/{publicationId}/repository-changes/{changeId}:discard`
  (capability `publication.source.write`, `Idempotency-Key`, `204`): discards a
  waiting change by closing its pull request on GitHub and deleting its branch
  `gala/candidate/<id>`. A change whose pull request is OPEN is closed, its
  branch is deleted and the change is recorded closed and dismissed; a change
  already CLOSED on GitHub is simply recorded dismissed (the same effect as
  `:dismiss`); a change already MERGED on GitHub is on main and cannot be
  discarded (`409 CHANGE_NOT_DISCARDABLE`). When GitHub cannot be reached the
  answer is `503 DEPENDENCY_UNAVAILABLE` and nothing is recorded. Reachable
  problems are those of `:dismiss` plus `CHANGE_NOT_DISCARDABLE` and
  `DEPENDENCY_UNAVAILABLE`.
- Problem code `CHANGE_NOT_DISCARDABLE` (409, type
  `urn:gala:problem:change-not-discardable`).
- Optional problem member `changeIds` (an array of 1 to 20 unique change ids, in
  request order) on `409 CANONICAL_BASE_MISMATCH`, naming the waiting changes
  whose saved copy of `gala/publication.json` carries a different site address
  than the one the site is served at. When main already carries the right
  address the server rewrites those changes' address itself (same change id) and
  publishes; the problem is returned with `changeIds` only when that rewrite
  could not be done right now (publish again in a moment) or when main itself
  still carries the old address (then the server includes or proposes the Site
  address change as before).

## [3.34.0] - 2026-11-04

Interview: an AI interviewer asks the author about captured material and writes
a draft in their words. Additive: new paths, components, one tag and four
problem codes; no existing request or response changes, and
`schemas/publication.schema.json` is untouched, so no template or publish
toolchain pin moves.

### Added

- Under `/v2/organizations/{organizationId}/publications/{publicationId}`:
  `GET interview-policy` (plan, monthly quota and spend-cap room), `GET` and
  `PUT interview-profile` (the site's niche and reader, kept in the database;
  `PUT` needs `publication.settings.manage`), `GET` and `POST interviews` (list
  newest first; capture a note, voice transcript or link as a `CAPTURED`
  interview, `201`), `GET interviews/{interviewId}` (turns, draft and review),
  and the commands `POST interviews/{interviewId}:start` (reserves one quota
  unit and asks the first question), `POST .../turns` (the author's answer and
  the interviewer's reply), `POST .../:finish` (`202`, writes the draft; needs
  at least three details), `POST .../:cancel` and `POST .../:accept` (only from
  `DRAFT_READY`). Every command carries `Idempotency-Key`. All use
  `publication.source.write`.
- `GET /v2/platform/interview-usage` (`getPlatformInterviewUsage`, capability
  `platform.interview.view`): interviews, spend and the cap for the current UTC
  month.
- Components `Interview`, `InterviewListItem`, `InterviewState`,
  `InterviewPhase`, `InterviewCaptureKind`, `InterviewTurnRole`,
  `InterviewTurnKind`, `InterviewPolicy`, `InterviewProfile`, `InterviewCreate`,
  `InterviewCapture`, `InterviewAnswer`, `InterviewTurn`, `InterviewProgress`,
  `InterviewDraft`, `InterviewReview`, `InterviewFailure` and
  `PlatformInterviewUsage`, and the tag `interview`.
- Problem codes `INTERVIEW_STATE_CONFLICT` (409, the command is not allowed in
  this state), `INTERVIEW_TOO_THIN` (409, finish with fewer than three details),
  `BUDGET_EXHAUSTED` (503, the platform's monthly spend cap is reached) and
  `PROVIDER_UNAVAILABLE` (503, retryable; the turn could not be answered and
  nothing was stored). Existing `PLAN_REQUIRED`, `CAPABILITY_UNAVAILABLE`,
  `QUOTA_EXHAUSTED` and `COMMAND_REPLAY_CONFLICT` are reused.
- App routes `interviews`, `interviews/new` and `interviews/{interviewId}` under
  a site; the profile is a Settings section.

## [3.33.0] - 2026-11-04

A site whose theme pages are still on the old layout now says so. Additive: the
only change widens a closed enum; a client that rejects unknown enum members
must be updated first.

### Added

- `reason` of a `REPOSITORY_NEEDS_UPDATE` attention item (and of the same entry
  of a publish refusal's `errors`) admits `LAYOUT_MOVE`: the repository's About,
  Terms and Privacy pages are on the old layout and wait for the explicit set-up
  (Update now), which moves them; the system never moves them on its own and the
  site keeps publishing until then.

## [3.32.2] - 2026-11-03

`application/pdf` joins the content asset types, so a PDF written or read
through the content endpoints is typed. Additive: every 3.32.1 request and
response still validates; the only change widens a closed enum and adds a
response media type. A client that rejects unknown enum members or response
content types must be updated first. Per-asset size bounds are unchanged.

### Added

- `ContentChangeAssetEntry.contentType` (a `PUT` entry of a
  `content-changes:plan` batch) admits `application/pdf` beside the five image
  types.
- `GET .../publications/{publicationId}/content/assets`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdContentAssets`)
  declares `application/pdf` as a binary content type of its `200` and `206`
  responses, so the operation serves twelve types.

## [3.32.1] - 2026-11-03

Three contract gaps found while building the 3.32.0 consumers. Additive: every
3.32.0 request and response still validates; the two new members are optional
and the new `409` only documents a problem the API already answers. A client
that rejects unknown response members must be updated first.

### Added

- `POST .../publications/{publicationId}/newsletter-subscribers:import`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterSubscribersImport`)
  documents `409 NEWSLETTER_UNAVAILABLE`, answered when the site takes no
  subscribers (it is not in Galascribe newsletter mode).
- `ModerationQueueItem.comment` gains optional `likeCount` (integer, absent
  counts as 0) and `pinned` (boolean, absent counts as false), worded as on
  `CommentView`, so the moderation screens read the pin state instead of
  deriving it from the decision log. The decide response carries the same shape.
- `GET .../publications/{publicationId}`
  (`GetOrganizationsByOrganizationIdPublicationsByPublicationIdResponse`) gains
  optional `createdAt` (date-time, absent means unknown), so a client can apply
  rules that depend on the age of the site.

## [3.32.0] - 2026-11-03

The newsletter, recommendation, file-download and comment contracts for the
parity features. Additive: every 3.31 request, response, `publication.json`,
build input and interactions configuration still validates; every new member is
optional, every new operation is new, and the new enum members only widen what a
server may send. `NewsletterSubscriberState` gains `suppressed`,
`ModerationDecision` gains `PIN` and `UNPIN`, and the issue, confirmation,
newsletter-settings and comment responses gain optional members, so a client
that rejects unknown members or closed enum values must be updated first.

### Added

- `publication.schema.json` and `build-input.schema.json`: the Galascribe-mode
  `newsletter` object takes an optional `welcome` (`subject`: one line of 1 to
  120 graphemes, `body`: plain text of 1 to 2000 graphemes) and an optional
  `afterSignupUrl` (https).
- `publication.schema.json` and `build-input.schema.json`: a top-level optional
  `recommendations` array (at most 24) of `recommendation` objects (`url`,
  `title`, optional `description` up to 300 graphemes, optional `addedOn`
  YYYY-MM-DD). `url` is unique within the array; JSON Schema cannot express
  uniqueness by one member, so consumers enforce it.
- `build-input.schema.json`: `application/pdf` joins the `mediaType` enum of a
  content build media file, with a 10 MiB bound on `byteLength`.
  `artifact-manifest.schema.json` and `build-provenance.schema.json` admit
  `application/pdf` in their asset `mediaType` enum, so an emitted PDF row no
  longer falls back to `application/octet-stream`.
- `interactions-config.schema.json`: `comments.likes` (boolean, default false).
- `POST .../publications/{publicationId}/newsletter-subscribers:import`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterSubscribersImport`)
  takes up to 5000 parsed addresses and `attestation: true` and answers `202`
  with `{queued, skippedKnown, invalid, overCapacity}`. Needs
  `publication.audience.manage`.
- `NewsletterSubscriberState.suppressed`: an address that bounced or drew a spam
  complaint.
- `NewsletterIssue.delivered`, `opened` and `clicked` (optional integers, null
  when not yet known).
- `NewsletterConfirmation.afterSignupUrl` and `recommendations[]` (the new
  `Recommendation` shape) beside the site view it already carries.
- `NewsletterSettings` and the `PUT .../newsletter-settings` request take
  optional `welcome` (`NewsletterWelcome`) and `afterSignupUrl`. On the request
  an absent member leaves the stored value and null removes it.
- The publication profile read gains optional `recommendations`, and the
  `publicationProfile` entry of a `content-changes:plan` batch gains
  `recommendations` beside `socialLinks`: absent keeps the stored list, an array
  (at most 24, `url` unique) replaces the whole list, null clears it.
- `POST /v2/callbacks/brevo` (`postCallbacksBrevo`): the Brevo email-event
  webhook. The body is an opaque JSON object or array of objects; `202` on
  admission, `401` when the `X-Gala-Webhook-Token` header is missing or wrong.
  New security scheme `brevoWebhookToken`.
- `GET .../publications/{publicationId}/content/documents/history?path=`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdContentDocumentsHistory`)
  returns `{entries}` (`ContentDocumentHistoryEntry`: `revision`, `committedAt`,
  optional `authorLogin`, `message`, `source` of `draft`, `publish`, `import` or
  `unknown`).
- `POST .../publications/{publicationId}/content/link-preview`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdContentLinkPreview`)
  takes `{url}` and returns `{title?, description?, siteName?, canonicalUrl?}`
  (no image); `422 VALIDATION_FAILED` for an unreachable or non-HTML page.
- Comments: `likeCount`, `likedByMe` and `pinned` on every level of
  `CommentView`; the comment list takes `sort` (`newest`, the default, or
  `oldest`); `PUT` and `DELETE /v2/public/comments/{commentId}/like` (`204`,
  reader bearer); `ModerationDecision` gains `PIN` and `UNPIN`.

## [3.31.0] - 2026-11-02

The platform users read returns the contact email address. Additive: every 3.30
request and response still validates. `PlatformUser.contactEmail` is a new
member of a response shape, so a client that rejects unknown members must be
updated first.

### Added

- `PlatformUser.contactEmail` (string up to 320 characters, or null): the
  contact email address the person agreed to share. It is returned only when one
  is on file and the caller holds `platform.users.contact`; null otherwise.
  `contactEmailOnFile` is true whenever an agreed address is on file, whether or
  not the caller may see it.
- `GET /v2/platform/users`: a `search` containing "@" also matches a person
  whose contact email on file equals it exactly (case-insensitive).

## [3.30.0] - 2026-11-02

Hosting checks, assistance requests, collaborators on every plan, Galascribe
addresses and the included domain. Additive: every 3.29 request and response
still validates. `PlatformPlan.collaboratorLimit` is a new member of a response
shape, so a client that rejects unknown members must be updated first.

### Added

- `GET /v2/organizations/{organizationId}/plan`
  (`getOrganizationsByOrganizationIdPlan`) returns an `OrganizationPlan`: the
  `tier` (`FREE`, `PRO`, `BUSINESS`; billing calls them Free, Basic and Pro),
  `collaborators` (`limit`, null for no limit, and `used`: active members other
  than owners plus `PENDING` invitations), `entitlements` (`galascribeAddress`,
  `includedDomain`, `galascribeHosting`) and `galascribeAddressZone` (absent
  when Galascribe addresses are not configured). Any member may read it.
- `409 PLAN_REQUIRED` on `POST .../membership-invitations` and on
  `POST /v2/membership-invitations/{token}:accept` when the plan allows no more
  collaborators. Every organization may now invite; a personal organization
  becomes collaborative with its first invitation. The "Enterprise only" wording
  of `OrganizationKind` is gone.
- `GET .../publications/{publicationId}/site/hosting-check`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdSiteHostingCheck`)
  returns a `SiteHostingCheck`: what the repository holds that GitHub Pages
  limits or does not allow (`HostingFinding` with `HostingFindingCode`
  `SITE_OVER_SIZE_LIMIT`, `SITE_NEAR_SIZE_LIMIT`, `FILE_OVER_SIZE_LIMIT`,
  `LARGE_FILE`, `DIRECTORY_TOO_LARGE`, `HEAVY_MEDIA`, `COMMERCE_PAGE`,
  `SENSITIVE_FORM`), with the totals, the limits used and the `offers`
  (`UPGRADE`, `REQUEST_GALASCRIBE_HOSTING`). It carries a strong `ETag`, honours
  `If-None-Match` with `304` and sends `Cache-Control: private, no-cache`. It is
  advice and never blocks publishing.
- `POST` and `GET .../publications/{publicationId}/assistance-requests`
  (`AssistanceRequestCreate`, `AssistanceRequest`; kinds `GALASCRIBE_HOSTING`,
  `DOMAIN_REGISTRATION`, `DOMAIN_MOVE`). A create answers `201`, or `200` with
  the request already `OPEN` for the same kind, or `409 PLAN_REQUIRED` on the
  Free plan.
- Platform operator reads: `GET /v2/platform/assistance-requests` (keyset paged,
  `state=OPEN|CLOSED`) and
  `POST /v2/platform/assistance-requests/{requestId}:close`. `PlatformPlan`
  gains `collaboratorLimit` (0 means no limit; required in a read, optional in
  `PUT /v2/platform/plans/{planKey}`).
- `POST .../domains:check-galascribe-address` (`GalascribeAddressCheck`) and
  `POST .../domains:claim-galascribe-address` (`201 DomainBinding`,
  `409 PLAN_REQUIRED`, `409 INVALID_SOURCE_STATE`, `422 VALIDATION_FAILED`,
  `503 CAPABILITY_UNAVAILABLE`). `DomainBinding.galascribeManaged` (optional,
  `kind` `GALASCRIBE_ADDRESS` or `INCLUDED_DOMAIN`) is present when Galascribe
  owns the DNS records, so a client never asks the person to add records.
- `POST .../domain-registrations:check` (`DomainRegistrationCheck`, no price),
  `POST .../domain-registrations` (`DomainRegistrationCreate` with a write-only
  `registrant`; `202 DomainRegistration`), and `GET .../domain-registrations`
  and `.../domain-registrations/{registrationId}`. The address `region` of the
  registrant is named `region`, not `state`, because a member named `state` must
  be a closed lifecycle enumeration.

## [3.29.0] - 2026-11-01

The draft preview's context read. Additive and optional: every 3.28 response
still validates.

### Added

- `GET /v2/organizations/{organizationId}/publications/{publicationId}/content/preview-context`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdContentPreviewContext`)
  returns a `ContentPreviewContext`: the `revision` read, `navigation`
  (`gala/navigation.json`), `publication` (`gala/publication.json`) and
  `authors` (the author files the publication declares), so the App can render a
  draft with the site's real header menu, footer and author cards. Needs
  `publication.view`; `revision` has the documents read's semantics. Each member
  is best-effort: absent, oversize or invalid files are `null` (or left out of
  `authors`) and never fail the read. It carries a strong `ETag`, honours
  `If-None-Match` with `304`, and sends `Cache-Control: private, no-cache` (new
  header component `CacheControlPrivateNoCache`). `GET .../content/documents`
  still refuses `gala/` paths.
- `ContentInventoryItemSummary.tags`, `.authorIds` and `.heroPath` (all
  optional): the header's tags, author ids and hero image path, for the "keep
  reading" cards.

## [3.28.0] - 2026-10-31

The Home page overview and the post excerpt. Additive and optional: every 3.27
response still validates.

### Added

- `GET /v2/organizations/{organizationId}/publications/{publicationId}/overview`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdOverview`)
  returns a `PublicationOverview`: followers, newsletter subscribers, unread
  contact messages, interactions, post counts (`posts.complete` is false when
  the scan was truncated), `lastPublish` and `reviewsWaitingOnYou`. The body is
  a snapshot cached for at least 24 hours per site; `lastPublish` and
  `reviewsWaitingOnYou` are live. It carries an `ETag` and honours
  `If-None-Match` with `304`.
- `POST .../overview:refresh`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdOverviewRefresh`)
  recomputes the snapshot and returns the same `PublicationOverview`; at most
  one refresh per site per minute, otherwise `429 RATE_LIMITED`.
- `ContentInventoryItemSummary.description` (optional, at most 320 characters):
  the post's front-matter description, so the Posts list can show an excerpt
  without reading each document.

## [3.27.0] - 2026-10-30

The follower count for the site's team: `FollowState` gains an optional
`followers` (integer, minimum 0) on the follow read, follow and unfollow
(design: `scrap/20261030_follow-count-cards/design.md`, D1 to D3). Additive and
optional: every 3.26 response still validates and `npm run compatibility:check`
reports no breaking change.

### Added

- `FollowState.followers`: the number of readers following this author on this
  site. A server emits it only when the bearer token is for this publication and
  its principal holds `publication.audience.read` on it (the site's team, the
  same people who may open the Audience page); it is absent for every other
  caller, including callers with no token. It applies to `GET`, `PUT` and
  `DELETE` `/v2/public/publications/{publicationId}/authors/{authorId}/follow`,
  whose descriptions now say so. Nothing else changes.

## [3.26.0] - 2026-10-30

Listen, the audio version of posts: the shapes the template and the publish
toolchain read, and the HTTP contract for the site setting and its plan term
(design: `scrap/20261030_listen/design.md`, sections 1 and 6). Additive and
optional throughout: every 3.25 document and request still validates, and
`npm run compatibility:check` reports no breaking change (the compatibility
baseline is unchanged, as for 3.22.0 and 3.25.0). Contract versions and every
`schemaVersion` are unchanged. A server must now emit `listen` in each plan it
returns.

### Added

- `publication.listen` (new `$defs/listen`, shared byte for byte with
  `build-input`): the closed object `{ "enabled": boolean }`, `enabled`
  required. `enabled: true` offers the audio version of the posts that have one.
  An absent `listen` means off. The Pro and Business plan limit is enforced by
  the API, not the schema.
- `content-frontmatter.listen` (new `$defs/contentListen`): the closed object
  `{ "audio", "durationSeconds", "format" }`, all three required.
  - `audio` reuses the repository-relative path definition `hero.path` uses
    (`$defs/repoRelativePath`) and must end in `.mp3` or `.m4a` (lowercase,
    `^.+\.(?:mp3|m4a)$`). That it sits under an `assetRoots` entry is not a
    schema rule: the publish toolchain checks it.
  - `durationSeconds` is an integer from 1 to 10800.
  - `format` is `conversation`, `narration`, `debate` or `skit`.
  - The member is allowed only when `kind` is `article`: a document with
    `listen` and any other `kind` fails with `SCHEMA_CONSTANT_INVALID` at
    `/kind`, the way `translationOf` is refused (new `allOf` rule, applied to
    the authored front matter and to the normalized `build-input` front matter).
  - The OpenAPI `ContentFrontmatter` is generated from this schema, so the
    content document read and write carry `listen` too and an author's audio
    survives a save made through the HTTP contract.
- `build-input`:
  - The normalized `publication` gains the optional `listen`, the same
    `$defs/listen` as the authored publication. The toolchain always writes it
    (`enabled: false` when the site sets none); a build input without it is read
    as off, so every 3.25 build input still validates. It is optional in the
    schema on purpose: a required member would make every existing build input
    invalid and `compatibility:check` would report it as breaking.
  - The normalized content front matter gains the optional article-only `listen`
    (new `$defs/contentListenNormalized`): `audio` is the resolved file,
    `durationSeconds` and `format` are carried unchanged. The resolved file is
    its own definition, `$defs/listenAudio`: `sourcePath` (a repository path
    ending in `.mp3` or `.m4a`), `mediaType` (`audio/mpeg` for MP3, `audio/mp4`
    for M4A), `bytes` (an integer from 1 to 26214400, the 25 MiB per-file limit)
    and `sha256` (the `sha256:` digest of the file bytes), all required. The
    image-only resolved-media shapes are not widened. The artifact manifest
    already admits `audio/mpeg` and `audio/mp4`.
  - The reference semantic validator puts the audio file in the source closure
    like any other asset (role `asset`): its `sha256` must be the file's digest
    in the source tree and `bytes` its size, and a file the build input does not
    name is an incomplete source partition, so a toolchain that resolves
    `listen.audio` must put it in the build input.
- Listen settings, the HTTP contract (tag `interaction-settings`, session only,
  mirroring `contact-form-settings`): `GET` and
  `PUT /v2/organizations/{organizationId}/publications/{publicationId}/listen-settings`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdListenSettings`,
  `putOrganizationsByOrganizationIdPublicationsByPublicationIdListenSettings`).
  - The read is a live read of the main branch head: `ListenSettings` is
    `{ enabled, planAllows, openChange, setUp }`, all required. A publication
    with no `listen` member reads `enabled` false. `planAllows` is the API's own
    status, false while the site's plan does not include Listen (the Free plan
    by default). `openChange` and `setUp` are as on the other settings reads.
    The read needs `publication.view` and is on the dependency-unavailable
    allowlist.
  - The write body is `{ "enabled": boolean }`, both closed and required. The
    server writes the `listen` member of `gala/publication.json` as one
    repository change and answers the same `change` as the other settings
    writes. It needs `publication.settings.manage` and carries `Idempotency-Key`
    and `X-CSRF-Token`, with the same concurrency (expected git head and binding
    epoch), state guards and problems as the contact form write except
    `CONTACT_ROUTE_IN_USE`. Turning `enabled` on while the plan does not include
    Listen is `409 PLAN_REQUIRED` pointed at `/enabled`; saving it off, or
    unchanged, is always allowed.
  - No admin API key reaches the pair, so the reviewed key allowlist is
    unchanged.
- `PlatformPlan.listen` (boolean, required in a plan the server returns):
  whether sites on the plan may turn Listen on. Defaults: FREE no, PRO and
  BUSINESS yes. `PUT /v2/platform/plans/{planKey}` accepts it as an optional
  member (absent keeps the plan's value). The `GET` and `PUT` descriptions and
  examples show it.
- App routes: the site Settings route is bound to the two new operations (51
  routes, as before).

### Changed

- `scripts/generate-openapi.mjs`: the Listen settings read joins the
  dependency-unavailable allowlist.
- `scripts/generate-fixture-corpus.mjs`: a node that is a `$ref` with a sibling
  `pattern` now synthesizes a witness that satisfies the pattern (the Listen
  audio path must end in `.mp3` or `.m4a`; the earlier `policyPage.body` path
  matched its `.md` pattern only by luck), and the S2 normalized-inputs family
  gains fifteen Listen cases.
- `test/t05-validation.test.js`, `test/t03-build-artifact-semantics.test.js`,
  `test/t07-openapi.test.js` and the pinned digests of the fixture and schema
  tests cover the new members; the 3.23.0 plan test now includes `listen` in
  each plan it validates.

## [3.25.1] - 2026-10-29

Closes four contract gaps left by 3.25.0. Additive and optional throughout.

### Added

- `ContentInventoryItemSummary.deleteDate` (optional, nullable, `YYYY-MM-DD`),
  the same pattern as its `publishAfter`.
- `PostWorkloadsDeploymentReceiptsRequest.performance` (optional): the same
  `deployment-receipt` `performance` summary.
- `POST /v2/workloads/github/receipt-exchanges` documents the `409`
  `PAGE_LOSS_GUARD` refusal raised when the page-loss guard trips, with the
  counts in the new optional `Problem.details` (the `PageLossGuardDetails`
  members). `PAGE_LOSS_GUARD` joins the endpoint's reachable problem codes.
- The content-change description names the rejection reason
  `DELETE_DATE_NOT_AFTER_RELEASE` for a `deleteDate` not later than
  `publishAfter` or `date`. The reasons are not an enumerated schema member.

## [3.25.0] - 2026-10-29

Contracts for scheduled removal, listing page size, AI rights, performance
budgets and the page-loss guard. Additive and optional throughout: every 3.24.0
document and request still validates and nothing existing changes meaning.

### Added

- `content-frontmatter` and the `build-input` content record: `deleteDate`
  (`YYYY-MM-DD`, the same format as `publishAfter`). The API enforces that it is
  later than `publishAfter` and `date`.
- `publication` and the normalized `build-input` publication: `listing.pageSize`
  (integer 1 to 50, default 10); `aiRights` (`search` and `training`, each
  `allow` or `block`, both required; optional https `licenseUrl`; wins over
  `crawlers.ai` when present); `performance.budgets` (`htmlBytes`, `cssBytes`,
  `jsBytes`, each an integer of at least 1024 and optional).
- `ReceiptExchangeDeploymentIntentRequest.pageCount` (integer, at least 0,
  optional): the `.html` files in the artifact, for the page-loss guard.
- `deployment-receipt.performance` (optional): `budgets`, `overBudgetCount` and
  `overBudget` (at most 20 entries of `path`, `kind` html/css/js, `bytes`,
  `budget`).
- `allowPageLoss` (boolean, default false) on the `changes:publish` and
  `publishes` request bodies.
- Operation reads (`OperationDetailResponse`,
  `ManagedDeploymentOperationResponse`) carry optional `performance` and
  `reasonDetails` (`PageLossGuardDetails`: `previousPageCount`,
  `candidatePageCount`, `lostPageCount`, `permittedLoss`). New operation reason
  `PAGE_LOSS_GUARD`.
- Platform settings keys `publish.pageLossGuard.percent` (20, 1..100),
  `publish.pageLossGuard.pages` (25, 1..100000) and
  `publish.pageLossGuard.minimumLoss` (5, 1..1000). Setting keys are a free
  string in the contract, so only this note records them.
- Operator Prism console: `GET /v2/platform/prism-generations` and
  `POST /v2/platform/prism-generations:export` (CSV, recent authentication),
  capabilities `platform.prism.view` and `platform.prism.export`.

## [3.24.0] - 2026-10-28

The HTTP contract for "Publish the update": a site's live version can fall
behind the repository's default branch (a push or the GitHub web editor,
Galascribe system commits that were held back, a failed publish, a restore), and
until now nothing but a new change could bring it forward. The site read now
says so, and one new action publishes the head. Additive: every 3.23.1 request
still validates, and a server must now emit `liveUpdate` on the site read. No
JSON Schema root changes here, so `npm run compatibility:check` is unaffected.

### Added

- `GET .../site` returns a required `liveUpdate` object, `SiteLiveUpdate`:
  `state` (`CURRENT`, `BEHIND` or `UNKNOWN`; `UNKNOWN` means never published, no
  repository binding, or GitHub unreachable, and a client shows nothing extra),
  `servedCommit` and `headCommit` (the prefixed object id the deployment intent
  already uses, `sha1:` plus 40 or `sha256:` plus 64 lowercase hex, each
  nullable; `headCommit` is the head the server compared against and the value a
  client sends back on publish), `waiting` (`SiteLiveUpdateWaiting`:
  `authorCommits` and `galascribeCommits`, each an integer of at least 0, and
  `truncated`), `unreviewed` (the site requires review and `authorCommits` is
  above 0), `restored` (the live version is a restore rather than the newest
  publish) and `publishing` (a publish of any kind is in flight). The operation
  description and example show it.
- `POST .../site:publish-update`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdSitePublishUpdate`):
  publishes the repository head when the live version is behind it. The body is
  `{ headCommit }`; `202` is the accepted-operation shape `changes:publish`
  returns (kind `publish`, with `publishId`). `Idempotency-Key` and
  `X-CSRF-Token` as on `changes:publish`. Capability `publication.publish` with
  assurance class `RECENT_AUTHENTICATION` (`401 REAUTH_REQUIRED` on a stale
  session); browser session only, not callable with an admin API key, because
  the press is a person's approval. The description states that a person's press
  counts as approval of the unreviewed commits counted in `liveUpdate`, and that
  it replaces a restored version.
- Problems, all `409`: `HEAD_MOVED` (the repository head is no longer
  `headCommit`; read the site again and ask again), `ALREADY_LIVE` (the live
  version is already that head), `PUBLISH_IN_PROGRESS` (a publish of any kind is
  in flight) and `NOT_SET_UP` (the repository needs Update now first). The four
  codes are new members of the problem catalog; `REAUTH_REQUIRED`,
  `AUTHORIZATION_DENIED`, `COMMAND_REPLAY_CONFLICT` and the other envelope codes
  are reused.

### Changed

- The App route catalog binds `site:publish-update` to the Home route, so the
  operation is not left unbound; the route's screen job is unchanged.
- The `GET .../site` description no longer says nothing is read from the
  person's repository: `liveUpdate.headCommit` and `liveUpdate.waiting` come
  from the repository's default branch on GitHub, and an unreachable GitHub
  makes `liveUpdate.state` `UNKNOWN` without failing the read.

## [3.23.1] - 2026-10-28

Two additive fixes to the 3.23.0 audience HTTP contract, found while building
its first clients. Every 3.23.0 request and response still validates except that
a server must now emit `counts` on the contact-messages list, and a client that
read `NotificationTarget.url` as always a path must open a `site` target as an
external link. No JSON Schema root changes here, so
`npm run compatibility:check` is unaffected.

### Changed

- `NotificationTarget`: `url` is still an App route path, except for kind
  `site`, whose `url` is the absolute https address of a page on the published
  site (a post's live address, a comment's anchor on it). The `url` pattern
  widens from `^/(?!/)[^\s]*$` to `^(?:/(?!/)[^\s]*|https://[^\s/?#]+[^\s]*)$`,
  so a path still validates and an `https://` address with a host now does too;
  a protocol-relative `//` path, an `http://` address and any other scheme stay
  refused. A client opens a `site` target as an external link. The notifications
  list example gains a row whose target kind is `site`.

### Added

- `GET .../contact-messages` returns a required `counts` object,
  `ContactMessageCounts` (`new` and `handled`, each an integer of at least 0),
  covering every message of the site whatever the `state` filter, as `counts`
  does on the newsletter-subscribers list. `items` stay the messages of the
  filtered state. The operation description and example show it.

## [3.23.0] - 2026-10-27

Audience features: notifications, follows, the Galascribe newsletter, the
contact form, share buttons and public counts, as one HTTP contract (design:
`scrap/20261027_audience-features-design.md`, section 4.2). Additive: no
existing operation, member or problem code changes meaning, and every 3.21
request and response still validates. The JSON-schema shapes the new settings
write into the site's repository (`sharing`, the `newsletter` union,
`contactForm`, `interactions-config` `follows`) are the 3.22.0 release; the
operations below name their members the same way and carry them as OpenAPI
components so this contract does not depend on that release. No JSON Schema root
changes here, so `npm run compatibility:check` is unaffected.

### Added

- Notifications (new `notifications` tag, session unless noted):
  `GET /v2/self/notifications` (`getSelfNotifications`: keyset page of `items`,
  `nextCursor` and the total `unreadCount`; query `cursor`, `limit`,
  `unreadOnly`), `GET /v2/self/notifications/unread-count`
  (`getSelfNotificationsUnreadCount`), `POST /v2/self/notifications:mark-read`
  (`postSelfNotificationsMarkRead`: exactly one of `ids` or `all: true`; the
  answer is the new `unreadCount`), `GET` and
  `PUT /v2/self/notification-preferences` (`getSelfNotificationPreferences`,
  `putSelfNotificationPreferences`: `emailAvailable` read-only, `timeZone`, one
  `{category, cadence}` entry per category) and the public RFC 8058 one-click
  `POST /v2/public/notification-unsubscribes/{token}`
  (`postPublicNotificationUnsubscribesByToken`: no request body is declared
  because a mail provider posts `List-Unsubscribe=One-Click` form-encoded and
  the body is ignored; the answer names the category turned off).
- `NotificationCategory`, the closed catalog `comments`, `messages`,
  `publishing`, `audience`, `replies`, `following`, shared by inbox rows
  (`NotificationItem.category`) and preferences
  (`NotificationPreference.category`), with the email default per category in
  its description, and `NotificationCadence` (`instant`, `daily`, `off`).
  `NotificationItem.kind` and `NotificationTarget.kind` are lowercase slugs a
  client may switch on and ignore when unknown.
- Account postal address (`self` tag): `GET`, `PUT` and `DELETE`
  `/v2/self/postal-address` (`getSelfPostalAddress`, `putSelfPostalAddress`,
  `deleteSelfPostalAddress`): `PostalAddress`, plain text, one to five lines, at
  most 300 characters. Removing it is always allowed; a site whose owner has
  none reads `ownerPostalAddressSet` false and `paused` true on its newsletter
  settings.
- Follows (new `audience` tag). A reader follows an author of a site, keyed by
  (publication, author stable id): `GET`, `PUT` and `DELETE`
  `/v2/public/publications/{publicationId}/authors/{authorId}/follow` (reader
  bearer; the `GET` accepts one optionally and answers `following` false
  without), `GET /v2/self/follows`,
  `DELETE /v2/self/follows/{publicationId}/{authorId}` (`204`),
  `GET /v2/self/following-feed` (announced posts, keyset page) and
  `GET .../publications/{publicationId}/followers` (needs
  `publication.audience.read`: `total`, per-author counts and follower display
  names only). `PUT` is `409 FOLLOWS_DISABLED` while the author has the Follow
  button off; `DELETE` is never refused for that reason, so a reader can always
  leave.
- Newsletter: public
  `POST .../publications/{publicationId}/newsletter-subscriptions`
  (`{email, trap}`, always the same `202` body), token pages
  `GET /v2/public/newsletter-confirmations/{token}` and
  `POST .../{token}:confirm`, and
  `GET /v2/public/newsletter-subscriptions/{token}` with `POST ...:unsubscribe`
  (also the RFC 8058 one-click endpoint, body ignored) and `:resubscribe`; site
  side `GET` and `PUT .../newsletter-settings`,
  `GET .../newsletter-subscribers`,
  `DELETE .../newsletter-subscribers/{subscriberId}`,
  `POST .../newsletter-subscribers:export` and `GET .../newsletter-issues`.
- Contact form: public `POST .../publications/{publicationId}/contact-messages`
  (`{name, email, message, website?, phone?, trap, elapsedMs}`, `202`), `GET`
  and `PUT .../contact-form-settings`, `GET .../contact-messages`, `PATCH` and
  `DELETE .../contact-messages/{messageId}` and
  `POST .../contact-messages:export`.
- Sharing and counts: `GET` and `PUT .../sharing-settings` (`SharingTargets`, 0
  to 11 distinct members of `SharingTarget`, the 4.1 vocabulary) and the public
  `GET .../publications/{publicationId}/interaction-counts?contentIds=` (1 to 50
  comma-separated post ids; `{items: [{contentId, reactions, comments}]}` with
  `PublicCount` or null, an unknown id left out).
- The three settings pairs (`newsletter-settings`, `contact-form-settings`,
  `sharing-settings`) follow the `interaction-settings` pattern exactly (tag
  `interaction-settings`; `Idempotency-Key` and CSRF on the write; the write is
  planned as a repository change and answers the same `change`; the read is a
  live read of the main branch head with `openChange` and `setUp`; the reads are
  added to the dependency-unavailable allowlist). Unlike the three existing
  pairs they are session-only: no admin API key reaches them, so the reviewed
  key allowlist (`test/t24-api-key-scopes.test.js`) is unchanged. The reads need
  `publication.view`, the writes `publication.settings.manage`.
  `NewsletterSettings` adds the read-only `ownerPostalAddressSet`, `capacity`
  (`{limit, used}`) and `paused`; `ContactFormSettings` adds the read-only
  `planAllows`. `interaction-settings` gains no operation: `follows` arrives
  through its portable schema, and the two descriptions say so.
- Capabilities `publication.audience.read` (followers, subscribers, send log,
  contact messages), `publication.audience.manage` (remove a subscriber, change
  or delete a message) and `publication.audience.export` (the two CSV exports,
  which are also `RECENT_AUTHENTICATION` step-ups with action grant `none`). The
  default owner and admin roles hold all three; that grant lives in the API's
  role catalog, not in this repository, which names a capability only on the
  operations that need it.
- Problem codes (all added to the example rules): `FOLLOWS_DISABLED` `409`,
  `AUTHOR_NOT_FOUND` `404`, `NEWSLETTER_UNAVAILABLE` `409`, `NEWSLETTER_FULL`
  `409`, `TOKEN_EXPIRED` `410`, `POSTAL_ADDRESS_REQUIRED` `422` (pointed at
  `/mode`), `CONTACT_FORM_UNAVAILABLE` `409`, `PLAN_REQUIRED` `409` (pointed at
  `/enabled`) and `CONTACT_ROUTE_IN_USE` `409` (pointed at `/enabled`). Public
  writes also declare `429 RATE_LIMITED`.
- `PUT .../contact-form-settings` is also `409 CONTACT_ROUTE_IN_USE` when
  `enabled` is turned on while one of the site's own content documents already
  routes to `/contact/`; the form never takes over a page the author wrote, and
  the author moves or renames that document first. Saving the form off, or
  unchanged, is always allowed.
- `PlatformPlan` gains `newsletterSubscriberLimit` (integer, at least 0) and
  `contactForm` (boolean), both required in a plan the server returns, with the
  defaults documented on the members and shown in the examples: FREE 50 and no
  contact form, PRO 500 and a contact form, BUSINESS 2000 and a contact form.
  `PUT /v2/platform/plans/{planKey}` accepts both as optional members (absent
  keeps the plan's value); the `FREE <= PRO <= BUSINESS` invariant stays on
  `publicationLimit` only.
- App routes: `/notifications`, `/following`,
  `/sites/{organizationId}/{publicationId}/audience` and the accountless
  newsletter pages `/t/newsletter/request/{publicationId}`,
  `/t/newsletter/confirm/{token}` and `/t/newsletter/manage/{token}`, all `APP`
  routes (the App serves them); the two token routes are
  `ACCOUNTLESS_CAPABILITY` and `tokenBearing`. `/account` is bound to the
  preferences and postal-address operations and the Settings route to the three
  settings pairs (50 routes). The six public operations a site's own script or a
  mail provider calls stay unbound, as the reader interaction operations do.

### Changed

- `scripts/generate-openapi.mjs`: the two CSV exports join the operations whose
  success response is bytes (`text/csv`, `format: binary`, with
  `Content-Disposition` and `X-Content-Type-Options`), and the three settings
  reads join the dependency-unavailable allowlist.
- `test/t07-openapi.test.js` and `test/t09-app-catalogs.test.js` pin the new
  operations, problem codes, closed enums and routes; the catalog test now
  admits the three `/t/newsletter/` addresses and their token-bearing routes.

## [3.22.0] - 2026-10-27

Audience features, repository side: share buttons, a Galascribe-managed
newsletter, a contact form and reader follows. Additive: every 3.21 document
still validates, a consumer that ignores the new members is unaffected, and
`npm run compatibility:check` reports no breaking change (the compatibility
baseline is unchanged, as for 3.19.0). Contract versions and every
`schemaVersion` are unchanged. This release carries only the shapes the template
and the toolchain read; the HTTP contract (`openapi/`) follows in 3.23.0.
Design: `scrap/20261027_audience-features-design.md`, section 4.1.

### Added

- `publication.sharing` (new `$defs/sharing`, shared byte for byte with
  `build-input`): the closed object `{ "targets": [...] }`, `targets` required.
  `targets` is ordered and unique, 0 to 11 items from `copy-link`, `native`,
  `x`, `bluesky`, `linkedin`, `facebook`, `hacker-news`, `whatsapp`, `telegram`,
  `reddit`, `email`; the order is the display order. An absent `sharing` means
  `["copy-link"]` (today's Copy link button only); an empty `targets` array
  means no share buttons. Bookmark is not a target and is unaffected. `native`
  is shown only where the browser offers the system share sheet; every other
  target is a plain link to that service's documented share URL.
- `publication.newsletter` is now a union (`$defs/newsletter`, shared byte for
  byte with `build-input`; each branch is a closed object, `title` is a
  `plainLabel`, `text` a `plainText` of 1 to 300 graphemes, as before):
  - link mode, today's shape: `{ "url", "title", "text" }` with an optional
    `"mode": "link"`. A file written before 3.22.0 has no `mode` and still
    validates.
  - Galascribe mode:
    `{ "mode": "galascribe", "title", "text", "emailContent": "card" | "full", "replyToOwner": boolean }`,
    every member required and no `url`. `emailContent` chooses what a
    subscriber's email carries: `card` is the post title, description, image and
    a Read the post button; `full` is the whole post (see the email fragment
    below). `replyToOwner` makes the email's Reply-To the site owner's contact
    email.
  - A member that names both modes (for example `mode: "galascribe"` with a
    `url`) or neither (no `mode` and no `url`) matches no branch and fails with
    `SCHEMA_UNION_INVALID` at the `newsletter` pointer. An absent `newsletter`
    means the panel is off. Whether the owner may turn Galascribe mode on (a
    postal address in their Account, the plan's subscriber capacity) is the
    API's rule, not the schema's.
- `publication.contactForm` (new `$defs/contactForm`): the closed object
  `{ "enabled": boolean, "fields": { "website": boolean, "phone": boolean } }`,
  every member required. Name, email and message are always present; `fields`
  adds the optional Website and Phone inputs. The intro text is not a member: it
  is the optional document `gala/theme-pages/contact.md`, and the template shows
  a default intro when the file is absent. An absent `contactForm` means no
  form. The Pro and Business plan limit is enforced by the API, not the schema.
- `interactions-config.follows`: the optional closed object
  `{ "enabled": boolean }`; absent means off. The user template seeds it on for
  new sites. A reader follows an author of the site. Because `build-input`
  embeds a copy of the interactions config at `modules.interactions.config`, the
  member reaches the template there, the way `publicCounts` does.
- Theme pages: `contact.md` joins `about.md`, `terms.md` and `privacy.md` as an
  admitted file in `gala/theme-pages/`, and it is optional. Content document
  paths have accepted any single file name in `gala/theme-pages/` since 3.20.0,
  so no HTTP path pattern changes.
- `build-input`: the normalized `publication` gains the optional `sharing`, the
  `newsletter` union and `contactForm` (new `$defs/contactFormNormalized`:
  `enabled`, `fields` and an optional `intro`, the rendered body of
  `gala/theme-pages/contact.md` as a `renderableBody`, the way `footerCard`
  carries its body; absent when the file is absent). The embedded interactions
  config gains `follows`. The semantic validator adds the intro's Markdown file
  to the source closure, so a toolchain that renders `contact.md` must put it in
  the build input.

### Template outputs other repositories rely on

These are implemented by the template, not by this package; this entry records
the contract so the API and the toolchain can depend on it.

- `/contact/`: the page exists only when `contactForm.enabled` is true. It shows
  the intro (`contactForm.intro`, or the template's default intro) and the form
  with the fields `contactForm.fields` selects.
- `/_gala/email/<content id>.html`: for each published post, and only when
  `newsletter.mode` is `galascribe` with `emailContent: "full"`, an email-safe
  HTML fragment of the post (`<content id>` is the post's front-matter `id`).
  Links and images are absolute URLs; the markup is inline-safe (no scripts, no
  external stylesheets); the file is `noindex` and appears in no sitemap, feed,
  search index or llms file. The API fetches it after the generation is
  certified live. With `emailContent: "card"`, or any other newsletter mode, the
  template renders no fragment.

### Generated and tested

- The generated validators, TypeScript declarations (`PublicationSharing`,
  `PublicationContactForm`, a union `PublicationNewsletter`, and the
  `BuildInput` counterparts), schema inventory, diagnostic map, parity
  expectations and fixture corpus are regenerated. The corpus gains
  `publication/SCHEMA_UNION_INVALID` and `publication/SCHEMA_ARRAY_DUPLICATE`,
  and the S2 families gain build-input cases for the follows module and for the
  normalized publication (a valid audience publication, a link newsletter
  without `mode`, an empty `targets`, and the union, enum, duplicate and
  missing-`fields` rejections).
- The generated OpenAPI bundle (`openapi/openapi.yaml`,
  `openapi/http-catalog.json` digests) inlines
  `interactions-config.schema.json`, so its `InteractionsConfig` component gains
  the optional `follows` member; no OpenAPI source file and no operation changed
  (the HTTP contract is 3.23.0).
- Tests: `test/t05-validation.test.js` covers each new member;
  `test/t03-build-artifact-semantics.test.js` covers the contact intro in the
  source closure.

## [3.21.0] - 2026-10-27

Language variants: a document can declare that it translates an article.
Additive: every 3.20 document and request still validates, and
`npm run compatibility:check` reports no breaking change (the compatibility
baseline is unchanged, as for 3.19.0). Contract versions are unchanged.

- `content-frontmatter` gains the optional `translationOf` (a `slug`), and the
  normalized `content[].frontmatter` of `build-input` gains the same optional
  `translationOf` (a `slug`) beside `edition` and `seo`.
- Shape rules in both: `translationOf` is allowed only when `kind` is `article`
  and never together with `edition`.
- The group is the article (the primary, in the publication's default language)
  plus every document naming it. The API, not the schema, enforces that the
  target exists in the same content root, is an article, carries a different
  `language` and does not itself carry `translationOf`, and that a group has at
  most one document per language. A translation's default route is
  `/<language lowercased>/<primary slug>/` unless `route` is set.
- Test: `test/t05-validation.test.js` validates a bilingual pair, an en-US
  primary and a `ta` document whose `translationOf` names it.

## [3.20.0] - 2026-10-26

Content document paths admit the theme-pages folder. The `path` query of
`GET .../content/documents`, the `path` of a `ContentChangeDocumentEntry`, of a
`ContentInventoryItem` and of the content document read response accept
`gala/theme-pages/<file>` (one flat file name, no dot segments) beside the
author's content paths; every other `gala/` path and `gala.lock.json` stay
refused, and asset and Prism paths are unchanged. The site's About page is the
content document `gala/theme-pages/about.md` since 3.19.1, and without this the
API refused to read or save it at request validation.

## [3.19.1] - 2026-10-25

Text and fixtures only; no schema, member, pattern or id changes, and
`npm run compatibility:check` reports no change. The toolchain and the API now
read a site's mandatory pages (Terms, Privacy and About) from
`gala/theme-pages/` instead of `gala/policies/`, so the fixture corpus, the
validation tests and the `policy-settings` operation description name
`gala/theme-pages/terms.md` and `gala/theme-pages/privacy.md`. The earlier
entries below keep the folder name they shipped with.

## [3.19.0] - 2026-10-24

Staggered release: an author can date drafts in their own Markdown files and
have Galascribe publish each one on its date. Additive: every 3.18 document and
request still validates, a client reading the new members ignores them safely,
and `npm run compatibility:check` reports no breaking change. The one member a
server must now emit is `staggeredRelease` inside a present `publishingPolicy`
of the publication read (below). Design:
`scrap/20261024_staggered-release-design.md`.

### Added

- `content-frontmatter`: optional `publishAfter` (new `$defs/publishAfterDate`,
  a string matching `^\d{4}-\d{2}-\d{2}$`). It is the calendar date, in the
  publication's staggered-release timezone and at day precision, on or after
  which Galascribe publishes this draft. It is meaningful only while `status` is
  `draft`, and Galascribe removes it when the post is published. The API
  enforces both rules (`409 STAGGERED_RELEASE_DISABLED` and
  `422 PUBLISH_AFTER_ON_PUBLISHED_POST`, below); the schema only fixes the shape
  and keeps `additionalProperties: false`. The generated fixture corpus gains
  the valid, boundary, unknown-field and invalid cases for the new definition,
  and the document `schemaVersion` stays `2.0.0`. The normalized `build-input`
  front matter does not change: a draft is never built.
- `PublishingPolicy.staggeredRelease` (`enabled`, `timezone`), the publication's
  staggered-release setting, beside `requireReview` and `galascribeMerges`. In
  the publication read (`GET .../publications/{publicationId}` and the `PATCH`
  response) a present `publishingPolicy` always carries it
  (`StaggeredReleaseSetting`, so it is required inside `PublishingPolicy`;
  `timezone` is nullable and never null while `enabled` is true), and a
  publication that never set it reads `enabled` false and `timezone` null, the
  same as an absent `publishingPolicy`. In the `PATCH` request
  `publishingPolicy.staggeredRelease` is optional (an inline object, as the
  other `PATCH` members are; absent means unchanged, and `timezone` is required
  when `enabled` is true). `timezone` is an IANA zone name
  (`StaggeredReleaseTimezone`, at most 64 characters, shape `Area/Location` or
  `UTC`); an unknown name is `422 VALIDATION_FAILED` pointed at
  `/publishingPolicy/staggeredRelease/timezone`. The policy settings
  (`.../policy-settings`) operations are unchanged.
- `ContentInventoryItemSummary.publishAfter`: optional and nullable, the
  header's `publishAfter` date of a draft waiting for release.
- The site read (`GET .../site`, the Home screen): optional nullable
  `nextRelease` (`SiteNextRelease`: `slug` and `publishAfter`), the scheduled
  draft that will be released next.
- Problem codes on `POST .../content-changes:plan`: `STAGGERED_RELEASE_DISABLED`
  (`409`, a document sets or changes `publishAfter` while the publication's
  staggered release is off) and `PUBLISH_AFTER_ON_PUBLISHED_POST` (`422`, a
  document carries `publishAfter` but its `status` is not `draft`). Both point
  at `/documents/<path>`.
- The compatibility baseline (`compatibility/baseline-schemas/`) is refreshed;
  the only difference is the added optional member and the added `$defs` entry
  on `content-frontmatter`.

## [3.18.0] - 2026-10-22

Billing: the Stripe webhook callback joins the API contract. Additive.

### Added

- `POST /v2/callbacks/stripe` (`postCallbacksStripe`), beside
  `POST /v2/callbacks/github/app`. No session or API key: the request is
  authenticated by the required `Stripe-Signature` header over the exact
  received bytes (new `stripeWebhookSignature` security scheme). The body is the
  raw Stripe event JSON, opaque to the contract (`PostCallbacksStripeRequest`:
  an object, additional properties allowed). Responses: `200 {"accepted": true}`
  (accepted, including a duplicate delivery and an ignored event type), `400`
  VALIDATION_FAILED (malformed body, or a missing, bad or expired signature),
  `413`, `415`, and `503` DEPENDENCY_UNAVAILABLE (billing not configured). The
  new success category `billing-callback` maps to `200`; the operation is added
  to the dependency-unavailable allowlist and to the App's unbound-operations
  list.

## [3.17.0] - 2026-10-21

Incident 2026-10-21: a site moved to a custom domain while its repository still
carried the github.io base; the publish passed the guard, the deploy crashed on
the redirect, and the destination fence stayed held. The API, toolchain and App
now bind fences to operation lifecycles, move the base as a system operation
before the CNAME is set, verify deploys at the origin that is serving, and
report every failed deploy. These additions carry that state. RCA:
`scrap/20261021_custom-domain-canonical-base-rca.md`. Every addition is optional
or additive: a 3.16 document, request and response still validates, and
`npm run compatibility:check` reports no breaking change.

### Added

- Operation responses (`ManagedDeploymentOperationResponse`, which the operation
  read and the receipt-submission response share, and `OperationDetailResponse`,
  which the cancel response uses): optional `reason` (`OperationReason`, a
  string matching `^[A-Z][A-Z0-9_]{2,63}$`) and optional `held`
  (`OperationHeld`: `byOperationId` uuid, `since` date-time, `holderPhase`
  string, optional `holderReason`). Why: an operation that ended, or sat
  `accepted`, showed no cause, so the App could not say a publish was waiting
  behind another operation or why a run had ended. `reason` is a free string,
  documented rather than enumerated; the new terminal values are
  `DESTINATION_BUSY_TIMEOUT` (held behind another operation past the server's
  bound, ended without creating a run), `DESTINATION_FENCE_EXPIRED` (the reaper
  closed a fence whose run settled with no receipt), `CANONICAL_BASE_MISMATCH`
  and `DOMAIN_NOT_READY`, and they are listed beside the existing values in
  `HistoryFailure.reasonCode`. `holderPhase` is the holder's state in the
  transition catalog's capitals (`EXECUTING`), not the lower-case wire `phase`.
- `SitePublishing.held` (the site read's `publishing` object): the same optional
  `OperationHeld`. Why: the Home screen shows "held by another publish" with the
  holder instead of a bare queued state.
- `operations:cancel`
  (`postOrganizationsByOrganizationIdOperationsByOperationIdCancel`) is callable
  with an admin API key: security gains `adminApiKey`, the operation
  `x-gala-api-key-scope: publish`, and the HTTP catalog row
  `apiKeyScope: publish`; the reviewed allowlist in
  `test/t24-api-key-scopes.test.js` grows from 22 to 23 scoped rows. Why: a
  platform key with the publish scope must be able to release an operation that
  holds a destination, without a browser session. Its state guard now reads
  `PublicationOperation:ACCEPTED|EXECUTING|RECONCILING -> CANCELLED_NO_EFFECT`
  (see Changed).
- `OperationKind` gains `domain_base_move`, the wire spelling of the API's
  `DOMAIN_BASE_MOVE` dispatch kind. Why: the system operation that moves a
  site's canonical base around the CNAME switch creates an operation row, and a
  strict client would reject an unknown kind. No other publish dispatch kind is
  enumerated in this contract (`INITIAL_PUBLISH` and the rest live only in the
  API), so this is the one place the name can be added.
- Deployment receipt submission (`PostWorkloadsDeploymentReceiptsRequest`):
  optional `deployFailure` (`ReceiptSubmissionDeployFailure`: `journal`
  `present|absent`, `failureCode` matching `^[A-Z][A-Z0-9_]{2,63}$`, optional
  `stage` matching `^[a-z][a-z0-9-]{0,63}$`, optional `toHost` hostname) and
  optional `verifiedAt` (`ReceiptSubmissionVerifiedAt`: `origin`, an https
  origin with no path). `kernelJournal` leaves `required` and is governed by the
  conditional `allOf` this schema already uses elsewhere: it is required unless
  `deployFailure.journal` is `absent`, and must then be omitted. Why: a deploy
  that fails before it writes a journal could not be reported, so its fence was
  never released; and a deploy verified at the github.io project address while
  the domain switches must say which origin it read. Generated clients now see
  `kernelJournal` as optional; every 3.16 submission, which always carries it,
  is unchanged.
- Domain binding (`DomainBinding`): optional `redirectsFromProjectPath` boolean
  (GitHub redirects the project path from the moment the Pages CNAME is set
  until it is removed) and optional `baseMove` (`DomainBaseMove`: `state`
  `NOT_NEEDED|PENDING|MOVING|FAILED|PROPOSED|PUBLISHED`, optional `reason`,
  optional `changeId` uuid, optional `operationId` uuid). `DomainNextStep`
  documents the new code `WAIT_FOR_MOVE`, and the domain reason values
  `MOVE_FAILED`, `MOVE_STUCK`, `MOVE_ABANDONED` and `AUTHORITY_LAPSED` are
  documented on `baseMove.reason` and on `SiteAttentionItem.reasonCode` (both
  free strings, not enumerations). Why: the served base follows the CNAME, not
  the certificate, and the system now moves the base itself, so the Domain page
  and the site read can narrate "moving your site to its new address" and say
  when a move is stuck.
- Problem members `expectedBase` (https URL), `profileBase` (string),
  `domainState` (string) and `remedy` (plain text, 1 to 500 graphemes), all
  optional on the `problem` root and carried by the
  `409 CANONICAL_BASE_MISMATCH` of `POST .../publishes` and
  `POST .../changes:publish`; the examples show them. The
  `409 INVALID_SOURCE_STATE` of both routes documents the new
  `errors[].code DOMAIN_NOT_READY` (a custom domain part-way through its switch,
  no address verifiable; resolves on its own). Why: `detail` was the only
  carrier of the expected address, and a client could not name the two addresses
  or render the remedy. The members are not restricted to one code by the schema
  (a conditional on a root every problem shares would change every problem
  fixture); the descriptions say which problem carries them.
- `destination.verificationBaseUrl`, optional: on the workload receipt-exchange
  intent request (`ReceiptExchangeIntentRequestDestination`) and, because the
  retained record and the capability decision embed the same shape, on
  `destinationIdentity` in `adapter-capability`, `deployment-intent`,
  `deployment-observation` and `deployment-receipt`. An https URL with a
  lowercase exact host and no userinfo, port, query or fragment (a path is
  allowed), at most 2048 bytes. Why: during the switch neither base answers over
  HTTPS, so the origin a deploy is verified at is decoupled from the build base
  `baseUrl`; absent means they are the same, as before. When present it is a
  member of `destination` like `baseUrl`, so it is inside the capability
  decision record and `capabilityDecisionDigest` covers it (members are digested
  in RFC 8785 canonical order, so there is no separate input order to append
  to); a record without it digests exactly as it did. The four
  `destinationIdentity` copies stay byte-identical
  (`schemas:shared-defs:check`).

- `GET .../publications/{publicationId}/policy-settings`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdPolicySettings`)
  lists a `422` `VALIDATION_FAILED` Problem response, in the usual shape the
  `PUT` already uses, and its description says when it is answered. Why: the API
  answers 422 when `gala/publication.json` names a policy file that is missing
  at the head, and the contract declared no such response, so a generated client
  had no typed way to tell it from a transport failure. The 3.16.0 mirror test
  in `test/t07-openapi.test.js` now expects this one status beyond the
  interaction-settings read's.

### Changed

- The `operation.entered_cancelled_no_effect` transition admits `RECONCILING` as
  a source: `catalog-sources/internal-event-actions.json` lists `ACCEPTED`,
  `EXECUTING`, `RECONCILING`, and the generated payload schema's `fromState`
  enum and the catalog digest move with it. Why: an operation whose deploy
  failed sits in `RECONCILING` with its fence held, and cancelling it must be a
  recorded transition. A widening only; a consumer validating with the 3.16
  catalog would reject the new source, so take 3.17.0 before the API emits it.
- The receipt-exchange request family pin in `test/t08-schema-2100.test.js`
  (SCHEMA-2.10.0 LOCAL-63) is re-pinned for 3.17.0 instead of freezing the
  family: `ReceiptExchangeIntentRequestDestination` gains the optional
  `verificationBaseUrl` and the `capabilityDecisionDigest` description notes it,
  so the digest of those four components legitimately moves. The pin existed to
  keep Spaces `providerBinding` forbidden on the intent request (LOCAL-63d), so
  a new direct assertion checks that rule against the bundle (any
  `providerBinding` on a `do-spaces` destination is refused, with or without
  `verificationBaseUrl`, and `verificationBaseUrl` itself is held to an https
  address with a lowercase exact host and no userinfo, port, query or fragment).
  The rule no longer rides on a digest alone.
- The fixture generator's exact-length string witnesses
  (`schema-string-boundary` recipes) now keep a pattern a schema declares itself
  when it also merges a referenced definition through `allOf`. Before, the
  referenced definition's looser pattern replaced it, so the 2048-byte witness
  for `destinationIdentity.verificationBaseUrl` was a 2036-character host that
  its own pattern rejects; the witness is now `https://a/` plus a path. No
  stored fixture changes (recipes are stored, witnesses are built when tests
  run); no other schema declares both.
- Generated artifacts regenerated: the five root schemas above, the fixture
  corpus and its manifest, the diagnostic map and parity expectations, the
  precompiled validators and generated TypeScript types, the schema inventory,
  the OpenAPI bundle and HTTP catalog digests, the event catalog, the
  compatibility baseline, the license inventory and the SBOM. The pinned schema
  hashes in `test/t04-fixture-corpus.test.js`, the aggregate fixture digest in
  `test/s2-fixture-corpus.test.js` and the problem ledger in
  `test/t04-platform-schemas.test.js` move with them.

## [3.16.0] - 2026-10-20

### Added

- The `analytics-config:2.0.0` root schema
  (`schemas/analytics-config.schema.json`), the content of a site's analytics
  setting: a closed `provider` (`kind` `google-analytics-4` and a
  `measurementId` matching `^G-[A-Z0-9]{4,12}$`, so a second provider can join
  as another kind) and a closed `consent` (`policy` `opt-in`: readers are asked
  before any analytics loads, nothing loads until they accept, and the choice is
  stored in the browser and changeable from the site footer). The template loads
  the provider's script only after consent and extends the page CSP for that
  provider.
- The `analytics` member of the build-input `modules` object
  (`moduleBuildSelection.analytics.config`, an embedded copy of the schema as
  `$defs.analyticsConfig`). Additive: existing build inputs stay valid.
- The optional `policies` member of `publication.json`
  (`$defs.publicationPolicies`): a site's own Terms and Privacy pages, each a
  `title` (1 to 80 graphemes) and a `body` that is a repository-relative path
  ending in `.md`, the way `profile` names its body. Both pages are required
  when `policies` is present, and the object is closed. When it is absent the
  template renders the default text below.
- The optional `policies` member of the build input
  (`$defs.policiesNormalized`): the same two pages, each a `title` and a
  `renderableBody`, the publish action's rendering of the Markdown file.
  Additive: existing build inputs stay valid.
- The `@rathnasgala2/schemas/site-policy-defaults` export
  (`site-policy-defaults.json`, in `files`): the default Terms and Privacy text
  of a site as `{ terms: { title, markdown }, privacy: { title, markdown } }`,
  English, short headed sections, no HTML and no template placeholder, and
  nothing about Galascribe (the template appends that section). It is the one
  source for the template's fallback, the App's "Reset to default" and the
  user-template seed files; the API never carries the text.
- Four OpenAPI operations in the `interaction-settings` tag, under
  `/v2/organizations/{organizationId}/publications/{publicationId}`, with the
  guards, Problem responses and admin API key scopes of the
  `interaction-settings` pair (so an admin API key may call them: `read` for the
  two reads, `content:write` for the two writes). The reads need the
  `publication.view` capability; the writes need `publication.settings.manage`
  (the site admin, as the domain operations do):
  - `GET` and `PUT` `/analytics-settings`
    (`getOrganizationsByOrganizationIdPublicationsByPublicationIdAnalyticsSettings`,
    `putOrganizationsByOrganizationIdPublicationsByPublicationIdAnalyticsSettings`).
    The read answers
    `{ enabled, provider: "google-analytics-4", measurementId (string or null), consentPolicy: "opt-in", openChange, setUp }`,
    with `enabled` false and `measurementId` null when
    `gala/modules/analytics.json` is absent. The write takes
    `{ enabled, measurementId? }`, requires `measurementId`
    (`^G-[A-Z0-9]{4,12}$`) when `enabled` is true, and removes the file when
    `enabled` is false.
  - `GET` and `PUT` `/policy-settings`
    (`getOrganizationsByOrganizationIdPublicationsByPublicationIdPolicySettings`,
    `putOrganizationsByOrganizationIdPublicationsByPublicationIdPolicySettings`).
    The read answers
    `{ source: "FILE" | "DEFAULT", terms?, privacy?, openChange, setUp }`, with
    `terms` and `privacy` both present when `source` is `FILE` and both absent
    when it is `DEFAULT` (the API enforces it, the schema is a plain object so
    generated clients stay simple). The write takes both pages
    (`SitePolicyPage`: `title` 1 to 80 graphemes, `markdown` 1 to 131072 UTF-8
    bytes as stored in the repository, the most the API's text-file reader
    returns, so it carries `x-gala-utf8ByteLength` as well as `maxLength`) and
    writes `gala/policies/terms.md`, `gala/policies/privacy.md` and the
    `policies` member of `gala/publication.json` as one repository change.
  - Each `Get...Response`, `Put...Request` and `Put...Response` is a component
    schema named after its operation, as the interaction-settings ones are. The
    write responses carry `change`, the shape the theme-selection write returns.

### Changed

- `theme-contract` admits `contractVersion` `4.1.0` wherever it admitted
  `4.0.0`: the generation-4 branch that requires `composition` and the Editorial
  pin. A `4.1.0` contract keeps every structural requirement of `4.0.0` and
  declares `templateRange` `^4.4.0` (a `4.0.0` contract keeps `^4.0.0` or
  `^4.1.0`). The compatibility gate reports the two `const` to `enum` widenings
  (`allOf/2/if` and the Editorial pin) as breaking; both only admit a value that
  was rejected before, and the baseline is refreshed with this release.

## [3.15.0] - 2026-10-18

### Changed

- The App catalogs describe only the App's current UI. No OpenAPI operation,
  JSON Schema or generated validator changes; only
  `docs/catalogs/app-routes.json`, `docs/catalogs/app-components.json` and the
  content keys they carry do.
  - `app-routes.json` lists 44 routes (was 48), one for every address the App
    mounts, all `originClass: APP`: `/`, `/sign-in`, `/reader/connect`,
    `/start`, `/start/import`, `/start/import/{organizationId}/{importId}`,
    `/start/{organizationId}/{publicationId}`, the thirteen site routes under
    `/sites/{organizationId}/{publicationId}` (Home, `posts`, `posts/new`,
    `posts/{path}`, `reviews`, `look`, `history`, `comments`, `domain`,
    `settings`, `reconnect`, `handover`, `changes/{changeId}/preview`),
    `/account`, `/orgs` with `{organizationId}`, `people`, `roles` and
    `activity`, `/invitations/accept`, `/claim`, `/claim/{token}`, and the
    fifteen operator routes under `/platform` (the overview, `users`, `abuse`,
    `abuse/{commentId}`, `audit`, `configuration`, `configuration/{family}`,
    `plans`, `plans/{planKey}`, `webhooks`, `webhooks/{eventId}`, `caches`,
    `adapters`, `api-keys`, `settings`).
  - The eight site rows moved from `/v1/sites/...` to `/sites/...`: `/v1` is
    only the transition layout's mount, so their ids change from
    `v1.sites.by-organization-id.by-publication-id[.x]` to
    `sites.by-organization-id.by-publication-id[.x]`.
  - `/reader/connect` is `PUBLIC`: the App shows the site before it asks the
    reader to sign in. `/` now lists the operations the signed-in index and the
    sign-in view call (it was the one route without any), and `mutation` is true
    for it.
  - Every route's `apiOperationIds` are the operations the App's page for it
    reaches through its API wrappers, including those of the publish sheet on
    the pages that open it and the OAuth callbacks that land on a route. Account
    now binds the passkey, recovery-code, session, GitHub-connection,
    reader-connection, contact-email, export and closure operations that the
    retired `/account/*` rows held; `/platform/users` binds the per-person
    settings overrides that `/platform/settings` held.
  - `componentIds` follow one rule: a route that changes something names
    `ValidationSummary`, and every other route names none (the list may now be
    empty). The generator accepts an empty `componentIds` and rejects a route
    with no `apiOperationIds`.
  - The content keys follow the routes (1,248, was 1,354). Their descriptions
    point at the route's `screenJob` in `catalog-sources/app-routes.json`
    instead of a design document.

### Removed

- Twenty-one `app-routes.json` rows the App no longer serves: `/organizations`
  and the fourteen routes under it (members, roles, settings, the publications
  and their `source`, `content`, `reviews`, `releases` and `settings` pages, and
  the operations list and operation), `/account/security`,
  `/account/connections`, `/account/export`, `/account/closure`,
  `/platform/integrations`, and the two addresses no origin ever mounted:
  `/account/recover` (`RECOVERY`) and `/t/invitations/{token}`
  (`TRANSACTIONAL_LINK`).
- Fourteen `app-components.json` components the App no longer implements:
  `AppShell`, `AsyncCommand`, `Breadcrumbs`, `CapabilityGate`,
  `ConsequentialConfirmation`, `ContextHeader`, `DataTable`, `FormField`,
  `Notification`, `OperationTimeline`, `SecretOrTokenDisplay`,
  `SemanticDiffReview`, `StatePanel` and `Status`. `ValidationSummary` remains
  the one registered component.
- Twenty operations are bound to no route now because no screen of the current
  UI calls them (they are still in the contract): the passkey sign-in ceremony
  and `POST /v2/session/reauthentication`, identity linking, the export read and
  archive, the OAuth-client operations, setting the deployment destination,
  planning a configuration or repository change, bringing a repository change up
  to date, starting a publish through `.../publishes`, and the deployment,
  domain, import, invitation, repository-change and transfer reads the retired
  screens paged through. A consumer that gated screens on the removed route ids
  must regenerate its constants.

## [3.14.1] - 2026-10-18

### Changed

- The move page's progress read,
  `GET /v2/organizations/{organizationId}/publications/{publicationId}/handover`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdHandover`), no
  longer needs a fresh sign-in. A read commits nothing, so it moves to a new
  capability `publication.handover.view` (assurance class `SESSION`, the same
  role grants and links as `publication.handover.manage`). Its description drops
  "with recent authentication" and `REAUTH_REQUIRED` leaves its `401` response
  and its reachable problems (`AUTHENTICATION_REQUIRED`, the concealment
  `404 RESOURCE_NOT_FOUND` and the rest are unchanged). Starting a handover
  (`POST .../handover`), `POST .../handover:cancel`, the three `handover-claims`
  operations and `POST /v2/claims/{token}:accept` are unchanged:
  `publication.handover.manage`, `RECENT_AUTHENTICATION`. The App route
  `/v1/sites/{organizationId}/{publicationId}/handover` now lists both
  capabilities in the route catalog.
- The contract text of the claim verify operations
  (`POST /v2/claims/{token}/description-code`, `description-code:check`,
  `google:start`) and of `POST /v2/claims/{token}:accept` states the ownership
  rule: the first person to complete acceptance owns the site; until a claim is
  `CLAIMED`, anyone who proves the channel may verify it, and a later proof
  replaces an earlier one. No behaviour change.

## [3.14.0] - 2026-10-17

### Added

- Site handover claims: every site owner can hand their site to someone else
  with a claim link, from the site's Settings. It reuses the creator-claim
  machinery (claim token, the claimant signs in, proves when the claim asks for
  proof, accepts, ownership succession) and is the same record the operator's
  demo sites already use, so a demo site's claim link, while its claim is
  `OPEN`, appears in that site's Settings (a demo site is owned by the
  operator's organisation until claimed).
  - `GET /v2/organizations/{organizationId}/publications/{publicationId}/handover-claims`
    (`getOrganizationsByOrganizationIdPublicationsByPublicationIdHandoverClaims`)
    lists the site's claims, newest first and in every state, at most 50:
    `claimId`, `state` (`OPEN | VERIFIED | CLAIMED | EXPIRED | REVOKED`),
    `createdAt`, `expiresAt`, `proof`, `version`, `claimUrl` only while `OPEN`
    and only when the API holds the token sealed (the owner can copy it again; a
    claim issued before 3.14.0 may have no `claimUrl` until it is re-issued with
    `replace`), and `claimedBy` (`displayName`, optional `login`) with
    `claimedAt` once `CLAIMED`.
  - `POST` on the same path issues a claim and returns it with its `claimUrl`
    (`201`). Body: `proof` (`LINK_ONLY | YOUTUBE_CHANNEL`), `channelId`
    (required for `YOUTUBE_CHANNEL`, refused for `LINK_ONLY`), `expiresInDays`
    (default 30, at most 365) and `replace` (default `false`). A site holds one
    `OPEN` claim: a second issue answers `409 INVALID_SOURCE_STATE` unless
    `replace` is `true`, which revokes the `OPEN` claim and issues the new one
    in one transaction. A `VERIFIED` claim is never replaced
    (`409 INVALID_SOURCE_STATE`), and so is a site whose organisation is not
    single-person, which cannot be handed over. A `CLAIMED` claim never blocks a
    new one: ownership can chain. `409 HANDOVER_EXISTS` while a repository move
    (`/handover`) is live.
  - `POST .../handover-claims/{claimId}:revoke` ends an `OPEN` or `VERIFIED`
    claim at once (`200`; revoking a `REVOKED` claim returns it unchanged;
    `409 CLAIM_ALREADY_CLAIMED`, `410 CLAIM_EXPIRED`).
  - All three use the existing capability `publication.handover.manage`, the
    organisation owner with recent authentication, `browserSession` only (an API
    key is always refused; `check-api-key-scopes` now matches `handover-claims`
    as a human-only path). Issue and revoke are keyed by `Idempotency-Key`.
  - `CreatorClaimProof { kind: YOUTUBE_CHANNEL | LINK_ONLY, channelId?, handle? }`
    on `GET /v2/claims/{token}` as an optional `proof` (absent means
    `YOUTUBE_CHANNEL`). For `LINK_ONLY` the claim read has no `channel` and an
    empty `methods` (`channel` is no longer required and `methods` may be
    empty), and the App goes straight from sign-in to
    `POST /v2/claims/{token}:accept`, which accepts a `LINK_ONLY` claim from
    `OPEN`. The claimant must differ from the issuer: the claim read returns
    `organizationId` and `publicationId` to the issuing owner reading their own
    link (they own the site), and accept answers `409 INVALID_SOURCE_STATE` for
    the issuer or any existing owner. The three verify operations answer
    `400 VALIDATION_FAILED` for a `LINK_ONLY` claim.
  - No new problem codes: `INVALID_SOURCE_STATE`, `HANDOVER_EXISTS`,
    `CLAIM_ALREADY_CLAIMED`, `CLAIM_EXPIRED` and `RESOURCE_NOT_FOUND` are
    reused.
  - The three operations are listed on the App route
    `/v1/sites/{organizationId}/{publicationId}/settings`.
  - Risk of `LINK_ONLY`: anyone who holds the link and signs in can take the
    site, with no channel proof, so share it only with the person you mean.
    Mitigations: expiry (default 30 days, at most 365), revoke (also revokes a
    `VERIFIED` claim), one `OPEN` claim per site, a `claimUrl` shown only to the
    owner and only while `OPEN`, and `claimedBy` in the list so the owner sees
    who took it; telling the owner when a claim is accepted is API behaviour,
    not part of this contract.
- `PostPlatformDemoSitesResponse.claimUrl` text no longer says the link is never
  shown again: while the claim is `OPEN` it is readable from the list above.

## [3.13.0] - 2026-10-16

### Added

- Admin API keys. `POST /v2/platform/api-keys` (`postPlatformApiKeys`,
  capability `platform.apikeys.manage`) creates a scoped credential that acts as
  the calling operator and returns `201` with the whole key
  `gk_<prefix>_<secret>` (`secret`, shown only here).
  `GET /v2/platform/api-keys` lists keys (`platform.apikeys.view`) and
  `POST /v2/platform/api-keys/{apiKeyId}:revoke` ends one. Scopes are `read`,
  `demo:setup`, `content:write` and `publish`; `expiresInDays` defaults to 90
  and is at most 365. The capability keys spell `apikeys` and `demosites`
  without a hyphen because capability keys are lowercase dot-separated words.
- `adminApiKey`, an HTTP bearer security scheme, and the operation extension
  `x-gala-api-key-scope` (`read | demo:setup | content:write | publish`). An
  operation that carries it lists `adminApiKey` next to `browserSession`; an
  operation without it is always refused to a key, so the allowlist is data. It
  is on the three demo-site operations (`demo:setup`), `content-changes:plan`,
  the repository-change `:confirm` and `PUT interaction-settings`
  (`content:write`), `changes:publish` with the operation and deployment status
  reads the publish flow polls (`publish`), and the reads of the caller's
  organisations, publications, repository changes and interaction settings
  (`read`), and the publication content read (`GET .../content`, the repository
  head and authors) is `read` too. The HTTP catalog gains `apiKeyScope` per
  operation (`null` when a key is refused), and `npm run api-key-scopes:check`
  (with its test) fails if any phishing-resistant, owner-transfer, membership,
  invitation, self, passkey, recovery, identity, export, closure, API-key,
  claim, handover or settings-write operation carries the extension.
- Demo sites. `GET /v2/platform/demo-sites:preflight`
  (`getPlatformDemoSitesPreflight`), `POST /v2/platform/demo-sites`
  (`postPlatformDemoSites`, `202`; the request carries `slug`, `siteName`,
  `organizationName`, `channel`, optional `installationLogin`, a required
  `author` (`displayName` 1-120, `biography` 0-2000) the set-up personalizer
  writes to `gala/authors/*.json`, and an optional `description` 0-300, the site
  tagline; `claimUrl` is returned only here) and
  `GET /v2/platform/demo-sites/{publicationId}`, all under
  `platform.demosites.manage`. Problems `DEMO_SLUG_TAKEN` and
  `GITHUB_LINK_UNUSABLE`.
- Platform settings. `GET` and `PUT /v2/platform/settings/{key}`
  (`platform.settings.view`, `platform.settings.manage`, `If-Match` on the
  release version) and `GET`, `PUT` and
  `DELETE /v2/platform/settings/overrides/{kind}/{id}/{key}` for per-person and
  per-organisation overrides. `404 SETTING_UNKNOWN` for an undefined key.
- Creator claim, in a new `claims` fragment: `GET /v2/claims/{token}`,
  `POST /v2/claims/{token}/google:start`,
  `POST /v2/claims/{token}/description-code`,
  `POST /v2/claims/{token}/description-code:check` and
  `POST /v2/claims/{token}:accept` (capabilities `claim.view`, `claim.verify`,
  `claim.accept`; accept needs recent authentication), plus the redirect-only
  `GET /v2/callbacks/google/claim` (always `303` to the App with
  `outcome=verified|channel_mismatch|denied|error`). Problems `CLAIM_NOT_FOUND`,
  `CLAIM_EXPIRED`, `CLAIM_NOT_VERIFIED`, `CLAIM_ALREADY_CLAIMED`.
  `GET /v2/claims/{token}` carries optional `organizationId` and `publicationId`
  once the caller is the person who claimed it, and
  `POST /v2/claims/{token}:accept` returns a required `publicationId`.
- Handover by repository transfer. `GET`, `POST` and `POST :cancel` on
  `/v2/organizations/{organizationId}/publications/{publicationId}/handover`
  (`publication.handover.manage`, owner with recent authentication). Problems
  `HANDOVER_EXISTS`, `HANDOVER_TARGET_NOT_INSTALLED`,
  `HANDOVER_NOT_CANCELLABLE`; `DEPENDENCY_UNAVAILABLE` is reachable on the
  handover start and the description-code check. `HandoverState` gains
  `NOT_STARTED`: `GET .../handover` answers `200` with `state: NOT_STARTED`
  (empty `steps`, `version` 0, and no `target`, `appInstalledOnTarget` or
  `siteUrlAfter`, which are no longer required) for a demo publication with no
  handover yet, the latest handover otherwise, and `404 RESOURCE_NOT_FOUND` only
  for a non-demo publication. `POST` never returns `NOT_STARTED`.
- Demo-site set-up is resumable across calls (the API sits behind a 100 s proxy
  timeout): each `POST /v2/platform/demo-sites` advances at most about 45
  seconds and returns `202` with the current `state`; repeat the same body while
  `PENDING` or `RUNNING`. `claimUrl` is no longer required: it appears only in
  the response that issued or re-issued the link while the claim is OPEN, and
  the response carries a required `steps` array (as the demo-site read does).
- Problem registry: `KEY_AND_SESSION`, `CHANNEL_MISMATCH`,
  `CODE_NOT_FOUND_IN_DESCRIPTION`, `TRANSFER_NOT_ACCEPTED` and
  `IMPORT_QUOTA_EXHAUSTED` are registered for the API to raise; the first is the
  `401` for a bearer key together with a session cookie. `CLAIM_CODE_PENDING`
  (`409`) is reachable on `POST /v2/claims/{token}/description-code`: a
  description code issued to another person for this claim is still pending; it
  expires at the time in the problem detail, so verify with Google instead or
  try again after it expires.
  `PUT /v2/platform/settings/overrides/{kind}/{id}/{key}` now also lists
  `404 RESOURCE_NOT_FOUND` (the person or organisation does not exist).
- The App route registry gains `/platform/api-keys`, `/platform/settings`,
  `/claim/{token}` and `/v1/sites/{organizationId}/{publicationId}/handover`.

## [3.12.0] - 2026-10-13

### Added

- Advanced SEO management, additive only (document `schemaVersion` stays
  `2.0.0`). `content-frontmatter` and the normalized `build-input` front matter
  gain an optional closed `seo` object (`$defs/contentSeo`): `title`
  (`plainText`, 1-70 graphemes), `description` (`plainText`, 1-300 graphemes),
  `canonicalUrl` (`urlHttps`) and `noindex` (boolean). Frontmatter `description`
  remains the default search description.
- `ContentChangePlanRequest.publicationProfile`
  (`ContentChangePublicationProfileEntry`): optional `title`, `description`,
  `defaultLanguage`, `socialLinks` (max 32, replaces the whole list),
  `defaultImageRef` (under `assets/brand/`, `null` clears) and `crawlers`. The
  server applies the present members to `gala/publication.json` at
  `baseRevision` and plans one `PUT`; `canonicalBase` is never client-settable.
  `publicationProfile` counts as one of the named batch members of the plan
  request. `title`, `defaultLanguage` and `socialLinks` cannot be cleared;
  `null` resets `description` to the publication title (the file requires one)
  and clears `defaultImageRef` and `crawlers`. A profile that changes nothing is
  `422` at `/publicationProfile`. Validation pointers are
  `/publicationProfile/<member>` and, for frontmatter, `/text/seo/<member>`.
- `ContentChangeAppearanceEntry.brandMark` (path under `assets/brand/`, `null`
  clears); the `PublicationAppearanceSelected` read model gains an optional
  nullable `brandMark` so a client can show the current mark.
- `POST /v2/organizations/{organizationId}/publications` accepts an optional
  `description` (the site tagline, 1-300 graphemes).
- `ContentPublicationSummary` gains `title`, `description`, `socialLinks` and
  optional `defaultImageRef` and `crawlers` so a client can prefill site
  settings.

## [3.11.0] - 2026-10-13

### Added

- Contact email. `GetSessionResponse.contactEmail` (optional, closed
  `ContactEmail`: `state` `NONE | ON_FILE | WITHDRAWN`, `maskedAddress` such as
  `a…d@example.com`, `updatedAt`) reports the verified GitHub primary email the
  person agreed to receive account and security notices at. The full address
  never leaves the server.
- `POST /v2/self/contact-email:grant` (`postSelfContactEmailGrant`) and
  `POST /v2/self/contact-email:withdraw` (`postSelfContactEmailWithdraw`), both
  returning `{ contactEmail }`. Grant needs recent authentication
  (`401 REAUTH_REQUIRED`) and fails `409 CONTACT_EMAIL_UNAVAILABLE` with
  `errors[].code` `NO_VERIFIED_PRIMARY_EMAIL` or `SCOPE_NOT_GRANTED`.
- `POST /v2/platform/users/{personId}:contact`
  (`postPlatformUsersByPersonIdContact`, capability `platform.users.contact`):
  an operator queues a message (`category` `ACCOUNT | SECURITY | SERVICE`,
  `subject`, `body`, `reason`) and gets `202 { messageId, state: QUEUED }`;
  `409 CONTACT_EMAIL_ABSENT` when no contact email is on file.
- `PlatformUser.contactEmailOnFile` (boolean) on `GET /v2/platform/users`.
- Problem codes `CONTACT_EMAIL_UNAVAILABLE` and `CONTACT_EMAIL_ABSENT`.

## [3.10.0] - 2026-10-12

### Added

- Publication palette contract. `appearance.tokens` (the `semanticTokens` def,
  shared by `appearance` and the normalized `build-input` appearance) becomes a
  closed object with optional `accent`, `canvas` and `text`, each
  `{light, dark}` of opaque lowercase `#rrggbb`. `{}` still means the theme's
  default palette, so every existing document remains valid.
- `theme-contract` gains an optional closed `palette` `{profile, follow[]}`
  (`profile` is `gala-palette-follow-v1`). Each `follow` entry names one of the
  40 palette-drivable token keys and lists, per mode, the seed role (`accent`,
  `canvas`, `text`) or `null` for each colour in that token's value. It stays
  optional here so contract-3 archive validation is unchanged; the semantic
  validator checks that each key appears once and each list length equals the
  colour count of the value. A contract-4 theme may now declare `templateRange`
  `^4.1.0` as well as `^4.0.0`.
- `ContentChangeAppearanceEntry.tokens` (absent keeps the file's value, `{}`
  resets to the theme's colours) and `PublicationAppearanceSelected.tokens`.
- New `@rathnasgala2/schemas/palette` subpath (pure browser-safe ESM):
  `derivePalette`, `checkPalette`, `checkPickedColours`, `suggestDarkSeed`,
  `validateThemePalette`, `validatePaletteTokens`, `paletteColourCount`,
  `PALETTE_PAIRS`, `PALETTE_DRIVABLE_KEYS`, `PALETTE_KEY_TYPES`,
  `PALETTE_MAX_COLOURS_BY_TYPE`, `PaletteError`. The 40 drivable keys and the
  per-type colour counts are defined there once; the schema generators import
  them. Golden vectors (`@rathnasgala2/schemas/palette/golden-vectors.json`),
  the stress corpus (`.../palette/stress-corpus.json`) and the default-theme
  fixture (`.../palette/theme-default.fixture.json`) ship with it.
- Reviewed byte-locks moved: the schema hashes of `appearance`, `build-input`
  and `theme-contract`, the S2 legacy-fixture aggregate digest and file count
  (digest only; the count stays 871) in `test/s2-fixture-corpus.test.js`, and
  the t08 package version expectation, each with a dated comment. The fixture
  corpus, generated validators and types, OpenAPI bundle, inventory and
  compatibility baselines are regenerated by their generators.

## [3.9.0] - 2026-10-12

### Added

- `SiteAttentionItem` gains optional `reason` (`AUTHOR_EDITED`,
  `BRANCH_PROTECTION`, `REPOSITORY_ARCHIVED`, `INSTALLATION_SUSPENDED`,
  `WORKFLOWS_PERMISSION_MISSING`, `AUTHORIZATION_LOST`, `FORBIDDEN`) and `paths`
  (the managed repository files involved, at most 50), meaningful on
  `REPOSITORY_NEEDS_UPDATE`. Both are absent from older servers and for other
  codes; a client shows a generic sentence for a `reason` it does not know.
- The shared problem `errors[]` entry (`fieldError` in
  `schemas/problem.schema.json`) gains the same optional `reason` and `paths`,
  so a refusal that names `REPOSITORY_NEEDS_UPDATE` can say why and which files.
  Requests and documents without them remain valid.
- Reviewed byte-lock moved: the S2 legacy-fixture aggregate digest and file
  count (870 to 871) in `test/s2-fixture-corpus.test.js`, with a dated comment.
  The problem fixture and example corpus is regenerated (plus one new
  `SCHEMA_ENUM_INVALID` case file) and the compatibility baselines are updated,
  which also catches them up with the 3.8.0 roots.

## [3.8.0] - 2026-10-11

### Added

- Additive generation-4 branches in the immutable-ID template-composition and
  theme-contract roots for Editorial, Newsletter, Visual, Personal, and
  Developer directions. Each branch is closed and fully embedded; layout fields
  from different profiles cannot be mixed.
- Generation-4 composition mapping for every admitted theme package: Default
  selects Newsletter, Amaze and Editorial select Editorial, Flashy selects
  Visual, Minimal selects Personal, and Zebra selects Developer. Existing
  generation-2/3 documents remain composition-free and retain their validation
  behavior.

## [3.7.0] - 2026-10-10

Add the operator-only V2 platform dashboard contracts.

### Added

- Platform overview with exact persisted person, organization, publication,
  comment, reaction, OAuth-client, abuse, and seven-day webhook state counts;
  plus keyset-paged users with person state, identity snapshots, creation and
  last-sign-in instants, accessible publication counts, and plan tiers.
- OAuth client registry list, create, and versioned revoke contracts. Registry
  state is closed to `DRAFT` and `REVOKED`; create returns a confidential
  client's secret only on the first successful response.
- Cross-organization abuse queue/detail/decision contracts using the existing
  moderation decision vocabulary, with review evidence confined to detail;
  durable cache-epoch inventory and versioned coordinated eviction; active Free,
  Pro, and Business capacity-release reads and versioned updates; and
  keyset-paged, redacted webhook event reads.
- V2 App route-catalog entries for the platform overview, users, integrations,
  abuse, caches, plans, and webhook views. Existing audit, adapter, and runtime
  configuration routes remain.

### Changed

- `getPlatformAuditEvents` description: the operator App supplies the trailing
  seven days when the URL has no explicit range.

## [3.6.0] - 2026-10-10

Turn Cloudflare's proxy on after the certificate, sign in with a different
GitHub account, and reviewer comments.

### Added

- Cloudflare proxy: `DnsIntent` `PROXY` (offered only once the domain is live
  with an issued certificate); `DnsPlanAction` `PROXY_ON`; `DomainBinding.proxy`
  (`{ provider, since }`, present once the proxy was turned on through a
  connection); `DomainDnsObservation.viaProxy` (true when the name resolves to
  the provider's proxy; `pointsToGithub` stays false while proxied);
  `DomainCertificate.state` `PROXIED`; `DomainNextStep.code`
  `TURN_ON_CLOUDFLARE_PROXY`. `DnsProviderOffer.intents` may now hold three
  values.
- `PostAuthenticationGithubTransactionsRequest.selectAccount` (boolean, default
  false): ask GitHub to show its account picker (`prompt=select_account`).
- Reviewer comments: the decide request takes an optional `comment` (1 to 4000
  characters; otherwise `VALIDATION_FAILED` with pointer `/comment`).
  `ReviewSummary` and the decide response gain optional `comment`, `decidedAt`,
  `decidedBy`, `requestedAt` and `requestedBy` (`SiteActor`); the review list
  returns them per item. The review event stream stays signal-only.
- Site pending changes: `review` gains `NEEDS_RE_REVIEW` (the reviewed revision
  was replaced and the author requests review again); new optional
  `reviewComment`, `reviewDecidedAt`, `reviewDecidedBy` and `pullRequestUrl`.

## [3.5.0] - 2026-10-10

Add a domain's DNS records at Cloudflare with one click.

### Added

- `DomainBinding.dns.providers` (`DnsProviderOffer[]`): the DNS providers this
  environment can connect to for the binding right now, and the intents (`ADD`,
  `REMOVE`) each offers. Present only when the provider is configured and the
  binding's state has records to add or remove. `DnsProvider` is `CLOUDFLARE`; a
  further provider is an additive value.
- `POST .../domains/{domainId}/dns-connections` starts a connection and returns
  the provider's `authorizationUrl` (201);
  `GET .../dns-connections/{connectionId}` reads it; `POST ...:apply` writes a
  plan that was waiting for confirmation; `POST ...:discard` leaves the
  provider's records as they are. All return `DnsConnection` (`phase` `STARTED`,
  `NEEDS_CONFIRMATION`, `APPLIED`, `CANCELLED`, `FAILED`, `EXPIRED`; `outcome`,
  `zone`, `plan`, `applied`). `DnsPlanEntry` carries `action` (`CREATE`, `KEEP`,
  `REPLACE`, `DELETE`), the wanted `record` and the provider's `existing`
  record.
- Problem codes `DNS_CONNECTION_NOT_APPLICABLE` (409),
  `DNS_PROVIDER_NOT_CONFIGURED` (503), `DNS_CONNECTION_NOT_FOUND` (404),
  `DNS_CONNECTION_NOT_CONFIRMABLE` (409), `DNS_CONNECTION_EXPIRED` (410) and
  `DNS_PROVIDER_REJECTED` (502).
- `GET /v2/callbacks/cloudflare/oauth` (`code`, `state`, `error`, `iss`): the
  provider's return address; every outcome is a `303` to the Domain page.

## [3.4.0] - 2026-10-09

Invitations a People page and an invitation link can show in full.

### Added

- `MembershipInvitationSummary` and the single-invitation read gain `roleKey`,
  `roleName` and `invitedBy` (`SiteActor`), and optional `publicationId`,
  `publicationName` (publication-scoped invitations) and `recipient`: the label
  the inviter typed, at most 320 characters, absent for invitations created
  before the label was stored.
- `GET /v2/membership-invitations/{token}` (public, no session; the token is the
  capability): `organizationName`, `roleName`, `scope` (`ORGANIZATION` |
  `PUBLICATION`), `publicationName` for a publication-scoped invitation,
  `invitedBy`, `expiresAt` and `state` `PENDING`. Any unknown, expired, accepted
  or revoked token is `404 RESOURCE_NOT_FOUND` (non-enumerating).
- App route catalog: `/t/invitations/{token}` (`TRANSACTIONAL_LINK`,
  `ACCOUNTLESS_CAPABILITY`) binds the link read (34 routes).

### Changed

- The invitation create request now states the rule the server enforces:
  `recipient` is an email address of at most 320 characters (a GitHub login is
  `400 VALIDATION_FAILED`), trimmed and lower-cased.
- `recipient` is now shown back on the invitation rows, reversing LOCAL-34 G6's
  "no recipient is projected". It stays an unverified note: acceptance is
  possession-based and the value is never matched against whoever accepts, and
  it is optional because invitations created earlier stored only its digest.

## [3.3.0] - 2026-10-09

The author, reader and operator journeys: footer attribution, Prism editions,
images in posts, scheduled publishing, owner and publication transfers,
repository import, custom roles, account security, export and closure, comment
appeals, custom domains and the platform operator console.

### Added

- `appearance`: optional closed `attribution: { showMadeWith: boolean }`
  (`$defs/attribution`). Absent means the "Made with Galascribe" footer mark is
  shown; `showMadeWith: false` omits it.
- `build-input`: the normalized `appearance` carries the same optional
  `attribution`, so the renderer can honour the switch.
- `content-frontmatter`: `kind` admits `edition`, and a new closed
  `edition: { of, kind, sourceDigest, generation: { provider, model, generationId }, approvedAt }`
  (`$defs/contentEdition`): `of` is the article slug, `kind` is `QUICK_READ`,
  `STANDARD` or `DEEP_DIVE`, `sourceDigest` is the `sha256:` digest of the
  article body the edition was generated from, `provider` is `anthropic`.
  `edition` is required when `kind` is `edition` and rejected otherwise; every
  existing rule is unchanged.
- `build-input`: the normalized front matter admits `kind: edition` with the
  same `edition` block and the same agreement rule. Body images and the hero
  already travel as references only (`content[].media[]` is
  `{ path, sourceDigest, mediaType, byteLength }`, `frontmatter.hero.file` is
  `{ path, sourceDigest }`); the bytes stay in the mounted source tree, so no
  new member is needed for in-body images.
- `ContentChangeAppearanceEntry` (`content-changes:plan`): optional
  `attribution`, written to `gala/appearance.json`; absent preserves the file's
  value. `PublicationAppearanceSelected` (appearance read): optional
  `attribution` as read from the file.
- Problem codes (`scripts/internal-semantics/http-problem-contract.js`, none
  retryable): `409` `APPEAL_EXISTS`, `APPEAL_NOT_ALLOWED`,
  `CANONICAL_BASE_MISMATCH`, `COLLABORATION_REQUIRED`,
  `CONSEQUENCE_DIGEST_MISMATCH`, `CURRENT_SESSION`, `DOMAIN_EXISTS`,
  `DOMAIN_NOT_DETACHABLE`, `EXPORT_NOT_READY`, `GENERATION_NOT_READY`,
  `GRANT_NOT_REMOVABLE`, `HOSTNAME_RESERVED`, `IMPORT_BLOCKED`,
  `IMPORT_NOT_READY`, `LAST_SIGN_IN_METHOD`, `LAYOUT_MISMATCH`,
  `OWNER_TRANSFER_REQUIRED`, `PAGES_NOT_AVAILABLE`, `REPOSITORY_ALREADY_BOUND`,
  `ROLE_IN_USE`, `ROLE_NOT_CUSTOM`, `SCHEDULE_EXISTS`, `SOURCE_CHANGED`,
  `SUCCESSOR_NOT_MEMBER`, `TRANSFER_CHECK_FAILED`, `TRANSFER_EXISTS`,
  `TRANSFER_NOT_PENDING`, `TRANSFER_PENDING`; `401 INVALID_RECOVERY_CODE`;
  `403 NOT_THE_SUCCESSOR`; `404 DESTINATION_NOT_FOUND`; `422`
  `CAPABILITY_NOT_ASSIGNABLE`, `HOSTNAME_INVALID`; `429 QUOTA_EXHAUSTED` (with
  `Retry-After`). The portable problem's `errors[]` entries are
  `{ pointer, code }` only, so values the journeys need (an existing schedule's
  `publishId`, a role's member count, the expected canonical address) are named
  in the problem `detail` and readable from the corresponding resource; a failed
  transfer check is an `errors[]` entry with `pointer` `/checks/<code>`.
- Scheduled publishing: `changes:publish` with `scheduledFor` answers
  `422 VALIDATION_FAILED` at `/scheduledFor` outside 5 minutes to 366 days,
  `409 SCHEDULE_EXISTS` while another schedule is pending, and
  `409 CANONICAL_BASE_MISMATCH`; `POST .../publishes` also maps the last two.
  The site read gains optional `schedule` (`SiteSchedule`: `publishId`,
  `scheduledFor`, `changeIds`, `createdBy`); a pending schedule never reads
  `PUBLISHING`. `SiteAttentionItem.code` adds `SCHEDULED_PUBLISH_FAILED`,
  `DOMAIN_PUBLISH_REQUIRED` and `DOMAIN_DEGRADED`, and the item gains optional
  `relatedPublishId` and `reasonCode`. `HistoryEntry` gains optional
  `scheduledFor`.
- `SitePendingChange.kind` and `HistoryChange.kind` add `SETTINGS`: a change to
  a typed site configuration file such as `gala/publication.json` or
  `gala/modules/interactions.json`. Its `action` is `CHANGE`, as for `LOOK`,
  `path` is the file it writes, and `title` is a short label such as "Site
  address" or "Readers". Both also add `EDITION` (a Prism edition document,
  `CREATE`/`EDIT`/`DELETE` like a post), and `ContentItemKind` (the content
  inventory's `kind`) adds `EDITION` for documents whose front matter says
  `kind: edition`. The content document read already returns the
  `content-frontmatter` root, and plan documents carry no kind, so both accept
  editions as they are.
- Owner transfer: `GET .../owner-transfers?state=PENDING|ALL` (keyset list,
  default `PENDING`), `POST .../owner-transfers:preview` (consequence preview),
  `POST .../owner-transfers/{transferId}:decline` and
  `GET /v2/self/owner-transfers` (`IncomingOwnerTransfer`); the transfer
  representation is the shared `OwnerTransfer` with `successorGithubLogin`,
  `organizationKind` (`OrganizationKind`: `SINGLE` | `COLLABORATIVE`) and
  `reasonCode`. The organization read gains optional `kind`.
- Publication transfer, new fragment `publication-transfers`:
  `POST .../publications/{publicationId}/transfers:preview`,
  `POST .../transfers`, `GET .../transfers/{transferId}`,
  `POST .../transfers/{transferId}:cancel`, and under the destination
  organization `GET .../publication-transfers?direction=INCOMING|OUTGOING`,
  `POST .../publication-transfers/{transferId}:accept` and `:decline`
  (`PublicationTransfer`, `PublicationTransferCheck`, `Consequence`). Every
  existing publication-scoped command (30 operations) now maps
  `409 TRANSFER_PENDING`.
- Repository import: `POST .../publication-imports/{importId}:connect`,
  `:convert`, `:cancel` and the keyset list `GET .../publication-imports`
  (`PublicationImport`, `PublicationImportFinding`).
- Membership grants: `MembershipSummary` (the memberships list) gains optional
  `grants` (`MembershipGrant`: `grantId`, `scope` `ORGANIZATION` |
  `PUBLICATION`, `publicationId`, `publicationName`, `roleId`, `roleKey`,
  `roleName`, `state` `ACTIVE`), every active grant of the member; and
  `DELETE .../memberships/{membershipId}/grants/{grantId}` (`If-Match` on the
  membership version, `204`, `409 GRANT_NOT_REMOVABLE` for the
  organization-scope grant or the continuity owner's grant). `PATCH` is
  unchanged.
- Custom roles: `POST .../roles`, `GET`/`PATCH` (`If-Match`)/`DELETE`
  (`If-Match`, `?replacementRoleId=`) `.../roles/{roleId}`,
  `GET .../roles/{roleId}/members` and `GET .../capabilities`
  (`AssignableCapability`). `RoleSummary` gains optional `kind`, `revision`,
  `state`, `memberCount` and `basedOnRoleKey`.
- Account: `POST /v2/self/sessions:revoke-others`, `GET /v2/self/exports`,
  `POST /v2/self/exports/{exportId}:download` (one-time link) and the public
  `GET /v2/self/exports/{exportId}/archive?token=` (`application/zip`,
  `Content-Disposition: attachment`, non-enumerating `404`),
  `POST /v2/self/closure:preview` and `POST /v2/self/closure:cancel`.
  `SessionSummary` gains `createdAt` and `client` (`SessionClient`); the
  authenticators read gains optional `recoveryCodes` (`RecoveryCodeStatus`);
  `DELETE /v2/self/sessions/{sessionFamilyId}` maps `409 CURRENT_SESSION` and
  `404`; `DELETE /v2/self/identity-links/{identityLinkId}` maps
  `409 LAST_SIGN_IN_METHOD` and `404`. The session read gains optional `closure`
  (`SessionClosure`) and `workforce` (`SessionWorkforce`).
- Comment appeals: `POST /v2/public/comments/{commentId}/appeals` (reader
  bearer); every `CommentView` level gains optional `own` (`CommentOwnState`);
  the moderation queue `filter` adds `APPEALED`, `ModerationQueueItem` gains
  optional `appeal`, and `ModerationDecision` adds `DENY_APPEAL`.
- Custom domains, new fragment `domains`: `GET`/`POST .../domains`,
  `GET .../domains/{domainId}`, `POST .../domains/{domainId}:check` and
  `:detach` (`DomainBinding` with its DNS, certificate, routing, canonical base
  and next-step members).
- Prism editions, new fragment `prism`: `GET .../generation-policy`,
  `POST`/`GET .../prism-generations`, `GET .../prism-generations/{generationId}`
  and its `:cancel`, `:reject` and `:accept` (`PrismGeneration`).
- Platform operator console, new fragment `platform`:
  `GET /v2/platform/audit-events`, `GET /v2/platform/configuration` and
  `GET /v2/platform/adapters`.
- `scripts/generate-openapi.mjs`: `BINARY_RESPONSE_CONTENT_TYPES` gives each
  binary-response operation its own closed content-type list (the export archive
  is `application/zip`); the custom-domain create and check and the Prism accept
  join the operations that map `503 DEPENDENCY_UNAVAILABLE`.
- App route catalog: `/v1/sites/{organizationId}/{publicationId}/domain`,
  `/platform/audit`, `/platform/configuration/{family}` and `/platform/adapters`
  (33 routes), and the new operations bound to their screens. The reader appeal
  stays unbound like every other operation a published site's own script calls.

### Changed (breaking)

- `content-changes:plan` assets are aligned with what the server has always
  enforced: at most 20 assets (was 40), images only (`ContentChangeAssetEntry`
  drops the sound and video content types and their per-type bounds;
  `bytesBase64` is bounded at the 5 MiB image ceiling), 20 MiB per change (was
  stated as 100 MiB). No server ever accepted more, so no working client relied
  on the wider contract.
- Contract-only operations are reshaped to the journeys they now serve. No
  server ever implemented any of them, so no client depended on the old shapes:
  `POST`/`GET .../publication-imports` answer `PublicationImport` (was an
  operation response and an operation-phase record); `POST /v2/self/exports` and
  `GET /v2/self/exports/{exportId}` answer `AccountExport` (was an operation
  response and an operation-phase record); `POST /v2/self/closure` takes
  `{ consequencePreviewId, consequenceDigest, acknowledged }` and answers
  `{ state, fenceAt }`; `GET /v2/self/closure` answers `state` (now including
  `NONE`), `fenceAt` and `consequences` in place of `irreversibleAt` and
  `recoveryActions`, with `closureId` and `version` optional;
  `POST /v2/self/recovery-code-sets` answers exactly ten lower-case Crockford
  `xxxx-xxxx-xxxx` codes and `generatedAt` (was `createdAt`);
  `POST /v2/authentication/recovery-code` takes `{ code }` alone (no
  authentication transaction) and maps `401 INVALID_RECOVERY_CODE` and
  `429 RATE_LIMITED` instead of `409 INVALID_SOURCE_STATE`; `SessionSummary`
  requires the new `createdAt` and `client`.
- `MembershipSummary.roleId` is the member's organization-scope role and is now
  nullable: a member invited to one publication holds only publication-scope
  grants, so there is no organization-scope role to name. `grants` lists every
  role the member holds.
- Owner transfer: `POST .../owner-transfers` names the successor exactly once,
  by `successorPrincipalId` or `successorGithubLogin`, and every transfer
  response requires `organizationKind` and no longer requires
  `successorPrincipalId`. Every owner-transfer call failed with
  `401 REAUTH_REQUIRED` before any check, so no client ever received the old
  response.

## [3.2.0] - 2026-10-09

Publishing state is observed from GitHub, so the site read exposes the real
stage and the run link.

### Added

- `SitePublishing.stage`: `QUEUED` and `CHECKING_LIVE`; the order is `QUEUED`,
  `PREPARING`, `BUILDING`, `GOING_LIVE`, `CHECKING_LIVE`.
- `SitePublishing`: optional `runUrl` (https string, at most 500 characters,
  modelled with a pattern rather than `format: uri`) and `stageSince` (RFC
  3339).
- `SiteAttentionItem.code`: `CHANGE_CLOSED_ON_GITHUB`,
  `PUBLISH_WORKFLOW_UNAVAILABLE`, `PAGES_NOT_AVAILABLE`,
  `REPOSITORY_UNAVAILABLE` and `REPOSITORY_MOVED`.
- `HistoryFailure.reasonCode` stays a free string; its description now lists the
  known values (`RUN_NOT_STARTED`, `BUILD_FAILED`, `RUN_CANCELLED`,
  `RUN_TIMED_OUT`, `WORKFLOW_UNAVAILABLE`, `DEPLOY_FAILED`,
  `PAGES_NOT_AVAILABLE`, `REPORT_FAILED`, `LIVE_CHECK_FAILED`,
  `CHANGE_CLOSED_ON_GITHUB`).
- `POST .../repository-changes/{changeId}:dismiss`: dismisses a change that is
  closed on GitHub, so its `CHANGE_CLOSED_ON_GITHUB` attention item and row
  disappear. Browser session, CSRF, `Idempotency-Key`, capability
  `publication.source.write`. `204`; `404 CHANGE_NOT_FOUND`;
  `409 CHANGE_NOT_DISMISSIBLE` when the change is not closed on GitHub.

## [3.1.0] - 2026-10-08

Reader interactions: likes, reactions and comments on published articles, with
moderation. Only test sites exist, so there is no migration path.

### Added

- `interactions-config`: a new root,
  `urn:gala:schema:interactions-config:2.0.0`, for
  `gala/modules/interactions.json`. Closed objects throughout; up to 16 reaction
  definitions with a key (`^[a-z][a-z0-9-]{1,31}$`, `like` forbidden because
  Like is implicit), a label of 1 to 32 characters, an emoji from the approved
  list of sixteen, an order of 1 to 16 and an enabled flag; comments `enabled`,
  `allowReplies` and `maxDepth` (1 to 4); `publicCounts`. JSON Schema cannot say
  that keys are unique within `definitions` or that orders are unique; consumers
  enforce both (stated in the schema's `$comment`).
- `build-input`: `moduleBuildSelection` admits an optional `interactions` member
  `{ config, apiOrigin, appOrigin }`. `config` is an embedded copy of the
  interactions-config shape (built from the same source as the root, because the
  corpus, diagnostic and parity tooling resolve local references only); both
  origins are `https` origins or `http` on `localhost` or `127.0.0.1`.
  `placements` stays required-empty and any other module key stays rejected.
- OpenAPI: nineteen operations in the new fragments `public-interactions`,
  `reader`, `moderation` and `interaction-settings`, and two in `self`: public
  reads and reader writes (`/v2/public/**`), reader tokens and authorizations
  (`/v2/reader/**`), connected sites (`/v2/self/reader-connections`), moderation
  queue, decision and aggregates, and the interaction-settings read and write. A
  new `readerBearer` HTTP bearer security scheme; public reads accept it
  optionally. New problem codes: `PUBLICATION_NOT_LIVE`,
  `INTERACTIONS_DISABLED`, `READER_AUTHENTICATION_REQUIRED`,
  `READER_TOKEN_SCOPE`, `REACTION_NOT_ENABLED`, `COMMENT_INVALID`,
  `COMMENTS_CLOSED`, `REPLIES_NOT_ALLOWED`, `REPLY_TOO_DEEP`,
  `PARENT_NOT_FOUND`, `DUPLICATE_COMMENT`, `READER_RESTRICTED`,
  `EDIT_WINDOW_CLOSED`, `NOT_COMMENT_AUTHOR`, `COMMENT_NOT_FOUND`,
  `INVALID_GRANT`, `RETURN_URL_NOT_ALLOWED` and `INVALID_DECISION`.
- The GitHub sign-in transaction's `continuationId` documents `reader.connect`.
- App route catalog: `/reader/connect`.

### Changed

- `artifact-manifest` and `build-provenance`: a route's `interactionBearing` is
  a plain boolean (was the constant `false`).
- The operation set is no longer counted anywhere.
  `scripts/generate-openapi.mjs` derives the fragment list from the root tags
  and checks it against the files on disk, and `test/t07-openapi.test.js`
  compares the source fragments, the bundle and the catalog with each other. The
  README quotes no number.

## [3.0.0] - 2026-10-06

This is a deliberate breaking release of the theme contract. Only test users
exist, so there is no migration path and no dual support: documents written for
2.x theme contracts are rejected.

### Changed (breaking)

- `theme-contract`: the 35-token catalog is replaced by the contract-3 catalog
  of 116 tokens, sorted by key in UTF-8 byte order, each position fixing both
  key and type. Keys that exist only in the old catalog (`font-heading`,
  `weight-heading`, `weight-medium`) are removed, and a theme carrying any key
  outside the new list is rejected.
- `theme-contract`: eight new value types, each an allow-list grammar rather
  than a deny-list: `box`, `number`, `duration`, `easing`, `border`, `shadow`,
  `paint`, and `keyword` (a per-key closed enum whose members are valid CSS
  literals, for example `decor-size`: `auto` | `100% 46rem` and `media-filter`:
  `none` | `grayscale(1)`). `length` now admits `em` and `%` as well as `px` and
  `rem`, up to four fraction digits. `font-family` is unchanged; `font-weight`
  is now any integer 1 to 1000 without leading zeros (was 100 to 900 in steps of
  100). No value may contain `url(`, `var(`, `calc(`, `attr(`, `expression`,
  `;`, `{`, `}`, `\`, or quotes.
- `theme-contract`: only `color`, `paint`, `border`, and `shadow` tokens may
  differ between `light` and `dark`; every other type must be byte-equal in both
  modes (previously every non-color type, a strictly smaller variant set).
- `theme-contract`: `slotHooks` `maxItems` is raised from 64 to 256, and the
  template styling contract's `publicThemeSlotHooks` cap moves with it.
- The `$id` and `schemaId` stay at `urn:gala:schema:theme-contract:2.0.0`: this
  repository pins every root at `2.0.0` and versions the package instead (see
  `docs/COMPATIBILITY.md`), so the break is this package major, 3.0.0.

### Added

- `publication`: optional closed `newsletter` object (`{ url, title, text }`,
  all three required; `url` is an HTTPS URL, `title` a plain label, `text` plain
  text of 1 to 300 graphemes). Absent means no newsletter panel.
- `publication` and `build-input` `publicationNormalized`: optional closed
  `crawlers` object (`{ ai: "allow" | "block" }`, `ai` required inside it)
  controlling the site's robots.txt policy for AI crawlers. Absent means allow.
- `build-input`: `publicationNormalized` carries the same optional closed
  `newsletter` object, so a renderer build input can carry it.
- `examples/valid/theme-contract/default-3.0.json`: a complete contract-3 token
  set for the Default theme, for downstream packages to reuse.
- `scripts/internal-semantics/theme-token-grammar.js`: the single source of the
  token catalog, grammars, and keyword enums shared by the schema generator and
  the semantic validator.

## [2.22.0] - 2026-10-05

### Added

- Add `publishingPolicy` (`requireReview`, `galascribeMerges`) to the
  publication resource (`GET` and `PATCH .../publications/{publicationId}`
  responses) and a partial `publishingPolicy` update member to the `PATCH`
  request. Absence means the defaults: `requireReview` false, `galascribeMerges`
  true.
- Add
  `POST /v2/organizations/{organizationId}/publications/{publicationId}/changes:publish`
  (`postOrganizationsByOrganizationIdPublicationsByPublicationIdChangesPublish`,
  `publication.publish`, plus `publication.schedule` when `scheduledFor` is
  present): publish 1 to 20 changes with one deploy of the resulting main head.
  Each change is brought up to date when clean; otherwise
  `409 INVALID_SOURCE_STATE` with one `CONTENT_CONFLICT` error per path. With
  `requireReview`, an unapproved change is `409 INVALID_SOURCE_STATE` with
  `REVIEW_REQUIRED` at `/changeIds/<index>`; without `galascribeMerges`, an
  unmerged change is `SOURCE_NOT_MERGED` at the same pointer. Returns `202` with
  the publish acceptance.
- Add `GET .../site`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdSite`,
  `publication.view`): live URL, state (`LIVE`, `PUBLISHING`, `NEVER_PUBLISHED`,
  `FAILED`, `UNKNOWN`), last publish, publish progress, one pending change per
  path in words, and closed-vocabulary attention items.
- Add `GET .../history`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdHistory`,
  `publication.view`): cursor-paged versions that went live with actor, time,
  changed items, and folded failed attempts; a trailing `FAILED` entry carries
  `failure.reasonCode` and `failure.retryable`.

### Changed

- Documentation only: `POST .../deployments:rollback` is the restore operation
  for a history `versionId` (the generation id) and accepts only generations
  that went live (`409 INVALID_SOURCE_STATE` otherwise);
  `POST .../reviews/{reviewId}:decide` documents that with `galascribeMerges` an
  approval triggers the merge.
- Add `/v1/sites/{organizationId}/{publicationId}` (home), `/posts`, `/look`,
  `/history` and `/settings` App route bindings.

## [2.21.0] - 2026-10-04

### Added

- Add
  `GET /v2/organizations/{organizationId}/publications/{publicationId}/appearance`
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdAppearance`,
  `publication.view`): the publication's selected theme from
  `gala/appearance.json`, the built theme from `gala.lock.json`, whether they
  agree, the closed five-theme catalog, and any open appearance change.
- Add an optional `appearance` member (`themeId`, `colorModeDefault`) to the
  batch shape of `POST .../content-changes:plan`. The server writes
  `gala/appearance.json` (only `theme` and `colorMode.default` change) and the
  `gala.lock.json` `theme` block in one change; a no-op selection is
  `422 VALIDATION_FAILED` at `/appearance`. Document paths still forbid `gala/`.

### Security

- Refresh the lockfile to clear `npm audit` findings: brace-expansion,
  http-cache-semantics, fast-uri, ip-address. No change to `package.json` or the
  published contents.

## [2.20.3] - 2026-09-30

### Added

- Add the authenticated publication review event stream. It emits notification
  signals only; clients re-read canonical review and repository-change state.

### Fixed

- Stop declaring user reauthentication for publishing when exact GitHub
  pull-request verification loses the GitHub App installation authorization.
  That provider failure is `503 CAPABILITY_UNAVAILABLE`; a recent user sign-in
  cannot repair it.

## [2.20.2] - 2026-09-30

### Fixed

- Make `POST .../repository:set-up` truthful to its synchronous execution:
  success is now `200` with the observed `SET_UP` state, not `202` with an
  operation identifier and status URL for an operation that was never created.
- Declare every API operation actually used by the Content, Reviews, and
  Releases routes, and describe Reviews as GitHub-owned discussion, review, and
  merge followed by exact-merge verification in Galascribe.

## [2.20.1] - 2026-09-30

### Fixed

- Treat synchronizing an exact reviewed revision with GitHub's authoritative
  merge state as an ordinary authenticated-session operation. It no longer
  requires a duplicate recent-sign-in ceremony or action grant after GitHub has
  already authorized and recorded the merge.

## [2.20.0] - 2026-09-29

### Changed

- `POST .../repository-changes/{changeId}:confirm` now accepts an empty object
  and derives `expectedHead` and `diffDigest` from the persisted plan. Either
  member remains an optional compatibility assertion when supplied, so older
  clients may continue echoing the exact plan facts unchanged while newer
  clients can confirm a proposal in one action without carrying opaque digests
  between requests.

## [2.19.0] - 2026-09-29

### Added

- Add the optional `GithubPullRequestSummary` projection to repository-change
  summaries so clients can link a committed candidate revision to its canonical
  GitHub review surface without changing existing response requirements.

## [2.18.0] - 2026-09-29

### Added

- Add the provider-observed GitHub Pages visibility policy to installation
  repository-list responses so clients can force public repositories for known
  Free accounts, offer both choices for known paid accounts, and state
  explicitly when GitHub withholds the plan.

## [2.17.0] - 2026-09-28

Media in articles: a cover image, and images, sound and video referenced from an
article's body, copied through unchanged into the built site (no resizing, no
derived formats for in-text media). Additive minor; a consumer pinned to 2.16.0
changes nothing but the package version to move to 2.17.0.

### Added

- `build-input.schema.json`'s `contentBuildRecord` gains an optional `media`
  array (new `$defs` entry `contentBuildMediaFile`: `path`, `sourceDigest`,
  `mediaType`, `byteLength`; up to 200 entries) listing the files an article's
  body refers to. `mediaType` is the closed image/audio/video list (`image/png`,
  `image/jpeg`, `image/webp`, `image/avif`, `image/gif`, `audio/mpeg`,
  `audio/mp4`, `audio/ogg`, `audio/wav`, `video/mp4`, `video/webm`); SVG stays
  refused. `byteLength` is bounded per category: image 5 MiB, audio 20 MiB,
  video 50 MiB.
- `artifact-manifest.schema.json`'s `manifestAsset` and `manifestRoute` (and the
  byte-identical `build-provenance.schema.json` copy) admit the same seven added
  media types for the site's own built assets.
- OpenAPI `content-changes:plan`'s `ContentChangeAssetEntry` admits the same
  eleven media types (SVG excluded); `assets` grows from 20 to 40 items and 20
  MiB to 100 MiB per change, with a per-category `bytesBase64` bound matching
  the per-file limit (image 5 MiB, sound 20 MiB, video 50 MiB). Documents are
  unchanged: 20 documents, 1 MiB text each.
- `GET .../content/assets` serves eleven types (up from five). The `200`
  response's declared `Content-Type` list stays at the twelve published since
  2.14.0, `image/svg+xml` included: removing an already-shipped value would not
  be additive, but no server version has ever answered with it -- a stored SVG
  is refused with the declared `422` on read exactly as on write, since it can
  carry script and this operation answers `Content-Disposition: inline` from the
  application's own origin. The new `206` response's content-type list is the
  eleven served types, SVG correctly absent. The operation now declares
  `Accept-Ranges: bytes` on every response and honours a single-range `Range`
  request header for sound and video: a satisfiable range is the new `206` with
  `Content-Range`, an unsatisfiable one is the new `416` (`VALIDATION_FAILED`)
  with `Content-Range: bytes */<total>`. New shared components: header
  `Accept-Ranges` (`AcceptRanges`), header `Content-Range` (`ContentRange`),
  parameter `Range`.

## [2.16.0] - 2026-09-28

Additive minor; a consumer pinned to 2.15.0 changes nothing but the package
version to move to 2.16.0.

### Fixed

- **Corrects a 2.14.0 fault:**
  `POST .../repository-changes/{changeId}:bring-up-to-date` now admits a change
  in `AWAITING_CONFIRMATION` or `COMMITTED` (`x-gala-state-guards`:
  `RepositoryChange:REQUESTED|PLANNED|AWAITING_CONFIRMATION|COMMITTED -> PLANNED (new change)`),
  not only `REQUESTED|PLANNED|AWAITING_CONFIRMATION`. 2.14.0's guard defeated
  the operation's purpose: a person's saved change IS committed -- it has a
  `proposedRevision`, and it was reviewed and approved -- and it is exactly that
  change a publish refuses `SOURCE_OUT_OF_DATE` and which must then be brought
  up to date. Not admitted: a change with a commit in flight
  (`COMMIT_REQUESTED`, `COMMITTING`, `UNKNOWN_RECONCILING`), one that already
  failed or was cancelled (`FAILED_NO_CHANGE`, `CANCELLED`), or one already
  published. The 409 `INVALID_SOURCE_STATE` wording is updated to match: "This
  code is also used, with an empty errors[], when the change is in flight,
  failed, cancelled or already published."

### Added

- `GET .../repository/setup` declares `503 CAPABILITY_UNAVAILABLE` and
  `DEPENDENCY_UNAVAILABLE`, exactly as `POST .../repository:set-up` already does
  (the read depends on the same configured GitHub App identity); its
  `x-gala-activation-guards` moves from `NONE` to that dependency.
- `POST /v2/github/installations/{installationId}/repositories` gains an
  operation `description` stating, for the first time in the contract, that with
  `startFrom: USER_TEMPLATE` an unreachable `rathnasgala2/user-template` GitHub
  template is the existing `503 DEPENDENCY_UNAVAILABLE`, retryable -- the same
  declared failure an unreachable GitHub already answers for the create itself;
  no new status was needed, since `DEPENDENCY_UNAVAILABLE` was already declared
  here since 2.13.0.

## [2.15.0] - 2026-09-28

Content list rows need title, kind, status and last-changed without a round trip
per row. Additive minor; a consumer pinned to 2.14.0 changes nothing but the
package version to move to 2.15.0.

### Added

- `ContentInventoryItem` (`GET .../content`) gains two optional members, exactly
  one of which is present on every item the server returns from this version on:
  `summary` (new schema `ContentInventoryItemSummary` -- `contentId`, `title`,
  `slug`, `status` (new closed `ContentItemStatus`:
  `DRAFT`/`PUBLISHED`/`UNLISTED`/`ARCHIVED`), `language`, `createdAt` required;
  `updatedAt`, `publishedAt` optional -- read from the header block the server
  now reads for each listed path, bounded, from the person's repository, nothing
  stored) or `unreadable` (new schema `ContentInventoryItemUnreadable`:
  `{reason}`, new closed `ContentItemUnreadableReason`:
  `HEADER_MISSING`/`HEADER_UNPARSABLE`/ `HEADER_INVALID`/`TOO_LARGE`). `kind`
  now comes from the header's own `kind` when `summary` is present, and from the
  content root as before when it is not. Member types reuse
  `content-frontmatter.schema.json`'s `$defs`, the way
  `ContentFrontmatter`/`ContentPublicationSummary` already do. This is
  prose-stated, not schema-enforced (a strict validator does not require either
  field, so a pre-2.15.0 item with neither stays valid).
- `GET .../content` gains a dedicated `limit` bound (new parameter
  `ContentLimit`): default 50 instead of the shared default of 25, maximum 100
  unchanged from 2.14.0 (a maximum cannot be lowered additively). The server may
  return fewer items than `limit` even when more are available.

## [2.14.0] - 2026-09-28

Write, preview and publish content (design
`scrap/20260928_write-preview-publish.md` section 3). Additive minor; a consumer
pinned to 2.13.0 changes nothing but the package version to move to 2.14.0.

### Added

- Content reads: `GET .../content` (bounded git-trees inventory of this
  publication's content at the linked repository's main branch head, `items`
  each an ARTICLE or PAGE path with its blob id and size, `setUp` matching
  `GET .../repository/setup`, and the required `publication` object --
  `defaultLanguage`, `theme`, and up to 200 `authors` (`id`, `displayName`) --
  read from `gala/repository.json`, `gala/appearance.json` and `gala/authors/`
  at the same main head and returned on every page, not only the first, carrying
  no personal data beyond what each author file itself publishes),
  `GET .../content/documents` (one document's parsed header block, unknown
  header fields preserved separately, and body), and `GET .../content/assets`
  (raw bytes of one image, `Content-Type` from a closed six-member list,
  `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`). All three
  accept an optional `revision`, enforced against the database as the main head,
  this publication's own `RepositoryChange`'s `proposedRevision` or
  `baseRevision`, or its own published revision -- never accepted on the
  caller's assertion.
- `GET .../repository-changes` and `GET .../repository-changes/{changeId}`: list
  and read proposed repository changes -- state, kind, changed paths,
  `baseRevision`/`proposedRevision`, who proposed the change and when, and the
  review and publish it led to -- modelled on the reviews list and read, so
  nobody types a commit id. `RepositoryChangeSummary` gains `baseRevision`
  (required for a `CONTENT`-kind change), `proposedRevision` (absent until the
  commit exists), and `broughtUpToDateFromChangeId`.
- `POST .../repository-changes/{changeId}:bring-up-to-date`: a file-level
  three-way merge from blob ids only -- the server never merges text and never
  writes conflict markers into a person's repository. Every path merging cleanly
  plans a new change and returns `201`; any path conflicting writes nothing and
  creates no change, returning `409 INVALID_SOURCE_STATE` with one `errors[]`
  entry per conflicting path (`code: CONTENT_CONFLICT`, `pointer` a JSON Pointer
  under `/documents/` or `/assets/`) and the live main head on
  `X-Gala-Current-Head`, so the App reads Before/Yours/Theirs through the
  document read, merges in the browser, and submits a new
  `content-changes:plan`.
- `POST .../repository:set-up` and `GET .../repository/setup`: add the user
  template repository's missing files to an already-linked repository as one
  commit on main, writing nothing when a user template file already exists with
  different content (`state: CONFLICT`, the conflicting paths named).
- `POST .../publishes/{publishId}:update-default-branch`: retry the fast-forward
  of the linked repository's default branch to a published revision after GitHub
  reported it protected or diverged. Never a forced update, never a delete,
  never any branch but the default.
- `content-changes:plan` extended, additively: the 2.13.0 single-document shape
  (`path`, `contentDigest`, `expectedHead`) stays accepted, and a new batch
  shape (`baseRevision` plus `documents[]`/`assets[]`, each entry `PUT` or
  `DELETE`, at most 20 of each, a document capped at 1 MiB text and an asset at
  5 MiB bytes, a change at 20 MiB overall) plans several writes and deletes in
  one change. New schemas `ContentChangeDocumentEntry` and
  `ContentChangeAssetEntry`; every path in the contract -- inventory items,
  document/asset reads, and both new entry schemas -- is checked against a
  closed safety pattern that makes `gala/`, `gala.lock.json`, `.github/`,
  dot-directories, absolute paths, `..` segments, backslashes and control
  characters unrepresentable, and every asset write's `contentType` comes from
  the same closed five-member list the asset read serves (`image/svg+xml` is
  deliberately not among them). A stale `expectedHead`/`baseRevision` is
  `409 INVALID_SOURCE_STATE`, now also carrying the live main branch head on the
  new `X-Gala-Current-Head` response header, so the App can merge without ever
  holding a commit id.
- `POST /v2/github/installations/{installationId}/repositories` gains the
  optional `startFrom` (`USER_TEMPLATE`, the default, or `EMPTY`):
  `USER_TEMPLATE` generates the new repository from the
  `rathnasgala2/user-template` GitHub template, which already carries the
  settings files, a content folder and the publish workflow.
- `POST .../publishes` gains the declared refusal `SOURCE_OUT_OF_DATE`: the same
  `409 INVALID_SOURCE_STATE` this operation already declared, with a second
  cause described in prose (the generator admits one example per problem code
  per operation, as 2.13.0 also found) -- `errors[].code SOURCE_OUT_OF_DATE`
  pointed at `/sourceRevision`, refusing a publish unless the linked
  repository's current default-branch head is an ancestor of the revision being
  published, so a publish can never drop content published after it was written.
- `DeploymentSummary` gains the optional `defaultBranchUpdate` (`state`
  `PENDING`/`UPDATED`/`BLOCKED_BY_PROTECTION`/`DIVERGED`/`FAILED`, optional
  `updatedAt`), reported on both the deployments list and the single deployment
  read: whether the worker that fast-forwards the default branch to a verified
  deployment's published revision has run, and how it ended.
  `BLOCKED_BY_PROTECTION` and `DIVERGED` both leave the site live and are
  retryable through `update-default-branch`.
- `catalog-sources/app-routes.json`: the Content route's `screenJob` no longer
  says the screen is unavailable, and gains the new content and
  repository-change operation ids; the Source route gains the two set-up
  operation ids; the Releases route gains the default-branch retry. The
  15-component App semantic catalog and its shared closed state vocabulary
  already cover every state this journey needs, so
  `catalog-sources/app-components.json` is unchanged.

## [2.13.0] - 2026-09-27

Create a new repository from the Source screen (design
`scrap/20260927_create-repository.md` section 3). Additive minor; a consumer
pinned to 2.12.0 changes nothing but the package version to move to 2.13.0.

### Added

- New operation `POST /v2/github/installations/{installationId}/repositories`
  (`postGithubInstallationsByInstallationIdRepositories`), modelled on the
  existing repository-binding create operation for headers (correlation id, CSRF
  token, idempotency key), session security, activation/state guards and problem
  mapping. Request: `name` (GitHub repository-name rules), `visibility`
  (`PRIVATE` | `PUBLIC`, default `PRIVATE`), optional single-line `description`
  (up to 350 characters). Response `201`: the same repository summary shape
  `GET .../installations/{installationId}/repositories` returns, plus
  `installationAccess` (`GRANTED` | `NOT_GRANTED`). The operation is
  session-authenticated like the two installation reads and carries no
  capability key. `403 AUTHORIZATION_DENIED` distinguishes GitHub's refusal
  reason (`CREATION_NOT_PERMITTED` | `PERMISSION_NOT_ACCEPTED`) through the same
  pointed `errors[].code`/`errors[].pointer` mechanism the contract already uses
  for other structured problem detail (pointer `/reason`), not a new envelope.
  Every other listed problem (`400 REQUEST_FIELD_UNKNOWN`/`VALIDATION_FAILED`,
  `401 REAUTH_REQUIRED`/`AUTHENTICATION_REQUIRED`, `404 RESOURCE_NOT_FOUND`,
  `409 COMMAND_REPLAY_CONFLICT`/`INVALID_SOURCE_STATE` (duplicate name, pointed
  at `/name`), `422 VALIDATION_FAILED`, `429 RATE_LIMITED`,
  `503 CAPABILITY_UNAVAILABLE`/`DEPENDENCY_UNAVAILABLE`) is declared and mapped.
  New schemas `GithubInstallationAccess`, `GithubRepositoryVisibility`,
  `PostGithubInstallationsByInstallationIdRepositoriesRequest`/`Response`.
  `catalog-sources/app-routes.json` adds the new operation id to the publication
  Source route's `apiOperationIds`; the App's per-screen states the Source
  screen's create-repository flow needs (loading, submitting, validation,
  conflicted, forbidden, rate-limited, capability-unavailable) are already
  members of the existing generic closed state vocabulary this catalog pins for
  every screen, so no new content keys or component states were needed.

### Fixed

- Declared `503 CAPABILITY_UNAVAILABLE` on `GET /v2/github/installations` and
  `GET /v2/github/installations/{installationId}/repositories` (both already
  depend on the configured GitHub App identity capability, matching
  `GET /v2/github/app`) and `401 REAUTH_REQUIRED` on the repository-binding
  create operation (`POST .../repository-bindings`), so a stale GitHub user
  token is reported the same way on the write as it already is on both reads.

## [2.12.0] - 2026-09-26

Code-discipline remediation pass (2026-09-25 review). Includes a JSON Schema
content change (SCH-C3: thirteen shared `$defs` divergences reconciled, some
tightening validation) and new generated output (`generated/browser/**`) -- see
Fixed.

### Fixed

- **SCH-H6/SCH-H7 (payload audit, part 1)**: moved the five DEC-097/098/099
  semantic validators that had no declared export and no consumer outside their
  own tests (`build-artifact-semantics.js`, `theme-composition-semantics.js`,
  `deployment-record-semantics.js`, `deployment-stage-semantics.js`,
  `managed-evidence-journal.js`) plus two build-time-only helpers
  (`public-runtime-origins.js`, `http-problem-contract.js`) from `src/` to
  `scripts/internal-semantics/`, so they are Node-only repository tooling by
  construction instead of shipped-but-unreachable product code.
  `openapi/source/**` and `openapi/generator/**` (build inputs the api/app never
  extract from the published tarball) are excluded from `files`. `fixtures/*`
  and `examples/*`, already resolved by the sibling `template` repo by walking
  the installed package, are now declared `exports` patterns instead of an
  undeclared convention. `npm pack --dry-run`: 38.6 MB / 1217 files (pre-SCH-C2)
  -> 36.3 MB / 959 files.
- **SCH-C3**: added `npm run schemas:shared-defs:check`, which fails the build
  if any `$defs` name shared by more than one of the twenty roots has diverged
  under that name. Reconciled the thirteen it found: nine unified to one
  canonical, real-upper-bound-carrying body (`positiveInt64`,
  `githubPositiveDecimal`, `destinationIdentity`, `githubRepositoryCoordinate`,
  `colorMode`, `semanticTokens`, `int64`, `nonNegativeInt64`,
  `navigationItem`/`navigationLeaf`), and two renamed to disambiguate a
  deliberate difference (`adapterIdentity` -> `authoredAdapterIdentity` for
  build-input's closed adapter enum; `renderPolicyIdentity`/
  `reproducibleBuildRecord` -> `manifestRenderPolicyIdentity`/
  `manifestReproducibleBuildRecord` for the manifest family and
  `recordRenderPolicyIdentity`/`recordReproducibleBuildRecord` for the
  deployment-* record family). Tightens validation in a few places
  (`positiveInt64`/`githubPositiveDecimal` now reject values that do not fit the
  integer width their name promises; `destinationIdentity.baseUrl` gets a
  2048-byte cap on every root instead of just three of four); no committed
  fixture or example was rejected by any of the tightened bounds.
- **SCH-C6**: triaged the adversarial fixture corpus's fourteen categories. Four
  (`path-traversal`, `reserved-extension-keys`, `unknown-schema-major`,
  `unsafe-urls`) are contract-checkable and now call
  `validateGalaFormat`/`validateRegisteredDocument` -- the same functions a real
  consumer calls -- instead of a parity-harness-only reimplementation. The other
  ten are documented as a consumer's responsibility (render-time sanitization,
  filesystem resolution, a real repository's file listing, YAML parser
  configuration) with the reason for each, in `scripts/validator-parity.mjs`'s
  `CONTRACT_LEVEL_ADVERSARIAL_CATEGORIES`/
  `CONSUMER_LEVEL_ADVERSARIAL_CATEGORIES` and in this README.
- **SCH-C2**: `.` and `./runtime-origins` no longer call `ajv.compile()` (and
  therefore never call `new Function()`) at import or at validation time. Both
  now bind precompiled Ajv standalone ESM validators
  (`generated/browser/validator-core.mjs`,
  `generated/browser/runtime-origins-validator-core.mjs`, generated by
  `codegen/generate-contracts.ts`'s new `generateBrowserValidatorCore`) with
  real Gala format and `x-gala-*` keyword semantics compiled directly into the
  generated functions' source -- not the weaker always-true placeholders
  `generated/typescript`'s structural core uses. A consumer no longer needs
  `'unsafe-eval'` in its Content-Security-Policy to load or use either export;
  the exported names (`validateGalaDocument`, `GALA_SCHEMA_IDS`,
  `validateRuntimeOriginsDocument`, `RUNTIME_ORIGINS_SCHEMA_ID`) are unchanged.
  `src/internal/schema-validator.js`'s runtime-compiled registry still exists,
  but only `scripts/validator-parity.mjs` (Node-only fixture and cross-language
  parity tooling) uses it now.
- **SCH-H1**: both Ajv registries (the runtime one in `validator-core.js` and
  the standalone ones in `generate-contracts.ts`) compile under `strict: true`,
  catching unknown keywords, unknown formats, and strict number/tuple mistakes
  that `strict: false` silently accepted. `strictTypes`/`strictRequired` are
  relaxed with a documented reason (the deployment-* roots' `allOf`/`if`/`then`
  composition declares `required`/`properties` across sibling branches, which
  strict mode cannot see across).
- **SCH-H2**: schema-identity parsing asserts the version component against an
  explicit `IMMUTABLE_SCHEMA_VERSION` constant instead of slicing a hardcoded
  six characters off every schema id.
- **SCH-H3**: the browser-safety gate's Node-builtin check is reachable again
  (it normalizes the `node:` prefix and tests bare specifiers, not just
  pre-filtered relative ones).
- **SCH-H4**: the browser-safety gate now fails on a reachable `eval()`,
  `Function()`/`new Function()`, or a dynamic `import()` with a non-literal
  specifier.
- **SCH-H10**: the unreachable `prepublishOnly` script (`ignore-scripts=true` in
  `.npmrc` disables it for every `npm publish`, CI's included) is removed; the
  CHANGELOG no longer calls it the release guard.
- **SCH-H11**: the audit gate is `--audit-level=high` instead of
  `--audit-level=critical`.
- **SCH-H12**: releases now fail before publish if `CHANGELOG.md` has no
  `## [<version>]` section for the version being published, and a `v<version>`
  git tag is created and pushed after a successful publish.
- **SCH-H13**: `x-gala-maximum` fails closed (returns `false`, not `true`) on a
  non-string/non-number value, a non-decimal string, or a value `BigInt()`
  rejects, instead of silently passing.
- **SCH-H14**: an unmapped diagnostic rule/keyword produces a stable
  `SCHEMA_RULE_UNMAPPED` diagnostic instead of throwing out of
  `validateGalaDocument`.
- **SCH-L2**: `measureEntryClosure`'s stale JSDoc (describing a bare-import walk
  it does not perform) is corrected.
- **SCH-L3**: import/export specifier extraction now runs against a
  comments-only-blanked source, so a specifier mentioned only in a comment is no
  longer walked as a real edge, and a real specifier is no longer blanked away
  by the identifier-and-string scan.
- **SCH-L5**: the `audit` CI job now runs the same toolchain-pin check every
  other job runs.

### Added

- `.github/workflows/release.yaml` runs the repository's full `verify` gate
  (build/codegen drift, format, lint, typecheck, architecture, duplication,
  workflow pins, Java parity supply chain, tests, validator parity, license
  inventory, SBOM, audit) as an explicit step before `npm publish` runs, so a
  broken or unverified package can never be published under the `@rathnasgala2`
  scope through CI. This repository sets `ignore-scripts=true` in `.npmrc`,
  which disables npm's `prepublishOnly` lifecycle hook for every `npm publish`
  including a manual one; the CI workflow's explicit `verify` step is the only
  gate that runs, so publishing must go through CI, not a local `npm publish`.
- `publish:dry-run` script (`npm publish --dry-run --access public`) so the
  exact packed file list and size can be inspected before the real publish.

### Removed

- **SCH-C4/SCH-H5**: `generated/java/**` (the Networknt `GalaSchemaRegistry` and
  ~250 generated record classes) and its generator
  (`codegen/generate-contracts.ts`'s `javaIdentifier`/`javaType`/
  `generateJavaRecordSource`/`generateJavaRecords`/`generateJavaRegistry`, the
  `JAVA_PACKAGE`/`JAVA_KEYWORDS` constants, and the schema inventory's
  `javaRootType` field). Confirmed no consumer: the `api` repository extracts
  only `openapi/openapi.yaml` and a handful of catalog/parity JSON files from
  this package's npm tarball and generates its own Spring DTOs from the OpenAPI
  bundle with the OpenAPI Generator Gradle plugin -- it never referenced
  `io.gala.schema.generated`. `parity/java/build.gradle.kts` compiled
  `generated/java`'s sources as an extra source set but never referenced any of
  its classes either (`ParityMain` loads schemas directly from `schemas/` and
  builds its own `SchemaRegistry`); that unused source set is also removed. The
  shipped registry additionally accepted a caller-supplied
  `SchemaRegistryConfig`, so a Java consumer that did use it with a default
  config would silently validate weaker than Ajv (no `formatAssertionsEnabled`,
  no `x-gala-*` keywords, `java.util.regex` anchoring instead of ECMAScript) --
  the exact failure mode this package exists to prevent. README.md now documents
  the required Networknt configuration (from `parity/java`'s own harness) for a
  Java consumer that wants Ajv-equivalent validation, not just generated types.
- The compatibility catalog (`compatibility/compatibility.json`,
  `compatibility/compatibility.schema.json`), its generator
  (`codegen/generate-contracts.ts`'s `compatibilityCatalog`/
  `CONTRACT_CONSUMERS`), and its checker (`scripts/check-compatibility.mjs`, the
  `compatibility:check` script, and the exported `evaluateCompatibility`/
  `checkCompatibilityCatalog` functions). Review found the catalog inert and
  misleading: every one of its 21 contracts/46 pairings was permanently pinned
  at producer/consumer `2.0.0` with `supportedProducerRange: ">=2.0.0 <2.1.0"`
  since its introduction, never updated as the package moved through
  2.1.0-2.11.0 (real consumers, `api`/`app` included, pin
  `@rathnasgala2/schemas` at 2.11.0, a version the catalog had no entry for);
  `checkCompatibilityCatalog` only checked that the catalog was internally
  self-consistent (digest, sort order, semver parse, and `evaluateCompatibility`
  run against the catalog's own pinned `2.0.0` values), never against the
  package's actual `package.json` version or a real consumer's actual pinned
  version. `evaluateCompatibility` was not part of the package's public JS
  surface (`scripts/` is not in `files`, and `src/index.js` never re-exported
  it) and a repository-wide search found no import of it, or read of
  `compatibility/compatibility.json`, from `api`, `app`, or `publish`. It had no
  consumer and validated nothing but itself, so it is removed rather than
  repaired, so nobody budgets it as protection it never provided. The removal is
  a dev-tooling and published-file-list change only; no schema, OpenAPI, or
  generated-output content changes.

### Fixed (continued -- second remediation pass)

- **SCH-C5a**: `check-backward-compatibility.mjs` now classifies `type`
  narrowing/widening, `format` added/changed/removed, `minimum`/`maximum`
  tightening/relaxing, and `oneOf`/`anyOf` branch removal/addition (by set, not
  position, so a branch removed from the middle of the list is still caught).
  `items` type changes are caught by the existing recursive walk. Documented
  each in `docs/COMPATIBILITY.md`.
- **SCH-H1 (completed)**: `strictTypes`/`strictRequired` are enabled for the
  fourteen roots outside a new, shrink-only `LEGACY_STRICT_TYPES_ALLOWLIST`; the
  six roots outside it (`appearance`, `event-envelope`,
  `public-generation-marker`, `public-runtime-origins`, `repository`,
  `template-composition`) now compile under full strict mode.
  `LEGACY_STRICT_TYPES_ALLOWLIST` may only shrink, enforced by a test.
  Separately, fragment-level lookups (`validateFragment`'s
  `getSchema(schemaId + JSON Pointer)`, and `validateArrayCardinality`) now
  always resolve against a third, always-relaxed `fragmentAjv` instance:
  compiling an arbitrary JSON-pointer fragment in isolation loses the ancestor
  `type` context it had inside its parent, so a fragment that compiles clean as
  part of its whole document can still throw under strict mode when
  fragment-compiled alone (found on `appearance`'s shared `colorMode` `$def`
  while verifying this change against the full fixture corpus).
- **SCH-M1**: README.md's date-time pattern note said nineteen roots keep
  enforcing the requirement; all twenty do.
- **SCH-M2**: `SECURITY.md` states the actual `2.x` support line, a
  5-business-day acknowledgement window, and the advisory channel, instead of
  saying no package had ever been released.
- **SCH-M3**: the orphaned second `## [Unreleased]` heading (holding ~285 lines
  covering 2.0.0 through 2.4.0 that were never renamed to a version) is split
  into six proper version sections using each entry's own stated version
  transition.
- **SCH-M4**: every version heading now has a `[x.y.z]: https://...`
  compare-link definition.
- **SCH-M5**: `generated/typescript`'s `validateGeneratedDocument` delegates
  directly to `.`'s exact precompiled validator instead of additionally running
  a second, weaker standalone structural core and ANDing the two (the weaker
  core could never turn a `true` into a `false`, so it added no assertion and
  doubled the work). `generated/typescript/validator-core.cjs` (2.87 MB) is
  deleted.
- **SCH-M6**: fixed as a consequence of SCH-M5 -- `structuralValid` is now
  always equal to `valid`, so `valid: false` can never come back with zero
  diagnostics.
- **SCH-M7**: the compiled cardinality validator is cached per distinct
  `{minItems, maxItems, uniqueItems}` shape instead of recompiling on every
  call.
- **SCH-M8**: documented the URN namespace rule (`urn:gala:metadata:` is for a
  root whose canonical home is as a record embedded in another root's envelope)
  and pinned the one exception (`build-provenance`) with a test.
- **SCH-M9**: pinned the closed integer-string format vocabulary (five
  overlapping formats under three naming conventions) with a test, so a sixth
  cannot appear by accident; consolidating the vocabulary itself is deferred (a
  `format` rename is a breaking compatibility event under SCH-C5a).
- **SCH-M10**: pinned the closed `x-gala-*` vocabulary on both the JSON Schema
  and OpenAPI sides; unifying the two naming conventions is deferred for the
  same reason as SCH-M9.
- **SCH-M12**: the compatibility gate now derives which roots to diff from
  `docs/catalogs/schema-inventory.json` instead of `readdir(schemas/)`, and
  cross-checks that listing against both `compatibility/baseline-schemas/` and
  `schemas/`, giving the inventory a real consumer.
- **SCH-M14**: `src/**/*.js` gets `globals.browser` in `eslint.config.js`
  (Node-only globals explicitly turned off), so a bare `Buffer`/`process` is a
  lint error, not only a build-time gate failure;
  `src/internal/frozen-envelope.js` keeps `globals.node` as the one documented
  exception.
- **SCH-M15**: `.dependency-cruiser.cjs` gains a rule forbidding a Node core
  import from the browser-reachable subtree, and a rule requiring every
  `src/internal/` module to be reachable from a declared JS export
  (`src/internal/schema-validator.js` is the one documented exception).
- **SCH-M16**: `nightly.yml` files or updates a tracking issue on failure
  instead of only writing a `::error::` annotation nobody is notified of.
- **SCH-M17**: documented that `diagnostics/parity-expectations.json` is genuine
  cross-language evidence only under `npm run parity:check` (which spawns the
  Java harness); under plain `npm test` it is a same-language regression
  snapshot.
- **SCH-M18**: added a direct structural comparison between
  `PortableProblemDocument` and `schemas/problem.schema.json`, rather than
  relying solely on the whole-bundle regeneration byte-check.
- **SCH-M19**: added a Dependabot `gradle` entry for `/parity/java`.
- **SCH-L1**: README.md's MVP operation count said 73 in one place and 75 in
  another; it is 75.
- **SCH-L6**: `check-declarations.mjs` resolves `tsc`, its project file's
  working directory, and `types/` from the script's own location instead of
  `process.cwd()`.
- **SCH-L7**: the workflow-pin `uses:` regex now also matches a flow-mapping
  step (`- {uses: a/b@sha}`), not only `uses:` at the start of a line.

Deferred: SCH-M11 (an App-repo route-registry test) and SCH-M13 (finishing
`publish`'s migration off its own local frozen-envelope codec, or dropping the
`./frozen-envelope` subpath) both require a change in a sibling repository and
are out of this package's scope.

## [2.11.0] - 2026-09-19

SCHEMA-2.11.0-INSTALLATION-EVENTS (backlog follow-up recorded at
`scrap/implementer-rules.md` line 129 / W1-06). One additive minor: a new
`github_installation` internal-event transition family so the api's worker-only
compare-and-set writer for `github_installation` (which today writes outside the
sealed aggregate gateway) can retire into that gateway, satisfying
`AGGREGATE_DML_USES_THE_SOLE_GATEWAY`. The api half — routing the writer through
the gateway and emitting the catalogued transitions — lands in a follow-up
packet; this schema change only admits the catalog family. Every 2.10.0 digest
is byte-identical and every 2.10.0-valid body is still valid.

### Added

- `catalog-sources/internal-event-actions.json`: `github_installation` family
  (`aggregateType: GithubInstallation`, `scope: GLOBAL_IDENTITY` — the table
  carries no `organization_id`/tenant scoping), producer
  `api.transition-outbox`, consumer `api.transition-audit-projector`. Three
  arrows, matching exactly the states and transitions the api's
  `github_installation` table (`state` CHECK `ACTIVE|SUSPENDED|DELETED`) and its
  `JdbcGithubInstallationObservationGateway`/
  `GithubInstallationReconciliationService` CAS writer actually produce:
  `ACTIVE -> SUSPENDED`, `SUSPENDED -> ACTIVE`, and
  `{ACTIVE, SUSPENDED} -> DELETED`. The writer's first-observation
  `INSERT ... ON CONFLICT DO NOTHING` (LOCAL-24) is row creation, not a
  catalogued transition, matching the convention already used by every other
  family (no family emits an event for its initial state).
- `docs/catalogs/internal-event-actions.json` regenerated: 19 families (was 18),
  77 admitted transition actions (was 74); digest, `families`, and `actions` all
  changed accordingly. No other family's rows changed.

### Changed

- `test/t08-internal-event-actions.test.js`: pinned counts moved from 18
  families/74 actions to 19 families/77 actions; `github_installation` added to
  `EXPECTED_TARGETS` and to the test's `GLOBAL_IDENTITY_FAMILIES` set.
- README.md catalog counts updated (18 → 19 families, 74 → 77 actions).

## [2.10.0] - 2026-09-18

SCHEMA-2.10.0-DESTINATION (LOCAL-63, plan
`scrap/20260918_c2-publication-destination-plan.md` §2, packet 1 of 5). One
additive minor: two new operations, a `postPublishes` state guard, five new
DEC-097 record digest vectors, the LOCAL-62 `capabilityDecision` phase
annotation deferred from 2.9.1, and the `build-provenance` root also deferred
from 2.9.1. Every 2.9.1 digest is byte-identical and every 2.9.1-valid body is
still valid.

### Added

- `GET`/`PUT /v2/organizations/{organizationId}/publications/{publicationId}/destination`
  (LOCAL-63): the publication's deployment destination as a versioned
  sub-resource. `state: UNSET|SET|LOCKED`; `version: 0` with `PUT If-Match: "0"`
  is the uniform create path.
  `GetOrganizationsByOrganizationIdPublicationsByPublicationIdDestinationResponse`
  and the `PUT` request/response carry a `providerBinding` discriminated union
  keyed on `adapterId` (modeled on
  `PortableDeploymentIntentDestinationIdentity`): `github-pages` (`owner`,
  `repository`, `repositoryId`, derived from the live repository binding),
  `do-spaces` (the complete DEC-097 provider binding: `region`, `servedBucket`,
  `stagingBucket`, `basePath`, `websiteOrigin`, `servedApiOrigin`,
  `stagingApiOrigin`, `targetDigest`, `mutationKeyDigest`,
  `regionCatalogDigest`, `websiteConfigurationDigest`,
  `controlPlaneBindingDigest`), and `local-directory` (absent). `GET` also
  returns `admittedRegions[]`, the accepted DigitalOcean Spaces region catalog,
  so no client hard-codes provider facts. `x-gala-capability-key`:
  `publication.view` (`GET`), `publication.settings.manage` (`PUT`). Declared
  problems include a pointed `409 INVALID_SOURCE_STATE` for a served/staging
  bucket already bound to another destination (`/providerBinding/servedBucket`
  or `/providerBinding/stagingBucket`) and `422 VALIDATION_FAILED` for pattern
  violations, `servedBucket == stagingBucket`, and a `providerBinding` present
  for `github-pages`/ `local-directory`. No `DELETE`: unsetting is a `PUT` of a
  different adapter while `UNSET`/`SET`; nothing changes once `LOCKED`.
- `postPublishes` gains the `PublicationDestination:SET|LOCKED`
  `x-gala-state-guards` entry, next to the existing `Publication:ACTIVE`,
  `RepositoryBinding:ACTIVE` and `Review:APPROVED` guards.
- Five new DEC-097 record digest vectors in `parity/digest-record-vectors.json`
  (sixteen total, up from eleven): `spaces-website-configuration-root` and
  `spaces-website-configuration-docs-base-path` (`spacesWebsiteConfiguration`,
  DEC-097 lines 7370-7391, `errorDocumentKey` `404.html` vs `docs/404.html`),
  `spaces-control-plane-binding` (`spacesControlPlaneBinding`, lines 7370-7396),
  `spaces-region-catalog` (`spacesRegionCatalog`, lines 7328-7335, eight
  ASCII-sorted DigitalOcean regions), and
  `destination-provider-binding-do-spaces-realistic`
  (`destinationProviderBinding`, lines 7292-7340), chained on the first three
  vectors' digests and using DEC-097's exact virtual-host origin spellings,
  unlike the 2.9.0 `destination-provider-binding-do-spaces` vector, which used
  path-style fixture origins. All five generated with the file's independent
  byte-level oracle and independently re-verified with a second, standalone
  oracle during review; `t05-parity-corpus.test.js`'s digest-domain parity test
  and record-stem count updated (11 to 16 stems, 192 total accepted/tampered
  cases).
- `schemas/build-provenance.schema.json`: the `buildProvenance` closed record
  (DEC-097 "Build provenance and verified workload binding", lines 2198-2228)
  published as its own root under the DEC-097 metadata namespace
  `urn:gala:metadata:build-provenance:2.0.0` -- the one root identity that is
  not `urn:gala:schema:<contract>:2.0.0`, because it is a metadata record
  embedded in a build envelope rather than an author-portable content contract.
  A pure addition: byte-identical in shape to, and published alongside (not
  instead of), the existing internal nesting at `artifact-manifest`'s
  `#/$defs/buildProvenance`, which stays the copy the frozen-envelope validator
  enforces at runtime. Registered in `src/internal/schema-validator.js`,
  `package.json` exports (`./schemas/build-provenance.schema.json`), the codegen
  contract list and consumers (`api`, `publish`), and the compatibility catalog
  (now 21 contracts/46 pairings; `compatibility/compatibility.schema.json`'s
  `contracts` array bound widened from a fixed 20 to 21 and its `contractId`
  pattern now accepts both the `urn:gala:schema:` and `urn:gala:metadata:`
  namespaces). Valid/invalid fixtures generated alongside the other nineteen
  roots' corpus.

### Changed

- `adapter-capability` `$defs.capabilityDecision` (LOCAL-62, deferred from
  2.9.1): every member now carries `x-gala-decision-phase`
  (`issuance`|`deploy`). `issuance` members are fixed at authorization time,
  before any deploy job runs, and are exactly what the intent's
  `capabilityDecisionDigest` commits to; `deploy` members are evidence only a
  deploy job can produce. `pagesActionsArtifactByteCount` and
  `pagesActionsArtifactDigest` are the only `deploy`-phase members (the Pages
  Actions artifact is built after authorization completes) and move out of the
  `github-pages` branch's `required` set, staying optional on the shared record
  shape. **Review correction**: the record's `description` originally claimed
  `decisionDigest` "is computed over the issuance-phase record only" with
  deploy-phase members "never part of that digest input" -- this was false: the
  reference `capabilityDecision` digest projector
  (`src/internal/digest-profiles.js`) excludes only `decisionDigest` itself, not
  deploy-phase members, and the pre-existing `capability-decision-github-pages`
  parity vector's own digest is computed over a record that includes both
  deploy-phase members. The description now states this accurately: a deploy job
  that later builds a record including deploy-phase evidence produces a
  _different_ `decisionDigest` for the same underlying facts than the
  issuance-time value, and must project its own record down to issuance-phase
  members before comparing (LOCAL-62 option (a)) -- this projection is not yet a
  schema- or code-enforced guarantee (LOCAL-62 (b), still open; tracked as a
  follow-up, not closed by the `x-gala-decision-phase` annotation alone). **This
  is a MINOR change, not a MAJOR one**, even though it relaxes a `required` set
  on a record root: this repository's compatibility policy (stated in the 2.6.0
  entry below) is that Semantic Versioning reserves PATCH for
  backward-compatible fixes and classifies _added, backward-compatible_
  functionality as MINOR. A `required`-set relaxation is exactly that kind of
  addition here -- every payload a 2.9.1 validator accepted is still accepted,
  and a payload a 2.9.1 validator rejected only for omitting one or both
  now-optional fields is newly accepted. Nothing a client may send or a server
  may return is narrowed. (A MAJOR bump is reserved for the reverse: adding a
  new required member, or removing/ narrowing an existing one, either of which
  would reject a previously accepted payload.)

### Fixed (independent review)

- `PUT .../destination`'s operation description now states explicitly that a
  `servedBucket == stagingBucket` request is refused `422 VALIDATION_FAILED`
  with pointer `/providerBinding/stagingBucket` (this inequality cannot be
  expressed as a JSON Schema pattern, so only the description documented it, and
  previously did not name the pointer).
- `README.md`'s compatibility-catalog summary corrected from the stale
  "20-contract, 44-pairing" figure (last true at 2.9.1) to "21-contract,
  46-pairing" to match the `build-provenance` root added in this release.
- See the `capabilityDecision` LOCAL-62 entry above for the digest-scope
  description correction.

### Consumer follow-ups

Pinned at schema 2.10.0 (packet order per the plan, LOCAL-39 serialization;
packets 3 and 4 may run in parallel after packet 2 merges):

- **api** (API-PUBLICATION-DESTINATION-1): release
  `0046-publication-destination` (`publication_destination` table, one row per
  publication for all three adapters, Pages coordinates derived from the live
  binding and never stored; `spaces_region_catalog` platform table);
  `PublicationDestinationService` (`GET`/`PUT`, versioned CAS, digest derivation
  and drift detection at issuance, lock write in the publish-acceptance
  transaction including scheduled publishes);
  `PublishService.requireDestination` precondition; `ReceiptExchangeService`'s
  Spaces branch of `deriveProviderBinding` plus
  `adapterId`/`baseUrl`/`rebuildRecord.basePath` equality checks against the
  record; capability catalog source gains `publication.settings.manage`
  `protectedActions` += `put…Destination`, `publication.view` `protectedActions`
  += `get…Destination`; `DigestRecordVectorsContractTest` extended over the five
  new vectors; integration tests for destination CRUD/lock/cross-tenant bucket
  uniqueness and Spaces issuance end to end.
- **app** (APP-DESTINATION-1): Settings screen gains a Destination `SectionCard`
  (adapter picker, per-adapter fields, lock-state read-only rendering,
  `If-Match`/Idempotency-Key save via new `organizations-client.ts` wrappers);
  Overview screen and `PublishCommandCard` gain a destination-aware row/branch;
  new copy keys under the `app.publication-destination.*` namespace (heading,
  chip states, per-adapter help text, validation, lock body/warning, pointed
  409/422 failure copy) follow the existing authored-message conventions in
  `catalog-sources/app-routes.json`'s screen copy, not a new catalog file;
  regenerate the client and catalogs against this tarball.
- **publish** (PUBLISH-S4-7): `verify-spaces-configuration.mjs` recomputes the
  DEC-097 `spacesWebsiteConfiguration`/`spacesControlPlaneBinding` records from
  the intent (not `capability.js`'s differently-shaped adapter-internal records
  of the same name) and requires equality with the capability decision's
  pre-authorized digests before the two live `GetBucketWebsite` calls;
  `test/fixtures/fake-gala-api.mjs` seeds a `destination` block and derives the
  ten-member Spaces binding the same way the api does, refusing disagreement
  with the same pointers.
- **infra** (INFRA-E2E-8): the local journey exercises `local-directory` and
  `github-pages` destinations (`PUT .../destination` before `postPublishes`,
  asserting the `409 INVALID_SOURCE_STATE` beforehand and `state: LOCKED` with
  the publish operation id after); Spaces coverage stays out of the journey
  (DEC-097 forbids an endpoint override, so a real Spaces intent can only target
  `*.digitaloceanspaces.com`) and is covered instead by publish's MinIO
  conformance suite, publish's fake-api path, and the api's own Spaces issuance
  integration test.

## [2.9.1] - 2026-09-18

SCHEMA-2.9.1 (patch). One new package export and its tests. No root schema,
digest-domain, golden-vector, `required`-set or catalog change; every 2.9.0
digest is byte-identical and every 2.9.0-valid body is still valid. The two
other items in the packet -- the LOCAL-62 phase-one `capabilityDecision`
annotation and a `build-provenance` root -- were found to be more than a patch
and are deferred to 2.10.0 (see the packet report), so nothing about
`$defs.capabilityDecision` or the 19-root inventory moves here.

### Added

- New public subpath export `@rathnasgala2/schemas/frozen-envelope`
  (`src/frozen-envelope.js`, declarations in `types/frozen-envelope.d.ts`)
  exposing `validateFrozenEnvelope`, the `gala-frozen-envelope-v2` byte-string
  validator that until now lived only in `src/internal/frozen-envelope.js`. A
  consumer such as `publish` imports it by the subpath instead of by a file path
  inside the package that no `exports` map admits. The export is the identical
  function (the ESM namespace is sealed; there is no copy), so the projection
  and every `FROZEN_ENVELOPE_*` rejection code are the ones the `.` export's
  build-artifact semantics apply.
- The entry point is Node-only (the validator compares and decodes byte strings
  through `Buffer`), so it is deliberately not added to the browser-safety
  gate's walked subpaths. `test/t12-frozen-envelope-export.test.js` pins its
  package-owned closure instead (seven files: the entry, the internal validator,
  `bytes.js`, `canonical-jcs.js`, `sha256.js`, `unicode17.js` and the Unicode 17
  table), pins the export-name set, asserts the surface is read-only, validates
  one minimal coherent envelope and three rejections, and -- new for this
  package -- runs `npm pack`, extracts the tarball under a scratch consumer's
  `node_modules`, resolves `@rathnasgala2/schemas/frozen-envelope` from there,
  and asserts the packed function returns the same projection and rejection
  codes as the in-repo one.
- `test/scaffold.test.js` pins the new `exports` entry; `.prettierignore` skips
  the emitted declaration like the other subpath declarations.

## [2.9.0] - 2026-09-18

SCHEMA-2.9.0-INTENT-REQUEST (LOCAL-60, design
`scrap/20260918_intent-request-derivation-design.md` section 3 packet 1, DEC-097
sections 5-8). The workload deployment-intent request carries only what the
workflow can honestly hold; the api derives the destination, policy and
capability-decision members from what it owns and refuses a present value that
disagrees (the LOCAL-57 pattern). One additive minor on the request side, one
closed vocabulary on the retained side, eleven cross-language golden vectors,
and three carry-overs from the API-CONSUME-2.8 / 2.8.1 reviews. The 80-domain
digest inventory and every existing golden vector are unchanged.

### Changed

- **`ReceiptExchangeDeploymentIntentRequest` no longer requires what the
  workflow has no honest source for.** Exact request/retained diff:
  - `destination` is now the request-side
    `ReceiptExchangeIntentRequestDestination` (was the retained
    `destinationIdentity`): `adapterId`, `adapterVersion`, `baseUrl` required
    (lock-derived adapter, publication canonical base -- both
    workflow-verifiable); `environment` and `targetDigest` **optional**,
    api-derived (`environment` is the adapter constant, `targetDigest` the
    digest of the api's retained provider binding under
    `GALA-DESTINATION-PROVIDER-BINDING-V2`); `providerBinding` is the new
    request-side `ReceiptExchangeIntentRequestProviderBinding`, admitted per
    adapter: `github-pages` names `owner`/`repository` (same spellings as the
    retained `destinationProviderCoordinates`, checked against the api's
    repository binding); `local-directory` supplies `rootIdentityDigest` and
    `mutationSurfaceDigest` (DEC-097 lines 7295-7297, the two evidence digests
    the api has no other source for); `do-spaces` may not carry a
    `providerBinding` on the request until C2 (the buckets and region are bound
    to the author destination, never proposed by a deploy job).
  - `rebuildRecord` is now the request-side
    `ReceiptExchangeIntentRequestRebuildRecord` (was the retained
    `reproducibleBuildRecord`): the same 21 members by the same definitions,
    with `policyReleaseId`, `buildPolicyDecisionDigest`,
    `packageReleaseCatalogDigest` and `destinationCapabilityDigest` **optional**
    and api-derived (accepted policy decisions, server-selected catalog, owning
    validated destination record -- DEC-097 lines 2355-2369). A test pins the
    request variant's every member byte-equal to the retained definition and its
    `required` equal to the retained list minus exactly those four.
  - `capabilityDecisionDigest` is **optional**, api-derived (server-owned
    decision, DEC-097 line 7289).
  - `ReceiptExchangeIntentRequestDestination.adapterId` is the closed enum
    `github-pages` | `do-spaces` | `local-directory` (review finding): the
    per-adapter `providerBinding`/`environment` branches key on it, and a bare
    `plainLabel` let an identity outside the vocabulary fall through every
    branch with any binding member mix. The retained
    `destinationIdentity.adapterId` stays a `plainLabel` (fixture adapters).
  - Unchanged: `provenanceDigest`/`sbomDigest` stay required (they digest
    records the workflow authors); every other member, the three
    adapter-conditional branches and the `pagesBuildVersion`/`spacesStagePrefix`
    rule are as in 2.8.x. Every member description states "the API derives ...
    and refuses a disagreement with `422 VALIDATION_FAILED`".
  - The retained `deployment-intent` root, its `reproducibleBuildRecord` (every
    member required) and `destinationIdentity` (five required members) are
    unchanged, apart from the `environment` vocabulary below.
  - Compatibility: every 2.8.x request body whose retained members carry the
    values the api derives is still valid (a test validates a complete 2.8.1
    body for each adapter, then the reduced 2.9.0 body). The one 2.8.x body that
    is no longer valid is a `do-spaces` request carrying
    `destination.providerBinding` -- deliberate per LOCAL-60 (Spaces is not
    authorizable until C2 supplies the destination record). The publish
    `fake-gala-api.mjs` and the infra journey fixtures, which send Pages or
    local-directory destinations with api-agreeing values, remain valid.
- **`destinationIdentity.environment` is one constant per adapter (LOCAL-60a).**
  Document 23 inherited the member as a free `plainLabel` and DEC-097 pins only
  the Pages binding's `environment: github-pages`; neither side could derive it.
  It is now the closed enum `github-pages` | `do-spaces` | `local-directory`,
  and an `adapterId` `if`/`then` branch pins it to the adapter's constant, in
  every root that carries `destinationIdentity`: `deployment-intent`,
  `deployment-receipt`, `deployment-observation` and `adapter-capability`. This
  narrows what the retained roots accept: a 2.8.x document with
  `environment: production` (or the generated `fixture-1`) is no longer valid.
  The fixture corpus, the canonical examples, the `fixtures/s4` destination
  family (now `local-directory`/`github-pages`/`do-spaces` per adapter, where
  they were `fixture-1..3`) and the receipt-exchange response example were
  regenerated/updated accordingly; a test walks every committed valid document
  and consumer fixture and asserts compliance. A fixture-only `adapterId` (not
  one of the three) may carry any member of the vocabulary. Consumers: the api
  renders the constant; publish binds to the intent's value as before.
- **Intent `subject` decision (item 3 of the packet).** DEC-097 lines 3258-3260
  and 6898-6900 say the intent `subject` is Gala's stable workload URN
  `urn:gala:workload:github:<repositoryId>:<runId>:<runAttempt>`, "not a copy of
  GitHub's rename-sensitive `sub` string", and the root types it `urn`. The api
  today renders the OIDC `repo:<owner>/<repo>:ref:<ref>` form and publish binds
  to it. Decision: **keep the root's URN; no ref-binding member is added.** The
  ref is already bound: `workloadBindingDigest` (required in the intent) commits
  the retained `verifiedWorkloadBinding`, whose closed members include `ref`,
  `repository`, `repositoryId`, `runId` and `runAttempt` (DEC-097 lines
  2451-2476), so an explicit ref member would be a second, rename- sensitive
  spelling of a fence the digest already carries. The root's `urn` pattern is
  unchanged and now pinned by a test that also shows the OIDC form does not
  match it. **Consumer follow-up (api + publish):** the api renders `subject` as
  the DEC-097 URN from the verified binding's immutable ids; publish binds to
  `subject` + `workloadBindingDigest`, not to the `sub` string. Neither is a
  schema change.

### Added

- `parity/digest-record-vectors.json` (shipped in `files`, exported as
  `@rathnasgala2/schemas/parity/digest-record-vectors.json`): eleven DEC-097
  record golden vectors, generated once with an independent byte-level oracle,
  for the four domains the api implements in API-INTENT-DERIVATION-1 --
  `destinationProviderBinding` (Pages, Spaces and local bindings, DEC-097
  7292-7322; the Pages/Spaces/local `targetDigest`), `destinationMutationKey`
  (the three fence-key materials, 3295-3317), `capabilityDecision` (one closed
  record per adapter, 8378-8419, embedding the matching binding's digest as
  `destination.targetDigest` and the adapter's `environment` constant) and
  `buildPolicyDecision` (`pass` with no findings and `pass-with-warnings` with
  one finding, 1909-1935). Each entry carries the complete record, the exact
  domain-separated JCS preimage and its SHA-256; records that carry their own
  `decisionDigest` name it as `selfMember`. All four profiles already existed in
  the 80-domain inventory (checked before adding; nothing duplicated), so
  `ACTIVE_DIGEST_DOMAIN_COUNT` stays **80**. Every vector is also a
  cross-language parity case (`digest:record:<vectorId>:valid|tampered`, 22
  cases, 182 digest cases in all) in `diagnostics/parity-expectations.json`,
  which the Java harness reproduces from the preimage bytes.
- `defineProfile` freezes the four function members of every profile (`project`,
  `preimage`, `digest`, `digestBytes`), not only the profile object, so a
  consumer cannot attach state to a shared projector.
- `test/t08-schema-290.test.js`: every change above asserted both ways, plus
  2.8.1 bodies still valid.

### Fixed (carry-overs)

- **`POST .../reviews` no longer requires `sourceRevision` when
  `repositoryChangeId` is present** (INFRA-E2E-7 finding, infra `0248a03`; the
  LOCAL-57 pattern). The api requires the revision to equal the named confirmed
  change's candidate commit, which no read exposes to the App, so the App's
  branch-head value was refused 409. The `if`/`then` that already makes the two
  digests server-derived now covers `sourceRevision` too: when
  `repositoryChangeId` is absent (the 2.7.1 workload shape) `sourceRevision`,
  `policyDigest` and `validationEvidenceDigest` are all required; when it is
  present, `sourceRevision` is optional and the api derives it, refusing a
  present disagreeing value with `422 VALIDATION_FAILED` naming
  `/sourceRevision`. Every 2.8.1 body is still valid. Consumer follow-up: the
  api derives it; the App stops sending it.
- The reviews list and single read
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdReviews`,
  `...ReviewsByReviewId`) carry `publication.view` as a `read-only` conditional
  capability key (LOCAL-45/50 pattern), so the HTTP catalog describes the
  admission the api makes; the conjunction pin in `t07` grows from four to six.
- `POST .../publishes`' `409 INVALID_SOURCE_STATE` example names `/scheduledFor`
  in `errors[]` (INFRA-E2E-6 finding: a scheduled publish refused with an empty
  `errors[]`).
- README counts: 73 MVP operations plus health (74 catalog rows), 22 App routes;
  the OpenAPI bundle, HTTP catalog and route catalog digests change.

## [2.8.1] - 2026-09-18

SCHEMA-2.8.1 (PUBLISH-S4-4b, plus two App-consumer corrections): one new package
export and two additive OpenAPI/catalog corrections. No root schema,
digest-domain or golden-vector change; every digest a 2.8.0 consumer computes is
byte-identical, and every 2.8.0-valid body is still valid.

### Fixed

- **The managed-deployment operation read no longer drops `kind`/`subject`.**
  `GET .../operations/{operationId}`'s response is a `oneOf` whose
  `ManagedDeploymentOperationResponse` arm restates the operation-detail members
  inline under `additionalProperties: false` and had not been given the optional
  `kind` and `subject` that SCHEMA-2.8.0 added to `OperationDetailResponse`. A
  2.8.0 api that answers a managed deployment operation with `kind`/`subject`
  was therefore rejected by a strict validator, and a generated parser silently
  dropped both members. The arm now carries `kind` (`OperationKind`) and
  `subject` (`OperationSubject`) by the same references as
  `OperationDetailResponse`, still optional and still closed; the cancel
  response was already an `OperationDetailResponse` reference and is unchanged.
  A `t08` test validates one detail body carrying `kind` + `subject` against
  `OperationDetailResponse`, `ManagedDeploymentOperationResponse`, the operation
  read's `oneOf` and the cancel response, and pins the two members as
  byte-identical between the arms.
- **`getDeploymentsByGenerationId` is bound to the Releases route.** The single
  deployment read SCHEMA-2.8.0 added
  (`getOrganizationsByOrganizationIdPublicationsByPublicationIdDeploymentsByGenerationId`)
  was on no `docs/catalogs/app-routes.json` route. It is now on
  `/organizations/{organizationId}/publications/{publicationId}/releases`, where
  the App mounts it via `?generation=`; the route's `capabilityKeys` are
  unchanged (`publication.view` was already present). The route catalog digest,
  the OpenAPI bundle digest and the HTTP catalog digest change accordingly. A
  `t09` test asserts the binding and that the only operations bound to no route
  are the four no App screen can call (`getInternalHealth`,
  `postCallbacksGithubApp`, `postWorkloadsDeploymentReceipts`,
  `postWorkloadsGithubReceiptExchanges`).

### Added

- New public subpath export `@rathnasgala2/schemas/digest-profiles`
  (`src/digest-profiles.js`, declarations in `types/digest-profiles.d.ts`)
  exposing the active DEC-097/098 digest profiles that until now lived only in
  the internal `src/internal/digest-profiles.js`: `ACTIVE_DIGEST_DOMAIN_COUNT`,
  `ACTIVE_DIGEST_DOMAINS`, `ACTIVE_DIGEST_PROFILES`, `digestDomainSeparatedJcs`
  and `domainSeparatedJcsPreimage`. A consumer such as `publish` now computes
  `callClassBindingDigest` / `requestTemplateCatalogDigest` through
  `ACTIVE_DIGEST_PROFILES.providerCallClassBinding.digest(rows)` (or the bare
  domain helper) instead of re-deriving the terminal-NUL domain and the JCS
  preimage by hand. The objects are the validator's own frozen inventory, so a
  consumer cannot mutate a domain or a projector, and the result is the one the
  contract checks.
- `test/t11-digest-profiles-export.test.js` pins the export-name set, pins the
  80-profile inventory and asserts every profile is reachable through the public
  subpath as the identical frozen object, that the surface is read-only, that a
  JCS profile's digest equals
  `digestDomainSeparatedJcs(domain, project(value))`, and that the entry point's
  closure is exactly the four browser-safe internal modules.
- `scripts/check-browser-safety.mjs` walks `./digest-profiles` alongside `.` and
  `./runtime-origins`; `test/scaffold.test.js` pins the new `exports` entry.

## [2.8.0] - 2026-09-17

SCHEMA-2.8.0 (LOCAL-51, LOCAL-52, LOCAL-54 through LOCAL-57): one additive
minor. Two new read operations, evidence and identity added to existing bodies,
one new closed `$defs` vocabulary, one new optional adapter block with its own
digest domain, three generator-shape fixes, and the App route catalog moved to
where the App actually mounts each command. Every body a 2.7.1 consumer can
produce is still accepted on every read this release touches, and every
2.7.1-valid request body is still a valid request.

### Added

- **The receipt-exchange intent request stops _requiring_ what a workflow may
  not be able to compute** (LOCAL-57, amending LOCAL-55 (1)).
  `pagesBuildVersion` and `spacesStagePrefix` become optional on
  `ReceiptExchangeDeploymentIntentRequest`. The API derives the same two values
  deterministically from identifiers it mints, so a workflow that cannot compute
  them omits them and one that can may send them; a sent value that does not
  equal the derived one is refused `422 VALIDATION_FAILED`, because that is a
  disagreement about what is being deployed rather than a formatting error. Each
  member is still confined to the adapter it belongs to by the request's
  adapter-conditional branches, and the retained deployment-intent document
  still carries both as required, server-derived members. Additive: every
  2.7.1-valid request body is still valid.
- **A destination can name its provider coordinates** (LOCAL-55 (2)).
  `destinationIdentity` gains an optional closed `providerBinding`:
  `{owner, repository}` for `github-pages`,
  `{region, servedBucket, stagingBucket}` for `do-spaces`, and forbidden
  entirely for `local-directory`, enforced by `adapterId`-conditional branches.
  A reader can now tell which repository or bucket a generation was served from
  without resolving `targetDigest` against a provider. Optional and additive: a
  document that omits it is byte-identical to its 2.7.x self, and `targetDigest`
  is unchanged either way.
- **`repository-changes:plan` names what it planned** (LOCAL-56 (1)). The `202`
  gains required `diffDigest` and `managedPathSetDigest`. Those are the two
  digests the confirm step is fenced on, so a client can show the reader exactly
  what they are about to confirm, and confirm the same thing it planned, rather
  than confirming an operation id and hoping.
- **`POST .../publishes` names the publish it accepted.** The `202` gains a
  required `publishId`. A publish is a resource in its own right --
  `.../publishes/{publishId}:cancel` addresses it -- and the acceptance
  previously named only the operation, so a client had to carry the publication
  and the publish it had just started in its own navigation state in order to be
  able to cancel it. Additive to the response: a generated client pinned to
  2.7.x ignores the member; a consumer that validates the `202` body against the
  closed 2.7.x schema re-pins.
- **`POST .../reviews` names the review it created**, and states the identity
  the API already guarantees: `reviewId` is byte-equal to `operationId` and to
  `commandId`, the same convention retire and `repository-changes:plan` follow
  (LOCAL-16). The id is carried anyway so a client reads it instead of knowing a
  convention.
- **An operation says what it acts on and what kind of work it is.**
  `OperationDetailResponse` and `OperationSummary` gain an optional closed
  `subject` (`{publicationId?, publishId?, reviewId?, generationId?}`, at least
  one member) and an optional closed `kind`. The `kind` vocabulary is exactly
  the organization-scoped operations that answer `202` and therefore create an
  operation row, spelled the way the API's own `operation_type` column is
  (`^[a-z][a-z0-9_]*$`): `deployment_reconcile`, `deployment_rollback`,
  `publication_import`, `publication_retirement`, `publish`,
  `repository_change_commit`, `repository_change_plan`, `review_request`. Both
  are optional, so a 2.7.1-era operation body still validates.
- **`DeploymentSummary` carries activation and public-verification evidence.**
  Two optional blocks: `activation {state, detectedAt?, method?}` and
  `verification {state, verifiedAt?, publicVerificationUrl?}`. Both enums are
  closed and map one-for-one onto DEC-097's deployment generation machine --
  `NOT_DETECTED`/`DETECTED`/`ABANDONED` against the activation edge, and
  `NOT_STARTED`/`IN_PROGRESS`/`VERIFIED`/`DEGRADED`/`RECONCILING`/
  `INCONCLUSIVE` against `CANDIDATE|STAGED`, `ACTIVE_VERIFYING`,
  `ACTIVE_VERIFIED`, `PROPAGATION_DEGRADED`, `UNKNOWN_RECONCILING` and section
  6's `verification-inconclusive` finalization. `method` is exactly DEC-097's
  two `activationBasis` sources. `publicVerificationUrl` is the public address
  the verification actually fetched, so a reader can see what Galascribe saw.
- **`GET .../deployments/{generationId}`** -- the single deployment read, with
  the same body the history list carries for that row. A reader who arrives on a
  link to one generation cannot page a keyset list to it.
- **`GET .../publications/{publicationId}/reviews`** -- a keyset list of this
  publication's reviews, newest first, optionally narrowed by `state`. Rows are
  `ReviewSummary`, which is now also exactly what the single review read returns
  (that response is `allOf: [ReviewSummary]`), so a list row and a read of that
  row can never disagree. Without this read a Reviews screen could only show
  reviews whose ids the reader already held, and the approved review a publish
  consumes could not be offered as a choice (LOCAL-51).
- **A review can be requested from a confirmed repository change.**
  `POST .../reviews` gains an optional `repositoryChangeId`, and
  `validationEvidenceDigest`/`policyDigest` become optional: when the change is
  named, the server already holds both inputs and derives both digests, because
  a browser client never constructs a digest it cannot compute from what it was
  given (LOCAL-36 G-01). A caller that does send them -- a workload holding the
  inputs itself -- must send both, and both are now documented as `sha256` over
  the RFC 8785 canonical JSON of their named input. Every 2.7.1-valid request
  body is still valid.
- **Per-operation assurance.** Two optional operation-level vendor extensions,
  `x-gala-assurance-class` (`SESSION` | `RECENT_AUTHENTICATION`) and
  `x-gala-action-grant` (`none` | `required`), projected onto every
  `openapi/http-catalog.json` row as `assuranceClass`/`actionGrant` (defaults
  `SESSION`/`none`). Assurance is per operation while a capability key can cover
  several: `publication.review` admits the read, the request and the decision,
  and only the decision is a step-up. Declared on the three review operations;
  `:decide` is `RECENT_AUTHENTICATION` with `required`.
- `test/t08-schema-280.test.js` -- one test per change above, each asserting
  both the new shape and that a 2.7.1-era body is still accepted.

### Changed

- **The activation fence is one definition, referenced (LOCAL-52).** All five
  carriers of `expectedGenerationId` -- `deployment-intent` (document and
  `destinationMutationAuthority`), `deployment-receipt`
  (`destinationMutationAuthority`) and `adapter-capability`
  (`localFilesystemControlRow`, `localFilesystemObservationEvidence`) -- now
  `$ref` a single `$defs/generationFence` in their own root instead of repeating
  the two-member `oneOf` inline. The admitted value set is unchanged; what
  changes is that the vocabulary can no longer drift between carriers, and that
  a rejected value is reported as **`EXPECTED_GENERATION_FENCE_INVALID`** -- the
  same finding code `@rathnasgala2/adapter-protocol` 2.1.0 raises -- rather than
  as a bare `SCHEMA_UNION_INVALID`/`SCHEMA_CONSTANT_INVALID`. The field stays
  optional on the wire: the kernel requires a fence only under the
  `expected-generation` and `provider-etag` concurrency classes, and the schema
  remains the permissive superset of the in-process protocol.
- **The observation side keeps its nullability, and says so.**
  `observedGenerationId` gains a `description` stating the asymmetry explicitly:
  an observation reports what is there, so "nothing served" is a truthful
  absence (and is modelled as `string | null` by the in-process adapter
  protocol), while an _expectation_ of nothing must be the explicit sentinel and
  can never be an omission. (`currentGenerationId` is named by LOCAL-52 but is
  carried by no contract in this repository; there was nothing to annotate.)
- **`:decide` takes `If-Match`.** It declares `review-version` concurrency and
  maps `STALE_AGGREGATE_VERSION`, but took no precondition header, so there was
  no way for a caller to state the version it decided against.
- **The review read stops claiming a stale-version refusal.**
  `GET .../reviews/{reviewId}` declared `STALE_AGGREGATE_VERSION` and a `412`
  response. It is a safe query with no precondition header; nothing could ever
  raise it. Both are gone.
- **The App route catalog says where each command actually is** (LOCAL-51).
  `postPublishes` and `postPublishesByPublishIdCancel` move off the Reviews
  route onto Source and the publication Overview, which are where the App mounts
  `PublishCommandCard`; the catalog admits an operation on more than one route,
  as several already are. Reviews gains the new list read. The Reviews and
  Releases summaries stop saying their job is not available yet: Reviews is "ask
  for a review of a confirmed change, see every review this publication has, and
  approve or reject the one in front of you", Releases is the generation history
  with reconcile and rollback. The Overview route becomes a mutating route,
  because it mounts the publish card.

- **Creating an organization declares the conflict it can answer** (LOCAL-54).
  `POST /v2/organizations` now maps `INVALID_SOURCE_STATE` on its existing
  `409`, with an example whose `errors[0]` is
  `{code: INVALID_SOURCE_STATE, pointer: /slug}`, and a state guard naming the
  slug's global uniqueness. A duplicate slug was already refused; the contract
  simply did not say so, while `POST .../publications` -- the same shape of
  create -- did. Additive: a new reachable problem on an existing status.

### Changed (generator-shape fixes reported by the API's 2.7.1 consumer)

These three change how OpenAPI Generator 7.25 (Spring and TypeScript-Fetch)
renders the receipt-exchange contract. None changes which documents are
accepted.

- **The activation fence is one string schema, not a union of two.**
  `$defs/generationFence` is now
  `{type: "string", pattern: "^(?:gala:expect-nothing-served|<the stableId pattern>)$"}`
  rather than `oneOf: [stableId, const sentinel]`. Two string members give the
  generator nothing to distinguish, so it emits an empty marker interface a
  caller cannot put a value in. The admitted value set is byte-for-byte the same
  -- a test compiles the definition and pins the pattern against the contract's
  own `stableId` so the two cannot drift -- and it is still defined exactly once
  and referenced at all five carriers.
- **`verificationSubmission` has two named arms.**
  `ReceiptExchangeDeploymentIntentRequest.verificationSubmission` was a
  two-member `oneOf` of anonymous objects keyed on a `state` constant with no
  discriminator. The arms are now the components `VerificationSubmissionFit` and
  `VerificationSubmissionUnfit`, referenced by bare `$ref`, under
  `discriminator: {propertyName: state, mapping: {fit, unfit}}`.
- **The receipt-exchange response union is three flat members.** It was two
  members discriminated on `purpose`, whose `deployment-receipt` value mapped to
  an intermediate `ReceiptExchangeDeploymentReceiptResponse` carrying a second,
  nested `state` discriminator -- which the generator renders as an interface a
  reader cannot resolve past. The intermediate schema is gone. The union is now
  `ReceiptExchangeDeploymentIntentResponse`,
  `ReceiptExchangeCapabilityIssuedResponse` and
  `ReceiptExchangeSubmissionRecordedResponse`, discriminated on a new
  **optional** `kind` constant (`deployment-intent`,
  `deployment-receipt-capability-issued`,
  `deployment-receipt-submission-recorded`). `purpose` is untouched on the wire.

  `kind` is optional on purpose, and that is a deliberate deviation: OpenAPI
  requires a discriminator property to be required, but a required
  server-produced constant would reject every 2.7.x-era body against this union.
  The three arms stay mutually exclusive on `purpose` and `state` without it,
  and a test proves a `kind`-less 2.7.x body still selects exactly one arm. A
  generated client that resolves this union through `kind` alone must tolerate
  its absence from an older server.

### Deliberately not changed

- **`REQUEST_CHANGES` is not a review decision.** The review state machine is
  `REQUESTED -> APPROVED | REJECTED | INVALIDATED`; there is no non-terminal
  "changes requested" state, and adding one is a state-machine change no
  decision record admits. `REJECT` is therefore terminal: a rejected review is
  finished, and a new review is requested from the next confirmed change. A test
  pins the enum, the decision vocabulary and the transition guard so this stays
  a deliberate choice rather than an oversight.
- **No `format: date-time` member in the OpenAPI bundle carries a `pattern` any
  more** (LOCAL-56 (2)). OpenAPI Generator 7.25 emits a Jakarta `@Pattern` on
  the generated `OffsetDateTime` getter, and Hibernate Validator has no
  `@Pattern` validator for `OffsetDateTime`; the constraint cannot be resolved,
  so every request carrying such a member fails with a **500 before any handler
  runs** -- observed on `POST .../publishes` with `scheduledFor`. The bundler
  now drops the pattern from every `format: date-time` node and states the
  requirement in that member's `description` instead: "the UTC millisecond
  subset of RFC 3339, exactly `YYYY-MM-DDThh:mm:ss.sssZ`".

  This is a real, deliberate loosening of what the _OpenAPI contract_
  mechanically rejects: a generated client or server binding to the bundle alone
  will now accept a second-precision or offset instant. It is not a loosening of
  the contract's truth. The nineteen JSON Schema roots are untouched --
  `$defs/rfc3339` still carries `format` **and** the pattern -- so
  `validateGalaDocument` and every document validator still refuse a
  non-canonical instant, and the API must keep emitting and requiring the
  canonical subset. A test walks the whole bundle and fails on any `date-time`
  node that carries a pattern or whose description does not state the subset.

- **The publisher package was already pinned.** LOCAL-55 (3) asks for
  `publisher.package` / `publisherPackages[0]` to be
  `const "@rathnasgala2/publish-action"`. It already is, in `deployment-intent`,
  `deployment-receipt`, `artifact-manifest`, `build-input` and `lock`. A test
  now pins all five so it stays that way. The OpenAPI bundle additionally
  carries `x-gala-const: "@rathnasgala2/publish-action"` on
  `PortableDeploymentIntentPackageIdentity.package`, so the contract states what
  the API enforces. It is metadata, not a second validation rule: that portable
  definition also describes the kernel, protocol and adapter packages, so a
  `const` there would be wrong for every slot but the publisher's.
- **`requestTemplateCatalogDigest`'s input is unchanged.** LOCAL-52 (2) asks
  that `callClassBinding` participate in it. `adapter-capability` now admits an
  optional `callClassBinding` block -- one row per `(stage, callClass)` with
  `pagesDeploymentIdSource` and `recoveryOnly`, exactly the side table
  `v2/publish`'s `CALL_CLASS_ID_BINDING` keeps in
  `packages/adapter-github-pages/src/request-catalog.js` because
  `providerRequestTemplate` is closed -- but it is bound by its **own**
  `callClassBindingDigest` under a **new** domain
  `GALA-PROVIDER-CALL-CLASS-BINDING-V2\0`, not folded into the template catalog
  digest. Justification: `GALA-PROVIDER-REQUEST-TEMPLATES-V2\0` is one of the
  exact set of terminal-NUL domains DEC-097 section 8 closes, every member is
  `-V2`, and `src/internal/digest-profiles.js` asserts the exact count.
  Re-versioning it to `-V3` is not this repository's to do, and it would
  invalidate every `requestTemplateCatalogDigest` already computed -- the
  opposite of "2.7.x digests stay valid". A new, additive domain leaves the
  template preimage byte-identical (domain count 79 -> 80). The two members are
  optional and travel together (`dependentRequired` both ways), so an
  adapter-capability document that omits them projects byte-identically to 2.7.x
  and its `capabilityDigest` is unchanged.

### Consumer follow-up

- `v2/api`: emit `publishId` on the publish `202` and `reviewId` on the review
  `202`; populate `subject`/`kind` on both operation reads; fill
  `activation`/`verification` on `DeploymentSummary`; serve `GET .../reviews`
  and `GET .../deployments/{generationId}`; accept `repositoryChangeId` on
  `POST .../reviews` and derive the two digests from it; honour `If-Match` on
  `:decide`; consume `assuranceClass`/`actionGrant` from the HTTP catalog when
  generating its action-grant catalog rows (the catalog is keyed by operation,
  this contract is now too).
- `v2/app`: list reviews from the new read instead of asking for a typed review
  id; take `publishId` from the `202` instead of carrying the publication in
  navigation state; the publish card's placement on Source and Overview is now
  what the route catalog says.
- `v2/api`: emit `diffDigest`/`managedPathSetDigest` on the plan `202`, and keep
  validating instants against the canonical subset in the application layer now
  that the generated `OffsetDateTime` binding no longer carries the pattern.
  Regenerate the Spring models -- the fence is a plain `String`, the
  verification submission has two bound subtypes, and the receipt-exchange
  response has three flat subtypes keyed on `kind`; emit `kind` on every
  receipt-exchange response.
- `v2/publish`: `pagesBuildVersion` and `spacesStagePrefix` are optional on the
  intent request now -- omit them where the workflow cannot compute them rather
  than guessing, and expect a `422` on a value that disagrees with the API's own
  derivation. Populate `destination.providerBinding` where the adapter knows its
  coordinates. Move `CALL_CLASS_ID_BINDING` into the declared `callClassBinding`
  block and compute `callClassBindingDigest` under
  `GALA-PROVIDER-CALL-CLASS-BINDING-V2\0`; the existing
  `requestTemplateCatalogDigest` computation does not change.

## [2.7.1] - 2026-09-17

SCHEMA-2.7.1 (LOCAL-50): additive metadata patch, no wire change.

### Added

- New optional operation-level vendor extension
  `x-gala-conditional-capability-keys`: an array of `{capabilityKey, condition}`
  pairs naming an alternate capability key that also admits the operation,
  alongside its primary `x-gala-capability-key`, under one closed `condition`
  from `field:desiredState` or `read-only`. It is additive to, and distinct
  from, the existing required `x-gala-conditional-capabilities` extension
  (free-text `when`); both project into the same generated
  `conditionalCapabilityKeys` array on the operation's
  `openapi/http-catalog.json` row.
- Applied the new extension to two operations so the contract describes
  admissions the API already makes (LOCAL-44, LOCAL-45):
  - `getOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryBindingsCurrent`
    gains `publication.view` (`read-only`) -- the read is admitted by the view
    capability; bind and revoke stay gated by `publication.integrations.manage`.
  - `patchOrganizationsByOrganizationId` gains `organization.lifecycle.manage`
    (`field:desiredState`) -- `organization.settings.manage` stays the primary
    key governing `name`/`slug`.
- `scripts/generate-openapi.mjs` exports `CONDITIONAL_CAPABILITY_KEY_CONDITIONS`
  (the closed condition vocabulary) and `CAPABILITY_KEY_PATTERN` (the mechanical
  capability-key shape) so tests and future consumers can validate against the
  same closed set without re-deriving it.
- A dedicated test asserts every `x-gala-conditional-capability-keys` entry uses
  a condition from the closed vocabulary and names a capability key that is
  mechanically well-formed and either already bound as a primary capability key
  somewhere in the catalog, or is the one reviewed forward reference
  (`organization.lifecycle.manage`, pending the companion `v2/api` catalog
  change).

### Consumer follow-up

- `v2/api`'s HTTP-catalog projection script must tolerate and consume the new
  `conditionalCapabilityKeys` contributions (it already reads the field; no
  change is required unless it assumed the field's contents came only from the
  legacy free-text extension).

## [2.7.0] - 2026-09-17

SCHEMA-2.7.0 (LOCAL-49): three contract changes plus one copy fix. **One of them
changes the wire** -- read the Changed section before pinning this release.

### Changed

- **WIRE CHANGE.**
  `POST /v2/organizations/{organizationId}/publications/{publicationId}/repository-bindings`
  now answers `201 Created` with the created repository binding and a `Location`
  header. It previously answered `202 Accepted` with
  `{commandId, operationId, phase, resourceVersion, statusUrl}`. That was a lie
  in the contract: binding is a synchronous write, no operation row is ever
  created for it, and the `statusUrl` it advertised pointed at an operation that
  does not exist -- a client that followed it got a 404. The `201` body is
  exactly the shape `GET .../repository-bindings/current` returns
  (`repositoryBindingId`, `version`, `state`, `repositoryId`, `installationId`,
  `defaultBranch` required; `observedHead`, `repositoryFullName` optional), so a
  client can render the result of the bind without a second read.
  `x-gala-success-category` moves from `async` to `create`. Admitted inside a
  minor under the LOCAL-37 rationale: `v2/api` and the App are the only
  consumers of this operation and both move in the same wave. **A consumer
  pinned to 2.6.x must update its response binding before pinning 2.7.0**; there
  is no compatibility window in which both statuses are served.
- Both `POST /v2/workloads/github/receipt-exchanges` `purpose` unions (request
  and `200` response) now carry an explicit `discriminator` with a `mapping`,
  and every union member is a named component referenced by `$ref`
  (`ReceiptExchangeDeploymentIntentRequest`,
  `ReceiptExchangeDeploymentReceiptRequest`,
  `ReceiptExchangeDeploymentIntentResponse`,
  `ReceiptExchangeDeploymentReceiptResponse`,
  `ReceiptExchangeCapabilityIssuedResponse`,
  `ReceiptExchangeSubmissionRecordedResponse`). **No wire change**: `purpose`
  was already present, required, and pinned to a constant in every member; this
  release only names the members and states the value-to-schema binding that was
  previously implicit. Without it OpenAPI Generator 7.25 emits `@JsonSubTypes`
  keyed by generated class names rather than by the wire value, which is why
  `v2/api`'s routes hand-map these bodies today (API-RECEIPTS-1 follow-up 1).

  The response union has three states but only two `purpose` values --
  `deployment-receipt` covers both `capability-issued` and `submission-recorded`
  -- and a discriminator mapping key must name exactly one schema. The two
  same-purpose states are therefore grouped under
  `ReceiptExchangeDeploymentReceiptResponse`, which carries its own nested
  `state` discriminator and mapping. The set of accepted documents is unchanged;
  the outer `oneOf` is now two members instead of three.

- The adapter protocol's activation fence gains an explicit "expect nothing
  served" sentinel (LOCAL-47). `expectedGenerationId` is no longer `stableId`
  alone but `oneOf: [stableId, const "gala:expect-nothing-served"]`, at all five
  places it is carried: `deployment-intent` (document and
  `destinationMutationAuthority`), `deployment-receipt`
  (`destinationMutationAuthority`), and `adapter-capability`
  (`localFilesystemControlRow`, `localFilesystemObservationEvidence`). `null`
  was never valid and still is not; the point is that "this is a first publish,
  refuse if anything is already served" is now a value in the fence vocabulary
  rather than the absence of one, so it can never be confused with "no
  expectation, do not fence me". The sentinel's bytes cannot collide with a
  generation identity, which is always a lowercase UUIDv7. **Additive and
  wire-compatible**: every document valid under 2.6.x is still valid.

  The exact constant is coordinated with `v2/publish` PUBLISH-S4-2, which
  implements it as `EXPECT_NOTHING_SERVED` in `@rathnasgala2/adapter-protocol`
  behind a protocol bump to `2.1.0`, where the in-process `activate` input is
  mandatory and `null`/`undefined` are refused outright. This repository keeps
  `expectedGenerationId` optional on the wire, because the kernel only requires
  a fence under the `expected-generation` and `provider-etag` concurrency
  classes; what it closes is the _value_ vocabulary.

### Fixed

- `/account/security`'s `screenJob` summary now says the screen shows when each
  passkey was added and last used. `AuthenticatorSummary.createdAt` and
  `lastUsedAt` shipped in 2.6.0 and `v2/api`'s `SelfAuthenticatorController`
  serves them, so the previous summary understated the screen. The remaining
  "Viewing your session history and recovery codes is not available yet" is
  still true: `getSelfSessions` and `postSelfRecoveryCodeSets` are contract
  surface with no controller behind them. The Members and Source summaries were
  re-checked against `v2/api` at 2.6.0 (membership-invitations list, the
  `publicationId` membership filter) and are already truthful as reworded in
  2.6.1; no change was needed. Regenerated `docs/catalogs/app-components.json`
  (one `defaultMessage` changed).

### Added

- `test/t03-activation-fence.test.js` -- proves all five fence sites are the
  same closed two-member union and that the compiled validator accepts a
  generation identity and the sentinel while refusing `null`, `''`, `none`,
  `__none__`, a trailing-space variant and a non-string.
- `t07-openapi.test.js` gains a discriminator-binding test: both workload unions
  declare `propertyName: purpose` with a `mapping` that covers exactly the union
  members; every member is a bare `$ref` (the precondition for a named generated
  subtype); every mapped schema pins `purpose` to the mapping key it is reached
  by, directly or in every nested arm; and a conforming example binds -- the
  schema the mapping names accepts the document, and the union as a whole
  selects exactly one member.

  Note on scope: this repository does not run OpenAPI Generator (it serializes
  the reviewed 7.25.0 option sets in `openapi/generator/` and generates its own
  TypeScript/Java from the 19 JSON Schema roots), so the test asserts the
  binding _contract_ the generator consumes, executed against the real bundle,
  rather than compiling emitted Java. Running the emitted Spring models is
  `v2/api`'s gate when it re-pins.

## [2.6.1] - 2026-09-17

SCHEMA-2.6.1: copy-only patch, no shape change. The App reviewer reported that
several `catalog-sources/app-routes.json` `screenJob` summaries promised
features the API does not implement yet -- Publication Settings claimed
module/appearance/membership editing and transfer when only name/slug/metadata
edits and owner retirement exist; Home (signed out) claimed plan comparison and
a choice of sign-in methods when the page is one GitHub button; the Publications
screen claimed import and restore when only create exists. Every one of the 22
MVP routes was re-audited against what `v2/api`'s controllers actually implement
today (not just what the OpenAPI contract admits), and every summary that named
a capability the API does not yet expose was reworded to state what the screen
does today, with "is not available yet" for a feature that is designed but
unimplemented rather than listing it as though it were live. This also caught
screens where the whole job is unimplemented (Content, Reviews, Releases,
Export, Closure -- no controller exists for any of them yet) and narrower gaps
inside otherwise-live screens (Security has no session-list or recovery-code
read/write path; Connections has no identity-link read/write path; account
recovery has no recovery-code verification path). Regenerated
`docs/catalogs/app-components.json` (only `<screenId>.ready.summary`
`defaultMessage` values changed; content-key count, route count, route shape and
`authoredMessageCount` are unaffected). `docs/catalogs/app-routes.json` is
unchanged.

Also rewrote the `CAPABILITY_UNAVAILABLE` route-state's default recovery message
in `scripts/generate-app-catalogs.mjs`'s `ROUTE_STATES` ledger: "Review the
available alternative; do not retry automatically." was engineer voice
describing internal retry semantics, not a reader-facing instruction. It is now
"This isn't available yet. Check back later, or contact support if you need it
now." -- plain voice with a concrete next step, consistent with every other
state's authored recovery copy since SCHEMA-STATE-COPY (2.4.2).

Checked whether to add a capability key `organization.lifecycle.manage`
(LOCAL-44): this repository's OpenAPI source annotates every operation with
`x-gala-capability-key`, but the schema validates that field only as
`string | null` (`scripts/generate-openapi.mjs`) -- there is no closed
capability-key vocabulary here for the API to validate against. The 23-row
closed catalog that does constrain capability/operation/resource combinations
(`action-grant-catalog.source.json`, `GeneratedActionGrantCatalog`) is owned and
reviewed in `v2/api`, not here. Adding a capability key is therefore an
`api`-repository change, not a `schema`-repository one; nothing was added in
this release.

### Fixed

- Reworded thirteen `app-routes.json` `screenJob` summaries (`/`,
  `/organizations/{organizationId}`,
  `/organizations/{organizationId}/publications`,
  `/organizations/{organizationId}/publications/{publicationId}`,
  `/organizations/{organizationId}/publications/{publicationId}/content`,
  `/organizations/{organizationId}/publications/{publicationId}/reviews`,
  `/organizations/{organizationId}/publications/{publicationId}/releases`,
  `/organizations/{organizationId}/publications/{publicationId}/settings`,
  `/account/security`, `/account/connections`, `/account/recover`, and
  `/account/export`, `/account/closure`) to stop naming modules, appearance,
  membership editing, publication transfer, import, restore, scheduling,
  rollback, review workflows, session history, recovery codes, or account
  linking as available today, since the API implements none of them yet.
- Reworded the `CAPABILITY_UNAVAILABLE` route-state's default recovery message
  from engineer voice to user voice with a concrete next step.

## [2.6.0] - 2026-09-17

Wave-2 contract corrections, collected as LOCAL-40 directs. LOCAL-40 named the
collection "2.5.1", when its first entries were two missing problem
declarations. The collection grew past what a patch can honestly carry, so this
ships as a minor: it adds an operation, a package export subpath
(`./runtime-origins`), two optional response fields, an optional query
parameter, and three declared problem responses, and it widens two response
shapes so that payloads a 2.5.0 validator rejects are now admitted. Semantic
Versioning reserves PATCH for backward-compatible fixes; every one of those is
added, backward-compatible functionality, which is MINOR. Consumers that need
only the corrections may still treat the upgrade as a drop-in: nothing this
release changes narrows what a client may send or what a server may return.

### Added

- `401 REAUTH_REQUIRED` is declared on `GET /v2/github/installations` and
  `GET /v2/github/installations/{installationId}/repositories`. The API has
  answered it since API-IDENTITY-1 — a stored GitHub user access token can be
  stale or revoked while the Gala session is perfectly valid — but the contract
  only declared `AUTHENTICATION_REQUIRED`, so a client generated from it had no
  reason to distinguish "sign in again" from "reconnect GitHub" (LOCAL-40).
- `503 CAPABILITY_UNAVAILABLE` is declared on `GET /v2/github/app`. A deployment
  that has not been told which GitHub App it fronts answers 503 rather than
  inventing a slug, so the operation's `x-gala-activation-guards` moves from
  `NONE` to "Configured GitHub App identity for this deployment" and the install
  link becomes an optionally available affordance rather than a promise
  (LOCAL-36 G-05, API-CONTRACT-2.5.0 follow-up (2)).
- `AuthenticatorSummary` gains optional, nullable `createdAt` and `lastUsedAt`,
  both carrying the canonical Gala RFC 3339 millisecond pattern. The account
  Security screen showed a passkey table with no dates because the contract
  carried only id/version/state/kind/label. Rows that predate the columns carry
  no instant, so both fields are nullable as well as optional and a client shows
  nothing rather than guessing (API-CONTRACT-2.5.0 identity-stream follow-up).
- `GET /v2/organizations/{organizationId}/memberships` gains an optional
  `publicationId` query filter. `organization.members.view` granted to
  `publication_admin` has been catalog truth and inert since API-CONTRACT-2.5.0,
  because the only membership read was organization-wide. With the filter that
  grant becomes meaningful, and the operation documents the rule that makes it
  safe: an unfiltered call from a publication-scoped caller is refused with
  `AUTHORIZATION_DENIED`, never quietly widened to the whole member list
  (LOCAL-41 (2)).
- `GET /v2/organizations/{organizationId}/membership-invitations` (keyset), the
  list behind the Members screen's pending-invitation section, taking the MVP
  surface from 70 operations to 71. The single-invitation read needs an id the
  screen does not have, so before this a client could only show the invitation a
  person happened to create in the current session. The optional `state` query
  filter defaults to `PENDING`, because outstanding invitations are what the
  screen exists to show. Items use the new `MembershipInvitationSummary`, which
  carries exactly the single-invitation read's fields — `invitationId`,
  `version`, `state`, `roleId`, `expiresAt` — so a row and a detail view can
  never disagree, and, like that read, it omits `recipient` because acceptance
  is possession-based and the label an inviter typed is never a verified
  identity (LOCAL-34 G6). Capability `organization.members.view` (LOCAL-34 G3).
  The App route catalog's Members route gains the operation.
- New package export `@rathnasgala2/schemas/runtime-origins`: a narrow browser
  entry point carrying the `urn:gala:schema:public-runtime-origins:2.0.0`
  validator, that one schema, and that one contract's 92-rule slice of the
  diagnostic map. The `.` export binds all 19 contracts, which transitively pins
  the 4.5 MB SPDX licence list, the Unicode 17 tables, the IANA language subtag
  registry and the whole 7,804-rule diagnostic map; the App measured a 6.9 MB
  first-load chunk, 97% of it this package (APP-TAILWIND-SHADCN-2a follow-up
  (1)). The narrow export's package-owned module closure is 1,166,709 bytes
  against the root export's 7,423,201 — an 84% reduction — and
  `scripts/check-browser-safety.mjs` now caps it at 1,250,000 bytes and walks it
  for browser safety alongside `.`. The cap is deliberately not the 200 kB the
  report suggested: this contract genuinely uses `gala-bcp47`,
  `gala-plain-label` and `gala-plain-text`, whose committed invalid fixtures are
  only rejected by consulting the Unicode 17 tables (504 kB) and the IANA
  registry (344 kB). Dropping them would make the narrow export accept documents
  the full validator rejects, which the new fixture-parity test forbids. What it
  does drop is SPDX, the other eighteen contracts, and 7,712 of the 7,804
  diagnostic rules. **The `.` export is unchanged**, in shape, behaviour and
  weight.
- `diagnostics/diagnostic-map.public-runtime-origins.json`, generated by
  `npm run diagnostics:generate` and drift-checked by
  `npm run diagnostics:check` exactly as the shared map is. It is a projection,
  never an independent authority: keyword fallbacks, cascade keywords,
  validators and the code catalog are carried whole and only the
  contract-prefixed rule tables are narrowed.

### Changed

- `nextCursor` is now `type: [string, "null"]` on all ten collection responses
  and the conditional keyset fragment they share. The contract previously
  required `nextCursor` to be _absent_ when `hasMore` is false while every API
  list read emits an explicit `"nextCursor": null` on the last page, so a strict
  validator rejected a correct response (INFRA-E2E-2 follow-up). Absent and null
  now mean the same thing on the last page, `null` is still refused while
  `hasMore` is true, and the length bounds constrain the string branch only. No
  API change is required, and a client that already treated absent as
  end-of-list needs no change either.
- `PrincipalSummary.displayName` stays nullable but is no longer `required`. It
  was required-and-nullable while the generated Java serializer omits a null
  member, so the API's own response failed its own contract. Absence and an
  explicit `null` now carry the same meaning — this principal has no display
  name — and a client falls back to `login` for both (API-CONTRACT-2.5.0
  identity-stream follow-up).
- Every `statusUrl` description — on `OperationResponse`,
  `OperationDetailResponse`, `OperationSummary` and the operation-lookup
  representation — now says that the value is an API path under `/v2/...` rather
  than a client route, and that a browser client resolves it through its own
  routing table (the App maps
  `/v2/organizations/{organizationId}/operations/{operationId}` onto
  `/organizations/{organizationId}/operations/{operationId}`) instead of
  following it as a link. 2.5.0 said "navigate to this URL verbatim", which a
  client could read as "send the browser to this path", and one did. Wording
  only; no shape, pattern or required-member change.
- Route copy in `catalog-sources/app-routes.json`, regenerated into
  `docs/catalogs/app-components.json` (only `<screenId>.ready.summary` default
  messages move; route count, content-key count and route shape are unaffected,
  and `docs/catalogs/app-routes.json` is unchanged):
  - Source now says how a repository is actually chosen — pick one of your
    GitHub App installations, then a repository it grants, installing the
    Galascribe GitHub App first if you have not already — instead of the bare
    "connect this publication to a GitHub repository" that predates the pickers
    and the install link (LOCAL-33, LOCAL-36 G-05).
  - Members now says that anyone holding an invitation link can accept it, so a
    link goes only to the person you mean to invite. Acceptance is
    possession-based and `recipient` is a label, never a verified identity; the
    screen copy now says so rather than leaving the reader to assume otherwise
    (LOCAL-34 G6).
  - Security now names the passkeys registered on the account, which
    `GET /v2/self/authenticators` genuinely returns (LOCAL-36 G-06). No copy in
    this repository claimed passkeys cannot be read back — the 2.5.0 catalog
    text was simply silent about what the table contains.
- `src/internal/schema-validator.js` is now a thin binding over a new
  `src/internal/validator-core.js`, which holds the whole registry,
  normalization and diagnostic pipeline and imports no schema, no diagnostic map
  and no pinned source-data table. `src/internal/format-validators.js` is
  likewise a thin binding that adds the one `gala-spdx-expression` branch over a
  new `src/internal/format-validators-core.js`. This is what lets a narrow entry
  point exist at all, and it is pure factoring: the `.` export binds exactly the
  same 19 schemas, the same diagnostic map and the same format dispatcher, and
  every committed fixture produces byte-identical diagnostics.

### Fixed

- `scripts/generate-openapi.mjs` enforces the corrected keyset contract:
  `nextCursor` must be string-or-null, the `hasMore: true` branch must require
  it _and_ pin it to `string`, and the else branch must pin it to `null` rather
  than merely forbidding it.

### Tests

- `test/t07-openapi.test.js`: every collection response admits
  `{hasMore: false, nextCursor: null}` and refuses
  `{hasMore: true, nextCursor: null}` and an empty-string cursor; the three new
  problem declarations carry matching reachable-problem entries, statuses and
  examples; `PrincipalSummary` validates with `displayName` omitted, null and
  present, and still refuses a missing `login`; `AuthenticatorSummary` validates
  a 2.5.0-era body, null instants and present instants, and refuses a
  non-instant; the memberships read carries the optional `publicationId` filter
  and documents the refusal.
- `test/t07-openapi.test.js` also gains a standing gate that all ten keyset list
  reads answer a bad cursor or limit with `400 VALIDATION_FAILED` and declare no
  `422` at all — the alignment API-CONTRACT-2.5.0 follow-up (2) asked for. The
  contract designates 400 for query-parameter validation on every operation
  (`422` is reserved for semantic request-body failures on `POST`/`PATCH`), so
  the two new GitHub list reads and the pre-existing publications list were
  already aligned in the contract; the gate keeps them so.
- `test/t07-openapi.test.js`: the membership-invitation list is a keyset query
  under `organization.members.view` with `cursor`, `limit` and a `state` filter
  defaulting to `PENDING` and closed to the invitation lifecycle enum, its rows
  carry exactly the single-invitation read's properties and required members and
  no `recipient`, and it appears in the HTTP catalog; and every `statusUrl`
  description in the bundle states the `/v2/...` API-path rule and the client's
  own-route mapping.
- `test/t10-runtime-origins-export.test.js`: the narrow export accepts exactly
  one identity and fails closed on every other; it returns byte-identical
  results to the full validator across every committed valid, boundary,
  unknown-field and invalid public-runtime-origins fixture; its format
  dispatcher agrees with the full dispatcher on every format this contract
  declares, over 24 vectors, while SPDX remains the one deliberate difference;
  its module closure stays under the declared cap, is at least four times
  smaller than the root closure, and demonstrably no longer reaches the SPDX
  table, `src/internal/spdx.js`, the whole diagnostic map or another contract's
  schema; and the narrow diagnostic map carries only its own contract's rules
  with the shared vocabulary intact.

## Pre-release history (never published)

Everything in this section predates this package's first npm publish. Per the
npm registry's own `time` metadata, `2.11.0 (2026-09-22T11:03:42Z)` is the only
version ever published to `@rathnasgala2/schemas`; none of `2.0.0` through
`2.5.0` was independently published, tagged, or installable. The `2026-09-16`
dates previously attached to these entries recorded only when this block was
retitled from an orphaned `## [Unreleased]` section (SCH-M3), not a real release
date, so they have been removed rather than corrected -- there is no publish
record to correct them against. The version numbers and their content are kept
because they document real, sequential contract and catalog changes made during
development; read them as local development history, not as a release ledger
with independently verifiable dates.

### 2.5.0

### Added

- SCHEMA-2.5.0-CONTRACT: five operations, bringing the MVP surface from 65 to 70
  operations plus `/internal/health`.
  - `getGithubApp` (`GET /v2/github/app`) returns `{slug, installUrl}` so a
    client can send an owner to GitHub's installation flow without assembling a
    GitHub URL of its own (LOCAL-36 G-05).
  - `getGithubInstallationsByInstallationIdRepositories`
    (`GET /v2/github/installations/{installationId}/repositories`, keyset)
    returns
    `{repositoryId, ownerId, ownerLogin, name, fullName, defaultBranch, private}`
    so the Source screen can offer an installation picker and a repository
    picker instead of asking a person for numeric GitHub identifiers (LOCAL-33).
  - `getOrganizationsByOrganizationIdOperations`
    (`GET /v2/organizations/{organizationId}/operations`, keyset, newest first)
    is the list behind the operation URL that every `202` hands out (LOCAL-36
    G-15). Capability `organization.view`.
  - `getOrganizationsByOrganizationIdRoles`
    (`GET /v2/organizations/{organizationId}/roles`, keyset) returns the seeded
    role definitions with display name, scope and capability keys, retiring the
    LOCAL-12 exception that left the roles route without a backing operation
    (LOCAL-34 G15, LOCAL-36 G-16). Capability `organization.members.view`.
  - `postOrganizationsByOrganizationIdPublicationsByPublicationIdPreviewRetirement`
    (`POST /v2/organizations/{organizationId}/publications/{publicationId}:previewRetirement`)
    returns the persisted
    `{consequencePreviewId, consequenceDigest, consequences[], expiresAt}` that
    the retirement command must quote back, so a client never fabricates an
    acknowledgement token (LOCAL-36 G-17). Capability `publication.retire`.
- Optional response fields, all additive and absent-tolerant so a 2.5.0
  validator still accepts a 2.4.2-era response:
  - repository-binding read gains `observedHead` (nullable, carrying the same
    `sha1:`/`sha256:` digest profile as `expectedHead`, which a client pre-fills
    from it) and `repositoryFullName` (LOCAL-36 G-01, LOCAL-33).
  - `GithubInstallationSummary` gains
    `observation: {status: OBSERVED|PENDING|FAILED, reason?}` (LOCAL-36 G-11).
  - `MembershipSummary` and the session read gain
    `principal: {login, displayName}` through the new `PrincipalSummary`
    component, so people are named rather than shown as UUIDs (LOCAL-34 G7).
  - organization and publication reads gain `callerCapabilities[]` so a client
    can gate controls without guessing (LOCAL-34 G15/G16).
- `catalog-sources/internal-event-actions.json` is published in `files` and
  `exports` (LOCAL-35 section 0.1 (i)), and `docs/catalogs/app-routes.json` and
  `docs/catalogs/app-components.json` — already shipped in `files` — are now
  declared in `exports` so consumers can import them by subpath instead of
  reaching through the package root.
- App route catalog: new route `organizations.by-organization-id.operations`
  (list), taking the catalog from 21 to 22 routes. The Source route's
  `apiOperationIds` gain `getGithubApp`, `getGithubInstallations` and the new
  repositories read, and the route becomes a collection; the roles route gains
  `getOrganizationsByOrganizationIdRoles`; the Connections route gains
  `getGithubApp`; the publication Settings route gains the retirement preview,
  which is what supplies the acknowledgement the retire `DELETE` quotes back.

### Changed

- `If-Match` is now required on
  `DELETE /v2/organizations/{organizationId}/publications/{publicationId}/repository-bindings/current`
  and its `x-gala-concurrency` moves from `binding-version` to
  `if-match-and-binding-version` (LOCAL-36 G-20). Revoking a live binding is a
  destructive edit of shared state, so the API refuses it without a precondition
  rather than guessing. This is the one wire-affecting change in this release.
- Membership and invitation _reads_ move from `organization.members.manage` to
  the new `organization.members.view` capability
  (`getOrganizationsByOrganizationIdMemberships`,
  `getOrganizationsByOrganizationIdMembershipInvitationsByInvitationId`);
  mutations keep `organization.members.manage` (LOCAL-34 G3).
- `statusUrl` on `OperationResponse`, `OperationDetailResponse` and the new
  `OperationSummary` is documented as exactly
  `/v2/organizations/{organizationId}/operations/{operationId}` for every
  organization-scoped operation, and every `202` example in
  `openapi/source/organizations.yaml` now shows that URL instead of `/example`
  (LOCAL-36 G-14). Shape unchanged. The two account-scoped `202` examples in
  `openapi/source/self.yaml` show their own resource URLs.
- Invitation wording is corrected to describe what the code actually does:
  acceptance is possession-based, and `recipient` is a label for the inviter's
  benefit, never a verified identity and never an authorization input (LOCAL-34
  G6). The invitation-create summary and `x-gala-purpose` move from "create
  invitation bound to recipient, scope, role and epoch" to "create invitation
  bound to scope, role and epoch".
- `scripts/generate-app-catalogs.mjs` now rejects an empty `apiOperationIds` on
  any route other than `/`, because the LOCAL-12 roles exception is retired.
- W1-07: `repository_change.enter_failed_no_change` accepts `COMMITTING` as well
  as `UNKNOWN_RECONCILING` in `fromStates`, so a hard refusal detected before
  the commit can terminate the aggregate as `FAILED_NO_CHANGE` without first
  asserting `UNKNOWN_RECONCILING`, which would claim the outcome is unknown when
  it is known. `docs/catalogs/internal-event-actions.json` regenerated (18
  families, 74 actions — unchanged counts; only the transition's `fromStates`
  enum and the catalog digest move).

### 2.4.2

### Fixed

- SCHEMA-STATE-COPY: rewrote the default `recovery` message for every one of the
  closed 16-member route-state vocabulary in
  `scripts/generate-app-catalogs.mjs`'s `ROUTE_STATES` ledger (the source for
  the generated `<screenId>.<state>.recovery` content keys), fixing an
  owner-reported defect where the sign-in screen's `SUBMITTING` state rendered
  "Submitting…" followed by "Contact support with the displayed correlation ID."
  — a support instruction during a normal in-progress state. Previously 12 of
  the 16 states used one blanket fallback recovery string verbatim ("Contact
  support with the displayed correlation ID."), which was wrong on two counts:
  it told the reader a correlation ID is always displayed (the App shows one
  only when present, never unconditionally), and it appeared on transient
  in-progress states (`LOADING`, `VALIDATING`, `SUBMITTING`, `REFRESHING`) and
  on calm resting/terminal states (`READY`, `EMPTY`, `FORBIDDEN`, `NOT_FOUND`,
  `DIRTY`, `SUCCESS`) that have no support-worthy failure to report. Every
  state's `recovery` message is now individually authored: the five transient
  states (`LOADING`, `VALIDATING`, `SUBMITTING`, `RECONCILING`, `REFRESHING`)
  get calm progress copy ("This usually takes a moment." for the four that
  previously used the fallback; `RECONCILING`'s existing authored copy was
  already calm and unchanged); `TERMINAL_FAILURE` is now the only state whose
  recovery may reference support, and only conditionally ("Try again. If it
  keeps failing, contact support." — no claim that a correlation ID is shown);
  every other state (`READY`, `EMPTY`, `OFFLINE`, `FORBIDDEN`, `NOT_FOUND`,
  `CAPABILITY_UNAVAILABLE`, `DIRTY`, `CONFLICTED`, `RATE_LIMITED`, `SUCCESS`)
  gets a plain, state-specific, user-facing sentence (for example `OFFLINE` is
  now "Check your internet connection and try again." and `NOT_FOUND` is now
  "Check the link, or return to the previous page."). No `status` message
  changed, and the four previously-authored recovery strings
  (`CAPABILITY_UNAVAILABLE`, `RECONCILING`, `CONFLICTED`, `RATE_LIMITED`) are
  unchanged. Removed the now-unused `fallbackRecovery()` helper and its blanket
  fallback string. Regenerated `docs/catalogs/app-components.json` (only
  `<screenId>.<state>.recovery` content-key `defaultMessage` values changed for
  the 12 affected states; content-key count, route count and route shape are
  unaffected; `docs/catalogs/app-routes.json` is unchanged). The generator's
  `authoredMessageCount` counter (every state's recovery is now authored, not a
  corpus fallback) moved from 78 to 282 across the 21 MVP routes; updated the
  corresponding assertion in `test/t09-app-catalogs.test.js`. This is a
  backward-compatible, user-visible catalog content change, so the package
  version moves from `2.4.1` to `2.4.2` per this repository's Semantic
  Versioning policy; regenerated the license inventory and SBOM to match.

### 2.4.1

### Changed

- SCHEMA-TAB-TITLES: shortened four route titles in
  `catalog-sources/app-routes.json` to be more concise for navigation and UI
  display: `/organizations/{organizationId}` title changed from "Organization
  overview" to "Overview"; `/organizations/{organizationId}/settings` title
  changed from "Organization settings" to "Settings";
  `/organizations/{organizationId}/publications/{publicationId}` title changed
  from "Publication overview" to "Overview";
  `/organizations/{organizationId}/publications/{publicationId}/settings` title
  changed from "Publication settings" to "Settings". Route summaries (text after
  the first `;` in `screenJob`) remain unchanged. Regenerated catalogs to match.
  This is a backward-compatible, user-visible catalog content change.

### 2.4.0

### Added

- SCHEMA-ROUTE-SUMMARIES: the summary half of every `screenJob` entry in
  `catalog-sources/app-routes.json` (the text after the first `;`, rendered
  end-user-facing under each screen's title) is rewritten from the internal
  design-brief spec prose (for example `/sign-in` was previously "universal
  GitHub/passkey/FedCM-capability sign-in and safe resumption") into one plain,
  user-facing sentence in product voice, with no implementation jargon (`FedCM`,
  `principal`, `capability`, `fence`, `epoch`, etc.). For example `/sign-in` is
  now "Sign in with your GitHub account to manage your organizations and
  publications.", `/organizations` is "Organizations you belong to, and where to
  create a new one.", `/organizations/{organizationId}/members` is "People in
  this organization, their roles, and pending invitations.", `/account/security`
  is "Your sessions, passkeys and recovery codes.", and `/invitations/accept` is
  "Accept an invitation to join an organization.". All 21 MVP routes' summaries
  were rewritten this way, checked against each route's `apiOperationIds` for
  accuracy. The title half of every `screenJob` (the text before the first `;`,
  from SCHEMA-ROUTE-TITLES) is unchanged, as is every route's `pathTemplate`,
  `originClass`, `authenticationClass`, `mutation`, `collection` and
  `apiOperationIds`. Regenerated `docs/catalogs/app-components.json` (only the
  `<screenId>.ready.summary` content-key `defaultMessage` values changed;
  content-key count, route count and route shape are unaffected);
  `docs/catalogs/app-routes.json` is unchanged. This is a backward-compatible,
  user-visible catalog content change, so the package version moves from `2.3.0`
  to `2.4.0` per this repository's Semantic Versioning policy; regenerated the
  license inventory and SBOM to match.
- SCHEMA-ROUTE-TITLES: every entry in `catalog-sources/app-routes.json` now
  states its `screenJob` as
  `<short human title>; <existing descriptive sentence>` (for example `/` is
  `Home; product ownership, portability, pricing/capability and sign-in choices`),
  so the generated `<screenId>.ready.title` content key is a short
  human-readable label fit for an H1, breadcrumb or nav item instead of the full
  descriptive sentence. `generate-app-catalogs.mjs` already split `screenJob` on
  the first `;` for `title`; it now also derives `<screenId>.ready.summary` as
  the text after that first `;` (previously the summary duplicated the whole
  `screenJob`, so it always began by repeating the title). Regenerated
  `docs/catalogs/app-components.json`; `docs/catalogs/app-routes.json` is
  unchanged (route shape, `contentKeyIds` and counts are unaffected — only the
  content-key `defaultMessage` values moved). No route's `routeId`,
  `pathTemplate`, `screenId`, `authenticationClass`, `apiOperationIds`,
  `requiredStates` or `componentIds` changed.

### 2.2.2

### Fixed

- SCHEMA-BROWSER-SAFE (2.2.2): the App's Vite dev server crashed at module load
  (`Module "node:util" has been externalized for browser compatibility... TextDecoder is not a constructor`)
  because `@rathnasgala2/schemas`'s "." export (`src/index.js`, the only runtime
  import the App uses — `validateGalaDocument`) transitively imported
  `node:util`'s `TextDecoder` in `src/internal/canonical-jcs.js` and
  `src/internal/public-verification- semantics.js`. `TextDecoder`/`TextEncoder`
  are standard globals in every browser and in Node >= 11, so both files (and,
  for consistency, the three other `node:util`-importing files outside the
  browser-reachable graph — `frozen-envelope.js`,
  `theme-composition-semantics.js`, `build-artifact-semantics.js`) now use the
  global directly. Independently re-derived the exact static ESM import graph
  reachable from `src/index.js` (own resolver script, not just inspection) and
  found two further genuine browser blockers in that graph, fixed for real
  browser-safety rather than only the reported crash: (1)
  `src/internal/schema-validator.js` read the 19 JSON Schema files eagerly at
  import time with `node:fs`'s `readFileSync`, which has no browser equivalent —
  replaced with 19 static
  `import ... from '../../schemas/*.schema.json' with { type: 'json' }` imports
  (the pattern already used by `unicode17.js`), same registration order, same
  registry semantics. (2) `Buffer` (not a browser global) was used pervasively
  across `canonical-jcs.js`, `schema-validator.js`, `digest-profiles.js`,
  `public-verification-semantics.js`, `portable-scalars.js`, `spdx.js`,
  `verification-origin.js`, `format-validators.js`, and `idna.js` — replaced
  every reference with a new browser-safe `src/internal/bytes.js` helper module
  (UTF-8/ASCII encode, hex encode/decode, byte-lexicographic compare and
  equality, concatenation, big-endian u32/u64 reads, ASCII substring search,
  Latin-1 decode; no `node:*` imports). `createHash('sha256')` (also
  `node:crypto`, also not a browser global, and needed synchronously throughout
  — Web Crypto's `crypto.subtle.digest` is Promise-only) was replaced with a new
  pure-JS synchronous SHA-256 module, `src/internal/sha256.js` (no dependency,
  no `node:*` import), verified byte-identical to `node:crypto`'s
  `createHash('sha256')` across 214 cases (empty input, 1 byte, the SHA-256
  padding block boundaries at 55/56/57, 63/64/65, 119/120/121, 127/128/129
  bytes, and 200 random buffers up to 5000 bytes) before wiring it in; this
  package's own existing digest/parity test suite (hundreds of known-good
  fixture digests) remained green, unchanged, as the real regression gate —
  canonical bytes are byte-for-byte identical to before this change.
  `public-verification-semantics.js` turned out to use `createHash` only for one
  raw certificate digest (no `createPublicKey` or signature `verify` anywhere in
  the browser-reachable graph — those live only in
  `build-artifact-semantics.js`, which is not reachable from "."), so no module
  split was needed there. `frozen-envelope.js`, `build-artifact-semantics.js`,
  `theme-composition-semantics.js`, and `deployment-record-semantics.js` are
  confirmed unreachable from the "." export and keep their existing
  `node:*`/`Buffer` usage (legitimately Node-only per this repository's
  CLAUDE.md boundary). Added two permanent gates: `browser-safety:check` (new
  `scripts/check-browser-safety.mjs`, wired into `npm run build` and therefore
  `npm run verify`) statically walks the "." export's import graph and fails on
  any reachable `node:*`/bare Node-builtin import or `Buffer`/`process`
  reference (`./generated/typescript` is a declared JS export subpath but is
  deliberately excluded from the walk: it is generated output that intentionally
  loads a CommonJS structural- validator core via `node:module`'s
  `createRequire`, every consumer today reaches it only through `import type`
  which never enters a runtime browser bundle, and making it genuinely
  browser-safe is a separate codegen change out of this fix's scope); and a new
  `node --test` smoke test (`test/browser-smoke.test.js` /
  `scripts/browser-smoke.mjs`, spawned under `node --experimental-vm-modules` so
  it can link real ESM inside a genuine jsdom-realm `vm` context with no
  `Buffer`/`process`/`require`) that actually executes `validateGalaDocument`
  against a real fixture inside that realm and fails if any reachable module
  imports a Node builtin or the fixture fails to validate — verified this smoke
  test actually fails when a `node:util` import is reintroduced and passes again
  once removed. Added `jsdom` as a devDependency (no existing bundler/DOM
  devDependency was available to reuse; jsdom is the smallest dependency that
  provides a genuine, purpose-built browser-shaped global realm). No public
  schema, wire format, or canonical byte semantics changed. Package version
  moves from `2.2.1` to `2.2.2` (patch bug fix).

### 2.2.1

### Fixed

- SBOM regeneration: `sbom.cdx.json` was stale after the version bump and is now
  current.

### 2.2.0

### Added

- LOCAL-21 (App route): `catalog-sources/app-routes.json` admits a 21st MVP App
  route, `/invitations/accept` (derived `routeId` `invitations.accept`,
  `screenId` `invitations.accept.screen`), so the invitee's one-time accept link
  (`https://localhost:5173/invitations/accept?token=...`, App origin, never the
  API origin) resolves to a registered App screen. `originClass` is `APP` (not
  `TRANSACTIONAL_LINK`: unlike the deferred `/t/**` template family, this route
  is served by the App after the invitee signs in, so `pathTemplate` carries no
  `{token}` path segment and `tokenBearing` is `false`; the token travels as a
  query parameter the App reads client-side and never as part of the routed
  path). `authenticationClass` is `SESSION_REQUIRED`: the invitee must sign in
  first, and the App preserves `/invitations/accept?token=...` as the
  post-sign-in return route. `apiOperationIds` is exactly
  `["postMembershipInvitationsByTokenAccept"]` (verified against
  `openapi/openapi.yaml`); that operation's `x-gala-capability-key` is `null`,
  so `capabilityKeys` is empty. `mutation` is `true` and `collection` is
  `false`, so the generator assigns the closed 13-state required set (`LOADING`,
  `READY`, `FORBIDDEN`, `NOT_FOUND`, `CAPABILITY_UNAVAILABLE`, `RECONCILING`,
  `TERMINAL_FAILURE`, `DIRTY`, `VALIDATING`, `SUBMITTING`, `CONFLICTED`,
  `RATE_LIMITED`, `SUCCESS`) and the document 07 ordered component set
  `AppShell`, `Breadcrumbs`, `ContextHeader`, `StatePanel`, `FormField`,
  `ValidationSummary`, `AsyncCommand` (no `ConsequentialConfirmation`: the
  operation is `POST`, not `DELETE`, and its path carries none of the
  destructive-consequence tokens). The screen's pending/submitting state is
  `SUBMITTING`, its accepted state (linking to the destination organization) is
  `SUCCESS`, and its failed state is `TERMINAL_FAILURE`; the operation's
  non-enumerating design declares only one reachable failure problem,
  `INVALID_SOURCE_STATE` (alongside `AUTHENTICATION_REQUIRED`,
  `REQUEST_FIELD_UNKNOWN` and `VALIDATION_FAILED`, none of them
  route-screen-specific), so an expired token, an already-used token and an
  unrecognized token are indistinguishable at the API and are presented
  identically by the failed state. No new App component or content key shape was
  needed; the generator projects the existing 15-component, closed 16-state
  vocabulary onto the new route mechanically. Regenerated
  `docs/catalogs/app-routes.json` and `docs/catalogs/app-components.json` (route
  count 20 -> 21, content-key count 578 -> 606, both digest-bound and
  cross-validated against `openapi/openapi.yaml` and `openapi/http-catalog.json`
  by `npm run app-catalogs:check`). This is a backward-compatible additive
  change (no existing route, component or content key changed), so the package
  version moves from `2.1.0` to `2.2.0` per this repository's Semantic
  Versioning policy; regenerated the schema inventory digest, license inventory
  and SBOM to match.

### 2.1.0

### Added

- LOCAL-21: `PostOrganizationsByOrganizationIdMembershipInvitationsResponse`
  (the 201 response of
  `POST /v2/organizations/{organizationId}/membership-invitations`) gains an
  optional `token` string property: the plaintext single-use invitation token,
  present exactly once on the response that creates the invitation, absent on an
  idempotent replay of the same request and absent from every read of an
  invitation (`GET .../membership-invitations/{invitationId}` uses its own
  unchanged read schema, which never carried a `token` field). The invitee
  redeems it with the existing `POST /v2/membership-invitations/{token}:accept`
  operation; `token` reuses that operation's already-declared `{token}` path
  parameter length bounds (`minLength: 32`, `maxLength: 256`, plain string, no
  new pattern) rather than inventing a stricter format, even though the API
  currently generates 32 random bytes hex-encoded (64 lowercase hex characters)
  into that range. `token` is documented as a credential that must never be
  logged. This is a backward-compatible additive change (no other schema,
  operation, or problem catalog changed), so the package version moves from
  `2.0.0` to `2.1.0` per this repository's Semantic Versioning policy; the
  `urn:gala:schema:openapi:2.0.0` contract identity, `openapi/source/root.yaml`
  design revision, `docs/catalogs/schema-inventory.json`'s `version` field, and
  `compatibility/compatibility.json` are unchanged because none of them are
  keyed to the npm package version and no gate ties them together
  (`docs/catalogs/schema-inventory.json`'s `sourceDigest` for the `openapi`
  contract regenerates with the new bundle content, as expected).

### 2.0.0

### Added

- S4-T01: added the separately bound, generated `fixtures/s4/` deployment/
  certification consumer-fixture family (`deployment-intent-destinations`,
  `deployment-observation-matrix`, `deployment-receipt-no-signatures`,
  `public-generation-marker-closed`, `adapter-capability-destinations`) and its
  `fixtures/s4/manifest.json`, mirroring the `fixtures/s2/` precedent. It covers
  `local-directory`/`github-pages`/`do-spaces` deployment-intent and
  adapter-capability rows, the deployment-observation class/outcome/
  destinationChanged matrix, the managed `deployment-receipt` with no
  `signatures` member (and its rejection when one is added), and the closed
  `public-generation-marker` root, each with positive and adversarial cases and
  cross-runtime (Ajv/Networknt) semantic parity through the existing shared
  `validateGalaDocument` engine. No eleventh schema root was added; the five S4
  problem codes (`VERIFICATION_EVIDENCE_LIMIT_EXCEEDED`,
  `DESTINATION_MUTATION_IN_PROGRESS`, `RATE_LIMITED`,
  `REPORTING_CAPABILITY_INVALID`, `RESPONSE_REPRESENTATION_LIMIT_EXCEEDED`) and
  the two workload operations (`POST /v2/workloads/github/receipt-exchanges`,
  `POST /v2/workloads/deployment-receipts`) were already frozen and required no
  change. The pre-S2 766-file legacy corpus and the existing S2 family remain
  byte-identical.

- S5-T00 reviewed `catalog-sources/app-components.json` and
  `catalog-sources/app-routes.json` source ledgers plus the deterministic
  `generate-app-catalogs.mjs` generator (with a `--check` drift mode wired into
  `build`), materializing `docs/catalogs/app-components.json` (15 closed
  document 07 semantic components and 578 generated title/summary/status/
  recovery content keys) and `docs/catalogs/app-routes.json` (the 20-entry S5
  brief MVP route registry), both digest-bound under the shared DEC-091
  `sourceDesignRevision`. Every `apiOperationIds` entry is validated against
  `openapi/openapi.yaml`; every `componentIds`/`contentKeyIds` entry is
  validated against the component catalog; `capabilityKeys` are projected from
  `openapi/http-catalog.json`. 74 of the 578 content-key default messages (all
  `recovery` messages for the `CAPABILITY_UNAVAILABLE`, `RECONCILING`,
  `CONFLICTED`, and `RATE_LIMITED` states) are authored from document 32 section
  6's client-behaviour table, because the corpus gives implementer guidance
  there rather than literal reader-facing copy; every other message is copied
  verbatim from the corpus.
- Corrected the recovery event authority by separating the recovery-code-set
  `ACTIVE -> SUPERSEDED|REVOKED` lifecycle from each recovery code's
  `AVAILABLE -> CONSUMED|REVOKED` lifecycle, yielding 18 families and 74
  independently identified actions.
- Self-contained OpenAPI bundle schemas for deterministic OpenAPI Generator
  consumption; reviewed source fragments retain canonical portable-schema
  references while the published bundle materializes them and quotes YAML 1.1
  boolean-like strings without changing validation semantics.
- S0-T08 reviewed 18-family transition source ledger and deterministic 74-action
  internal-event catalog with exact aggregate scope, predecessor and target
  states, unique payload identities, closed DEC-101 payload schemas, registered
  producers/consumers, and RFC 8785 digest binding.
- S0-T07 complete OpenAPI 3.1 source fragments and deterministic bundle for the
  exact 65-operation MVP projection plus `/internal/health`, with mechanical
  operation/component names, explicit success/replay/concurrency/problem rules,
  capability annotations, and a digest-bound generated HTTP catalog.
- DEC-097's closed synchronous receipt-exchange union, bounded preliminary
  deployment-receipt transport, and five exact new problem-code mappings.
- Reviewed OpenAPI Generator 7.25.0 Spring and TypeScript Fetch option files.
- S0-T06 deterministic TypeScript and Java code generation for all 19 public
  roots, including the Ajv standalone CommonJS core, strict ESM validation API,
  196 Java records, exact schema resources, and Networknt registry wiring.
- DEC-091 design manifest and `sourceDesignRevision`, exact 20-contract schema
  inventory, closed 44-pairing compatibility authority, and byte-identical
  two-clean-build drift gate.
- Full-SHA-pinned single-run npm trusted-provenance release workflow with
  immutable version-reuse rejection.
- S0-T05 fail-closed public schema validation API with stable, non-value-leaking
  diagnostics and an exact immutable 19-schema registry.
- Deterministic shared diagnostic map and complete Ajv 8.20.0/Networknt 2.0.1
  parity gate over all structural, adversarial-semantic, and digest fixtures.
- Committed exact whole-result parity expectations, 1,995 shared DEC-099 scalar
  cases, all 766 pinned grapheme rows, and raw RFC 8785 number/string byte-limit
  vectors.
- Checksum-pinned Gradle 8.8 Java 21 test harness with locked Java dependencies.
- S0-T04 platform schemas for RFC 9457 problems, internal event envelopes, and
  public runtime origins under the accepted DEC-100 through DEC-102 closures.
- Deterministic valid, boundary, invalid-with-code, unknown-field, and
  adversarial fixtures covering every executable rule across all 19 roots.
- S0-T03's ten closed composition, build, deployment, public-marker, and
  adapter-capability schemas, their internal semantic validators, and every
  active DEC-097 through DEC-099 digest profile.
- Deterministic pinned-data verification, portable scalar algorithms, complete
  T03 contract vectors, and generated internal declaration output.
- S0-T02 complete 20-scalar `$defs` library and six deterministic author-source
  JSON Schemas.
- Fail-closed visual-token definitions pending acceptance of their catalogs.
- S0-T01 repository scaffold with pinned Node.js and npm toolchains.
- JavaScript ESM package entry point with checked JSDoc and emitted
  declarations.
- Required JSDoc linting for exported JavaScript functions and isolated
  declaration drift detection.
- Formatting, lint, type, architecture, duplication, test, workflow-pin,
  license-inventory, and reproducible-SBOM gates.
- Full-SHA-pinned continuous-integration workflow and dependency update policy.

### Fixed

- S5-T00b: added `docs/catalogs/app-routes.json` and
  `docs/catalogs/app-components.json` to the `files` array in `package.json`;
  S5-T00 generated both catalogs but omitted them from the published package
  payload.
- S3-T02: verified the section 7 managed-GitHub-binding routes, their reachable
  problem codes, and the `repository_binding`/`repository_change` event-catalog
  families against the S3 slice brief; the frozen 65-operation surface,
  problem-code catalog, and 18-family/74-action event catalog already satisfy S3
  exactly, so no operation, schema root, or problem code was added. Repaired two
  pre-existing build-gate defects found during verification: a missing committed
  `types/internal/http-problem-contract.d.ts` declaration, and a stale
  `openapi.yaml` digest in `docs/catalogs/schema-inventory.json`.

[Unreleased]: https://github.com/rathnasgala2/schema/compare/v3.88.0...HEAD
[3.88.0]: https://github.com/rathnasgala2/schema/compare/v3.87.0...v3.88.0
[3.87.0]: https://github.com/rathnasgala2/schema/compare/v3.86.0...v3.87.0
[3.86.0]: https://github.com/rathnasgala2/schema/compare/v3.85.0...v3.86.0
[3.85.0]: https://github.com/rathnasgala2/schema/compare/v3.84.0...v3.85.0
[3.84.0]: https://github.com/rathnasgala2/schema/compare/v3.83.0...v3.84.0
[3.83.0]: https://github.com/rathnasgala2/schema/compare/v3.82.0...v3.83.0
[3.82.0]: https://github.com/rathnasgala2/schema/compare/v3.81.0...v3.82.0
[3.81.0]: https://github.com/rathnasgala2/schema/compare/v3.80.0...v3.81.0
[3.80.0]: https://github.com/rathnasgala2/schema/compare/v3.79.0...v3.80.0
[3.79.0]: https://github.com/rathnasgala2/schema/compare/v3.78.0...v3.79.0
[3.78.0]: https://github.com/rathnasgala2/schema/compare/v3.77.0...v3.78.0
[3.77.0]: https://github.com/rathnasgala2/schema/compare/v3.76.0...v3.77.0
[3.76.0]: https://github.com/rathnasgala2/schema/compare/v3.75.0...v3.76.0
[3.75.0]: https://github.com/rathnasgala2/schema/compare/v3.74.0...v3.75.0
[3.74.0]: https://github.com/rathnasgala2/schema/compare/v3.73.0...v3.74.0
[3.73.0]: https://github.com/rathnasgala2/schema/compare/v3.72.0...v3.73.0
[3.72.0]: https://github.com/rathnasgala2/schema/compare/v3.71.0...v3.72.0
[3.71.0]: https://github.com/rathnasgala2/schema/compare/v3.70.0...v3.71.0
[3.70.0]: https://github.com/rathnasgala2/schema/compare/v3.69.0...v3.70.0
[3.69.0]: https://github.com/rathnasgala2/schema/compare/v3.68.0...v3.69.0
[3.68.0]: https://github.com/rathnasgala2/schema/compare/v3.67.0...v3.68.0
[3.67.0]: https://github.com/rathnasgala2/schema/compare/v3.66.0...v3.67.0
[3.66.0]: https://github.com/rathnasgala2/schema/compare/v3.65.1...v3.66.0
[3.65.1]: https://github.com/rathnasgala2/schema/compare/v3.65.0...v3.65.1
[3.65.0]: https://github.com/rathnasgala2/schema/compare/v3.64.0...v3.65.0
[3.64.0]: https://github.com/rathnasgala2/schema/compare/v3.63.0...v3.64.0
[3.63.0]: https://github.com/rathnasgala2/schema/compare/v3.62.0...v3.63.0
[3.62.0]: https://github.com/rathnasgala2/schema/compare/v3.61.0...v3.62.0
[3.61.0]: https://github.com/rathnasgala2/schema/compare/v3.60.0...v3.61.0
[3.60.0]: https://github.com/rathnasgala2/schema/compare/v3.59.0...v3.60.0
[3.59.0]: https://github.com/rathnasgala2/schema/compare/v3.58.0...v3.59.0
[3.58.0]: https://github.com/rathnasgala2/schema/compare/v3.57.0...v3.58.0
[3.57.0]: https://github.com/rathnasgala2/schema/compare/v3.56.2...v3.57.0
[3.56.2]: https://github.com/rathnasgala2/schema/compare/v3.56.1...v3.56.2
[3.56.1]: https://github.com/rathnasgala2/schema/compare/v3.56.0...v3.56.1
[3.56.0]: https://github.com/rathnasgala2/schema/compare/v3.55.0...v3.56.0
[3.55.0]: https://github.com/rathnasgala2/schema/compare/v3.54.0...v3.55.0
[3.54.0]: https://github.com/rathnasgala2/schema/compare/v3.53.0...v3.54.0
[3.53.0]: https://github.com/rathnasgala2/schema/compare/v3.52.0...v3.53.0
[3.52.0]: https://github.com/rathnasgala2/schema/compare/v3.51.0...v3.52.0
[3.51.0]: https://github.com/rathnasgala2/schema/compare/v3.50.0...v3.51.0
[3.50.0]: https://github.com/rathnasgala2/schema/compare/v3.49.0...v3.50.0
[3.49.0]: https://github.com/rathnasgala2/schema/compare/v3.48.0...v3.49.0
[3.48.0]: https://github.com/rathnasgala2/schema/compare/v3.47.0...v3.48.0
[3.47.0]: https://github.com/rathnasgala2/schema/compare/v3.46.0...v3.47.0
[3.46.0]: https://github.com/rathnasgala2/schema/compare/v3.45.0...v3.46.0
[3.45.0]: https://github.com/rathnasgala2/schema/compare/v3.44.0...v3.45.0
[3.44.0]: https://github.com/rathnasgala2/schema/compare/v3.43.0...v3.44.0
[3.43.0]: https://github.com/rathnasgala2/schema/compare/v3.42.0...v3.43.0
[3.42.0]: https://github.com/rathnasgala2/schema/compare/v3.41.0...v3.42.0
[3.41.0]: https://github.com/rathnasgala2/schema/compare/v3.40.0...v3.41.0
[3.40.0]: https://github.com/rathnasgala2/schema/compare/v3.39.0...v3.40.0
[3.39.0]: https://github.com/rathnasgala2/schema/compare/v3.38.0...v3.39.0
[3.38.0]: https://github.com/rathnasgala2/schema/compare/v3.37.0...v3.38.0
[3.37.0]: https://github.com/rathnasgala2/schema/compare/v3.36.0...v3.37.0
[3.36.0]: https://github.com/rathnasgala2/schema/compare/v3.35.0...v3.36.0
[3.35.0]: https://github.com/rathnasgala2/schema/compare/v3.34.0...v3.35.0
[3.34.0]: https://github.com/rathnasgala2/schema/compare/v3.33.0...v3.34.0
[3.33.0]: https://github.com/rathnasgala2/schema/compare/v3.32.2...v3.33.0
[3.32.2]: https://github.com/rathnasgala2/schema/compare/v3.32.1...v3.32.2
[3.32.1]: https://github.com/rathnasgala2/schema/compare/v3.32.0...v3.32.1
[3.32.0]: https://github.com/rathnasgala2/schema/compare/v3.31.0...v3.32.0
[3.31.0]: https://github.com/rathnasgala2/schema/compare/v3.30.0...v3.31.0
[3.30.0]: https://github.com/rathnasgala2/schema/compare/v3.29.0...v3.30.0
[3.29.0]: https://github.com/rathnasgala2/schema/compare/v3.28.0...v3.29.0
[3.28.0]: https://github.com/rathnasgala2/schema/compare/v3.27.0...v3.28.0
[3.27.0]: https://github.com/rathnasgala2/schema/compare/v3.26.0...v3.27.0
[3.26.0]: https://github.com/rathnasgala2/schema/compare/v3.25.1...v3.26.0
[3.25.1]: https://github.com/rathnasgala2/schema/compare/v3.25.0...v3.25.1
[3.25.0]: https://github.com/rathnasgala2/schema/compare/v3.24.0...v3.25.0
[3.24.0]: https://github.com/rathnasgala2/schema/compare/v3.23.1...v3.24.0
[3.23.1]: https://github.com/rathnasgala2/schema/compare/v3.23.0...v3.23.1
[3.23.0]: https://github.com/rathnasgala2/schema/compare/v3.22.0...v3.23.0
[3.22.0]: https://github.com/rathnasgala2/schema/compare/v3.21.0...v3.22.0
[3.21.0]: https://github.com/rathnasgala2/schema/compare/v3.20.0...v3.21.0
[3.20.0]: https://github.com/rathnasgala2/schema/compare/v3.19.1...v3.20.0
[3.19.1]: https://github.com/rathnasgala2/schema/compare/v3.19.0...v3.19.1
[3.19.0]: https://github.com/rathnasgala2/schema/compare/v3.18.0...v3.19.0
[3.18.0]: https://github.com/rathnasgala2/schema/compare/v3.17.0...v3.18.0
[3.17.0]: https://github.com/rathnasgala2/schema/compare/v3.16.0...v3.17.0
[3.16.0]: https://github.com/rathnasgala2/schema/compare/v3.15.0...v3.16.0
[3.15.0]: https://github.com/rathnasgala2/schema/compare/v3.14.1...v3.15.0
[3.14.1]: https://github.com/rathnasgala2/schema/compare/v3.14.0...v3.14.1
[3.14.0]: https://github.com/rathnasgala2/schema/compare/v3.13.0...v3.14.0
[3.13.0]: https://github.com/rathnasgala2/schema/compare/v3.12.0...v3.13.0
[3.12.0]: https://github.com/rathnasgala2/schema/compare/v3.11.0...v3.12.0
[3.11.0]: https://github.com/rathnasgala2/schema/compare/v3.10.0...v3.11.0
[3.10.0]: https://github.com/rathnasgala2/schema/compare/v3.9.0...v3.10.0
[3.9.0]: https://github.com/rathnasgala2/schema/compare/v3.8.0...v3.9.0
[3.8.0]: https://github.com/rathnasgala2/schema/compare/v3.7.0...v3.8.0
[3.7.0]: https://github.com/rathnasgala2/schema/compare/v3.6.0...v3.7.0
[3.6.0]: https://github.com/rathnasgala2/schema/compare/v3.5.0...v3.6.0
[3.5.0]: https://github.com/rathnasgala2/schema/compare/v3.4.0...v3.5.0
[3.4.0]: https://github.com/rathnasgala2/schema/compare/v3.3.0...v3.4.0
[3.3.0]: https://github.com/rathnasgala2/schema/compare/v3.2.0...v3.3.0
[3.2.0]: https://github.com/rathnasgala2/schema/compare/v3.1.0...v3.2.0
[3.1.0]: https://github.com/rathnasgala2/schema/compare/v3.0.0...v3.1.0
[3.0.0]: https://github.com/rathnasgala2/schema/compare/v2.22.0...v3.0.0
[2.22.0]: https://github.com/rathnasgala2/schema/compare/v2.21.0...v2.22.0
[2.21.0]: https://github.com/rathnasgala2/schema/compare/v2.20.3...v2.21.0
[2.20.3]: https://github.com/rathnasgala2/schema/compare/v2.20.2...v2.20.3
[2.20.2]: https://github.com/rathnasgala2/schema/compare/v2.20.1...v2.20.2
[2.20.1]: https://github.com/rathnasgala2/schema/compare/v2.20.0...v2.20.1
[2.20.0]: https://github.com/rathnasgala2/schema/compare/v2.19.0...v2.20.0
[2.19.0]: https://github.com/rathnasgala2/schema/compare/v2.18.0...v2.19.0
[2.18.0]: https://github.com/rathnasgala2/schema/compare/v2.17.0...v2.18.0
[2.17.0]: https://github.com/rathnasgala2/schema/compare/v2.16.0...v2.17.0
[2.16.0]: https://github.com/rathnasgala2/schema/compare/v2.15.0...v2.16.0
[2.15.0]: https://github.com/rathnasgala2/schema/compare/v2.14.0...v2.15.0
[2.14.0]: https://github.com/rathnasgala2/schema/compare/v2.13.0...v2.14.0
[2.13.0]: https://github.com/rathnasgala2/schema/compare/v2.12.0...v2.13.0
[2.12.0]: https://github.com/rathnasgala2/schema/compare/v2.11.0...v2.12.0
[2.11.0]: https://github.com/rathnasgala2/schema/compare/v2.10.0...v2.11.0
[2.10.0]: https://github.com/rathnasgala2/schema/compare/v2.9.1...v2.10.0
[2.9.1]: https://github.com/rathnasgala2/schema/compare/v2.9.0...v2.9.1
[2.9.0]: https://github.com/rathnasgala2/schema/compare/v2.8.1...v2.9.0
[2.8.1]: https://github.com/rathnasgala2/schema/compare/v2.8.0...v2.8.1
[2.8.0]: https://github.com/rathnasgala2/schema/compare/v2.7.1...v2.8.0
[2.7.1]: https://github.com/rathnasgala2/schema/compare/v2.7.0...v2.7.1
[2.7.0]: https://github.com/rathnasgala2/schema/compare/v2.6.1...v2.7.0
[2.6.1]: https://github.com/rathnasgala2/schema/compare/v2.6.0...v2.6.1
[2.6.0]: https://github.com/rathnasgala2/schema/releases/tag/v2.6.0
