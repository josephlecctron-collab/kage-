/**
 * Authentication and authorization.
 *
 * Identity comes from Supabase Auth. The Worker never accepts a client-declared
 * user id or role: the only source of truth is a Supabase access token, verified
 * against Supabase's own `/auth/v1/user` endpoint. That keeps verification correct
 * whether the project signs tokens with a shared secret or with asymmetric keys.
 *
 * Administrator checks read `public.admin_roles` / `public.admin_permissions`.
 * Those tables are revoked from `anon` and `authenticated` in the KAGE schema, so
 * the check runs under the service role on the server and the result is a boolean
 * decision — never a table dump returned to the caller.
 *
 * This module deliberately does not implement sign-in. Password and OAuth flows
 * belong to the Supabase client SDK in the browser; proxying credentials through
 * the API would put them in Worker request logs and memory for no benefit.
 */

import { ApiError, ErrorCodes, forbidden, integrationNotConfigured, unauthorized } from './errors.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Administrative areas that can authorize streaming writes. */
const STREAMING_AREAS = Object.freeze(['streaming', 'episodes']);

/** @param {Request} request */
function readBearerToken(request) {
  const header = request.headers.get('Authorization');
  if (!header) return undefined;
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return undefined;
  const token = match[1].trim();
  return token === '' ? undefined : token;
}

/**
 * Resolves the caller from the Authorization header.
 *
 * @param {Request} request
 * @param {{config: object, supabase: object}} deps
 * @returns {Promise<{userId: string, accessToken: string}>}
 * @throws {ApiError} 503 when Supabase is not configured, 401 when the token is absent or invalid
 */
export async function requireUser(request, { config, supabase }) {
  if (!config.supabase.configured) {
    throw integrationNotConfigured('Supabase authentication');
  }

  const accessToken = readBearerToken(request);
  if (!accessToken) {
    throw unauthorized('A Supabase access token is required in the Authorization header.');
  }

  const identity = await supabase.verifyAccessToken(accessToken);
  if (!identity) {
    throw unauthorized('The access token is invalid or has expired.');
  }

  return { userId: identity.id, accessToken };
}

/**
 * Loads the caller's administrative grants.
 *
 * Returns `{ isAdmin: false }` for an ordinary user — that is a normal answer, not an
 * error. It only throws when the check itself cannot be performed, so a missing
 * service-role key fails closed with 503 instead of silently granting access.
 *
 * @param {{config: object, supabase: object, userId: string}} deps
 */
export async function loadAdminGrants({ config, supabase, userId }) {
  if (!config.supabase.hasServiceRoleKey) {
    throw integrationNotConfigured('Supabase service role');
  }
  if (!UUID_PATTERN.test(userId)) {
    // Only reachable if Supabase returned a non-UUID subject. Fail closed.
    throw unauthorized('The access token subject is not a valid user id.');
  }

  const service = supabase.createServiceRoleClient();

  const roleResponse = await service.request('admin_roles', {
    query: { select: 'id,role_name,is_owner', user_id: `eq.${userId}`, limit: 1 },
  });
  if (!roleResponse.ok) {
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'Administrator lookup failed.',
      status: 503,
      details: { upstreamStatus: roleResponse.status },
      logLevel: 'error',
    });
  }

  const role = Array.isArray(roleResponse.body) ? roleResponse.body[0] : undefined;
  if (!role) return { isAdmin: false, roleName: null, isOwner: false, areas: [] };

  const permissionResponse = await service.request('admin_permissions', {
    query: { select: 'area,can_view,can_edit', role_id: `eq.${role.id}`, expires_at: 'is.null' },
  });
  if (!permissionResponse.ok) {
    throw new ApiError({
      code: ErrorCodes.INTEGRATION_UNAVAILABLE,
      message: 'Administrator permission lookup failed.',
      status: 503,
      details: { upstreamStatus: permissionResponse.status },
      logLevel: 'error',
    });
  }

  const permissions = Array.isArray(permissionResponse.body) ? permissionResponse.body : [];
  const areas = permissions
    .filter((entry) => entry && entry.can_edit === true)
    .map((entry) => entry.area)
    .filter((area) => typeof area === 'string');

  return {
    isAdmin: true,
    roleName: typeof role.role_name === 'string' ? role.role_name : null,
    isOwner: role.is_owner === true,
    areas,
  };
}

/** True when the grant set allows streaming writes. */
export function canManageStreaming(grants) {
  if (!grants?.isAdmin) return false;
  if (grants.isOwner) return true;
  return grants.areas.some((area) => STREAMING_AREAS.includes(area));
}

/**
 * Resolves the caller and requires an administrator who can manage streaming.
 *
 * @param {Request} request
 * @param {{config: object, supabase: object}} deps
 */
export async function requireStreamingAdmin(request, { config, supabase }) {
  const { userId } = await requireUser(request, { config, supabase });
  const grants = await loadAdminGrants({ config, supabase, userId });

  if (!grants.isAdmin) {
    throw forbidden('This endpoint requires an administrator account.');
  }
  if (!canManageStreaming(grants)) {
    throw forbidden('This endpoint requires edit permission for streaming or episodes.');
  }

  return { userId, grants };
}
