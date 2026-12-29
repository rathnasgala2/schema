import {
  ANALYTICS_CONFIG_ID,
  analyticsConfigParts,
} from './s0-analytics-config-schema.mjs';
import { ADS_CONFIG_ID, adsConfigParts } from './s0-ads-config-schema.mjs';
import {
  INTERACTIONS_CONFIG_ID,
  interactionsConfigParts,
} from './s0-interactions-config-schema.mjs';
import {
  KEYWORD_ENUMS,
  MODE_VARIANT_TYPES,
  THEME_TOKEN_CATALOG,
  TOKEN_TYPES,
  TOKEN_VALUE_MAX_LENGTH,
  VALUE_PATTERNS,
} from './internal-semantics/theme-token-grammar.js';
import {
  TEMPLATE_COMPOSITIONS,
  TEMPLATE_COMPOSITION_FIELDS,
  TEMPLATE_COMPOSITION_SCHEMA_ID,
  TEMPLATE_COMPOSITION_SCHEMA_VERSION,
  THEME_COMPOSITION_PROFILES,
} from './internal-semantics/template-composition-contract.js';
import {
  PALETTE_DRIVABLE_KEYS,
  PALETTE_KEY_TYPES,
  PALETTE_MAX_COLOURS_BY_TYPE,
  PALETTE_PROFILE,
  PALETTE_ROLES,
} from '../src/palette.js';

const MANIFEST_MEDIA_TYPES = [
  'text/html; charset=utf-8',
  'text/css; charset=utf-8',
  'text/plain; charset=utf-8',
  'application/javascript; charset=utf-8',
  'application/json; charset=utf-8',
  'application/manifest+json; charset=utf-8',
  'application/atom+xml; charset=utf-8',
  'application/rss+xml; charset=utf-8',
  'application/xml; charset=utf-8',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
  'font/woff2',
  'application/octet-stream',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'video/mp4',
  'video/webm',
  'application/pdf',
];

// SCHEMA-2.17.0: the closed media types an article body may refer to (cover
// image and in-text images/sound/video, pass-through, no derived formats).
// SVG stays refused (arbitrary script), so it is deliberately absent here
// even though MANIFEST_MEDIA_TYPES admits it for the theme's own built
// assets. Split by category (rather than a `pattern`-matched prefix) so the
// per-category byteLength bound below stays fixture-synthesizable.
const CONTENT_IMAGE_MEDIA_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
  'image/gif',
];
const CONTENT_AUDIO_MEDIA_TYPES = [
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
];
const CONTENT_VIDEO_MEDIA_TYPES = ['video/mp4', 'video/webm'];
// SCHEMA-3.32.0: file downloads attached to a post. PDF only; no other
// document, archive or active-content type is admitted.
const CONTENT_FILE_MEDIA_TYPES = ['application/pdf'];
const CONTENT_MEDIA_TYPES = [
  ...CONTENT_IMAGE_MEDIA_TYPES,
  ...CONTENT_AUDIO_MEDIA_TYPES,
  ...CONTENT_VIDEO_MEDIA_TYPES,
  ...CONTENT_FILE_MEDIA_TYPES,
];

const LEGACY_THEME_PACKAGES = [
  '@rathnasgala2/theme-default',
  '@rathnasgala2/theme-amaze',
  '@rathnasgala2/theme-flashy',
  '@rathnasgala2/theme-minimal',
  '@rathnasgala2/theme-zebra',
];
const THEME_PACKAGES = [
  ...LEGACY_THEME_PACKAGES,
  '@rathnasgala2/theme-editorial',
  '@rathnasgala2/theme-storybook',
];

const ADAPTER_PACKAGES = [
  '@rathnasgala2/adapter-local-directory',
  '@rathnasgala2/adapter-github-pages',
  '@rathnasgala2/adapter-do-spaces',
];

const OIDC_CLAIM_CATALOG = [
  'actor',
  'actor_id',
  'aud',
  'event_name',
  'iss',
  'job_workflow_ref',
  'job_workflow_sha',
  'jti',
  'ref',
  'repository',
  'repository_id',
  'repository_owner',
  'repository_owner_id',
  'run_attempt',
  'run_id',
  'run_number',
  'runner_environment',
  'sha',
  'sub',
  'workflow_ref',
  'workflow_sha',
];

/**
 * SCHEMA-3.3.0: the footer attribution switch, shared byte-for-byte by the
 * `appearance` author-source root and the normalized `build-input`
 * appearance (one `$defs/attribution` body, so the shared-definition gate
 * holds). Absent means the "Made with Galascribe" mark is shown.
 *
 * @param {object} language schema construction language
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed attribution object schema
 */
export function createAttributionDefinition({ closedObject }) {
  return closedObject({ showMadeWith: { type: 'boolean' } }, ['showMadeWith'], {
    description:
      'Footer attribution. `showMadeWith: false` omits the "Made with Galascribe" mark; an absent `attribution` means it is shown.',
  });
}

/**
 * SCHEMA-3.10.0: the publication palette the author picks, shared
 * byte-for-byte by the `appearance` author-source root and the normalized
 * `build-input` appearance (one `$defs/semanticTokens` body, so the
 * shared-definition gate holds). Each of the three roles is optional and, when
 * present, carries an explicit light and dark pair of opaque lowercase hex.
 * `{}` means the theme's own default palette.
 *
 * @param {object} language schema construction language
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed palette object schema
 */
export function createSemanticTokensDefinition({ closedObject }) {
  const pick = () =>
    closedObject(
      {
        light: { type: 'string', pattern: '^#[0-9a-f]{6}$' },
        dark: { type: 'string', pattern: '^#[0-9a-f]{6}$' },
      },
      ['light', 'dark'],
    );
  return closedObject(
    Object.fromEntries(PALETTE_ROLES.map((role) => [role, pick()])),
    [],
    {
      description:
        "SCHEMA-3.10.0: the author's publication palette. Each role (accent, canvas, text) is optional; when present it carries both light and dark as opaque lowercase #rrggbb. An absent role uses the theme's default; `{}` selects the theme's default palette entirely.",
    },
  );
}

/**
 * SCHEMA-3.10.0: one `palette.follow` entry of a theme contract. `key` is one
 * of the palette-drivable token keys exported by `src/palette.js` (the single
 * list); each mode lists, per colour literal in that mode's value, the seed
 * role it follows or `null` to stay fixed. The per-type colour counts bound
 * the list lengths; the exact length for the value is enforced by the
 * semantic validator.
 *
 * @param {object} language schema construction language
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed follow-entry schema
 */
export function createPaletteFollowDefinition({ closedObject }) {
  const list = () => ({
    type: 'array',
    items: { enum: [...PALETTE_ROLES, null] },
    minItems: 0,
    maxItems: Math.max(...Object.values(PALETTE_MAX_COLOURS_BY_TYPE)),
  });
  return closedObject(
    {
      key: { enum: [...PALETTE_DRIVABLE_KEYS] },
      light: list(),
      dark: list(),
    },
    ['key', 'light', 'dark'],
    {
      allOf: Object.entries(PALETTE_MAX_COLOURS_BY_TYPE).map(
        ([type, maximum]) => ({
          if: {
            properties: {
              key: {
                enum: PALETTE_DRIVABLE_KEYS.filter(
                  (key) => PALETTE_KEY_TYPES[key] === type,
                ),
              },
            },
            required: ['key'],
          },
          then: {
            properties: {
              light: { maxItems: maximum },
              dark: { maxItems: maximum },
            },
          },
        }),
      ),
      $comment:
        'The semantic validator requires each list length to equal the number of colours in the matching mode value of the named token, and each key to appear at most once.',
    },
  );
}

/**
 * SCHEMA-3.3.0: the Prism edition block, shared byte-for-byte by the
 * `content-frontmatter` author-source root and the normalized `build-input`
 * front matter. An edition is a separate repository document
 * (`content/<slug>.edition.<kind>.md`, `kind: edition`) derived from the
 * article named by `of`; `sourceDigest` is the article body digest the
 * edition was generated from, so a consumer can refuse a stale edition.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed edition object schema
 */
export function createContentEditionDefinition({ ref, closedObject }) {
  return closedObject(
    {
      of: ref('slug'),
      kind: { enum: ['QUICK_READ', 'STANDARD', 'DEEP_DIVE'] },
      sourceDigest: ref('digest'),
      generation: closedObject(
        {
          provider: { enum: ['anthropic'] },
          model: ref('plainLabel'),
          generationId: ref('stableId'),
        },
        ['provider', 'model', 'generationId'],
      ),
      approvedAt: ref('rfc3339'),
    },
    ['of', 'kind', 'sourceDigest', 'generation', 'approvedAt'],
    {
      description:
        'Prism edition of the article whose slug is `of`. `sourceDigest` is the digest of that article body the edition was generated from; an edition whose `sourceDigest` differs from the current article body digest is stale and is not rendered.',
    },
  );
}

/**
 * SCHEMA-3.12.0: the optional per-document search block, shared byte-for-byte
 * by the `content-frontmatter` author-source root and the normalized
 * `build-input` front matter (one `$defs/contentSeo` body).
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, unknown>} closed SEO object schema
 */
export function createContentSeoDefinition({
  ref,
  closedObject,
  graphemeBound,
}) {
  return closedObject(
    {
      title: graphemeBound(ref('plainText'), 1, 70),
      description: graphemeBound(ref('plainText'), 1, 300),
      canonicalUrl: ref('urlHttps'),
      noindex: { type: 'boolean' },
    },
    [],
    {
      description:
        "SCHEMA-3.12.0: optional search overrides for one document. `title` replaces the page title in search results (the site suffix is still appended on non-home pages), `description` replaces the search description, `canonicalUrl` is an absolute HTTPS canonical for syndicated or moved content, and `noindex: true` keeps a listed document out of search engines. Every member is optional; absent members fall back to the document's own title and description.",
    },
  );
}

/** SCHEMA-3.22.0: the closed set of share targets, in the order the Settings checklist lists them. */
export const SHARE_TARGETS = Object.freeze([
  'copy-link',
  'native',
  'x',
  'bluesky',
  'threads',
  'linkedin',
  'facebook',
  'hacker-news',
  'whatsapp',
  'telegram',
  'reddit',
  'email',
]);

/**
 * SCHEMA-3.22.0: the share buttons an article shows, shared byte-for-byte by
 * the `publication` author-source root and the normalized `build-input`
 * publication (one `$defs/sharing` body, so the shared-definition gate holds).
 *
 * @param {object} language schema construction language
 * @param {Function} language.arrayOf bounded-array constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed sharing object schema
 */
export function createSharingDefinition({ arrayOf, closedObject }) {
  return closedObject(
    {
      targets: arrayOf({ enum: [...SHARE_TARGETS] }, 0, 12, true),
    },
    ['targets'],
    {
      description:
        "SCHEMA-3.22.0: the share buttons shown on each article. `targets` is the display order: 0 to 12 unique members of the closed target set; an empty `targets` array means no share buttons. SCHEMA-3.44.0: an absent `sharing` member now means the platform's default share set, resolved at build time by the toolchain from `GET /v2/public/sharing` (it was the Copy link button only); a present `targets` is the site's own ordered list. `native` is shown only where the browser offers the system share sheet; every other target is a plain link to that service's documented share URL. Bookmark is not a share target and is unaffected.",
    },
  );
}

/**
 * SCHEMA-3.44.0: the share buttons in the normalized build input. `targets` is
 * already resolved by the toolchain (the site's own list intersected with the
 * platform catalogue, or the platform default set); `reddit` and `x` are
 * copied from `GET /v2/public/sharing`.
 *
 * @param {object} language schema construction language
 * @param {Function} language.arrayOf bounded-array constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed resolved-sharing object schema
 */
export function createResolvedSharingDefinition({ arrayOf, closedObject }) {
  return closedObject(
    {
      targets: arrayOf({ enum: [...SHARE_TARGETS] }, 0, 12, true),
      reddit: closedObject(
        { community: { type: 'string', pattern: '^[A-Za-z0-9_]{0,21}$' } },
        ['community'],
      ),
      x: closedObject(
        { via: { type: 'string', pattern: '^[A-Za-z0-9_]{0,15}$' } },
        ['via'],
      ),
    },
    ['targets'],
    {
      description:
        "SCHEMA-3.44.0: the share buttons shown on each article. `targets` is the display order and is already resolved by the toolchain: the site's own list intersected with the platform catalogue, or the platform default share set when the site sets none (0 to 12 unique members of the closed target set). Optional `reddit.community` (subreddit name without `r/`; empty means plain submit) and `x.via` (X handle without `@`; empty means none) are copied from the platform.",
    },
  );
}

/**
 * SCHEMA-3.32.0: one site the author recommends, shared byte-for-byte by the
 * `publication` author-source root and the normalized `build-input`
 * publication (one `$defs/recommendation` body, so the shared-definition gate
 * holds).
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} recommendation object schema
 */
