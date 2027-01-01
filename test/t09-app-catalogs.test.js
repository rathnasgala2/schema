import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

import { parse as parseYaml } from 'yaml';

import {
  createAppCatalogs,
  validateAppComponentSource,
  validateAppRouteSource,
} from '../scripts/generate-app-catalogs.mjs';

/**
 * @typedef {Record<string, any>} JsonObject
 * @typedef {{componentId: string}} ComponentEntry
 * @typedef {{
 *   contentKey: string,
 *   defaultMessage: string,
 *   description: string,
 *   placeholders: Record<string, unknown>,
 *   sensitivity: string
 * }} ContentEntry
 * @typedef {{
 *   components: ComponentEntry[],
 *   contentKeys: ContentEntry[]
 * }} AppComponentCatalog
 * @typedef {{
 *   routeId: string,
 *   originClass: string,
 *   pathTemplate: string,
 *   capabilityKeys: string[],
 *   componentIds: string[],
 *   contentKeyIds: string[],
 *   apiOperationIds: string[],
 *   tokenBearing: boolean
 * }} RouteEntry
 * @typedef {{routes: RouteEntry[]}} AppRouteCatalog
 */

const COMPONENTS_SOURCE_PATH = path.resolve(
  'catalog-sources/app-components.json',
);
const ROUTES_SOURCE_PATH = path.resolve('catalog-sources/app-routes.json');
const OPENAPI_BUNDLE_PATH = path.resolve('openapi/openapi.yaml');
const HTTP_CATALOG_PATH = path.resolve('openapi/http-catalog.json');
const DESIGN_MANIFEST_PATH = path.resolve('codegen/design-manifest.json');
const COMPONENTS_OUTPUT_PATH = path.resolve(
  'docs/catalogs/app-components.json',
);
const ROUTES_OUTPUT_PATH = path.resolve('docs/catalogs/app-routes.json');

/**
 * Load every fixture the generator and its tests share.
 *
 * @returns {Promise<{
 *   componentSourceValue: unknown,
 *   routeSourceValue: unknown,
 *   openApiOperationIds: Set<string>,
 *   httpCatalog: JsonObject,
 *   sourceDesignRevision: string
 * }>} loaded fixtures
 */
async function loadFixtures() {
  const [
    componentSourceValue,
    routeSourceValue,
    openApiText,
    httpCatalog,
    designManifest,
  ] = await Promise.all([
    readFile(COMPONENTS_SOURCE_PATH, 'utf8').then(JSON.parse),
    readFile(ROUTES_SOURCE_PATH, 'utf8').then(JSON.parse),
    readFile(OPENAPI_BUNDLE_PATH, 'utf8'),
    readFile(HTTP_CATALOG_PATH, 'utf8').then(JSON.parse),
    readFile(DESIGN_MANIFEST_PATH, 'utf8').then(JSON.parse),
  ]);
  const openApiDocument = parseYaml(openApiText);
  const openApiOperationIds = new Set();
  for (const pathItem of Object.values(openApiDocument.paths ?? {})) {
    for (const [method, operation] of Object.entries(
      /** @type {JsonObject} */ (pathItem),
    )) {
      if (
        ['get', 'put', 'post', 'delete', 'patch'].includes(method) &&
        operation !== null &&
        typeof operation === 'object'
      ) {
        openApiOperationIds.add(operation.operationId);
      }
    }
  }
  return {
    componentSourceValue,
    routeSourceValue,
    openApiOperationIds,
    httpCatalog,
    sourceDesignRevision: designManifest.digest,
  };
}

