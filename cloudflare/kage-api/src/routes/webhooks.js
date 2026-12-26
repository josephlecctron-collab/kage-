/**
 * Mux webhook receiver.
 *
 * Order matters here and is deliberate:
 *   1. Read the raw body as text. Parsing first would invalidate the signature.
 *   2. Verify `Mux-Signature` against that raw text, with a timestamp tolerance so a
 *      captured delivery cannot be replayed indefinitely.
 *   3. Only then parse JSON and act.
 *
 * Every event is recorded by its Mux event id before processing, so duplicate
 * deliveries (which Mux does send) are idempotent rather than double-applied.
 *
 * What this handler will not do: it never changes `episodes.status`. A finished
 * transcode is not a publishing decision. Playback additionally requires an active
 * distribution rights record and a published episode, both checked at request time.
 */

import { ApiError, ErrorCodes, integrationNotConfigured, webhookSignatureInvalid } from '../errors.js';
import { success } from '../http.js';
import { verifyMuxSignature } from '../integrations/mux-webhook.js';

const MAX_WEBHOOK_BYTES = 512 * 1024;

/** Maps a Mux upload or asset status onto the local record status. */
const UPLOAD_STATUS = {
  errored: 'errored',
  cancelled: 'cancelled',
  timed_out: 'timed_out',
  asset_created: 'asset_created',
  ready: 'ready',
};

function pickSignedPlaybackId(playbackIds) {
  if (!Array.isArray(playbackIds)) return { playbackId: null, policy: null };
  const signed = playbackIds.find((entry) => entry?.policy === 'signed');
  const first = playbackIds[0];
  return {
    playbackId: signed?.id ?? first?.id ?? null,
    policy: signed ? 'signed' : (first?.policy ?? null),
  };
}

/**
 * @param {{request: Request, config: object, supabase: object, logger: object, requestId: string}} context
 */