export function createRecommendationDefinition({ ref, closedObject }) {
  return closedObject(
    {
      url: ref('urlHttps'),
      title: ref('plainLabel'),
      description: {
        ...ref('plainText'),
        'x-gala-graphemeLength': { maximum: 300 },
      },
      addedOn: {
        type: 'string',
        pattern: '^[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])$',
        description:
          "The day the recommendation was added, YYYY-MM-DD (UTC). It feeds the `created_at` and `updated_at` members of the site's `/.well-known/recommendations.json` entry.",
      },
    },
    ['url', 'title'],
    {
      description: 'SCHEMA-3.32.0: one site the author recommends to readers.',
    },
  );
}

/**
 * SCHEMA-3.32.0: the top-level `recommendations` array member. At most 24;
 * JSON Schema cannot express uniqueness by one member, so consumers enforce
 * that `url` is unique within the array.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.arrayOf array constructor
 * @returns {Record<string, unknown>} recommendations array schema
 */
export function createRecommendationsMember({ ref, arrayOf }) {
  return {
    ...arrayOf(ref('recommendation'), 0, 24, true),
    description:
      'SCHEMA-3.32.0: the sites the author recommends, shown to readers after they subscribe and published as `/.well-known/recommendations.json`. At most 24; `url` is unique within the array. JSON Schema cannot express uniqueness by one member, so consumers enforce it. An absent member means no recommendations.',
  };
}

/**
 * SCHEMA-3.22.0: the newsletter panel, a union of today's link-out shape and
 * the Galascribe-managed shape, shared byte-for-byte by the `publication`
 * author-source root and the normalized `build-input` publication (one
 * `$defs/newsletter` body, so the shared-definition gate holds). The link
 * branch keeps its 3.21 shape (`mode` is optional there, so every existing
 * file stays valid); the Galascribe branch requires `mode: "galascribe"` and
 * carries no `url`. A member naming both modes, or neither, matches no branch.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, unknown>} the `newsletterLink`, `newsletterGalascribe` and `newsletter` definitions
 */
export function createNewsletterDefinitions({
  ref,
  closedObject,
  graphemeBound,
}) {
  return {
    newsletterLink: closedObject(
      {
        mode: { const: 'link' },
        url: ref('urlHttps'),
        title: ref('plainLabel'),
        text: graphemeBound(ref('plainText'), 1, 300),
      },
      ['url', 'title', 'text'],
      {
        description:
          'Link mode: the panel links to an external newsletter. `mode` is optional and `link` when present, so a 3.21 publication still validates.',
      },
    ),
    newsletterGalascribe: closedObject(
      {
        mode: { const: 'galascribe' },
        title: ref('plainLabel'),
        text: graphemeBound(ref('plainText'), 1, 300),
        emailContent: {
          enum: ['card', 'full'],
          description:
            "`card` mails the post title, description, image and a Read the post button; the template renders no email fragment. `full` mails the whole post: for each published post the template renders an email-safe HTML fragment at `/_gala/email/<content id>.html` (`<content id>` is the post's front-matter `id`; absolute URLs and inline-safe markup only; `noindex`; absent from the sitemap, the feeds, the search index and the llms files), which the API fetches after the generation is certified live.",
        },
        replyToOwner: {
          type: 'boolean',
          description:
            "When true, subscribers' replies go to the site owner's contact email; when false the emails carry no Reply-To.",
        },
        welcome: closedObject(
          {
            subject: {
              ...graphemeBound(ref('plainText'), 1, 120),
              pattern: '^[^\\r\\n\\u2028\\u2029]+$',
            },
            body: graphemeBound(ref('plainText'), 1, 2000),
          },
          ['subject', 'body'],
          {
            description:
              'SCHEMA-3.32.0: the welcome email mailed once to a new subscriber after they confirm. `subject` is one line (no line break) of 1 to 120 graphemes; `body` is plain text of 1 to 2000 graphemes. An absent `welcome` member means no welcome email.',
          },
        ),
        afterSignupUrl: {
          ...ref('urlHttps'),
          description:
            'SCHEMA-3.32.0: where the subscriber is sent after they confirm. It must be an https URL; the API applies its own open-redirect rules. An absent member shows the Galascribe confirmation page.',
        },
      },
      ['mode', 'title', 'text', 'emailContent', 'replyToOwner'],
      {
        description:
          'Galascribe mode: the panel is an email field and a Subscribe button. `title` and `text` are the panel heading and sentence; there is no `url`. The API refuses to turn this mode on until the site owner has a postal address in their Account.',
      },
    ),
    newsletter: {
      description:
        'SCHEMA-3.22.0: the newsletter panel. Link mode (`mode` absent or `link`) sends readers to the author\'s own newsletter at `url`; Galascribe mode (`mode: "galascribe"`) collects and mails subscribers itself. An absent `newsletter` member means the panel is off. SCHEMA-3.65.1: the union is flat, one `oneOf` of the two named definitions `newsletterLink` and `newsletterGalascribe`, so a client generator can name both variants.',
      oneOf: [ref('newsletterLink'), ref('newsletterGalascribe')],
    },
  };
}

/**
 * SCHEMA-3.22.0: the contact form. The author-source `publication.contactForm`
 * carries the switches only; the normalized `build-input` copy adds the
 * optional rendered intro (`gala/theme-pages/contact.md`) the way `footerCard`
 * carries its rendered body.
 *
 * @param {object} language schema construction language
 * @param {Function} language.closedObject closed-object constructor
 * @param {Record<string, unknown>} [intro] the normalized `intro` member schema, omitted for the author-source form
 * @returns {Record<string, unknown>} closed contact-form object schema
 */
export function createContactFormDefinition({ closedObject }, intro) {
  return closedObject(
    {
      enabled: { type: 'boolean' },
      fields: closedObject(
        { website: { type: 'boolean' }, phone: { type: 'boolean' } },
        ['website', 'phone'],
      ),
      ...(intro ? { intro } : {}),
    },
    ['enabled', 'fields'],
    {
      description: intro
        ? 'SCHEMA-3.22.0: the normalized contact form. `intro` is the rendered body of the optional `gala/theme-pages/contact.md`, absent when the file is absent (the template then shows its default intro). The template renders the `/contact/` page only when `enabled` is true.'
        : "SCHEMA-3.22.0: the site's contact form. `enabled` turns the form on, and the template renders the `/contact/` page only when it is true. `fields.website` and `fields.phone` add the optional Website and Phone inputs; name, email and message are always present. The intro text is not a member: it is the optional document `gala/theme-pages/contact.md`, and the template shows a default intro when it is absent. An absent `contactForm` means no form. The API, not the schema, limits the form to the Pro and Business plans.",
    },
  );
}

/**
 * The `kind`/`edition` agreement every front matter shape carries: an
 * `edition` block is required exactly when `kind` is `edition`.
 *
 * @returns {Record<string, unknown>} one `allOf` member
 */
export function editionKindRule() {
  return {
    if: {
      properties: { kind: { const: 'edition' } },
      required: ['kind'],
    },
    then: { required: ['edition'] },
    else: { not: { required: ['edition'] } },
  };
}

/**
 * SCHEMA-3.25.0: the `deleteDate` front-matter member, same format as
 * `publishAfterDate`. Shared by the `content-frontmatter` root and the
 * normalized `build-input` content record.
 *
 * @returns {Record<string, unknown>} date string schema
 */
export function createDeleteDateDefinition() {
  return {
    type: 'string',
    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
    description:
      "SCHEMA-3.25.0: the calendar date (`YYYY-MM-DD`, day precision, read in the publication's staggered-release timezone) on or after which Galascribe removes this article from the published site: it leaves every listing, feed, sitemap and search index and its route renders a removed-post notice. Same format as `publishAfter`; it must be later than `publishAfter` and `date` when both exist. The API enforces that rule; the schema only fixes the shape.",
  };
}

/**
 * SCHEMA-3.25.0: listing settings of a publication.
 *
 * @param {object} language schema construction language
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed listing object schema
 */
export function createListingDefinition({ closedObject }) {
  return closedObject(
    { pageSize: { type: 'integer', minimum: 1, maximum: 50 } },
    [],
    {
      description:
        'SCHEMA-3.25.0: listing settings. `pageSize` is the number of posts on each listing page (1 to 50); an absent member means 10.',
    },
  );
}

/**
 * SCHEMA-3.25.0: AI use of the publication's writing, shared by the
 * `publication` root and the normalized `build-input` publication.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed aiRights object schema
 */
export function createAiRightsDefinition({ ref, closedObject }) {
  return closedObject(
    {
      search: { enum: ['allow', 'block'] },
      training: { enum: ['allow', 'block'] },
      licenseUrl: ref('urlHttps'),
    },
    ['search', 'training'],
    {
      description:
        'SCHEMA-3.25.0: how AI systems may use the writing. `search` covers search and answer bots, `training` covers training crawlers. When present it wins over `crawlers.ai`; when absent, `crawlers.ai` allow means both allow and block means both block. `licenseUrl` is the optional https URL of the license terms.',
    },
  );
}

/**
 * SCHEMA-3.25.0: per-page size budgets of a publication.
 *
 * @param {object} language schema construction language
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed performance object schema
 */
export function createPerformanceDefinition({ closedObject }) {
  const bytes = { type: 'integer', minimum: 1024 };
  return closedObject(
    {
      budgets: closedObject(
        { htmlBytes: bytes, cssBytes: bytes, jsBytes: bytes },
        [],
      ),
    },
    [],
    {
      description:
        "SCHEMA-3.25.0: size budgets in bytes, each at least 1024 and optional. `htmlBytes` bounds a page's HTML, `cssBytes` and `jsBytes` bound the sum of the same-origin stylesheets and scripts a page links. A page over budget is reported; a budget never fails a build.",
    },
  );
}

/** SCHEMA-3.26.0: the closed set of Listen episode formats. */
export const LISTEN_FORMATS = Object.freeze([
  'conversation',
  'narration',
  'debate',
  'skit',
]);

/** SCHEMA-3.26.0: the longest Listen episode, in seconds (three hours). */
export const LISTEN_MAX_DURATION_SECONDS = 10_800;

/** SCHEMA-3.26.0: the largest Listen audio file, in bytes (25 MiB). */
export const LISTEN_MAX_AUDIO_BYTES = 26_214_400;

/** SCHEMA-3.26.0: the file extensions a Listen audio path may end in. */
const LISTEN_AUDIO_PATH_PATTERN = '^.+\\.(?:mp3|m4a)$';

/**
 * SCHEMA-3.26.0: the episode length and format members, shared by the
 * author-source and the normalized `listen` of a content record.
 *
 * @returns {Record<string, Record<string, unknown>>} the two member schemas
 */
function listenEpisodeMembers() {
  return {
    durationSeconds: {
      type: 'integer',
      minimum: 1,
      maximum: LISTEN_MAX_DURATION_SECONDS,
      description:
        'Length of the episode in whole seconds, 1 to 10800 (three hours).',
    },
    format: {
      enum: [...LISTEN_FORMATS],
      description:
        'What the episode is: `conversation` (two voices talking the post over), `narration` (one voice reading it), `debate` (two voices taking sides) or `skit` (a scripted scene). The template words its invitation by format.',
    },
  };
}

/**
 * SCHEMA-3.26.0: the publication's Listen switch. The author-source form
 * (`$defs/listen` in `publication`) writes the podcast cover as a
 * repository-relative path; the normalized form (`$defs/listenNormalized` in
 * `build-input`, a distinct name so the shared-definition gate holds) carries
 * the cover as a resolved file `{path, sourceDigest}` like every other site
 * image. The two differ only in `podcast.cover`.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @param {boolean} [resolvedCover] true for the normalized form
 * @returns {Record<string, unknown>} closed listen object schema
 */