test('reviewed source ledgers validate without invented entries', async () => {
  const { componentSourceValue, routeSourceValue } = await loadFixtures();
  // 3.15.0: the catalogs describe only the current UI. One component survives
  // (ValidationSummary) and 44 routes, one for every address the App mounts.
  // 3.23.0 adds the six audience addresses (50 routes).
  // 3.25.0 adds the operator Prism console (51 routes).
  // 3.34.0 adds the three Interview routes (54 routes).
  // 3.37.0 adds the Settings syndication route (55 routes).
  // 3.43.0 adds the four Today routes (59 routes).
  // 3.48.0 adds the two operator interview routes (61 routes).
  // 3.49.0 retires the operator Prism console route (60 routes).
  // 3.51.0 adds the two Video routes (62 routes).
  // 3.52.0 adds the two operator Affiliates routes (64 routes).
  // 3.53.0 adds the sequence editor and Webhooks settings routes (66 routes).
  // 3.65.0 adds the post plan route (67 routes).
  // 3.67.0 adds the connector consent route (68 routes).
  // 3.70.0 adds the public Start writing route (69 routes).
  assert.equal(validateAppComponentSource(componentSourceValue).length, 1);
  assert.equal(validateAppRouteSource(routeSourceValue).length, 69);
  const paths = new Set(
    /** @type {JsonObject[]} */ (
      /** @type {JsonObject} */ (routeSourceValue).routes
    ).map((route) => route.pathTemplate),
  );
  for (const path of [
    '/',
    '/sign-in',
    '/reader/connect',
    '/start',
    '/start/import',
    '/start/import/{organizationId}/{importId}',
    '/start/{organizationId}/{publicationId}',
    '/sites/{organizationId}/{publicationId}',
    '/sites/{organizationId}/{publicationId}/posts',
    '/sites/{organizationId}/{publicationId}/posts/new',
    '/sites/{organizationId}/{publicationId}/posts/{path}',
    '/sites/{organizationId}/{publicationId}/reviews',
    '/sites/{organizationId}/{publicationId}/look',
    '/sites/{organizationId}/{publicationId}/history',
    '/sites/{organizationId}/{publicationId}/comments',
    '/sites/{organizationId}/{publicationId}/domain',
    '/sites/{organizationId}/{publicationId}/settings',
    '/sites/{organizationId}/{publicationId}/reconnect',
    '/sites/{organizationId}/{publicationId}/handover',
    '/sites/{organizationId}/{publicationId}/changes/{changeId}/preview',
    '/account',
    '/orgs',
    '/orgs/{organizationId}',
    '/orgs/{organizationId}/people',
    '/orgs/{organizationId}/roles',
    '/orgs/{organizationId}/activity',
    '/invitations/accept',
    '/claim',
    '/claim/{token}',
    '/notifications',
    '/following',
    '/sites/{organizationId}/{publicationId}/audience',
    '/t/newsletter/request/{publicationId}',
    '/t/newsletter/confirm/{token}',
    '/t/newsletter/manage/{token}',
    '/platform',
    '/platform/users',
    '/platform/abuse',
    '/platform/abuse/{commentId}',
    '/platform/audit',
    '/platform/configuration',
    '/platform/configuration/{family}',
    '/platform/plans',
    '/platform/plans/{planKey}',
    '/platform/webhooks',
    '/platform/webhooks/{eventId}',
    '/platform/caches',
    '/platform/adapters',
    '/platform/api-keys',
    '/platform/settings',
    '/today',
    '/today/settings',
    '/sites/{organizationId}/{publicationId}/settings/audience/today',
    '/platform/today',
  ]) {
    assert.ok(paths.has(path), path);
  }
  assert.equal(paths.size, 69);
});

test('generated catalogs match the committed projection', async () => {
  const {
    componentSourceValue,
    routeSourceValue,
    openApiOperationIds,
    httpCatalog,
    sourceDesignRevision,
  } = await loadFixtures();
  const { components, routes, authoredMessageCount } = createAppCatalogs(
    componentSourceValue,
    routeSourceValue,
    openApiOperationIds,
    httpCatalog,
    sourceDesignRevision,
  );

  const [committedComponentsText, committedRoutesText] = await Promise.all([
    readFile(COMPONENTS_OUTPUT_PATH, 'utf8'),
    readFile(ROUTES_OUTPUT_PATH, 'utf8'),
  ]);
  assert.deepEqual(JSON.parse(committedComponentsText), components);
  assert.deepEqual(JSON.parse(committedRoutesText), routes);
  // 3.11.0 (reviewed 2026-10-13): five authored recovery messages for the
  // contact-email grant/withdraw and platform contact operations (566 to 571).
  // 3.13.0 (reviewed 2026-10-16): the API keys, settings, claim and handover
  // routes (571 to 629).
  // 3.15.0 (reviewed 2026-10-18): the catalog is the current UI's 44 routes
  // alone (629 to 580).
  // 3.23.0 (reviewed 2026-10-27): the six audience routes (580 to 667).
  // 3.25.0 (reviewed 2026-10-29): the operator Prism console route (667 to 683).
  // 3.34.0 (reviewed 2026-11-04): the three Interview routes (683 to 725).
  // 3.37.0 (reviewed 2026-11-05): the Settings syndication route (725 to 741).
  // 3.43.0 (reviewed 2026-11-06): the four Today routes (741 to 802).
  // 3.48.0 (reviewed 2026-11-13): the two operator interview routes (802 to 820).
  // 3.51.0 (reviewed 2026-11-16): the two Video routes (804 to 833).
  // 3.52.0 (reviewed 2026-11-19): the two operator Affiliates routes (833 to 862).
  // 3.53.0 (reviewed 2026-11-22): the sequence editor and Webhooks settings routes (862 to 891).
  // 3.65.0 (reviewed 2026-12-15): the post plan route (891 to 904).
  // 3.67.0 (reviewed 2026-12-17): the connector consent route (904 to 917).
  // 3.70.0 (reviewed 2026-12-22): the Start writing route (917 to 930).
  assert.equal(authoredMessageCount, 930);
});