export const muxWebhookHandler = async ({ request, config, supabase, logger, requestId }) => {
  if (!config.mux.hasWebhookSecret) throw integrationNotConfigured('Mux webhooks');

  const rawBody = await request.text();
  if (rawBody.length === 0) {
    throw new ApiError({
      code: ErrorCodes.BAD_REQUEST,
      message: 'A request body is required.',
      status: 400,
      logLevel: 'info',
    });
  }
  if (rawBody.length > MAX_WEBHOOK_BYTES) {
    throw new ApiError({
      code: ErrorCodes.PAYLOAD_TOO_LARGE,
      message: 'Webhook body is too large.',
      status: 413,
      logLevel: 'info',
    });
  }

  const verification = await verifyMuxSignature({
    rawBody,
    signatureHeader: request.headers.get('Mux-Signature'),
    secret: config.getSecret('MUX_WEBHOOK_SECRET'),
  });

  if (!verification.valid) {
    logger.warn('webhook.signature_rejected', { reason: verification.reason });
    throw webhookSignatureInvalid();
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    throw new ApiError({
      code: ErrorCodes.BAD_REQUEST,
      message: 'The webhook body is not valid JSON.',
      status: 400,
      logLevel: 'info',
    });
  }

  const eventId = typeof event?.id === 'string' ? event.id : null;
  const eventType = typeof event?.type === 'string' ? event.type : null;
  if (!eventId || !eventType) {
    throw new ApiError({
      code: ErrorCodes.BAD_REQUEST,
      message: 'The webhook payload is missing an event id or type.',
      status: 400,
      logLevel: 'info',
    });
  }

  if (!config.supabase.hasServiceRoleKey) throw integrationNotConfigured('Supabase service role');
  const service = supabase.createServiceRoleClient();

  // Record first: the unique index on mux_event_id makes replay a no-op.
  const recorded = await service.request('mux_webhook_events', {
    method: 'POST',
    body: { mux_event_id: eventId, event_type: eventType, payload: event, processed: false },
    headers: { Prefer: 'return=minimal' },
  });

  if (recorded.status === 409) {
    logger.info('webhook.duplicate_ignored', { eventType });
    return success({ received: true, duplicate: true }, { requestId });
  }
  if (!recorded.ok) {
    // Returning an error makes Mux retry, which is the correct behaviour when we could
    // not durably record the event.
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'The webhook event could not be recorded.',
      status: 503,
      details: { upstreamStatus: recorded.status },
      logLevel: 'error',
    });
  }

  const data = event?.data ?? {};

  try {
    if (eventType === 'video.upload.asset_id' && typeof data.id === 'string' && typeof data.asset_id === 'string') {
      await service.request('video_uploads', {
        method: 'PATCH',
        query: { mux_upload_id: `eq.${data.id}` },
        body: { mux_asset_id: data.asset_id, status: 'asset_created' },
        headers: { Prefer: 'return=minimal' },
      });
    } else if (eventType === 'video.asset.ready' && typeof data.id === 'string') {
      const { playbackId, policy } = pickSignedPlaybackId(data.playback_ids);

      let uploads = await service.request('video_uploads', {
        query: { select: 'id,episode_id', mux_asset_id: `eq.${data.id}`, limit: 1 },
      });

      // Fall back to the upload id Mux echoes on the asset when the earlier event was missed.
      if (uploads.ok && Array.isArray(uploads.body) && uploads.body.length === 0 && typeof data.upload_id === 'string') {
        uploads = await service.request('video_uploads', {
          query: { select: 'id,episode_id', mux_upload_id: `eq.${data.upload_id}`, limit: 1 },
        });
      }

      const upload = uploads.ok && Array.isArray(uploads.body) ? uploads.body[0] : undefined;

      if (!upload) {
        // Unknown asset: record the event, change nothing. Never attach media to an
        // arbitrary episode just because an asset appeared.
        logger.warn('webhook.unknown_asset', { eventType });
      } else {
        await service.request('video_uploads', {
          method: 'PATCH',
          query: { id: `eq.${upload.id}` },
          body: {
            mux_asset_id: data.id,
            mux_playback_id: playbackId,
            status: 'ready',
            playback_policy: policy ?? 'signed',
          },
          headers: { Prefer: 'return=minimal' },
        });

        if (upload.episode_id && playbackId) {
          const existing = await service.request('playback_sources', {
            query: { select: 'id', episode_id: `eq.${upload.episode_id}`, provider: 'eq.mux', limit: 1 },
          });
          const row = existing.ok && Array.isArray(existing.body) ? existing.body[0] : undefined;

          const sourceBody = {
            provider: 'mux',
            source_reference: playbackId,
            status: 'ready',
            available_resolutions: [],
            audio_languages: [],
            subtitle_languages: [],
            drm_systems: [],
          };

          if (row) {
            await service.request('playback_sources', {
              method: 'PATCH',
              query: { id: `eq.${row.id}` },
              body: sourceBody,
              headers: { Prefer: 'return=minimal' },
            });
          } else {
            await service.request('playback_sources', {
              method: 'POST',
              body: { ...sourceBody, episode_id: upload.episode_id },
              headers: { Prefer: 'return=minimal' },
            });
          }
        }
      }
    } else if (eventType === 'video.asset.errored' && typeof data.id === 'string') {
      await service.request('video_uploads', {
        method: 'PATCH',
        query: { mux_asset_id: `eq.${data.id}` },
        body: {
          status: 'errored',
          error_message:
            typeof data.errors?.messages?.[0] === 'string' ? data.errors.messages[0].slice(0, 500) : null,
        },
        headers: { Prefer: 'return=minimal' },
      });
    } else if (
      (eventType === 'video.upload.cancelled' || eventType === 'video.upload.timed_out') &&
      typeof data.id === 'string'
    ) {
      await service.request('video_uploads', {
        method: 'PATCH',
        query: { mux_upload_id: `eq.${data.id}` },
        body: { status: UPLOAD_STATUS[eventType.split('.').pop()] ?? 'cancelled' },
        headers: { Prefer: 'return=minimal' },
      });
    }

    await service.request('mux_webhook_events', {
      method: 'PATCH',
      query: { mux_event_id: `eq.${eventId}` },
      body: { processed: true },
      headers: { Prefer: 'return=minimal' },
    });

    logger.info('webhook.processed', { eventType });
    return success({ received: true }, { requestId });
  } catch (error) {
    // The event is already recorded as unprocessed, so a retry can pick it up.
    logger.error('webhook.processing_failed', {
      eventType,
      reason: error instanceof Error ? error.name : 'unknown',
    });
    throw new ApiError({
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'The webhook could not be processed.',
      status: 500,
      logLevel: 'error',
    });
  }
};
