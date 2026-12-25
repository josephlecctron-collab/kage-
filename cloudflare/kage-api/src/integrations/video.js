/**
 * Video provider boundary.
 *
 * No provider is configured. This registry exists so provider-specific code has one
 * place to attach later, and so callers get an explicit failure instead of placeholder
 * playback data. Nothing here encodes, stores, or streams video.
 *
 * A provider must, at minimum:
 *   - deliver a playback session for an asset it is authorized to serve,
 *   - scope that authorization by territory and use (stream, download, live),
 *   - never rely on a metadata record alone as proof of rights.
 *
 * @typedef {object} VideoProvider
 * @property {string} id Stable provider identifier.
 * @property {string[]} capabilities e.g. ['hls'], ['dash', 'drm'].
 * @property {(args: {assetId: string, territory: string, use: 'stream'|'download'|'live'}) => Promise<object>} createPlaybackSession
 */

import { ApiError, ErrorCodes, notFound } from '../errors.js';

/** @type {readonly VideoProvider[]} */
const REGISTERED_PROVIDERS = Object.freeze([]);

export function createVideoProviderRegistry() {
  /** @type {Map<string, VideoProvider>} */
  const providers = new Map(REGISTERED_PROVIDERS.map((provider) => [provider.id, provider]));

  return {
    /** @returns {Array<{id: string, capabilities: string[]}>} Safe metadata only. */
    list() {
      return [...providers.values()].map(({ id, capabilities }) => ({ id, capabilities }));
    },

    get status() {
      return { configured: providers.size > 0, count: providers.size };
    },

    /**
     * @param {string} id
     * @returns {VideoProvider}
     */
    require(id) {
      const provider = providers.get(id);
      if (!provider) {
        throw notFound(`Video provider "${id}" is not registered.`);
      }
      return provider;
    },

    /**
     * Resolves a playback session. Fails explicitly until a provider is registered
     * with real credentials and rights-cleared assets.
     */
    async createPlaybackSession() {
      throw new ApiError({
        code: ErrorCodes.INTEGRATION_NOT_CONFIGURED,
        message: 'No video provider is configured. Playback is not available.',
        status: 503,
        details: { integration: 'video-provider' },
        logLevel: 'warn',
      });
    },
  };
}
