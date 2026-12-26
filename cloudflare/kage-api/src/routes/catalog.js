/**
 * Public catalog reads.
 *
 * This is the RLS-scoped path in practice: the query runs with the publishable key and
 * PostgreSQL Row Level Security decides what is visible. The handler only shapes the
 * response — it never filters for access control itself — so a policy mistake surfaces
 * as missing data rather than as a silent application-level bypass.
 */

import { ApiError, ErrorCodes, integrationNotConfigured } from '../errors.js';
import { success } from '../http.js';
import { integer, parseQuery } from '../validation.js';

const TITLE_COLUMNS =
  'id,slug,title,title_english,content_type,release_status,release_year,average_rating,genres,poster_asset_id,updated_at';

/** @param {{url: URL, config: object, supabase: object, requestId: string}} context */
export const listTitlesHandler = async ({ url, config, supabase, requestId }) => {
  if (!config.supabase.configured) throw integrationNotConfigured('Supabase');

  const query = parseQuery(url.searchParams, {
    limit: integer({ default: 20, min: 1, max: 50 }),
    offset: integer({ default: 0, min: 0, max: 100000 }),
  });

  const client = supabase.createAnonClient();
  const response = await client.request('anime_titles', {
    query: {
      select: TITLE_COLUMNS,
      order: 'updated_at.desc',
      limit: query.limit,
      offset: query.offset,
    },
  });

  if (!response.ok) {
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'The catalog could not be read.',
      status: 503,
      details: { upstreamStatus: response.status },
      logLevel: 'error',
    });
  }

  const rows = Array.isArray(response.body) ? response.body : [];
  return success(
    { items: rows, count: rows.length, limit: query.limit, offset: query.offset },
    { requestId },
  );
};
