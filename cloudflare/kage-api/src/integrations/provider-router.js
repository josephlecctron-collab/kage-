/**
 * Provider router boundary.
 *
 * The router will decide which authorized provider serves a given asset, territory,
 * and use. It is intentionally unimplemented: correct routing depends on rights
 * metadata, encoded renditions, and provider credentials that do not exist yet.
 *
 * Failover is not automatic and is not claimed here. Switching providers only works
 * when the same authorized asset is already replicated, encoded, and compatible with
 * the replacement provider's playback and security requirements.
 */

import { ApiError, ErrorCodes } from '../errors.js';

/**
 * @param {{videoProviders: ReturnType<typeof import('./video.js').createVideoProviderRegistry>}} deps
 */
export function createProviderRouter({ videoProviders }) {
  return {
    get status() {
      return {
        configured: false,
        reason: 'No providers registered and no rights metadata available.',
        failover: 'not-automatic',
      };
    },

    /**
     * @param {{assetId: string, territory: string, use: 'stream'|'download'|'live'}} _request
     */
    async resolve(_request) {
      throw new ApiError({
        code: ErrorCodes.PROVIDER_ROUTER_NOT_CONFIGURED,
        message: 'No playback provider is configured for this environment.',
        status: 501,
        details: {
          registeredProviders: videoProviders.status.count,
        },
        logLevel: 'warn',
      });
    },
  };
}