export function createListenDefinition(
  { ref, closedObject, graphemeBound },
  resolvedCover = false,
) {
  return closedObject(
    {
      enabled: { type: 'boolean' },
      podcast: closedObject(
        {
          enabled: { type: 'boolean' },
          category: {
            type: 'string',
            minLength: 1,
            maxLength: 60,
            description:
              "The podcast category, as one of Apple Podcasts' category names, for example `Technology`.",
          },
          explicit: { type: 'boolean' },
          cover: {
            ...ref(resolvedCover ? 'resolvedFile' : 'repoRelativePath'),
            description: resolvedCover
              ? 'The resolved podcast cover file: its repository-relative path and source digest, like the other site images. Apple Podcasts and Spotify want a square JPEG or PNG between 1400 and 3000 pixels on a side; the template packet records the rule it checks.'
              : 'Repository-relative path of the podcast cover image, resolved as an inventoried image like the other site images. Apple Podcasts and Spotify want a square JPEG or PNG between 1400 and 3000 pixels on a side; the template packet records the rule it checks.',
          },
          description: graphemeBound(ref('plainText'), 1, 600),
          ownerEmail: {
            type: 'string',
            minLength: 3,
            maxLength: 320,
            pattern: '^[^@\\s]+@[^@\\s]+$',
            description:
              'The email address the podcast directories contact about the show: one address, not a name list.',
          },
        },
        ['enabled', 'category', 'explicit', 'cover'],
        {
          description:
            'SCHEMA-3.53.0: the podcast feed of the Listen episodes. With `enabled: true` (and `listen.enabled` true and at least one published article with Listen audio) the template emits `/feed/podcast.xml`. `description` and `ownerEmail` are optional.',
        },
      ),
    },
    ['enabled'],
    {
      description:
        "SCHEMA-3.26.0: the site's Listen setting. `enabled: true` offers the audio version of the posts that have one: the template adds a Listen button to the top bar, a small invitation on each post with audio and a playlist on the home page, and ships its script only while at least one published article carries a `listen` member. An absent `listen` means off. The API, not the schema, limits turning it on to the Pro and Business plans. SCHEMA-3.53.0: the optional `podcast` member configures the podcast feed.",
    },
  );
}

/**
 * SCHEMA-3.26.0: the audio version of an article, as the author writes it in
 * front matter.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed content listen object schema
 */
export function createContentListenDefinition({ ref, closedObject }) {
  return closedObject(
    {
      audio: {
        ...ref('repoRelativePath'),
        pattern: LISTEN_AUDIO_PATH_PATTERN,
        description:
          'Repository-relative path of the audio file: an `.mp3` or `.m4a` file that sits under one of the repository `assetRoots`. The schema fixes the shape and the extension; the publish toolchain checks the asset root, that the file exists and is a regular file, that it sniffs as MP3 or M4A and the size limits.',
      },
      ...listenEpisodeMembers(),
    },
    ['audio', 'durationSeconds', 'format'],
    {
      description:
        'SCHEMA-3.26.0: the audio version of this article. All three members are required. `listen` is allowed only when `kind` is `article`. It has an effect only while the publication has `listen.enabled` true.',
    },
  );
}

/**
 * SCHEMA-3.26.0: one resolved Listen audio file of the normalized `build-input`
 * content record. It is its own definition: the image-only resolved-media
 * shapes are not widened.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed listen audio object schema
 */
export function createListenAudioDefinition({ ref, closedObject }) {
  return closedObject(
    {
      sourcePath: {
        ...ref('repoRelativePath'),
        pattern: LISTEN_AUDIO_PATH_PATTERN,
      },
      mediaType: {
        enum: ['audio/mpeg', 'audio/mp4'],
        description:
          'What the toolchain sniffed: `audio/mpeg` for an MP3 file, `audio/mp4` for an M4A file.',
      },
      bytes: {
        type: 'integer',
        minimum: 1,
        maximum: LISTEN_MAX_AUDIO_BYTES,
        description:
          'Size of the file in bytes, 1 to 26214400 (25 MiB), which must equal the size of the file in the source tree.',
      },
      sha256: ref('digest'),
    },
    ['sourcePath', 'mediaType', 'bytes', 'sha256'],
    {
      description:
        'SCHEMA-3.26.0: one resolved audio file. `sha256` is the digest of the file bytes and must equal the file digest in the source tree; the file belongs to the source closure like any other asset.',
    },
  );
}

/**
 * SCHEMA-3.26.0: the audio version of an article in the normalized
 * `build-input` content record, with `audio` resolved to a file in the source
 * tree. Absent when the article has none.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed normalized content listen schema
 */
export function createContentListenNormalizedDefinition({ ref, closedObject }) {
  return closedObject(
    {
      audio: ref('listenAudio'),
      ...listenEpisodeMembers(),
    },
    ['audio', 'durationSeconds', 'format'],
    {
      description:
        'SCHEMA-3.26.0: the normalized audio version of an article. It appears only on a `kind: article` record and is absent when the article has none.',
    },
  );
}

/**
 * Create the `listen` shape rule: the member is allowed only on an article.
 *
 * @returns {Record<string, unknown>} one `allOf` member
 */
export function listenRule() {
  return {
    if: { required: ['listen'] },
    then: {
      properties: { kind: { const: 'article' } },
      required: ['kind'],
    },
  };
}

/**
 * SCHEMA-3.64.0: the sharing overrides of one post, shared byte-for-byte by the
 * `content-frontmatter` author-source root and the normalized `build-input`
 * front matter (one `$defs/contentSocial` body).
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, unknown>} closed social object schema
 */
export function createContentSocialDefinition({
  ref,
  closedObject,
  graphemeBound,
}) {
  return closedObject(
    {
      title: graphemeBound(ref('plainText'), 1, 200),
      description: graphemeBound(ref('plainText'), 1, 500),
      shareUrl: ref('urlHttps'),
    },
    [],
    {
      anyOf: [
        { required: ['title'] },
        { required: ['description'] },
        { required: ['shareUrl'] },
      ],
      description:
        "SCHEMA-3.64.0: how this post looks and is shared on social networks. `title` replaces `og:title` and `twitter:title` only, `description` replaces `og:description` and `twitter:description` only, and `shareUrl` is the address the share buttons share instead of the post's own address. At least one member is required. `seo.title` and `seo.description` keep their meaning (search title and description).",
    },
  );
}

/**
 * SCHEMA-3.64.0: one framed widget shown after the post body, shared by the
 * `content-frontmatter` author-source root and the normalized `build-input`
 * front matter (one `$defs/contentEmbed` body).
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, unknown>} closed embed object schema
 */
export function createContentEmbedDefinition({
  ref,
  closedObject,
  graphemeBound,
}) {
  return closedObject(
    {
      url: ref('urlHttps'),
      title: graphemeBound(ref('plainText'), 1, 120),
      width: { type: 'integer', minimum: 120, maximum: 1600 },
      height: { type: 'integer', minimum: 80, maximum: 1600 },
    },
    ['url', 'title'],
    {
      description:
        "SCHEMA-3.64.0: one framed widget shown after the post body. `url` is an https address whose origin must be in the publication's `embeds.allowedOrigins` (the build and the API check that; the schema only fixes the shape). `title` is the frame's accessible name. `width` (120 to 1600) and `height` (80 to 1600) are optional pixel sizes.",
    },
  );
}

/**
 * SCHEMA-3.64.0: the origins a publication allows for post embeds, shared
 * byte-for-byte by the `publication` author-source root and the normalized
 * `build-input` publication (one `$defs/embeds` body).
 *
 * @param {object} language schema construction language
 * @param {Function} language.arrayOf bounded-array constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} closed embeds object schema
 */
export function createEmbedsDefinition({ arrayOf, closedObject }) {
  return closedObject(
    {
      allowedOrigins: arrayOf(
        {
          type: 'string',
          maxLength: 262,
          pattern: '^https://[a-z0-9.-]+(:[0-9]{1,5})?$',
        },
        1,
        16,
        true,
      ),
    },
    ['allowedOrigins'],
    {
      description:
        'SCHEMA-3.64.0: the https origins a post may frame with its `embed` member, 1 to 16 unique origins, each with no path, query or credentials, for example `https://example.com` or `https://example.com:8443`. A post `embed` whose origin is not listed fails the build and the API check. An absent member means no post may embed.',
    },
  );
}

/** SCHEMA-3.55.0: the post summary description shared by every frontmatter schema. */
export const SUMMARY_DESCRIPTION =
  'SCHEMA-3.55.0: a short plain-text summary of the article, 1 to 500 graphemes, shown in a box above the body. `summary` is allowed only when `kind` is `article`. It does not replace `description`.';

/**
 * SCHEMA-3.55.0: the article's question-and-answer list. Shared by the
 * `content-frontmatter` root and the normalized `build-input` content record.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.arrayOf bounded array constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, unknown>} bounded array of closed question objects
 */
export function createContentFaqDefinition({
  ref,
  arrayOf,
  closedObject,
  graphemeBound,
}) {
  return {
    ...arrayOf(
      closedObject(
        {
          question: graphemeBound(ref('plainText'), 1, 200),
          answer: graphemeBound(ref('plainText'), 1, 1000),
        },
        ['question', 'answer'],
      ),
      1,
      20,
    ),
    description:
      'SCHEMA-3.55.0: the questions and answers of this article, 1 to 20 items, each a closed `{ question, answer }` object with both members required. `question` is plain text of 1 to 200 graphemes; `answer` is plain text of 1 to 1000 graphemes and may contain line feeds. `faq` is allowed only when `kind` is `article`.',
  };
}

/**
 * Create the `summary` shape rule: the member is allowed only on an article.
 *
 * @returns {Record<string, unknown>} one `allOf` member
 */
export function summaryRule() {
  return {
    if: { required: ['summary'] },
    then: {
      properties: { kind: { const: 'article' } },
      required: ['kind'],
    },
  };
}

/**
 * Create the `faq` shape rule: the member is allowed only on an article.
 *
 * @returns {Record<string, unknown>} one `allOf` member
 */
export function faqRule() {
  return {
    if: { required: ['faq'] },
    then: {
      properties: { kind: { const: 'article' } },
      required: ['kind'],
    },
  };
}

/**
 * SCHEMA-3.56.0: where a `link` post action points: an absolute `https://` URL
 * (no credentials) or a path on the site that starts with a single `/`. At
 * most 2048 characters either way. One pattern carries both rules, so every
 * consumer validates the same string.
 *
 * @returns {Record<string, unknown>} URL-or-site-path schema
 */
export function createPostActionUrlDefinition() {
  return {
    type: 'string',
    maxLength: 2048,
    pattern: '^(?:https://(?![^/?#]*@)|/(?!/))[^\\s\\u0000-\\u001f\\u007f]*$',
    description:
      'SCHEMA-3.56.0: where a `link` post action points: an absolute `https://` URL without embedded credentials, or a site path that starts with a single `/` (a leading `//` is refused), with no whitespace or control character anywhere. At most 2048 characters.',
  };
}

/**
 * SCHEMA-3.56.0: the end-of-post action, a union on `kind`. Shared by the
 * `publication` root (`postAction`), the `content-frontmatter` root (`action`)
 * and the normalized `build-input` publication and content record, so the
 * shared-definition gate holds.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, unknown>} the `postActionFollow`, `postActionNewsletter`, `postActionLink` and `postAction` definitions
 */
export function createPostActionDefinitions({
  ref,
  closedObject,
  graphemeBound,
}) {
  const heading = graphemeBound(ref('plainLabel'), 1, 80);
  const text = graphemeBound(ref('plainText'), 1, 280);
  return {
    postActionFollow: closedObject(
      { kind: { const: 'follow' }, heading, text },
      ['kind'],
    ),
    postActionNewsletter: closedObject(
      { kind: { const: 'newsletter' }, heading, text },
      ['kind'],
    ),
    postActionLink: closedObject(
      {
        kind: { const: 'link' },
        heading,
        text,
        label: graphemeBound(ref('plainLabel'), 1, 40),
        url: ref('postActionUrl'),
      },
      ['kind', 'label', 'url'],
    ),
    postAction: {
      description:
        'SCHEMA-3.56.0: the one action shown after a post: `follow` (the Follow button), `newsletter` (the newsletter panel, which works with any newsletter on the site, in Galascribe mode or link mode) or `link` (a button to `url`). `heading` and `text` are optional plain text; `label` and `url` are required for `link`. An absent member means no block. SCHEMA-3.56.1: the union is flat, one `oneOf` of the three named definitions `postActionFollow`, `postActionNewsletter` and `postActionLink`.',
      oneOf: [
        ref('postActionFollow'),
        ref('postActionNewsletter'),
        ref('postActionLink'),
      ],
    },
  };
}

/**
 * SCHEMA-3.56.0: a post's own `action`: the site's action shape, or
 * `{ kind: "none" }` to hide the block on this post. SCHEMA-3.56.1: one flat
 * `oneOf` of the four named definitions, so client generators see no union
 * inside a union.
 *
 * @param {object} language schema construction language
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.closedObject closed-object constructor
 * @returns {Record<string, unknown>} the `postActionNone` and `contentAction` definitions
 */
export function createContentActionDefinitions({ ref, closedObject }) {
  return {
    postActionNone: closedObject({ kind: { const: 'none' } }, ['kind']),
    contentAction: {
      description:
        'SCHEMA-3.56.0: the action shown after this article, overriding the site\'s `postAction`: any `postAction` shape, or `{ "kind": "none" }` to show no block on this article. Absent means the site\'s `postAction`. `action` is allowed only when `kind` is `article`.',
      oneOf: [
        ref('postActionFollow'),
        ref('postActionNewsletter'),
        ref('postActionLink'),
        ref('postActionNone'),
      ],
    },
  };
}

