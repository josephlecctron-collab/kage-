/**
 * Supabase integration boundary.
 *
 * Two clearly separated modes:
 *
 * 1. RLS-scoped: forwards the caller's bearer token. PostgreSQL Row Level Security
 *    evaluates the request as that user. This is the default for anything user-facing.
 * 2. Service role: an explicit, trusted-server-only client that bypasses RLS. It must
 *    never serve a browser response directly and never appears in client code.
 *
 * Only the publishable key is ever sent alongside a user token. Secret keys are read
 * from Worker secrets at call time and are never logged or returned.
 */

import { ApiError, ErrorCodes, integrationNotConfigured, unauthorized } from '../errors.js';

/**
 * @param {object} config Result of loadConfig().
 */
export function createSupabaseGateway(config) {
  const url = config.supabase.url;
  const publishableKey = config.supabase.publishableKey;

  const assertConfigured = () => {
    if (!config.supabase.configured) throw integrationNotConfigured('Supabase');
  };

  const buildUrl = (path, query) => {
    const base = `${url}/rest/v1/${path.replace(/^\/+/, '')}`;
    if (!query) return base;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      params.set(key, String(value));
    }
    const serialized = params.toString();
    return serialized ? `${base}?${serialized}` : base;
  };

  const call = async (target, { method = 'GET', headers = {}, body }) => {
    const response = await fetch(target, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    if (!response.ok && response.status >= 500) {
      throw new ApiError({
        code: ErrorCodes.INTEGRATION_UNAVAILABLE,
        message: 'Supabase did not respond successfully.',
        status: 503,
        details: { upstreamStatus: response.status },
        logLevel: 'error',
      });
    }

    const text = await response.text();
    let payload = null;
    if (text !== '') {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
    return { status: response.status, ok: response.ok, body: payload };
  };

  return {
    get configured() {
      return config.supabase.configured;
    },

    /**
     * Verifies a Supabase access token and returns the minimal identity needed for
     * authorization decisions. Returns null for invalid or expired tokens; never
     * guesses, and never creates a session.
     *
     * @param {string} accessToken
     * @returns {Promise<{id: string} | null>}
     */
    async verifyAccessToken(accessToken) {
      assertConfigured();
      if (typeof accessToken !== 'string' || accessToken.trim() === '') {
        throw unauthorized('A bearer access token is required.');
      }

      const response = await fetch(`${url}/auth/v1/user`, {
        headers: {
          apikey: publishableKey,
          Authorization: `Bearer ${accessToken.trim()}`,
        },
      });

      if (response.status === 401 || response.status === 403) return null;
      if (!response.ok) {
        throw new ApiError({
          code: ErrorCodes.INTEGRATION_UNAVAILABLE,
          message: 'Supabase authentication could not be reached.',
          status: 503,
          details: { upstreamStatus: response.status },
          logLevel: 'error',
        });
      }

      const user = await response.json().catch(() => null);
      const id = typeof user?.id === 'string' ? user.id : null;
      // Deliberately narrow: id only, no email or metadata spread into responses.
      return id ? { id } : null;
    },

    /**
     * Anonymous client. No user token is attached, so requests run as `anon` and only
     * public, policy-approved rows are visible. Safe for catalog reads.
     */
    createAnonClient() {
      assertConfigured();
      return {
        mode: 'anon',
        request: (path, { method = 'GET', query, body, headers = {} } = {}) =>
          call(buildUrl(path, query), {
            method,
            body,
            headers: { apikey: publishableKey, ...headers },
          }),
      };
    },

    /**
     * Client whose queries run under the caller's identity, so RLS applies.
     * @param {string} accessToken
     */
    createRlsScopedClient(accessToken) {
      assertConfigured();
      if (typeof accessToken !== 'string' || accessToken.trim() === '') {
        throw unauthorized('A bearer access token is required for user-scoped queries.');
      }
      const token = accessToken.trim();

      return {
        mode: 'rls-scoped',
        /** @param {string} path Table path, e.g. "profiles". */
        request: (path, { method = 'GET', query, body, headers = {} } = {}) =>
          call(buildUrl(path, query), {
            method,
            body,
            headers: {
              apikey: publishableKey,
              Authorization: `Bearer ${token}`,
              ...headers,
            },
          }),
      };
    },

    /**
     * Trusted-server client. Bypasses Row Level Security.
     *
     * Use only for workflows that cannot be expressed under a user's own permissions:
     * catalog publishing, rights records, reward fulfillment, moderation. Never return
     * its raw results to a client without an explicit, reviewed authorization check.
     */
    createServiceRoleClient() {
      assertConfigured();
      const serviceRoleKey = config.getSecret('SUPABASE_SERVICE_ROLE_KEY');
      if (!serviceRoleKey) throw integrationNotConfigured('Supabase service role');

      return {
        mode: 'service-role',
        request: (path, { method = 'GET', query, body, headers = {} } = {}) =>
          call(buildUrl(path, query), {
            method,
            body,
            headers: {
              apikey: serviceRoleKey,
              Authorization: `Bearer ${serviceRoleKey}`,
              ...headers,
            },
          }),
      };
    },
  };
}