test('every route references only registered componentIds and contentKeyIds', async () => {
  const componentsText = await readFile(COMPONENTS_OUTPUT_PATH, 'utf8');
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const components = /** @type {AppComponentCatalog} */ (
    JSON.parse(componentsText)
  );
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText));
  const componentIds = new Set(components.components.map((c) => c.componentId));
  const contentKeyIds = new Set(
    components.contentKeys.map((c) => c.contentKey),
  );
  for (const route of routes.routes) {
    for (const componentId of route.componentIds) {
      assert.ok(
        componentIds.has(componentId),
        `${route.routeId}: ${componentId}`,
      );
    }
    for (const contentKeyId of route.contentKeyIds) {
      assert.ok(
        contentKeyIds.has(contentKeyId),
        `${route.routeId}: ${contentKeyId}`,
      );
    }
  }
});

test('every apiOperationId exists in openapi/openapi.yaml', async () => {
  const { openApiOperationIds } = await loadFixtures();
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText));
  for (const route of routes.routes) {
    for (const operationId of route.apiOperationIds) {
      assert.ok(
        openApiOperationIds.has(operationId),
        `${route.routeId}: ${operationId} is not an OpenAPI operation`,
      );
    }
  }
});

test('routeId and (originClass, pathTemplate) are independently unique', async () => {
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText)).routes;
  const routeIds = routes.map((route) => route.routeId);
  const pairs = routes.map(
    (route) => `${route.originClass}\u0000${route.pathTemplate}`,
  );
  assert.equal(new Set(routeIds).size, routeIds.length);
  assert.equal(new Set(pairs).size, pairs.length);
});

test('componentId and contentKey are independently unique', async () => {
  const componentsText = await readFile(COMPONENTS_OUTPUT_PATH, 'utf8');
  const components = /** @type {AppComponentCatalog} */ (
    JSON.parse(componentsText)
  );
  const componentIds = components.components.map((c) => c.componentId);
  const contentKeyIds = components.contentKeys.map((c) => c.contentKey);
  assert.equal(new Set(componentIds).size, componentIds.length);
  assert.equal(new Set(contentKeyIds).size, contentKeyIds.length);
});

test('the catalog describes only the current UI: every route is an APP route and no retired address remains', async () => {
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText)).routes;
  for (const route of routes) {
    assert.equal(route.originClass, 'APP', route.routeId);
    assert.ok(!route.pathTemplate.startsWith('/v1/'), route.routeId);
    assert.ok(!route.pathTemplate.startsWith('/organizations'), route.routeId);
    // 3.23.0: the only `/t/` addresses are the three accountless newsletter
    // pages the App serves (request, confirm and manage).
    assert.ok(
      !route.pathTemplate.startsWith('/t/') ||
        route.pathTemplate.startsWith('/t/newsletter/'),
      route.routeId,
    );
    assert.ok(!route.pathTemplate.startsWith('/account/'), route.routeId);
  }
  const routeIds = new Set(routes.map((route) => route.routeId));
  for (const retired of [
    'account.recover',
    'account.security',
    'account.connections',
    'account.export',
    'account.closure',
    'organizations',
    'platform.integrations',
    't.invitations.by-token-id',
  ]) {
    assert.ok(!routeIds.has(retired), retired);
  }
  // The token-bearing routes are the claim link and, since 3.23.0, the two
  // accountless newsletter pages whose token is the capability.
  assert.deepEqual(
    routes.filter((route) => route.tokenBearing).map((route) => route.routeId),
    [
      'claim.by-token-id',
      't.newsletter.confirm.by-token-id',
      't.newsletter.manage.by-token-id',
    ],
  );
  for (const route of routes.filter((candidate) =>
    candidate.pathTemplate.startsWith('/t/newsletter/'),
  )) {
    assert.equal(route.originClass, 'APP', route.routeId);
  }
});

