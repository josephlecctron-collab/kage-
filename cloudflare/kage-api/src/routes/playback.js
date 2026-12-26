/**
 * Playback authorization.
 *
 * A playback URL is only issued when three independent conditions hold:
 *   1. The caller presents a valid Supabase access token.
 *   2. The episode and its title are both published — anything else answers 404 so
 *      drafts are not enumerable.
 *   3. An active `distribution_rights` row covers streaming for that title, and a ready
 *      provider source exists for the episode.
 *
 * The token is signed per request and expires quickly, so a leaked URL stops working.
 * Nothing here is cacheable, and no playback URL is ever returned for content whose
 * rights are unverified — a metadata row alone is not proof of the right to distribute.
 */

import { requireUser } from '../auth.js';
import { ApiError, ErrorCodes, integrationNotConfigured, notFound, rightsNotVerified } from '../errors.js';
import { success } from '../http.js';
import { buildSignedPlaybackUrl, signPlaybackToken } from '../integrations/mux.js';
import { assertUuid, integer, parseObject, string } from '../validation.js';

const DEFAULT_PLAYBACK_TTL_SECONDS = 900;

/** PostgREST timestamps arrive as strings; compare defensively. */
function isActiveWindow(row, nowMs) {
  const startsAt = row?.starts_at ? Date.parse(row.starts_at) : null;
  const endsAt = row?.ends_at ? Date.parse(row.ends_at) : null;
  if (startsAt !== null && Number.isFinite(startsAt) && startsAt > nowMs) return false;
  if (endsAt !== null && Number.isFinite(endsAt) && endsAt <= nowMs) return false;
  return true;
}

/**
 * Optional JSON body. An absent body is equivalent to `{}` so a client can call the
 * endpoint without constructing one.
 *
 * @param {Request} request
 */
async function readOptionalJson(request, schema) {
  const text = await request.text();
  if (text.trim() === '') return parseObject({}, schema);
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ApiError({
      code: ErrorCodes.VALIDATION_FAILED,
      message: 'Request validation failed.',
      status: 422,
      details: { issues: [{ field: 'body', issue: 'must be valid JSON' }] },
      logLevel: 'info',
    });
  }
  return parseObject(parsed, schema);
}

/**
 * POST /api/v1/episodes/:episodeId/playback
 *
 * @param {{request: Request, config: object, supabase: object, params: Record<string,string>, logger: object, requestId: string}} context
 */
export const playbackHandler = async ({ request, config, supabase, params, logger, requestId }) => {
  const { userId } = await requireUser(request, { config, supabase });
  if (!config.supabase.hasServiceRoleKey) throw integrationNotConfigured('Supabase service role');
  if (!config.mux.playbackConfigured) throw integrationNotConfigured('Mux signed playback');

  const episodeId = assertUuid('episodeId', params.episodeId);
  const body = await readOptionalJson(request, {
    territory: string({ min: 2, max: 2, pattern: /^[A-Za-z]{2}$/ }),
    ttlSeconds: integer({ min: 30, max: 3600 }),
  });

  const service = supabase.createServiceRoleClient();

  const episodeResponse = await service.request('episodes', {
    query: { select: 'id,anime_id,status', id: `eq.${episodeId}`, limit: 1 },
  });
  if (!episodeResponse.ok) {
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'The episode could not be read.',
      status: 503,
      details: { upstreamStatus: episodeResponse.status },
      logLevel: 'error',
    });
  }
  const episode = Array.isArray(episodeResponse.body) ? episodeResponse.body[0] : undefined;
  if (!episode || episode.status !== 'published') throw notFound('Episode not found.');

  const titleResponse = await service.request('anime_titles', {
    query: { select: 'id,status', id: `eq.${episode.anime_id}`, limit: 1 },
  });
  const title = titleResponse.ok && Array.isArray(titleResponse.body) ? titleResponse.body[0] : undefined;
  if (!title || title.status !== 'published') throw notFound('Episode not found.');

  const rightsResponse = await service.request('distribution_rights', {
    query: {
      select: 'id,territory_codes,episode_id,starts_at,ends_at,status,rights_type',
      anime_id: `eq.${episode.anime_id}`,
      rights_type: 'eq.streaming',
      status: 'eq.active',
    },
  });
  if (!rightsResponse.ok) {
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'Distribution rights could not be read.',
      status: 503,
      details: { upstreamStatus: rightsResponse.status },
      logLevel: 'error',
    });
  }

  const nowMs = Date.now();
  const candidates = (Array.isArray(rightsResponse.body) ? rightsResponse.body : []).filter(
    (row) =>
      isActiveWindow(row, nowMs) &&
      (row.episode_id === null || row.episode_id === undefined || row.episode_id === episodeId),
  );

  if (candidates.length === 0) {
    logger.warn('playback.rights_missing', { episodeId });
    throw rightsNotVerified(
      'No active distribution rights cover streaming for this title.',
      { reason: 'no-active-rights' },
    );
  }

  // Territory scoping is only applied when a territory is supplied and the rights row
  // actually lists one. Rows with an empty territory list carry no territory condition.
  const territory = typeof body.territory === 'string' ? body.territory.toUpperCase() : null;
  let territoryEnforced;
  if (territory) {
    territoryEnforced = candidates.some((row) => {
      const codes = Array.isArray(row.territory_codes) ? row.territory_codes.map((c) => String(c).toUpperCase()) : [];
      return codes.length === 0 || codes.includes(territory);
    });
    if (!territoryEnforced) {
      logger.warn('playback.territory_denied', { episodeId, territory });
      throw rightsNotVerified('Distribution rights do not cover this territory.', {
        reason: 'territory-not-covered',
        territory,
      });
    }
  }

  const sourceResponse = await service.request('playback_sources', {
    query: {
      select: 'id,provider,source_reference,status',
      episode_id: `eq.${episodeId}`,
      provider: 'eq.mux',
      status: 'eq.ready',
      limit: 1,
    },
  });
  const source =
    sourceResponse.ok && Array.isArray(sourceResponse.body) ? sourceResponse.body[0] : undefined;
  if (!source || typeof source.source_reference !== 'string') {
    throw notFound('No ready playback source exists for this episode.');
  }

  const ttlSeconds = body.ttlSeconds ?? DEFAULT_PLAYBACK_TTL_SECONDS;
  const { token, expiresAt } = await signPlaybackToken(config, {
    playbackId: source.source_reference,
    ttlSeconds,
  });

  logger.info('playback.issued', { episodeId, provider: 'mux' });

  return success(
    {
      provider: 'mux',
      episodeId,
      playbackId: source.source_reference,
      streamUrl: buildSignedPlaybackUrl({ playbackId: source.source_reference, token }),
      tokenType: 'Bearer',
      expiresAt,
      territory: territory ?? null,
      userId,
    },
    { requestId },
  );
};
