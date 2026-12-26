/**
 * Versioned routing.
 *
 * Paths live under /api/v1. Unknown versions and unknown paths return structured JSON,
 * never an HTML error page. Handlers receive a request context and return a Response;
 * they do not construct logging or CORS headers themselves.
 *
 * Routes support `:param` segments. Parameters are decoded here and validated as UUIDs
 * by the handlers that use them, before reaching any upstream filter string.
 */

import { API_VERSIONS, SERVICE_NAME, SERVICE_VERSION } from './config.js';
import { ApiError, ErrorCodes, methodNotAllowed, notFound } from './errors.js';
import { success } from './http.js';
import { boolean, parseQuery } from './validation.js';
import { createSupabaseGateway } from './integrations/supabase.js';
import { createVideoProviderRegistry } from './integrations/video.js';
import { createProviderRouter } from './integrations/provider-router.js';
import { createMuxClient } from './integrations/mux.js';
import { meHandler } from './routes/auth.js';
import { listTitlesHandler } from './routes/catalog.js';
import { createUploadHandler, getUploadHandler } from './routes/video-admin.js';
import { muxWebhookHandler } from './routes/webhooks.js';
import { playbackHandler } from './routes/playback.js';

const HEALTH_PATHS = new Set(['/health', '/api/v1/health']);

/** @param {string} pathname */
export function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.replace(/\/+$/, '') || '/';
  return pathname;
}

/** @param {string} path */
export function isHealthPath(path) {
  return HEALTH_PATHS.has(path);
}

const healthHandler = ({ config, requestId }) =>
  success(
    {
      status: 'ok',
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      environment: config.environment,
      timestamp: new Date().toISOString(),
    },
    { requestId },
  );

const rootHandler = ({ requestId }) =>
  success(
    {
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      health: '/health',
      api: `/api/${API_VERSIONS[API_VERSIONS.length - 1]}`,
    },
    { requestId },
  );

const apiIndexHandler = ({ requestId, config }) =>
  success(
    {
      versions: config.apiVersions,
      endpoints: [
        { method: 'GET', path: '/api/v1/health', description: 'Versioned liveness check.' },
        { method: 'GET', path: '/api/v1/status', description: 'Non-sensitive configuration and integration status.' },
        { method: 'GET', path: '/api/v1/auth/me', description: 'Verified caller identity. Requires a Supabase access token.' },
        { method: 'GET', path: '/api/v1/catalog/titles', description: 'Published catalog titles, read under Row Level Security.' },
        { method: 'POST', path: '/api/v1/episodes/:episodeId/playback', description: 'Issues a signed playback URL when rights and publication check out.' },
        { method: 'POST', path: '/api/v1/admin/video/uploads', description: 'Administrator-only Mux direct upload creation.' },
        { method: 'GET', path: '/api/v1/admin/video/uploads/:recordId', description: 'Administrator-only upload processing status.' },
        { method: 'POST', path: '/api/v1/webhooks/mux', description: 'Mux webhook receiver. Signature verified over the raw body.' },
      ],
    },
    { requestId },
  );

const statusHandler = async ({ url, config, requestId, rateLimiterStrategy }) => {
  const query = parseQuery(url.searchParams, { verbose: boolean({ default: false }) });

  const videoProviders = createVideoProviderRegistry(config);
  const providerRouter = createProviderRouter({ videoProviders });
  const supabase = createSupabaseGateway(config);

  const payload = {
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    environment: config.environment,
    apiVersions: [...config.apiVersions],
    integrations: {
      supabase: {
        configured: supabase.configured,
        defaultMode: 'rls-scoped',
        serviceRoleAvailable: config.supabase.hasServiceRoleKey,
        authProvider: 'supabase',
        adminSource: 'public.admin_roles',
      },
      mux: {
        configured: config.mux.configured,
        signedPlaybackConfigured: config.mux.playbackConfigured,
        webhookVerificationConfigured: config.mux.hasWebhookSecret,
      },
      videoProviders: videoProviders.status,
      providerRouter: providerRouter.status,
    },
    rateLimit: {
      strategy: rateLimiterStrategy,
      global: rateLimiterStrategy === 'durable-object-global',
      windowSeconds: config.rateLimit.windowSeconds,
      maxRequests: config.rateLimit.maxRequests,
    },
    auth: {
      required: ['POST /api/v1/episodes/:episodeId/playback', 'POST /api/v1/admin/video/uploads'],
      adminAreas: ['streaming', 'episodes'],
    },
    cors: { allowedOriginCount: config.allowedOrigins.length },
  };

  if (query.verbose) {
    payload.notes = [
      'Rate limits are enforced by a Durable Object on the Workers Free plan; counts are global but stored in object memory, so a cold object restarts its window.',
      'Publishing is never automatic: webhooks update processing state only, and episodes keep their existing status.',
      'Playback requires a published episode, an active distribution rights record, and a ready playback source.',
      'Supabase Auth tokens are verified against Supabase, and administrator status comes from admin_roles / admin_permissions.',
    ];
  }

  return success(payload, { requestId });
};

