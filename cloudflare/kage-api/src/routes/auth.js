/**
 * Identity routes.
 *
 * `/auth/me` exists so a client can confirm what the API sees before calling anything
 * privileged. It returns the verified subject only — no email, no metadata — because
 * those are not needed for client behavior and are better kept out of API responses.
 */

import { loadAdminGrants, requireUser } from '../auth.js';
import { success } from '../http.js';

/**
 * @param {{request: Request, config: object, supabase: object, requestId: string, logger: object}} context
 */
export const meHandler = async ({ request, config, supabase, requestId, logger }) => {
  const { userId } = await requireUser(request, { config, supabase });

  // Administrator status is reported when it can be determined. When the service-role
  // key is absent the answer is "not evaluated" rather than a guess, and it never
  // blocks a plain identity read.
  let admin = { evaluated: false, reason: 'service-role-unavailable' };
  if (config.supabase.hasServiceRoleKey) {
    try {
      const grants = await loadAdminGrants({ config, supabase, userId });
      admin = {
        evaluated: true,
        isAdmin: grants.isAdmin,
        roleName: grants.roleName,
        isOwner: grants.isOwner,
        editableAreas: grants.areas,
      };
    } catch (error) {
      logger.warn('auth.admin_lookup_failed', { reason: error instanceof Error ? error.name : 'unknown' });
      admin = { evaluated: false, reason: 'lookup-failed' };
    }
  }

  return success({ userId, admin, authenticated: true }, { requestId });
};