test('the one registered component, ValidationSummary, is named by exactly the routes that change something', async () => {
  const componentsText = await readFile(COMPONENTS_OUTPUT_PATH, 'utf8');
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const components = /** @type {AppComponentCatalog} */ (
    JSON.parse(componentsText)
  );
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText)).routes;
  assert.deepEqual(
    components.components.map((component) => component.componentId),
    ['ValidationSummary'],
  );
  const { httpCatalog } = await loadFixtures();
  /** @type {Map<string, string>} */
  const methodByOperationId = new Map(
    /** @type {{operationId: string, method: string}[]} */ (
      httpCatalog.operations
    ).map((operation) => [operation.operationId, operation.method]),
  );
  for (const route of routes) {
    const mutates = route.apiOperationIds.some(
      (operationId) => methodByOperationId.get(operationId) !== 'GET',
    );
    assert.deepEqual(
      route.componentIds,
      mutates ? ['ValidationSummary'] : [],
      route.routeId,
    );
  }
});

test('every route has at least one apiOperationId', async () => {
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText)).routes;
  const emptyRoutes = routes
    .filter((route) => route.apiOperationIds.length === 0)
    .map((route) => route.routeId);
  // 3.15.0: the current UI's `/` lists the person's sites and starts sign-in,
  // so the old exception for the public landing page is gone.
  assert.deepEqual(emptyRoutes, []);
});

test('capabilityKeys is exactly the sorted unique set of non-null capabilityKey values, excluding conditionalCapabilityKeys', async () => {
  const { httpCatalog } = await loadFixtures();
  /** @type {{operationId: string, capabilityKey: string | null}[]} */
  const httpOperations = httpCatalog.operations;
  /** @type {Map<string, string | null>} */
  const capabilityKeyByOperationId = new Map(
    httpOperations.map((operation) => [
      operation.operationId,
      operation.capabilityKey,
    ]),
  );
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText)).routes;
  for (const route of routes) {
    const expected = [
      ...new Set(
        route.apiOperationIds
          .map((operationId) => capabilityKeyByOperationId.get(operationId))
          .filter((capabilityKey) => capabilityKey !== null),
      ),
    ].sort();
    assert.deepEqual(
      route.capabilityKeys,
      expected,
      `${route.routeId}: capabilityKeys must equal the sorted unique non-null capabilityKey set`,
    );
  }
});

test('every content entry has a complete defaultMessage, description, typed placeholders and sensitivity', async () => {
  const componentsText = await readFile(COMPONENTS_OUTPUT_PATH, 'utf8');
  const components = /** @type {AppComponentCatalog} */ (
    JSON.parse(componentsText)
  );
  for (const entry of components.contentKeys) {
    assert.ok(entry.defaultMessage.length > 0);
    assert.ok(entry.description.length > 0);
    assert.equal(typeof entry.placeholders, 'object');
    assert.ok(
      ['PUBLIC', 'AUTHENTICATED', 'SECRET_PROHIBITED'].includes(
        entry.sensitivity,
      ),
    );
  }
});