/**
 * Route table. Ordered: exact matches are resolved before parameterized ones.
 * `methods` lists supported verbs so unsupported verbs return 405 rather than 404.
 */
const ROUTES = [
  { pattern: '/', methods: ['GET'], handler: rootHandler },
  { pattern: '/health', methods: ['GET'], handler: healthHandler },
  { pattern: '/api/v1', methods: ['GET'], handler: apiIndexHandler },
  { pattern: '/api/v1/health', methods: ['GET'], handler: healthHandler },
  { pattern: '/api/v1/status', methods: ['GET'], handler: statusHandler },
  { pattern: '/api/v1/auth/me', methods: ['GET'], handler: meHandler },
  { pattern: '/api/v1/catalog/titles', methods: ['GET'], handler: listTitlesHandler },
  { pattern: '/api/v1/admin/video/uploads', methods: ['POST'], handler: createUploadHandler },
  { pattern: '/api/v1/admin/video/uploads/:recordId', methods: ['GET'], handler: getUploadHandler },
  { pattern: '/api/v1/webhooks/mux', methods: ['POST'], handler: muxWebhookHandler },
  { pattern: '/api/v1/episodes/:episodeId/playback', methods: ['POST'], handler: playbackHandler },
].map((route) => ({
  ...route,
  segments: route.pattern.split('/').filter(Boolean),
}));

/**
 * @param {string[]} patternSegments
 * @param {string[]} pathSegments
 * @returns {Record<string,string>|null}
 */
function matchSegments(patternSegments, pathSegments) {
  if (patternSegments.length !== pathSegments.length) return null;
  const params = {};
  for (let i = 0; i < patternSegments.length; i += 1) {
    const pattern = patternSegments[i];
    const actual = pathSegments[i];
    if (pattern.startsWith(':')) {
      let decoded;
      try {
        decoded = decodeURIComponent(actual);
      } catch {
        return null;
      }
      if (decoded === '') return null;
      params[pattern.slice(1)] = decoded;
    } else if (pattern !== actual) {
      return null;
    }
  }
  return params;
}

/**
 * @param {Request} request
 * @param {{config: object, logger: object, requestId: string, rateLimiterStrategy: string}} context
 * @returns {Promise<Response>}
 */
export async function routeRequest(request, context) {
  const url = new URL(request.url);
  const path = normalizePath(url.pathname);
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  const pathSegments = path.split('/').filter(Boolean);

  let matched = null;
  for (const route of ROUTES) {
    const params = matchSegments(route.segments, pathSegments);
    if (params) {
      matched = { route, params };
      break;
    }
  }

  if (!matched) {
    // Distinguish an unsupported API version from a genuinely missing path.
    const versionMatch = path.match(/^\/api\/([^/]+)/);
    if (versionMatch && !API_VERSIONS.includes(versionMatch[1])) {
      throw new ApiError({
        code: ErrorCodes.UNSUPPORTED_API_VERSION,
        message: `API version "${versionMatch[1]}" is not supported.`,
        status: 404,
        details: { supported: [...API_VERSIONS] },
        logLevel: 'info',
      });
    }
    throw notFound('Endpoint not found.');
  }

  const { route, params } = matched;
  if (!route.methods.includes(method)) {
    throw methodNotAllowed(route.methods);
  }

  // Integration objects are cheap to construct and are created per request so no
  // credentials or client state survive between requests.
  const services = {
    supabase: createSupabaseGateway(context.config),
    mux: createMuxClient(context.config),
  };

  return route.handler({ ...context, ...services, request, url, params });
}
