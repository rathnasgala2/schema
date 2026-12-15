// Generated from urn:gala:schema:ads-config:2.0.0; sourceDesignRevision=a53052955ceb6c1aa10c886289dc832eedfe6de0a00004df07d353ac19c4403a.
// Do not edit.

export type AdsConfigBcp47 = string;

export type AdsConfigCanonicalRoute = string;

export type AdsConfigDigest = string;

export type AdsConfigExtensionKey = string;

export type AdsConfigGitObjectId = string;

export type AdsConfigGlob = string;

export type AdsConfigIsoCountry = string;

export type AdsConfigPackageExact = string;

export type AdsConfigPackageRange = string;

export type AdsConfigPassiveVisualToken = never;

export type AdsConfigPlainLabel = string;

export type AdsConfigPlainText = string;

export type AdsConfigRepoRelativePath = string;

export type AdsConfigRfc3339 = string;

export type AdsConfigSemver = string;

export type AdsConfigSemverRange = string;

export type AdsConfigSlug = string;

export type AdsConfigStableId = string;

export type AdsConfigUrlHttps = string;

export type AdsConfigUrn = string;

export type AdsConfigDocument = Readonly<{
  readonly provider: 'google-adsense';
  readonly publisherId: string;
  readonly schemaId: 'urn:gala:schema:ads-config:2.0.0';
  readonly schemaVersion: '2.0.0';
}>;
