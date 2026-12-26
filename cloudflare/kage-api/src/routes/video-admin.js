/**
 * Administrator video upload routes.
 *
 * Every write here requires a verified Supabase identity plus an administrator grant
 * for streaming or episodes. The service-role client is used because `video_uploads`
 * and the audit ledger are server-only tables in the KAGE schema; nothing from those
 * reads is passed through to the caller unchecked.
 *
 * Creating a direct upload request does not publish anything. It hands an administrator
 * a one-time upload URL, records intent in Postgres, and stops there. Ingest is the
 * billable step at Mux, so this code never uploads media itself.
 */

import { requireStreamingAdmin } from '../auth.js';
import { ApiError, ErrorCodes, integrationNotConfigured, notFound } from '../errors.js';
import { success } from '../http.js';
import { assertUuid, integer, string, readJsonBody } from '../validation.js';

const DEFAULT_UPLOAD_TIMEOUT_SECONDS = 3600;
const MAX_UPLOAD_TIMEOUT_SECONDS = 86400;

function requireServices(config, supabase) {
  if (!config.supabase.hasServiceRoleKey) throw integrationNotConfigured('Supabase service role');
  void supabase;
}

/** Reads an episode so an upload is never attached to a nonexistent record. */
async function loadEpisode(service, episodeId) {
  const response = await service.request('episodes', {
    query: { select: 'id,anime_id,status,title', id: `eq.${episodeId}`, limit: 1 },
  });
  if (!response.ok) {
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'The episode could not be read.',
      status: 503,
      details: { upstreamStatus: response.status },
      logLevel: 'error',
    });
  }
  const episode = Array.isArray(response.body) ? response.body[0] : undefined;
  if (!episode) throw notFound('Episode not found.');
  return episode;
}

/** Best-effort audit trail. A failed audit write must not silently rewrite the outcome. */
async function writeAudit(service, logger, { actorId, action, resourceType, resourceId, after }) {
  const response = await service.request('admin_audit_log', {
    method: 'POST',
    body: {
      actor_id: actorId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      after_state: after,
    },
    headers: { Prefer: 'return=minimal' },
  });
  if (!response.ok) {
    logger.warn('admin.audit_write_failed', { action, upstreamStatus: response.status });
  }
}

/**
 * POST /api/v1/admin/video/uploads
 *
 * @param {{request: Request, config: object, supabase: object, mux: object, logger: object, requestId: string}} context
 */
export const createUploadHandler = async ({ request, config, supabase, mux, logger, requestId }) => {
  const { userId } = await requireStreamingAdmin(request, { config, supabase });
  requireServices(config, supabase);
  if (!mux.configured) throw integrationNotConfigured('Mux');

  const body = await readJsonBody(request, {
    episodeId: string({ required: true, min: 36, max: 36 }),
    timeoutSeconds: integer({ min: 60, max: MAX_UPLOAD_TIMEOUT_SECONDS }),
  });

  const episodeId = assertUuid('episodeId', body.episodeId);
  const timeoutSeconds = body.timeoutSeconds ?? DEFAULT_UPLOAD_TIMEOUT_SECONDS;

  const service = supabase.createServiceRoleClient();
  const episode = await loadEpisode(service, episodeId);

  // Restrict the upload endpoint to a KAGE origin so a leaked URL cannot be reused
  // from an unrelated site. Falls back to the first configured origin.
  const corsOrigin = config.allowedOrigins[0];
  if (!corsOrigin) {
    throw new ApiError({
      code: ErrorCodes.CONFIGURATION_INVALID,
      message: 'No allowed origin is configured for uploads.',
      status: 500,
      logLevel: 'error',
    });
  }

  const recordId = crypto.randomUUID();

  const upload = await mux.createDirectUpload({
    corsOrigin,
    passthrough: JSON.stringify({ kageUploadId: recordId, episodeId }),
    timeoutSeconds,
  });

  const insert = await service.request('video_uploads', {
    method: 'POST',
    body: {
      id: recordId,
      episode_id: episodeId,
      mux_upload_id: upload.uploadId,
      status: 'created',
      playback_policy: 'signed',
      created_by: userId,
      upload_url_expires_at: new Date(Date.now() + timeoutSeconds * 1000).toISOString(),
      metadata: { corsOrigin, timeoutSeconds },
    },
    headers: { Prefer: 'return=minimal' },
  });

  if (!insert.ok) {
    // The Mux upload exists but is untracked. Webhook handling ignores unknown uploads,
    // so an orphaned asset can never become playable. That is the safe failure direction.
    logger.error('admin.upload_record_failed', { upstreamStatus: insert.status });
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'The upload was created but could not be recorded. It will not be published.',
      status: 502,
      details: { upstreamStatus: insert.status },
      logLevel: 'error',
    });
  }

  await writeAudit(service, logger, {
    actorId: userId,
    action: 'video.upload.created',
    resourceType: 'video_upload',
    resourceId: recordId,
    after: { muxUploadId: upload.uploadId, episodeId, playbackPolicy: 'signed' },
  });

  logger.info('admin.upload.created', { uploadRecord: recordId, episodeId });

  return success(
    {
      recordId,
      uploadId: upload.uploadId,
      uploadUrl: upload.uploadUrl,
      status: upload.status,
      playbackPolicy: 'signed',
      episodeId,
      animeId: episode.anime_id ?? null,
      expiresAt: new Date(Date.now() + timeoutSeconds * 1000).toISOString(),
      note: 'Upload does not publish anything. Playback requires an active rights record and a published episode.',
    },
    { requestId, status: 201 },
  );
};

/**
 * GET /api/v1/admin/video/uploads/:recordId
 *
 * @param {{config: object, supabase: object, params: Record<string,string>, request: Request, requestId: string}} context
 */
export const getUploadHandler = async ({ request, config, supabase, params, requestId }) => {
  await requireStreamingAdmin(request, { config, supabase });
  requireServices(config, supabase);

  const recordId = assertUuid('recordId', params.recordId);
  const service = supabase.createServiceRoleClient();

  const response = await service.request('video_uploads', {
    query: {
      select: 'id,episode_id,mux_upload_id,mux_asset_id,mux_playback_id,status,playback_policy,error_message,created_at,updated_at',
      id: `eq.${recordId}`,
      limit: 1,
    },
  });

  if (!response.ok) {
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'The upload record could not be read.',
      status: 503,
      details: { upstreamStatus: response.status },
      logLevel: 'error',
    });
  }

  const record = Array.isArray(response.body) ? response.body[0] : undefined;
  if (!record) throw notFound('Upload record not found.');

  return success(record, { requestId });
};
