export const ADS_CONFIG_ID = 'urn:gala:schema:ads-config:2.0.0';

/**
 * SCHEMA-3.64.0: the parts of the ads configuration shared by the root schema
 * (`gala/modules/ads.json`) and the copy the build-input schema embeds (a copy,
 * because the corpus, diagnostic and parity tooling resolve only local
 * references). It is the sibling of the analytics configuration.
 *
 * @returns {{ properties: Record<string, unknown>, required: string[], definitions: Record<string, unknown>, keywords: Record<string, unknown> }} shared parts
 */
export function adsConfigParts() {
  return {
    properties: {
      provider: {
        const: 'google-adsense',
        description:
          'Which ad provider the site uses. One value in this release; a new provider is added as a new value.',
      },
      publisherId: {
        type: 'string',
        pattern: '^ca-pub-[0-9]{16}$',
        description:
          'The Google AdSense publisher ID, for example ca-pub-1234567890123456.',
      },
    },
    required: ['provider', 'publisherId'],
    definitions: {},
    keywords: {},
  };
}

/**
 * Create the site ads repository configuration schema.
 *
 * @param {object} language schema construction language
 * @param {Function} language.rootSchema root-schema constructor
 * @returns {Record<string, unknown>} the complete schema
 */
export function createAdsConfigSchema(language) {
  const parts = adsConfigParts();
  return language.rootSchema(
    'ads-config',
    parts.properties,
    parts.required,
    parts.definitions,
    parts.keywords,
  );
}