/**
 * Create the `action` shape rule: the member is allowed only on an article.
 *
 * @returns {Record<string, unknown>} one `allOf` member
 */
export function actionRule() {
  return {
    if: { required: ['action'] },
    then: {
      properties: { kind: { const: 'article' } },
      required: ['kind'],
    },
  };
}

/** SCHEMA-3.21.0 `translationOf` description shared by every frontmatter schema. */
export const TRANSLATION_OF_DESCRIPTION =
  "SCHEMA-3.21.0: the slug of the article this document translates. The group is that article (the primary, in the publication's default language) plus every document naming it. The target must exist in the same content root, be `kind: article`, carry a different `language`, and must not itself carry `translationOf`; at most one document per language per group. A translation's default route is `/<language lowercased>/<primary slug>/` unless `route` is set. The API enforces the cross-document rules; the schema only fixes the shape: `translationOf` is allowed only when `kind` is `article` and never together with `edition`.";

/**
 * Create the `translationOf` shape rule.
 *
 * @returns {Record<string, unknown>} one `allOf` member
 */
export function translationOfRule() {
  return {
    if: { required: ['translationOf'] },
    then: {
      properties: { kind: { const: 'article' } },
      required: ['kind'],
      not: { required: ['edition'] },
    },
  };
}

/**
 * Create the S0-T03 composition and build schemas, including the additive
 * Editorial composition and theme-contract branches.
 *
 * @param {object} language schema construction language
 * @param {Function} language.rootSchema root-schema constructor
 * @param {Function} language.ref local-definition reference constructor
 * @param {Function} language.arrayOf bounded-array constructor
 * @param {Function} language.closedObject closed-object constructor
 * @param {Function} language.graphemeBound grapheme-bound constructor
 * @returns {Record<string, Record<string, unknown>>} schemas by output filename
 */
