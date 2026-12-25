/**
 * Environment configuration.
 *
 * Read once per request from Worker bindings, validated, and frozen. Anything that
 * could leak a secret value is never echoed in errors or responses — validation
 * failures report the variable name and a reason only.
 */

import { configurationInvalid } from './errors.js';

export const SERVICE_NAME = 'kage-api';
export const SERVICE_VERSION = '0.1.0';
export const API_VERSIONS = Object.freeze(['v1']);

const LOG_LEVELS = new Set(['debug', 'info', 'warn', 'error']);
const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:3000'];

const issues = [];
const collect = (field, issue) => issues.push({ field, issue });

function readString(env, name) {
  const raw = env[name];
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') {
    collect(name, 'must be a string');
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed === '' ? undefined : trimmed;
}

function readInt(env, name, { fallback, min, max }) {
  const raw = readString(env, name);
  if (raw === undefined) return fallback;
  if (!/^\d+$/.test(raw)) {
    collect(name, 'must be a positive whole number');
    return fallback;
  }
  const value = Number.parseInt(raw, 10);
  if (value < min || value > max) {
    collect(name, `must be between ${min} and ${max}`);
    return fallback;
  }
  return value;
}

function parseOrigins(raw) {
  if (raw === undefined) return [...DEFAULT_ALLOWED_ORIGINS];
  const origins = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (origins.length === 0) {
    collect('KAGE_ALLOWED_ORIGINS', 'must list at least one origin');
    return [...DEFAULT_ALLOWED_ORIGINS];
  }

  const valid = [];
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      if (url.origin !== origin) {
        collect('KAGE_ALLOWED_ORIGINS', `origin "${origin}" must not include a path, query, or slash`);
        continue;
      }
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        collect('KAGE_ALLOWED_ORIGINS', `origin "${origin}" must use http or https`);
        continue;
      }
      if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
        collect('KAGE_ALLOWED_ORIGINS', `origin "${origin}" must use https outside localhost`);
        continue;
      }
      if (!valid.includes(origin)) valid.push(origin);
    } catch {
      collect('KAGE_ALLOWED_ORIGINS', `origin "${origin}" is not a valid URL origin`);
    }
  }
  return valid.length > 0 ? valid : [...DEFAULT_ALLOWED_ORIGINS];
}

function readHttpsUrl(env, name) {
  const raw = readString(env, name);
  if (raw === undefined) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') {
      collect(name, 'must be an https URL');
      return undefined;
    }
    return url.origin;
  } catch {
    collect(name, 'must be a valid absolute URL');
    return undefined;
  }
}

/**
 * @param {Record<string, unknown>} env Worker bindings.
 * @returns {Readonly<object>} frozen configuration
 * @throws {ApiError} when configuration is invalid
 */
export function loadConfig(env = {}) {
  issues.length = 0;

  const environment = readString(env, 'KAGE_ENVIRONMENT') ?? 'production';
  const logLevel = readString(env, 'KAGE_LOG_LEVEL') ?? 'info';
  if (!LOG_LEVELS.has(logLevel)) collect('KAGE_LOG_LEVEL', 'must be one of debug, info, warn, error');

  const allowedOrigins = parseOrigins(readString(env, 'KAGE_ALLOWED_ORIGINS'));

  const rateLimit = {
    windowSeconds: readInt(env, 'KAGE_RATE_LIMIT_WINDOW_SECONDS', { fallback: 60, min: 1, max: 3600 }),
    maxRequests: readInt(env, 'KAGE_RATE_LIMIT_MAX_REQUESTS', { fallback: 60, min: 1, max: 10000 }),
  };

  const supabaseUrl = readHttpsUrl(env, 'SUPABASE_URL');
  const supabasePublishableKey =
    readString(env, 'SUPABASE_PUBLISHABLE_KEY') ?? readString(env, 'SUPABASE_ANON_KEY');
  const supabaseServiceRoleKey = readString(env, 'SUPABASE_SERVICE_ROLE_KEY');

  if (supabaseServiceRoleKey && !supabaseUrl) {
    collect('SUPABASE_SERVICE_ROLE_KEY', 'requires SUPABASE_URL to be set');
  }
  if (supabaseServiceRoleKey && !supabasePublishableKey) {
    collect('SUPABASE_SERVICE_ROLE_KEY', 'requires SUPABASE_PUBLISHABLE_KEY to be set');
  }

  if (issues.length > 0) {
    throw configurationInvalid(issues.map(({ field, issue }) => ({ field, issue })));
  }

  return Object.freeze({
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    apiVersions: API_VERSIONS,
    environment,
    logLevel,
    allowedOrigins: Object.freeze(allowedOrigins),
    rateLimit: Object.freeze(rateLimit),
    supabase: Object.freeze({
      url: supabaseUrl,
      publishableKey: supabasePublishableKey,
      hasServiceRoleKey: Boolean(supabaseServiceRoleKey),
      get configured() {
        return Boolean(supabaseUrl && supabasePublishableKey);
      },
    }),
    // Secrets are read lazily by the integration that needs them, never stored on
    // the shared config object that reaches handlers and logs.
    getSecret(name) {
      return typeof env[name] === 'string' && env[name].trim() !== '' ? env[name].trim() : undefined;
    },
  });
}