test('every operation a screen of the current UI calls is bound to a route, and the single deployment read to History', async () => {
  const { httpCatalog } = await loadFixtures();
  const routesText = await readFile(ROUTES_OUTPUT_PATH, 'utf8');
  const routes = /** @type {AppRouteCatalog} */ (JSON.parse(routesText)).routes;
  const history = /** @type {RouteEntry} */ (
    routes.find(
      (route) =>
        route.routeId === 'sites.by-organization-id.by-publication-id.history',
    )
  );
  assert.ok(
    history.apiOperationIds.includes(
      'getOrganizationsByOrganizationIdPublicationsByPublicationIdDeploymentsByGenerationId',
    ),
    'the App mounts the single deployment read on History',
  );
  const bound = new Set(routes.flatMap((route) => route.apiOperationIds));
  /** @type {{operationId: string}[]} */
  const operations = httpCatalog.operations;
  const unbound = operations
    .map((operation) => operation.operationId)
    .filter((operationId) => !bound.has(operationId))
    .sort();
  // Only operations no screen of the current UI calls stay unbound: the health
  // probe, the GitHub App webhook, the three operator demo-site (CLI-only)
  // operations, the two workload (GitHub Actions) endpoints, the reader
  // operations a published blog's own script calls (`/v2/public/**` and the
  // reader token exchange and sign-out), and, since 3.15.0, the operations
  // only the retired UI called: the passkey sign-in ceremony and passkey
  // step-up, identity linking, the data-export read and archive, the OAuth
  // client management, the deployment, domain, repository-change, import and
  // publication-transfer reads it paged through, starting a publish by its own
  // operation, changing the deployment destination and planning a configuration
  // change. Since 3.23.0 also the audience operations a published site's own
  // script calls (the Follow button, the batched counts, the contact form) and
  // the one-click notification unsubscribe a mail provider posts. Since 3.28.0
  // also the two Home overview operations until the App binds them to Home.
  // Since 3.30.0 also the plan, hosting-check, assistance, Galascribe address
  // and domain registration operations until the App binds them.
  // Since 3.29.0 also the preview-context read until the App binds it to the
  // draft preview.
  // Since 3.32.0 also the Brevo webhook, the subscriber import, the document
  // history, the link preview and the comment like until the App binds them.
  // Since 3.35.0 also the change discard until the App binds it.
  // Since 3.50.0 also the GitHub account-by-name read until the App binds it.
  // Since 3.51.0 also the four studio routes (machine caller, never the App).
  // Since 3.52.0 also the affiliate referral post until the App binds it.
  // Since 3.53.0 also the two public poll operations (called by the published
  // site's script, never the App); the subscriber import is now bound to Audience.
  // Since 3.54.0 also the failed-import retry and the unlinked subscriptions
  // read until the App binds them.
  // Since 3.56.0 also the post-action settings read and write until the App
  // binds them to the site settings.
  // Since 3.62.0 also the attention, person-detail and usage reads until the
  // App binds them to the operator console (the four operator writes too).
  // Since 3.64.0 the ads settings pair and the author create are bound (site
  // settings, domain and posts); the preview-context read is bound to posts.
  // Since 3.63.0 also the menu-links pair and the site-profile read until the
  // App binds them to the site settings.
  assert.deepEqual(unbound, [
    // 3.68.0: the organization model key, until the App binds it to settings.
    'deleteOrganizationsByOrganizationIdModelKey',
    'deletePublicCommentsByCommentId',
    'deletePublicCommentsByCommentIdLike',
    'deletePublicPublicationsByPublicationIdAuthorsByAuthorIdFollow',
    'deletePublicPublicationsByPublicationIdContentsByContentIdReactionsByReactionKey',
    'deleteReaderTokensCurrent',
    // 3.73.0: personal drafts wait for the App's screens.
    'deleteSelfDraftsByDraftId',
    // 3.70.0: the Google callback is a browser redirect, never a screen call;
    // the held-site and operator operations wait for the App's screens.
    'getCallbacksGoogleSignIn',
    'getGithubAccountsByAccountLogin',
    'getInternalHealth',
    // 3.67.0: the connector's own OAuth client calls these, never a screen.
    'getOauthAuthorize',
    'getOrganizationsByOrganizationIdMembershipInvitationsByInvitationId',
    'getOrganizationsByOrganizationIdModelKey',
    'getOrganizationsByOrganizationIdPlan',
    'getOrganizationsByOrganizationIdPublicationImports',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdAssistanceRequests',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdContentDocumentsHistory',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdDeployments',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdDomainRegistrations',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdDomainRegistrationsByRegistrationId',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdDomainsByDomainId',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdIndexnowSettings',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdMenuLinks',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdOverview',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdPostActionSettings',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdSiteHostingCheck',
    'getOrganizationsByOrganizationIdPublicationsByPublicationIdTransfersByTransferId',
    'getPlatformAssistanceRequests',
    'getPlatformAttention',
    'getPlatformBillingUnlinkedSubscriptions',
    // 3.74.0: content checks wait for the App's screens.
    'getPlatformContentChecks',
    // 3.75.0: the pictures of checks wait for the App's screens.
    'getPlatformContentChecksByCheckIdPicture',
    'getPlatformContentChecksByCheckIdPictureView',
    'getPlatformDemoSitesByPublicationId',
    'getPlatformDemoSitesPreflight',
    // 3.83.0: the reminder job's key operations; no screen.
    'getPlatformDomainReminders',
    'getPlatformHeldSites',
    'getPlatformOauthClients',
    'getPlatformUsage',
    'getPlatformUsersByPersonId',
    'getPublicPublicationsByPublicationIdAuthorsByAuthorIdFollow',
    'getPublicPublicationsByPublicationIdContentsByContentIdComments',
    'getPublicPublicationsByPublicationIdContentsByContentIdInteractions',
    'getPublicPublicationsByPublicationIdContentsByContentIdPolls',
    'getPublicPublicationsByPublicationIdInteractionCounts',
    'getPublicSharing',
    'getSelfDrafts',
    'getSelfDraftsByDraftId',
    'getSelfExportsByExportId',
    'getSelfExportsByExportIdArchive',
    // 3.77.0: a site key's holder calls these, never a screen.
    'getSite',
    'getSitePosts',
    'getSitePublishesByPublishId',
    'postAuthenticationPasskeyAssertionOptions',
    'postAuthenticationPasskeyAssertions',
    'postCallbacksBrevo',
    'postCallbacksGithubApp',
    'postCallbacksStripe',
    'postOauthRegister',
    'postOauthRevoke',
    'postOauthToken',
    'postOrganizationsByOrganizationIdPublicationImportsByImportIdRetry',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdAssistanceRequests',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdConfigurationChangesPlan',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdContentLinkPreview',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdDomainRegistrations',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdDomainRegistrationsCheck',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdDomainsCheckGalascribeAddress',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdDomainsClaimGalascribeAddress',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdHeldRepository',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterIssuesSendTest',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdNewsletterSubscribersBySubscriberIdResendConfirmation',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdOverviewRefresh',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdPublishes',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryChangesByChangeIdBringUpToDate',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryChangesByChangeIdDiscard',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdRepositoryChangesPlan',
    'postOrganizationsByOrganizationIdPublicationsByPublicationIdSiteProfileFromWebsite',
    'postPlatformAssistanceRequestsByRequestIdClose',
    'postPlatformContentChecksByCheckIdDecision',
    'postPlatformContentChecksByCheckIdVerdict',
    'postPlatformContentChecksClaims',
    'postPlatformDemoSites',
    'postPlatformDomainReminders',
    'postPlatformHeldSitesByPublicationIdTakeDown',
    'postPlatformOauthClients',
    'postPlatformOauthClientsByOauthClientIdRevoke',
    'postPlatformOrganizationsByOrganizationIdOperationsByOperationIdCancel',
    'postPlatformOrganizationsByOrganizationIdPublicationImportsByImportIdRetry',
    'postPublicCommentsByCommentIdAppeals',
    'postPublicCommentsByCommentIdReports',
    'postPublicCommentsByCommentIdRevisions',
    'postPublicNotificationUnsubscribesByToken',
    'postPublicPublicationsByPublicationIdContactMessages',
    'postPublicPublicationsByPublicationIdContentsByContentIdComments',
    'postReaderSignals',
    'postReaderTokens',
    'postSelfAffiliateReferral',
    'postSelfDrafts',
    'postSelfIdentityLinks',
    'postSessionReauthentication',
    'postSitePosts',
    // 3.86.0: also a site key's call.
    'postSitePublishes',
    'postWorkloadsDeploymentReceipts',
    'postWorkloadsGithubReceiptExchanges',
    'postWorkloadsVideoRendersByVideoIdComplete',
    'postWorkloadsVideoRendersByVideoIdFail',
    'postWorkloadsVideoRendersByVideoIdHeartbeat',
    'postWorkloadsVideoRendersClaim',
    'putOrganizationsByOrganizationIdModelKey',
    'putOrganizationsByOrganizationIdPublicationsByPublicationIdDestination',
    'putOrganizationsByOrganizationIdPublicationsByPublicationIdIndexnowSettings',
    'putOrganizationsByOrganizationIdPublicationsByPublicationIdMenuLinks',
    'putOrganizationsByOrganizationIdPublicationsByPublicationIdPostActionSettings',
    'putPlatformOrganizationsByOrganizationIdPublicationsByPublicationIdState',
    'putPlatformUsersByPersonIdState',
    'putPublicCommentsByCommentIdLike',
    'putPublicPublicationsByPublicationIdAuthorsByAuthorIdFollow',
    'putPublicPublicationsByPublicationIdContentsByContentIdPollsByPollIdVote',
    'putPublicPublicationsByPublicationIdContentsByContentIdReactionsByReactionKey',
    'putSelfDraftsByDraftId',
  ]);
});