export function createCompositionBuildSchemas(language) {
  const { rootSchema, ref, arrayOf, closedObject, graphemeBound } = language;
  const interactionsParts = interactionsConfigParts(language);
  const analyticsParts = analyticsConfigParts(language);
  const adsParts = adsConfigParts();

  const npmPackageName = {
    type: 'string',
    minLength: 1,
    maxLength: 214,
    pattern:
      '^(?:[a-z0-9][a-z0-9._-]*|@[a-z0-9][a-z0-9._-]*/[a-z0-9][a-z0-9._-]*)$',
    'x-gala-utf8ByteLength': { maximum: 214 },
  };

  const int64 = {
    type: 'string',
    pattern: '^(?:0|-?[1-9][0-9]*)$',
    format: 'gala-int64',
    description:
      'Canonical signed 64-bit decimal string; range is checked by the semantic validator.',
  };

  const nonNegativeInt64 = {
    type: 'string',
    pattern: '^(?:0|[1-9][0-9]*)$',
    format: 'gala-int64',
    description:
      'Canonical non-negative signed-64-bit decimal string; range is checked by the semantic validator.',
  };

  const positiveInt64 = {
    type: 'string',
    minLength: 1,
    maxLength: 19,
    pattern: '^[1-9][0-9]*$',
    format: 'gala-positive-int64',
    'x-gala-maximum': '9223372036854775807',
  };

  const spdxExpression = {
    type: 'string',
    minLength: 1,
    maxLength: 128,
    pattern: '^[\\x20-\\x7E]+$',
    format: 'gala-spdx-expression',
    'x-gala-utf8ByteLength': { minimum: 1, maximum: 128 },
  };

  const githubPositiveDecimal = {
    type: 'string',
    minLength: 1,
    maxLength: 20,
    pattern: '^[1-9][0-9]{0,19}$',
    format: 'gala-github-positive-uint64',
    'x-gala-maximum': '18446744073709551615',
  };

  const packageIdentity = closedObject(
    {
      package: ref('npmPackageName'),
      version: ref('semver'),
      integrity: ref('digest'),
      registry: ref('urlHttps'),
    },
    ['package', 'version', 'integrity', 'registry'],
  );

  const lockedPackage = closedObject(
    {
      package: ref('npmPackageName'),
      version: ref('semver'),
      integrity: ref('digest'),
      registry: ref('urlHttps'),
      contractVersion: ref('semver'),
      compatibleWith: ref('semverRange'),
    },
    [
      'package',
      'version',
      'integrity',
      'registry',
      'contractVersion',
      'compatibleWith',
    ],
  );

  const lockedTemplate = closedObject(
    {
      package: ref('npmPackageName'),
      version: ref('semver'),
      integrity: ref('digest'),
      registry: ref('urlHttps'),
      contractVersion: ref('semver'),
      compatibleWith: ref('semverRange'),
      templateModules: { const: [] },
    },
    [
      'package',
      'version',
      'integrity',
      'registry',
      'contractVersion',
      'compatibleWith',
      'templateModules',
    ],
  );

  const dependencyEdge = closedObject(
    { from: ref('packageExact'), to: ref('packageExact') },
    ['from', 'to'],
  );

  const selectedThemePackage = {
    allOf: [
      ref('packageIdentity'),
      { properties: { package: { enum: THEME_PACKAGES } } },
    ],
  };

  const selectedLockedThemePackage = {
    allOf: [
      ref('lockedPackage'),
      { properties: { package: { enum: THEME_PACKAGES } } },
    ],
  };

  const selectedAdapterPackage = {
    allOf: [
      ref('packageIdentity'),
      { properties: { package: { enum: ADAPTER_PACKAGES } } },
    ],
  };

  const selectedLockedAdapterPackage = {
    allOf: [
      ref('lockedPackage'),
      { properties: { package: { enum: ADAPTER_PACKAGES } } },
    ],
  };

  const publisherPackages = {
    type: 'array',
    prefixItems: [
      {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/publish-action' },
            },
          },
        ],
      },
      {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/publish-kernel' },
            },
          },
        ],
      },
      {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/adapter-protocol' },
            },
          },
        ],
      },
      selectedAdapterPackage,
    ],
    items: false,
    minItems: 4,
    maxItems: 4,
  };

  const lockedPublisherPackages = {
    type: 'array',
    prefixItems: [
      {
        allOf: [
          ref('lockedPackage'),
          {
            properties: {
              package: { const: '@rathnasgala2/publish-action' },
            },
          },
        ],
      },
      {
        allOf: [
          ref('lockedPackage'),
          {
            properties: {
              package: { const: '@rathnasgala2/publish-kernel' },
            },
          },
        ],
      },
      {
        allOf: [
          ref('lockedPackage'),
          {
            properties: {
              package: { const: '@rathnasgala2/adapter-protocol' },
            },
          },
        ],
      },
      selectedLockedAdapterPackage,
    ],
    items: false,
    minItems: 4,
    maxItems: 4,
  };

  /**
   * @param {string} type token value type
   * @param {string} pattern anchored grammar
   * @returns {Record<string, unknown>} conditional rule
   */
  const patternRule = (type, pattern) => ({
    if: { properties: { type: { const: type } }, required: ['type'] },
    then: {
      properties: { light: { pattern }, dark: { pattern } },
    },
  });
  const themeToken = closedObject(
    {
      key: { enum: THEME_TOKEN_CATALOG.map(([key]) => key) },
      type: { enum: [...TOKEN_TYPES] },
      light: { type: 'string', maxLength: TOKEN_VALUE_MAX_LENGTH },
      dark: { type: 'string', maxLength: TOKEN_VALUE_MAX_LENGTH },
    },
    ['key', 'type', 'light', 'dark'],
    {
      allOf: [
        ...Object.entries(VALUE_PATTERNS).map(([type, pattern]) =>
          patternRule(type, pattern),
        ),
      ],
      $comment: `Every value is checked against its type's allow-list grammar; keyword tokens carry a per-key enum on their tokens position. Only ${MODE_VARIANT_TYPES.join(', ')} tokens may differ between light and dark; every other type must be byte-equal in both modes (enforced by the semantic validator). Font-family components are each limited to 64 ASCII bytes.`,
    },
  );

  const compositionFields =
    /** @type {readonly (keyof (typeof TEMPLATE_COMPOSITIONS)['editorial'])[]} */ (
      TEMPLATE_COMPOSITION_FIELDS
    );
  const compositionProperties = Object.fromEntries(
    compositionFields.map((field) => [
      field,
      {
        enum: [
          ...new Set(
            Object.values(TEMPLATE_COMPOSITIONS).map(
              (composition) => composition[field],
            ),
          ),
        ],
      },
    ]),
  );
  const compositionBranches = Object.values(TEMPLATE_COMPOSITIONS).map(
    (composition) => ({
      properties: Object.fromEntries(
        compositionFields.map((field) => [
          field,
          { const: composition[field] },
        ]),
      ),
      required: [...compositionFields],
    }),
  );
  const templateComposition = {
    oneOf: Object.values(TEMPLATE_COMPOSITIONS).map((composition) =>
      closedObject(
        {
          schemaId: { const: TEMPLATE_COMPOSITION_SCHEMA_ID },
          schemaVersion: { const: TEMPLATE_COMPOSITION_SCHEMA_VERSION },
          ...Object.fromEntries(
            compositionFields.map((field) => [
              field,
              { const: composition[field] },
            ]),
          ),
        },
        ['schemaId', 'schemaVersion', ...compositionFields],
      ),
    ),
  };

  const themeTokens = {
    type: 'array',
    prefixItems: THEME_TOKEN_CATALOG.map(([key, type]) => ({
      allOf: [
        ref('themeToken'),
        {
          properties: {
            key: { const: key },
            type: { const: type },
            ...(type === 'keyword'
              ? {
                  light: { enum: [...(KEYWORD_ENUMS[key] ?? [])] },
                  dark: { enum: [...(KEYWORD_ENUMS[key] ?? [])] },
                }
              : {}),
          },
        },
      ],
    })),
    items: false,
    minItems: THEME_TOKEN_CATALOG.length,
    maxItems: THEME_TOKEN_CATALOG.length,
  };

  const passiveAsset = closedObject(
    {
      path: ref('repoRelativePath'),
      mediaType: {
        enum: [
          'text/css',
          'font/woff2',
          'image/png',
          'image/jpeg',
          'image/webp',
          'image/avif',
          'image/svg+xml',
        ],
      },
      byteLength: ref('nonNegativeInt64'),
      sha256: ref('digest'),
      license: ref('spdxExpression'),
    },
    ['path', 'mediaType', 'byteLength', 'sha256', 'license'],
  );

  const themeBudgets = closedObject(
    {
      maximumFileBytes: ref('positiveInt64'),
      maximumTotalBytes: ref('positiveInt64'),
      maximumFiles: { type: 'integer', minimum: 1, maximum: 512 },
    },
    ['maximumFileBytes', 'maximumTotalBytes', 'maximumFiles'],
  );

  const resolvedFile = closedObject(
    { path: ref('repoRelativePath'), sourceDigest: ref('digest') },
    ['path', 'sourceDigest'],
  );

  const manifestRenderPolicyIdentity = closedObject(
    {
      name: { const: 'gala-render-policy' },
      version: ref('semver'),
      digest: ref('digest'),
    },
    ['name', 'version', 'digest'],
  );

  const renderableBody = closedObject(
    {
      sourcePath: ref('repoRelativePath'),
      sourceDigest: ref('digest'),
      bodyMediaType: { const: 'text/html' },
      body: { type: 'string', minLength: 0, maxLength: 2_000_000 },
      bodyDigest: ref('digest'),
      renderPolicy: ref('manifestRenderPolicyIdentity'),
    },
    [
      'sourcePath',
      'sourceDigest',
      'bodyMediaType',
      'body',
      'bodyDigest',
      'renderPolicy',
    ],
  );

  const resolvedMedia = closedObject(
    {
      file: ref('resolvedFile'),
      alt: graphemeBound({ type: 'string' }, 0, 300),
      role: { enum: ['informative', 'decorative'] },
    },
    ['file', 'alt', 'role'],
    {
      allOf: [
        {
          if: {
            properties: { role: { const: 'decorative' } },
            required: ['role'],
          },
          then: { properties: { alt: { const: '' } } },
          else: { properties: { alt: { minLength: 1 } } },
        },
      ],
    },
  );

  const socialLink = closedObject(
    {
      type: {
        enum: [
          'website',
          'email',
          'github',
          'linkedin',
          'mastodon',
          'bluesky',
          'x',
          'youtube',
          'other',
        ],
      },
      uri: { type: 'string', minLength: 1, maxLength: 2048 },
      label: ref('plainLabel'),
    },
    ['type', 'uri'],
    {
      allOf: [
        {
          if: {
            properties: { type: { const: 'email' } },
            required: ['type'],
          },
          then: {
            properties: {
              uri: { type: 'string', format: 'uri', pattern: '^mailto:' },
            },
          },
          else: { properties: { uri: ref('urlHttps') } },
        },
      ],
    },
  );

  const localizedAuthor = closedObject(
    {
      language: ref('bcp47'),
      displayName: graphemeBound(ref('plainText'), 1, 120),
      biography: graphemeBound(ref('plainText'), 0, 2000),
    },
    ['language', 'displayName', 'biography'],
  );

  const navigationConstraint = {
    allOf: [
      {
        if: {
          properties: { type: { const: 'internal' } },
          required: ['type'],
        },
        then: {
          required: ['route'],
          not: { required: ['url'] },
        },
        else: {
          required: ['url'],
          not: { required: ['route'] },
        },
      },
    ],
  };

  const navigationLeaf = closedObject(
    {
      type: { enum: ['internal', 'external'] },
      label: ref('plainLabel'),
      route: ref('canonicalRoute'),
      url: ref('urlHttps'),
      children: { const: [] },
    },
    ['type', 'label', 'children'],
    navigationConstraint,
  );

  const navigationItem = closedObject(
    {
      type: { enum: ['internal', 'external'] },
      label: ref('plainLabel'),
      route: ref('canonicalRoute'),
      url: ref('urlHttps'),
      children: arrayOf(ref('navigationLeaf'), 0, 20),
    },
    ['type', 'label', 'children'],
    navigationConstraint,
  );

  const colorMode = closedObject(
    {
      allowed: arrayOf({ enum: ['light', 'dark', 'system'] }, 1, 3, true),
      default: { enum: ['light', 'dark', 'system'] },
    },
    ['allowed', 'default'],
    {
      allOf: ['light', 'dark', 'system'].map((mode) => ({
        if: {
          properties: { default: { const: mode } },
          required: ['default'],
        },
        then: {
          properties: {
            allowed: { contains: { const: mode }, type: 'array' },
          },
        },
      })),
      $comment:
        'The semantic validator requires default to be a member of allowed, and enforces canonical set ordering for allowed.',
    },
  );

  const semanticTokens = createSemanticTokensDefinition(language);

  const normalizedSource = {
    oneOf: [
      closedObject(
        {
          kind: { const: 'authored' },
          sourcePath: ref('repoRelativePath'),
          sourceDigest: ref('digest'),
        },
        ['kind', 'sourcePath', 'sourceDigest'],
      ),
      closedObject(
        {
          kind: { const: 'built-in-default' },
          defaultId: ref('urn'),
          defaultDigest: ref('digest'),
        },
        ['kind', 'defaultId', 'defaultDigest'],
      ),
    ],
  };

  const policyPageNormalized = closedObject(
    {
      title: graphemeBound(ref('plainText'), 1, 80),
      body: ref('renderableBody'),
    },
    ['title', 'body'],
  );

  const policiesNormalized = closedObject(
    {
      terms: ref('policyPageNormalized'),
      privacy: ref('policyPageNormalized'),
      translations: {
        ...arrayOf(ref('policiesTranslationNormalized'), 1, 32),
        description:
          'SCHEMA-3.82.0: Terms and Privacy from `gala/theme-pages/terms.<language>.md` and `privacy.<language>.md`, served at `/<language>/terms/` and `/<language>/privacy/`. One entry per language, never the default language. A translated About page is not here: it is a `content` record whose `sourcePath` is `gala/theme-pages/about.<language>.md`.',
      },
    },
    ['terms', 'privacy'],
  );

  const publicationTranslation = closedObject(
    {
      language: ref('bcp47'),
      title: graphemeBound(ref('plainText'), 1, 200),
      description: graphemeBound(ref('plainText'), 1, 500),
    },
    ['language', 'title', 'description'],
  );

  const policyPageTranslationNormalized = closedObject(
    {
      title: graphemeBound(ref('plainText'), 1, 80),
      body: ref('renderableBody'),
    },
    ['body'],
  );

  const policiesTranslationNormalized = {
    ...closedObject(
      {
        language: ref('bcp47'),
        terms: ref('policyPageTranslationNormalized'),
        privacy: ref('policyPageTranslationNormalized'),
      },
      ['language'],
    ),
    anyOf: [{ required: ['terms'] }, { required: ['privacy'] }],
  };

  const publicationNormalized = closedObject(
    {
      id: ref('stableId'),
      slug: ref('slug'),
      title: graphemeBound(ref('plainText'), 1, 200),
      description: graphemeBound(ref('plainText'), 1, 500),
      canonicalBase: ref('urlHttps'),
      defaultLanguage: ref('bcp47'),
      translations: {
        ...arrayOf(ref('publicationTranslation'), 0, 32),
        description:
          "SCHEMA-3.82.0: the site's title and description in other languages, as `gala/publication.json` carries them. One entry per language, never `defaultLanguage`.",
      },
      authorIds: arrayOf(ref('stableId'), 1, 32),
      contactAuthorId: ref('stableId'),
      socialLinks: arrayOf(ref('socialLink'), 0, 32),
      recommendations: createRecommendationsMember({ ref, arrayOf }),
      defaultImage: ref('resolvedFile'),
      profile: closedObject(
        { route: ref('canonicalRoute'), body: ref('renderableBody') },
        ['route', 'body'],
      ),
      footerCard: closedObject(
        {
          enabled: { type: 'boolean' },
          heading: graphemeBound(ref('plainText'), 1, 120),
          body: ref('renderableBody'),
          authorIds: arrayOf(ref('stableId'), 1, 32),
        },
        ['enabled', 'heading', 'body', 'authorIds'],
      ),
      crawlers: closedObject({ ai: { enum: ['allow', 'block'] } }, ['ai']),
      listing: ref('listing'),
      aiRights: ref('aiRights'),
      performance: ref('performance'),
      newsletter: ref('newsletter'),
      postAction: ref('postAction'),
      embeds: ref('embeds'),
      sharing: ref('resolvedSharing'),
      contactForm: ref('contactFormNormalized'),
      listen: {
        ...ref('listenNormalized'),
        description:
          'SCHEMA-3.26.0: the toolchain always writes this member, `enabled: false` when the site sets none; a build input without it is read as off, so every 3.25 build input still validates.',
      },
      sourcePath: ref('repoRelativePath'),
      sourceDigest: ref('digest'),
    },
    [
      'id',
      'slug',
      'title',
      'description',
      'canonicalBase',
      'defaultLanguage',
      'authorIds',
      'socialLinks',
      'sourcePath',
      'sourceDigest',
    ],
  );

  const authorNormalized = closedObject(
    {
      id: ref('stableId'),
      displayName: graphemeBound(ref('plainText'), 1, 120),
      biography: graphemeBound(ref('plainText'), 0, 2000),
      pronouns: graphemeBound(ref('plainText'), 1, 80),
      avatar: ref('resolvedFile'),
      formerNames: {
        ...arrayOf(graphemeBound(ref('plainText'), 1, 120), 0, 20, true),
        description:
          'SCHEMA-3.61.0: the author\'s earlier display names, newest last, each as displayName is bounded. The server records them in the author file under `extensions["com.galascribe.former-names"]`; an absent member means none. The renderer turns each into a redirect from the old author address.',
      },
      links: arrayOf(ref('socialLink'), 0, 32),
      localized: arrayOf(ref('localizedAuthor'), 0, 32),
      sourcePath: ref('repoRelativePath'),
      sourceDigest: ref('digest'),
    },
    [
      'id',
      'displayName',
      'biography',
      'links',
      'localized',
      'sourcePath',
      'sourceDigest',
    ],
  );

  const navigationNormalized = closedObject(
    {
      items: arrayOf(ref('navigationItem'), 0, 100),
      footerItems: arrayOf(ref('navigationItem'), 0, 50),
      source: ref('normalizedSource'),
    },
    ['items', 'footerItems', 'source'],
  );

  const appearanceNormalized = closedObject(
    {
      theme: {
        allOf: [
          ref('packageExact'),
          {
            anyOf: [
              {
                type: 'string',
                pattern:
                  '^@rathnasgala2/theme-(?:default|amaze|flashy|minimal|zebra)@',
              },
              {
                type: 'string',
                pattern: '^@rathnasgala2/theme-editorial@',
              },
              {
                type: 'string',
                pattern: '^@rathnasgala2/theme-storybook@',
              },
            ],
          },
        ],
      },
      colorMode: ref('colorMode'),
      mediaColor: { enum: ['theme', 'original'] },
      brandMark: ref('resolvedFile'),
      wordmark: ref('resolvedFile'),
      headerComposition: {
        enum: ['mark-and-name', 'name-only', 'mark-only'],
      },
      footerComposition: { enum: ['profile', 'compact', 'minimal'] },
      typeScale: { enum: ['compact', 'standard', 'spacious'] },
      fontAssets: arrayOf(ref('resolvedFile'), 0, 8),
      tokens: ref('semanticTokens'),
      source: ref('normalizedSource'),
      attribution: ref('attribution'),
    },
    [
      'theme',
      'colorMode',
      'headerComposition',
      'footerComposition',
      'typeScale',
      'fontAssets',
      'tokens',
      'source',
    ],
  );

  const contentFrontmatterNormalized = closedObject(
    {
      id: ref('stableId'),
      kind: { enum: ['article', 'page', 'edition'] },
      title: graphemeBound(ref('plainText'), 1, 200),
      description: graphemeBound(ref('plainText'), 0, 500),
      language: ref('bcp47'),
      authorIds: arrayOf(ref('stableId'), 1, 32),
      tags: arrayOf(ref('plainLabel'), 0, 32, true),
      series: ref('plainLabel'),
      seriesOrder: { type: 'integer', minimum: 1, maximum: 1_000_000 },
      status: { enum: ['published', 'unlisted'] },
      createdAt: ref('rfc3339'),
      publishedAt: ref('rfc3339'),
      updatedAt: ref('rfc3339'),
      slug: ref('slug'),
      route: ref('canonicalRoute'),
      hero: ref('resolvedMedia'),
      socialImage: ref('resolvedFile'),
      redirects: arrayOf(ref('canonicalRoute'), 0, 32, true),
      edition: ref('contentEdition'),
      seo: ref('contentSeo'),
      deleteDate: ref('deleteDate'),
      translationOf: {
        ...ref('slug'),
        description: TRANSLATION_OF_DESCRIPTION,
      },
      listen: ref('contentListenNormalized'),
      summary: {
        ...graphemeBound(ref('plainText'), 1, 500),
        description: SUMMARY_DESCRIPTION,
      },
      faq: ref('contentFaq'),
      action: ref('contentAction'),
      social: ref('contentSocial'),
      embed: ref('contentEmbed'),
    },
    [
      'id',
      'kind',
      'title',
      'language',
      'authorIds',
      'tags',
      'status',
      'createdAt',
      'publishedAt',
      'slug',
      'redirects',
    ],
    {
      dependentRequired: { seriesOrder: ['series'] },
      allOf: [
        editionKindRule(),
        translationOfRule(),
        listenRule(),
        summaryRule(),
        faqRule(),
        actionRule(),
      ],
      $comment:
        'Timestamp ordering, canonical set ordering, route derivation, and route/redirect collision rules are enforced semantically.',
    },
  );

  const contentBuildMediaFile = closedObject(
    {
      path: ref('repoRelativePath'),
      sourceDigest: ref('digest'),
      mediaType: { enum: CONTENT_MEDIA_TYPES },
      byteLength: { type: 'integer', minimum: 1 },
    },
    ['path', 'sourceDigest', 'mediaType', 'byteLength'],
    {
      allOf: [
        {
          if: {
            properties: { mediaType: { enum: CONTENT_IMAGE_MEDIA_TYPES } },
            required: ['mediaType'],
          },
          then: { properties: { byteLength: { maximum: 5_242_880 } } },
        },
        {
          if: {
            properties: { mediaType: { enum: CONTENT_AUDIO_MEDIA_TYPES } },
            required: ['mediaType'],
          },
          then: { properties: { byteLength: { maximum: 20_971_520 } } },
        },
        {
          if: {
            properties: { mediaType: { enum: CONTENT_VIDEO_MEDIA_TYPES } },
            required: ['mediaType'],
          },
          then: { properties: { byteLength: { maximum: 52_428_800 } } },
        },
        {
          if: {
            properties: { mediaType: { enum: CONTENT_FILE_MEDIA_TYPES } },
            required: ['mediaType'],
          },
          then: { properties: { byteLength: { maximum: 10_485_760 } } },
        },
      ],
      $comment:
        'Per-mediaType byteLength bound: image 5 MiB, audio 20 MiB, video 50 MiB, PDF file download 10 MiB, matching the OpenAPI contract’s declared per-file media limits.',
    },
  );

  const contentBuildRecord = closedObject(
    {
      frontmatter: ref('contentFrontmatterNormalized'),
      body: { type: 'string', minLength: 0, maxLength: 2_000_000 },
      bodyMediaType: { const: 'text/html' },
      bodyDigest: ref('digest'),
      renderPolicy: ref('manifestRenderPolicyIdentity'),
      sourcePath: ref('repoRelativePath'),
      sourceRevision: ref('gitObjectId'),
      sourceDigest: ref('digest'),
      resolvedAuthorIds: arrayOf(ref('stableId'), 1, 32),
      media: arrayOf(ref('contentBuildMediaFile'), 0, 200),
    },
    [
      'frontmatter',
      'body',
      'bodyMediaType',
      'bodyDigest',
      'renderPolicy',
      'sourcePath',
      'sourceRevision',
      'sourceDigest',
      'resolvedAuthorIds',
    ],
  );

  const repositorySnapshot = closedObject(
    {
      repositoryId: ref('githubPositiveDecimal'),
      repositoryOwnerId: ref('githubPositiveDecimal'),
      sourceRevision: ref('gitObjectId'),
      rootDigest: ref('digest'),
    },
    ['repositoryId', 'repositoryOwnerId', 'sourceRevision', 'rootDigest'],
  );

  const buildPackages = closedObject(
    {
      schemas: {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/schemas' },
            },
          },
        ],
      },
      template: {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/template' },
            },
          },
        ],
      },
      theme: selectedThemePackage,
      publisher: publisherPackages,
      dependencies: arrayOf(ref('packageIdentity'), 0, 512, true),
    },
    ['schemas', 'template', 'theme', 'publisher', 'dependencies'],
  );

  const authoredAdapterIdentity = closedObject(
    {
      adapterId: { enum: ['local-directory', 'github-pages', 'do-spaces'] },
      adapterVersion: ref('semver'),
      adapterDigest: ref('digest'),
    },
    ['adapterId', 'adapterVersion', 'adapterDigest'],
  );

  const destinationCapabilityProfile = closedObject(
    {
      adapter: ref('authoredAdapterIdentity'),
      baseUrl: ref('urlHttps'),
      capabilityDigest: ref('digest'),
    },
    ['adapter', 'baseUrl', 'capabilityDigest'],
  );

  const githubRepositoryCoordinate = {
    type: 'string',
    minLength: 3,
    maxLength: 140,
    pattern:
      '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?/(?!\\.{1,2}$)[A-Za-z0-9._-]{1,100}$',
    format: 'gala-github-repository-coordinate',
    'x-gala-asciiByteLength': { minimum: 3, maximum: 140 },
    description:
      'Exact GitHub owner/repository spelling; the repository component cannot be dot or dot-dot.',
  };

  const githubActorLogin = {
    type: 'string',
    minLength: 1,
    maxLength: 100,
    pattern:
      '^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,98}[A-Za-z0-9])?|[A-Za-z0-9](?:[A-Za-z0-9-]{0,92}[A-Za-z0-9])?\\[bot\\])$',
    'x-gala-utf8ByteLength': { minimum: 1, maximum: 100 },
  };

  const provenanceRef = {
    type: 'string',
    minLength: 1,
    maxLength: 512,
    pattern: '^[\\x20-\\x7E]+$',
    'x-gala-utf8ByteLength': { minimum: 1, maximum: 512 },
  };

  const githubActionCoordinate = {
    type: 'string',
    minLength: 44,
    maxLength: 512,
    pattern:
      '^[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9._-]+(?:/[^@]+)?@[0-9a-f]{40}$',
    format: 'gala-github-action-coordinate',
    'x-gala-utf8ByteLength': { minimum: 44, maximum: 512 },
  };

  const manifestSourceIdentity = closedObject(
    {
      provider: { const: 'github' },
      repository: ref('githubRepositoryCoordinate'),
      repositoryId: ref('githubPositiveDecimal'),
      repositoryOwnerId: ref('githubPositiveDecimal'),
      commit: ref('gitObjectId'),
      treeDigest: ref('digest'),
    },
    [
      'provider',
      'repository',
      'repositoryId',
      'repositoryOwnerId',
      'commit',
      'treeDigest',
    ],
  );

  const manifestCompositionIdentity = closedObject(
    {
      schemas: {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/schemas' },
            },
          },
        ],
      },
      template: {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/template' },
            },
          },
        ],
      },
      theme: selectedThemePackage,
      publisher: publisherPackages,
      enabledModuleConfigurationDigests: { const: [] },
    },
    [
      'schemas',
      'template',
      'theme',
      'publisher',
      'enabledModuleConfigurationDigests',
    ],
  );

  const manifestRedirect = closedObject(
    {
      sourceRoute: ref('canonicalRoute'),
      targetRoute: ref('canonicalRoute'),
      status: { const: 200 },
      backingPath: ref('repoRelativePath'),
      sha256: ref('digest'),
    },
    ['sourceRoute', 'targetRoute', 'status', 'backingPath', 'sha256'],
  );

  const manifestIncludedSource = closedObject(
    {
      path: ref('repoRelativePath'),
      sha256: ref('digest'),
      sourceRevision: ref('gitObjectId'),
      role: {
        enum: [
          'publication',
          'author',
          'content',
          'navigation',
          'appearance',
          'asset',
        ],
      },
    },
    ['path', 'sha256', 'sourceRevision', 'role'],
  );

  const manifestExcludedInput = closedObject(
    {
      path: ref('repoRelativePath'),
      sha256: ref('digest'),
      ruleId: ref('plainLabel'),
      reason: {
        enum: [
          'not-referenced-by-build-input',
          'deferred-capability-absent',
          'non-artifact-source',
          'policy-excluded',
        ],
      },
    },
    ['path', 'sha256', 'ruleId', 'reason'],
  );

  const manifestValidationEvidence = closedObject(
    {
      profile: { const: 'gala-artifact-validation-v2' },
      version: { const: '2.0.0' },
      findingCount: { type: 'integer', minimum: 0, maximum: 10_000 },
      evidenceDigest: ref('digest'),
    },
    ['profile', 'version', 'findingCount', 'evidenceDigest'],
  );

  const buildToolIdentity = {
    oneOf: [
      closedObject(
        {
          kind: { const: 'runtime' },
          name: { enum: ['node', 'npm'] },
          version: ref('semver'),
          digest: ref('digest'),
        },
        ['kind', 'name', 'version', 'digest'],
      ),
      closedObject(
        {
          kind: { const: 'package' },
          package: ref('npmPackageName'),
          version: ref('semver'),
          digest: ref('digest'),
        },
        ['kind', 'package', 'version', 'digest'],
      ),
    ],
  };

  const manifestRoute = closedObject(
    {
      path: ref('repoRelativePath'),
      mediaType: { enum: MANIFEST_MEDIA_TYPES },
      byteLength: ref('nonNegativeInt64'),
      sha256: ref('digest'),
      routeClass: { enum: ['html', 'feed', 'sitemap', 'asset', 'error'] },
      stableContentId: ref('stableId'),
      sourceRevision: ref('gitObjectId'),
      interactionBearing: { type: 'boolean' },
    },
    [
      'path',
      'mediaType',
      'byteLength',
      'sha256',
      'routeClass',
      'interactionBearing',
    ],
  );

  const manifestAsset = closedObject(
    {
      path: ref('repoRelativePath'),
      mediaType: { enum: MANIFEST_MEDIA_TYPES },
      byteLength: ref('nonNegativeInt64'),
      sha256: ref('digest'),
      immutable: { type: 'boolean' },
    },
    ['path', 'mediaType', 'byteLength', 'sha256', 'immutable'],
  );

  const finding = closedObject(
    {
      code: ref('plainLabel'),
      severity: { enum: ['error', 'warning', 'info'] },
      pointer: { type: 'string', minLength: 1, maxLength: 1024 },
      messageKey: ref('plainLabel'),
    },
    ['code', 'severity', 'pointer', 'messageKey'],
  );

  const measurement = closedObject(
    {
      name: ref('plainLabel'),
      unit: ref('plainLabel'),
      value: ref('int64'),
    },
    ['name', 'unit', 'value'],
  );

  const assertedWorkload = closedObject(
    {
      repository: ref('githubRepositoryCoordinate'),
      repositoryId: ref('githubPositiveDecimal'),
      repositoryOwner: ref('plainLabel'),
      repositoryOwnerId: ref('githubPositiveDecimal'),
      ref: ref('provenanceRef'),
      sourceCommit: ref('gitObjectId'),
      workflowTriggerCommit: ref('gitObjectId'),
      runId: ref('githubPositiveDecimal'),
      runNumber: ref('githubPositiveDecimal'),
      runAttempt: { type: 'integer', minimum: 1, maximum: 51 },
      eventName: { enum: ['create', 'workflow_dispatch'] },
      actor: ref('githubActorLogin'),
      actorId: ref('githubPositiveDecimal'),
      callerPath: { const: '.github/workflows/gala-publish-v2.yml' },
      verificationState: { const: 'pending-authorize-oidc' },
    },
    [
      'repository',
      'repositoryId',
      'repositoryOwner',
      'repositoryOwnerId',
      'ref',
      'sourceCommit',
      'workflowTriggerCommit',
      'runId',
      'runNumber',
      'runAttempt',
      'eventName',
      'actor',
      'actorId',
      'callerPath',
      'verificationState',
    ],
  );

  const workflowFileEvidence = closedObject(
    {
      role: { enum: ['author-caller', 'publish', 'authorize', 'report'] },
      repositoryId: ref('githubPositiveDecimal'),
      path: ref('repoRelativePath'),
      commit: ref('gitObjectId'),
      fileDigest: ref('digest'),
      identitySource: { enum: ['declared-graph', 'locked-release'] },
    },
    ['role', 'repositoryId', 'path', 'commit', 'fileDigest', 'identitySource'],
  );

  const workflowFiles = {
    type: 'array',
    prefixItems: [
      {
        allOf: [
          ref('workflowFileEvidence'),
          {
            properties: {
              role: { const: 'author-caller' },
              path: { const: '.github/workflows/gala-publish-v2.yml' },
              identitySource: { const: 'declared-graph' },
            },
          },
        ],
      },
      {
        allOf: [
          ref('workflowFileEvidence'),
          {
            properties: {
              role: { const: 'publish' },
              path: { const: '.github/workflows/publish-v2.yml' },
              identitySource: { const: 'locked-release' },
            },
          },
        ],
      },
      {
        allOf: [
          ref('workflowFileEvidence'),
          {
            properties: {
              role: { const: 'authorize' },
              path: { const: '.github/workflows/authorize-v2.yml' },
              identitySource: { const: 'locked-release' },
            },
          },
        ],
      },
      {
        allOf: [
          ref('workflowFileEvidence'),
          {
            properties: {
              role: { const: 'report' },
              path: { const: '.github/workflows/report-v2.yml' },
              identitySource: { const: 'locked-release' },
            },
          },
        ],
      },
    ],
    items: false,
    minItems: 4,
    maxItems: 4,
  };

  const actionPinEvidence = closedObject(
    {
      use: ref('githubActionCoordinate'),
      commit: ref('gitObjectId'),
      actionDefinitionDigest: ref('digest'),
    },
    ['use', 'commit', 'actionDefinitionDigest'],
  );

  const workflowCarrierEvidence = closedObject(
    {
      purpose: { enum: ['verified-inputs', 'unfrozen-output'] },
      artifactId: ref('githubActionsArtifactId'),
      name: ref('plainLabel'),
      byteCount: ref('nonNegativeInt64'),
      digest: ref('digest'),
      expiresAt: ref('rfc3339'),
    },
    ['purpose', 'artifactId', 'name', 'byteCount', 'digest', 'expiresAt'],
  );

  const artifactLicenseConclusion = closedObject(
    {
      artifactPath: ref('repoRelativePath'),
      licenseConcluded: { type: 'string', minLength: 1, maxLength: 128 },
      sourceKind: { enum: ['generated', 'theme-passive-asset'] },
      themeAssetPath: ref('repoRelativePath'),
    },
    ['artifactPath', 'licenseConcluded', 'sourceKind'],
    {
      allOf: [
        {
          if: {
            properties: { sourceKind: { const: 'generated' } },
            required: ['sourceKind'],
          },
          then: {
            properties: { licenseConcluded: { const: 'NOASSERTION' } },
            not: { required: ['themeAssetPath'] },
          },
          else: {
            properties: { licenseConcluded: ref('spdxExpression') },
            required: ['themeAssetPath'],
          },
        },
      ],
    },
  );

  const manifestReproducibleBuildRecord = closedObject(
    {
      repositoryId: ref('githubPositiveDecimal'),
      sourceCommit: ref('gitObjectId'),
      sourceTree: ref('gitObjectId'),
      repositoryRootDigest: ref('digest'),
      buildEpoch: ref('rfc3339'),
      contractVersion: { const: '2.0.0' },
      builder: {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/publish-action' },
            },
          },
        ],
      },
      schemas: {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/schemas' },
            },
          },
        ],
      },
      template: {
        allOf: [
          ref('packageIdentity'),
          {
            properties: {
              package: { const: '@rathnasgala2/template' },
            },
          },
        ],
      },
      theme: selectedThemePackage,
      dependencyLockDigest: ref('digest'),
      packageReleaseCatalogDigest: ref('digest'),
      buildInputDigest: ref('digest'),
      baseUrl: ref('urlHttps'),
      basePath: ref('canonicalRoute'),
      destinationCapabilityDigest: ref('digest'),
      policyReleaseId: ref('stableId'),
      buildPolicyDecisionDigest: ref('digest'),
      stylingContractDigest: ref('digest'),
      renderPolicy: ref('manifestRenderPolicyIdentity'),
      workflowIdentity: ref('digest'),
    },
    [
      'repositoryId',
      'sourceCommit',
      'sourceTree',
      'repositoryRootDigest',
      'buildEpoch',
      'contractVersion',
      'builder',
      'schemas',
      'template',
      'theme',
      'dependencyLockDigest',
      'packageReleaseCatalogDigest',
      'buildInputDigest',
      'baseUrl',
      'basePath',
      'destinationCapabilityDigest',
      'policyReleaseId',
      'buildPolicyDecisionDigest',
      'stylingContractDigest',
      'renderPolicy',
      'workflowIdentity',
    ],
  );

  const buildSandboxEvidence = closedObject(
    {
      runnerEnvironment: { const: 'github-hosted' },
      runnerImageRelease: ref('plainLabel'),
      runnerImageReleaseDigest: ref('digest'),
      nodeVersion: { const: '24.18.0' },
      nodeExecutableDigest: ref('digest'),
      npmVersion: { const: '11.16.0' },
      npmExecutableDigest: ref('digest'),
      locale: { const: 'C.UTF-8' },
      timezone: { const: 'UTC' },
      sourceDateEpoch: ref('rfc3339'),
      networkPolicyDigest: ref('digest'),
      filesystemPolicyDigest: ref('digest'),
    },
    [
      'runnerEnvironment',
      'runnerImageRelease',
      'runnerImageReleaseDigest',
      'nodeVersion',
      'nodeExecutableDigest',
      'npmVersion',
      'npmExecutableDigest',
      'locale',
      'timezone',
      'sourceDateEpoch',
      'networkPolicyDigest',
      'filesystemPolicyDigest',
    ],
  );

  const buildProvenance = closedObject(
    {
      schemaId: {
        const: 'urn:gala:metadata:build-provenance:2.0.0',
      },
      schemaVersion: { const: '2.0.0' },
      assertedWorkload: ref('assertedWorkload'),
      requiredOidcClaims: { const: OIDC_CLAIM_CATALOG },
      workflowFiles,
      actionPins: arrayOf(ref('actionPinEvidence'), 1, 32, true),
      verifiedInputHandoff: {
        allOf: [
          ref('workflowCarrierEvidence'),
          { properties: { purpose: { const: 'verified-inputs' } } },
        ],
      },
      unfrozenOutputHandoff: {
        allOf: [
          ref('workflowCarrierEvidence'),
          { properties: { purpose: { const: 'unfrozen-output' } } },
        ],
      },
      rebuildRecord: ref('manifestReproducibleBuildRecord'),
      lockDigest: ref('digest'),
      packageReleaseCatalogDigest: ref('digest'),
      buildInputDigest: ref('digest'),
      artifactId: ref('stableId'),
      artifactDigest: ref('digest'),
      manifestDigest: ref('digest'),
      sbomDigest: ref('digest'),
      spdxLicenseListVersion: ref('semver'),
      spdxLicenseListDigest: ref('digest'),
      spdx23JsonSchemaDigest: ref('digest'),
      artifactLicenseConclusions: arrayOf(
        ref('artifactLicenseConclusion'),
        1,
        200_000,
        true,
      ),
      policyReleaseId: ref('stableId'),
      buildPolicyDecisionDigest: ref('digest'),
      capabilityDecisionDigest: ref('digest'),
      stylingContractDigest: ref('digest'),
      renderPolicy: ref('manifestRenderPolicyIdentity'),
      sandbox: ref('buildSandboxEvidence'),
      secretInputs: { const: [] },
    },
    [
      'schemaId',
      'schemaVersion',
      'assertedWorkload',
      'requiredOidcClaims',
      'workflowFiles',
      'actionPins',
      'verifiedInputHandoff',
      'unfrozenOutputHandoff',
      'rebuildRecord',
      'lockDigest',
      'packageReleaseCatalogDigest',
      'buildInputDigest',
      'artifactId',
      'artifactDigest',
      'manifestDigest',
      'sbomDigest',
      'spdxLicenseListVersion',
      'spdxLicenseListDigest',
      'spdx23JsonSchemaDigest',
      'artifactLicenseConclusions',
      'policyReleaseId',
      'buildPolicyDecisionDigest',
      'capabilityDecisionDigest',
      'stylingContractDigest',
      'renderPolicy',
      'sandbox',
      'secretInputs',
    ],
    {
      $comment:
        'Cross-record identity equalities, exact action/workflow closure, digest preimages, carrier observations, license coverage, and byte-identical rebuild predicates are enforced by validateFrozenEnvelope.',
    },
  );

  // SCHEMA-2.10.0: the raw properties/required buildProvenance was built from,
  // reused verbatim (minus the schemaId/schemaVersion pair rootSchema always
  // prepends) so the standalone build-provenance.schema.json root below is
  // byte-for-byte the same closed shape as the nested #/$defs/buildProvenance
  // copy in artifact-manifest.schema.json, published under its own DEC-097
  // metadata identity.
  const buildProvenanceProperties = buildProvenance.properties;
  const buildProvenanceRequired = buildProvenance.required.filter(
    /**
     * @param {string} name required member name
     * @returns {boolean} whether the name stays required on the standalone root
     */
    (name) => name !== 'schemaId' && name !== 'schemaVersion',
  );

  // SCHEMA-2.10.0: the complete $defs set used by artifact-manifest, reused
  // as-is for build-provenance.schema.json so every local $ref it carries
  // (transitively, through assertedWorkload/actionPinEvidence/
  // workflowCarrierEvidence/manifestReproducibleBuildRecord/artifactLicenseConclusion/
  // manifestRenderPolicyIdentity/buildSandboxEvidence) resolves inside its own file.
  const manifestDefinitions = {
    npmPackageName,
    int64,
    nonNegativeInt64,
    positiveInt64,
    spdxExpression,
    githubPositiveDecimal,
    githubActionsArtifactId: ref('githubPositiveDecimal'),
    githubRepositoryCoordinate,
    githubActorLogin,
    provenanceRef,
    githubActionCoordinate,
    packageIdentity,
    manifestSourceIdentity,
    manifestCompositionIdentity,
    manifestRedirect,
    manifestIncludedSource,
    manifestExcludedInput,
    manifestValidationEvidence,
    buildToolIdentity,
    manifestRoute,
    manifestAsset,
    finding,
    measurement,
    manifestRenderPolicyIdentity,
    assertedWorkload,
    workflowFileEvidence,
    actionPinEvidence,
    workflowCarrierEvidence,
    artifactLicenseConclusion,
    manifestReproducibleBuildRecord,
    buildSandboxEvidence,
  };
  // artifact-manifest additionally nests the complete buildProvenance shape
  // at #/$defs/buildProvenance (unchanged, internal-only; SCHEMA-2.9.1/prior
  // behavior). The standalone build-provenance.schema.json root below does
  // NOT repeat this key in its own $defs: it IS that shape at its own top
  // level, and t03-schemas.test.js's "buildProvenance remains internal to
  // artifact-manifest" assertion is scoped to exactly this nesting.
  const artifactManifestDefinitions = {
    ...manifestDefinitions,
    buildProvenance,
  };

  return {
    'template-composition.schema.json': rootSchema(
      'template-composition',
      compositionProperties,
      [],
      {},
      {
        oneOf: [
          {
            not: {
              anyOf: TEMPLATE_COMPOSITION_FIELDS.map((name) => ({
                properties: { [name]: {} },
                required: [name],
              })),
            },
          },
          ...compositionBranches,
        ],
        $comment:
          'The legacy composition remains empty. Generation 4 adds five closed, all-fields-required branches; fields from different profiles cannot be mixed and theme options remain deferred.',
      },
    ),
    'theme-contract.schema.json': rootSchema(
      'theme-contract',
      {
        themeId: ref('slug'),
        package: {
          allOf: [
            ref('packageExact'),
            {
              anyOf: [
                {
                  type: 'string',
                  pattern:
                    '^@rathnasgala2/theme-(?:default|amaze|flashy|minimal|zebra)@',
                },
                {
                  type: 'string',
                  pattern: '^@rathnasgala2/theme-editorial@',
                },
                {
                  type: 'string',
                  pattern: '^@rathnasgala2/theme-storybook@',
                },
              ],
            },
          ],
        },
        contractVersion: ref('semver'),
        templateRange: ref('semverRange'),
        composition: ref('templateComposition'),
        stylesheets: arrayOf(ref('repoRelativePath'), 1, 16),
        cssLayers: arrayOf(ref('plainLabel'), 1, 16),
        slotHooks: arrayOf(ref('plainLabel'), 1, 256, true),
        tokens: themeTokens,
        palette: closedObject(
          {
            profile: { const: PALETTE_PROFILE },
            follow: arrayOf(
              ref('paletteFollow'),
              0,
              PALETTE_DRIVABLE_KEYS.length,
            ),
          },
          ['profile', 'follow'],
          {
            description:
              'SCHEMA-3.10.0, optional: which palette seed each colour of each palette-drivable token follows. Optional here so contract-3 archive validation is unchanged; the template requires it.',
          },
        ),
        modes: { const: ['dark', 'light', 'system'] },
        assets: arrayOf(ref('passiveAsset'), 0, 256),
        fixtures: arrayOf(ref('plainLabel'), 1, 64, true),
        browserPolicyRef: { const: 'gala-theme-css-v2-20211224' },
        integrity: ref('digest'),
        budgets: ref('themeBudgets'),
        fixtureDigest: ref('digest'),
        evidenceDigest: ref('digest'),
        stylingContractDigest: ref('digest'),
      },
      [
        'themeId',
        'package',
        'contractVersion',
        'templateRange',
        'stylesheets',
        'cssLayers',
        'slotHooks',
        'tokens',
        'modes',
        'assets',
        'fixtures',
        'browserPolicyRef',
        'integrity',
        'budgets',
        'fixtureDigest',
        'evidenceDigest',
        'stylingContractDigest',
      ],
      {
        positiveInt64,
        nonNegativeInt64,
        spdxExpression,
        templateComposition,
        themeToken,
        paletteFollow: createPaletteFollowDefinition(language),
        passiveAsset,
        themeBudgets,
      },
      {
        allOf: [
          {
            oneOf: [
              ...THEME_PACKAGES.map((packageName) => ({
                properties: {
                  themeId: {
                    const: packageName.slice('@rathnasgala2/theme-'.length),
                  },
                  package: { pattern: `^${packageName.replace('/', '\\/')}@` },
                },
              })),
            ],
          },
          {
            oneOf: [
              {
                properties: {
                  stylesheets: {
                    const: ['tokens.css', 'components.css', 'print.css'],
                  },
                  cssLayers: {
                    const: ['gala-tokens', 'gala-components', 'gala-print'],
                  },
                },
              },
              {
                properties: {
                  stylesheets: {
                    const: [
                      'tokens.css',
                      'components.css',
                      'utilities.css',
                      'print.css',
                    ],
                  },
                  cssLayers: {
                    const: [
                      'gala-tokens',
                      'gala-components',
                      'gala-utilities',
                      'gala-print',
                    ],
                  },
                },
              },
            ],
          },
          {
            if: {
              properties: { contractVersion: { enum: ['4.0.0', '4.1.0'] } },
              required: ['contractVersion'],
            },
            // The union of the ranges a generation-4 contract may declare;
            // the last two branches below pin each contract version to its
            // own range. Appended after the profile branches so the
            // established pointers of the 3.15.0 schema stay where they were.
            then: {
              properties: {
                templateRange: { enum: ['^4.0.0', '^4.1.0', '^4.4.0'] },
              },
              required: ['composition'],
              allOf: [
                ...Object.entries(THEME_COMPOSITION_PROFILES)
                  .filter(([themeId]) => themeId !== 'storybook')
                  .map(([themeId, profile]) => ({
                    if: {
                      properties: { themeId: { const: themeId } },
                      required: ['themeId'],
                    },
                    then: {
                      properties: {
                        composition: {
                          properties: { profile: { const: profile } },
                          required: ['profile'],
                        },
                      },
                    },
                  })),
                {
                  if: {
                    properties: { contractVersion: { const: '4.0.0' } },
                    required: ['contractVersion'],
                  },
                  then: {
                    properties: {
                      templateRange: { enum: ['^4.0.0', '^4.1.0'] },
                    },
                  },
                },
                {
                  if: {
                    properties: { contractVersion: { const: '4.1.0' } },
                    required: ['contractVersion'],
                  },
                  then: {
                    properties: { templateRange: { const: '^4.4.0' } },
                  },
                },
                // SCHEMA-3.69.0: appended after the contract-version branches
                // so the established pointers stay where they were.
                ...Object.entries(THEME_COMPOSITION_PROFILES)
                  .filter(([themeId]) => themeId === 'storybook')
                  .map(([themeId, profile]) => ({
                    if: {
                      properties: { themeId: { const: themeId } },
                      required: ['themeId'],
                    },
                    then: {
                      properties: {
                        composition: {
                          properties: { profile: { const: profile } },
                          required: ['profile'],
                        },
                      },
                    },
                  })),
              ],
            },
            else: { not: { required: ['composition'] } },
          },
          {
            if: {
              properties: { themeId: { const: 'editorial' } },
              required: ['themeId'],
            },
            then: {
              properties: { contractVersion: { enum: ['4.0.0', '4.1.0'] } },
            },
          },
          // SCHEMA-3.69.0: storybook is generation 4 only, like editorial.
          // Appended last so every established pointer stays where it was.
          {
            if: {
              properties: { themeId: { const: 'storybook' } },
              required: ['themeId'],
            },
            then: {
              properties: { contractVersion: { enum: ['4.0.0', '4.1.0'] } },
            },
          },
        ],
        $comment:
          'The semantic validator enforces package/theme identity, slot/fixture catalogs, non-color palette equality, CSS/package admission, evidence, budgets, and every self-excluding digest.',
      },
    ),
    'lock.schema.json': rootSchema(
      'lock',
      {
        repositorySchemaVersion: ref('semver'),
        resolvedAt: ref('rfc3339'),
        resolver: {
          allOf: [
            ref('packageIdentity'),
            {
              properties: {
                package: { const: '@rathnasgala2/publish-action' },
              },
            },
          ],
        },
        schemas: {
          allOf: [
            ref('lockedPackage'),
            {
              properties: {
                package: { const: '@rathnasgala2/schemas' },
              },
            },
          ],
        },
        template: {
          allOf: [
            ref('lockedTemplate'),
            {
              properties: {
                package: { const: '@rathnasgala2/template' },
              },
            },
          ],
        },
        theme: selectedLockedThemePackage,
        publisher: lockedPublisherPackages,
        dependencies: arrayOf(ref('packageIdentity'), 0, 512, true),
        dependencyDag: arrayOf(ref('dependencyEdge'), 0, 512, true),
        lockDigest: ref('digest'),
      },
      [
        'repositorySchemaVersion',
        'resolvedAt',
        'resolver',
        'schemas',
        'template',
        'theme',
        'publisher',
        'dependencies',
        'dependencyDag',
        'lockDigest',
      ],
      {
        npmPackageName,
        packageIdentity,
        lockedPackage,
        lockedTemplate,
        dependencyEdge,
      },
      {
        $comment:
          'The semantic validator enforces role projection equality, the exact four-member publisher order, one-version dependency closure, DAG completeness/acyclicity, compatibility, artifact integrity, canonical set ordering, and the self-excluding lock digest.',
      },
    ),
    'build-input.schema.json': rootSchema(
      'build-input',
      {
        contractVersion: { const: '2.0.0' },
        repository: ref('repositorySnapshot'),
        sourceRevision: ref('gitObjectId'),
        packages: ref('buildPackages'),
        publication: ref('publicationNormalized'),
        authors: arrayOf(ref('authorNormalized'), 1, 32),
        content: arrayOf(ref('contentBuildRecord'), 1, 100_000),
        navigation: ref('navigationNormalized'),
        appearance: ref('appearanceNormalized'),
        modules: ref('moduleBuildSelection'),
        policies: ref('policiesNormalized'),
        buildEpoch: ref('rfc3339'),
        baseUrl: ref('urlHttps'),
        basePath: ref('canonicalRoute'),
        destinationCapabilities: ref('destinationCapabilityProfile'),
        placements: { const: [] },
        inputDigest: ref('digest'),
      },
      [
        'contractVersion',
        'repository',
        'sourceRevision',
        'packages',
        'publication',
        'authors',
        'content',
        'navigation',
        'appearance',
        'modules',
        'buildEpoch',
        'baseUrl',
        'basePath',
        'destinationCapabilities',
        'placements',
        'inputDigest',
      ],
      {
        npmPackageName,
        githubPositiveDecimal,
        packageIdentity,
        buildPackages,
        repositorySnapshot,
        resolvedFile,
        manifestRenderPolicyIdentity,
        renderableBody,
        resolvedMedia,
        socialLink,
        recommendation: createRecommendationDefinition(language),
        localizedAuthor,
        publicationNormalized,
        ...createNewsletterDefinitions(language),
        resolvedSharing: createResolvedSharingDefinition(language),
        listing: createListingDefinition(language),
        aiRights: createAiRightsDefinition(language),
        performance: createPerformanceDefinition(language),
        deleteDate: createDeleteDateDefinition(),
        contentFaq: createContentFaqDefinition(language),
        contentSocial: createContentSocialDefinition(language),
        contentEmbed: createContentEmbedDefinition(language),
        embeds: createEmbedsDefinition(language),
        postActionUrl: createPostActionUrlDefinition(),
        ...createPostActionDefinitions(language),
        ...createContentActionDefinitions(language),
        contactFormNormalized: createContactFormDefinition(
          language,
          ref('renderableBody'),
        ),
        listenNormalized: createListenDefinition(language, true),
        listenAudio: createListenAudioDefinition(language),
        contentListenNormalized:
          createContentListenNormalizedDefinition(language),
        policyPageNormalized,
        policiesNormalized,
        publicationTranslation,
        policyPageTranslationNormalized,
        policiesTranslationNormalized,
        authorNormalized,
        navigationLeaf,
        navigationItem,
        normalizedSource,
        navigationNormalized,
        colorMode,
        semanticTokens,
        appearanceNormalized,
        attribution: createAttributionDefinition(language),
        contentFrontmatterNormalized,
        contentEdition: createContentEditionDefinition(language),
        contentSeo: createContentSeoDefinition(language),
        contentBuildMediaFile,
        contentBuildRecord,
        moduleBuildSelection: closedObject(
          {
            analytics: closedObject({ config: ref('analyticsConfig') }, [
              'config',
            ]),
            ads: closedObject({ config: ref('adsConfig') }, ['config']),
            interactions: closedObject(
              {
                config: ref('interactionsConfig'),
                apiOrigin: ref('interactionsServiceOrigin'),
                appOrigin: ref('interactionsServiceOrigin'),
              },
              ['config', 'apiOrigin', 'appOrigin'],
            ),
          },
          [],
        ),
        interactionsConfig: closedObject(
          {
            schemaId: { const: INTERACTIONS_CONFIG_ID },
            schemaVersion: { const: '2.0.0' },
            ...interactionsParts.properties,
          },
          ['schemaId', 'schemaVersion', ...interactionsParts.required],
          interactionsParts.keywords,
        ),
        ...interactionsParts.definitions,
        analyticsConfig: closedObject(
          {
            schemaId: { const: ANALYTICS_CONFIG_ID },
            schemaVersion: { const: '2.0.0' },
            ...analyticsParts.properties,
          },
          ['schemaId', 'schemaVersion', ...analyticsParts.required],
          analyticsParts.keywords,
        ),
        adsConfig: closedObject(
          {
            schemaId: { const: ADS_CONFIG_ID },
            schemaVersion: { const: '2.0.0' },
            ...adsParts.properties,
          },
          ['schemaId', 'schemaVersion', ...adsParts.required],
          adsParts.keywords,
        ),
        interactionsServiceOrigin: {
          type: 'string',
          maxLength: 255,
          pattern:
            '^(?:https://[^/?#@\\s]+|http://(?:localhost|127\\.0\\.0\\.1)(?::[0-9]{1,5})?)$',
          description:
            'Credential-free service origin with no path, query or fragment: HTTPS, or http on localhost or 127.0.0.1 for the local runtime profile.',
        },
        authoredAdapterIdentity,
        destinationCapabilityProfile,
      },
      {
        $comment:
          'The semantic validator enforces exact source projection, reference resolution, canonical array ordering, source/tree/digest equalities, one global render policy, package/lock equality, default-object digests, destination binding, directory-form basePath, and the self-excluding input digest.',
      },
    ),
    'artifact-manifest.schema.json': rootSchema(
      'artifact-manifest',
      {
        repositoryNodeId: ref('githubPositiveDecimal'),
        sourceCommit: ref('gitObjectId'),
        workflowIdentity: ref('digest'),
        buildToolVersions: arrayOf(ref('buildToolIdentity'), 9, 521, true),
        buildInputDigest: ref('digest'),
        artifactDigest: ref('digest'),
        routes: arrayOf(ref('manifestRoute'), 1, 100_000),
        assets: arrayOf(ref('manifestAsset'), 0, 100_000),
        findings: arrayOf(ref('finding'), 0, 10_000, true),
        measurements: arrayOf(ref('measurement'), 0, 256, true),
        policyResult: { enum: ['pass', 'pass-with-warnings', 'fail'] },
        generatedAt: ref('rfc3339'),
        reproducibilityClass: {
          enum: ['byte-identical', 'normalized-equivalent'],
        },
        artifactId: ref('stableId'),
        artifactFileCount: ref('positiveInt64'),
        artifactByteCount: ref('positiveInt64'),
        sourceIdentity: ref('manifestSourceIdentity'),
        builder: {
          allOf: [
            ref('packageIdentity'),
            {
              properties: {
                package: { const: '@rathnasgala2/publish-action' },
              },
            },
          ],
        },
        composition: ref('manifestCompositionIdentity'),
        buildInputContractVersion: { const: '2.0.0' },
        redirects: arrayOf(ref('manifestRedirect'), 0, 100_000, true),
        declarativeHeaders: { const: [] },
        includedSources: arrayOf(
          ref('manifestIncludedSource'),
          1,
          200_000,
          true,
        ),
        excludedInputs: arrayOf(ref('manifestExcludedInput'), 0, 200_000, true),
        sourceInventoryDigest: ref('digest'),
        validation: ref('manifestValidationEvidence'),
        manifestDigest: ref('digest'),
      },
      [
        'repositoryNodeId',
        'sourceCommit',
        'workflowIdentity',
        'buildToolVersions',
        'buildInputDigest',
        'artifactDigest',
        'routes',
        'assets',
        'findings',
        'measurements',
        'policyResult',
        'generatedAt',
        'reproducibilityClass',
        'artifactId',
        'artifactFileCount',
        'artifactByteCount',
        'sourceIdentity',
        'builder',
        'composition',
        'buildInputContractVersion',
        'redirects',
        'declarativeHeaders',
        'includedSources',
        'excludedInputs',
        'sourceInventoryDigest',
        'validation',
        'manifestDigest',
      ],
      artifactManifestDefinitions,
      {
        $comment:
          'The semantic validator derives totals, source partitioning, tool/workflow closure, result severity, normalized orders, route/asset uniqueness, build/lock/capability equalities, validation evidence, and all self-excluding digests. Only byte-identical manifests are deployable in the MVP. buildProvenance is also nested here (internal, validated at #/$defs/buildProvenance through the frozen-envelope fixture family) alongside its own standalone build-provenance.schema.json root (SCHEMA-2.10.0).',
      },
    ),
    // SCHEMA-2.10.0 (LOCAL-62 follow-up): buildProvenance is also published as
    // its own root. Its schemaId/schemaVersion consts use the DEC-097
    // metadata namespace (urn:gala:metadata:build-provenance:2.0.0), not the
    // urn:gala:schema:<contract>:2.0.0 pattern every other root's $id and
    // schemaId share, because it is a metadata record embedded in a build
    // envelope rather than an author-portable content contract; both the
    // $id override and the properties/required spread below carry that
    // divergence explicitly rather than relying on rootSchema's default.
    'build-provenance.schema.json': rootSchema(
      'build-provenance',
      buildProvenanceProperties,
      buildProvenanceRequired,
      manifestDefinitions,
      {
        $id: 'urn:gala:metadata:build-provenance:2.0.0',
        title: 'Gala build-provenance contract',
        $comment:
          'Exactly DEC-097 section "Build provenance and verified workload binding" (2198-2228). Cross-record identity equalities, exact action/workflow closure, digest preimages, carrier observations, license coverage, and byte-identical rebuild predicates are enforced by validateFrozenEnvelope, the same semantic validator that enforces the identical nested #/$defs/buildProvenance copy inside artifact-manifest.',
      },
    ),
  };
}
