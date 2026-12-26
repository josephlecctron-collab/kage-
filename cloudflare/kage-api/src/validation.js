/**
 * Request validation.
 *
 * Small, dependency-free schema helpers. Successful parses return a new object with
 * typed values; failures throw a single ValidationError carrying per-field issues so
 * clients get one predictable shape instead of scattered messages.
 */

import { ApiError, ErrorCodes, ValidationError } from './errors.js';

const MAX_JSON_BYTES = 64 * 1024;

/**
 * @param {object} spec
 * @param {boolean} [spec.required]
 * @param {string} [spec.default]
 * @param {number} [spec.min]
 * @param {number} [spec.max]
 * @param {RegExp} [spec.pattern]
 */
export function string({ required = false, default: fallback, min, max, pattern } = {}) {
  return { kind: 'string', required, default: fallback, min, max, pattern };
}

/**
 * @param {object} [spec]
 * @param {boolean} [spec.required]
 * @param {number} [spec.default]
 * @param {number} [spec.min]
 * @param {number} [spec.max]
 */
export function integer({ required = false, default: fallback, min, max } = {}) {
  return { kind: 'integer', required, default: fallback, min, max };
}

/** @param {{required?: boolean, default?: boolean}} [spec] */
export function boolean({ required = false, default: fallback } = {}) {
  return { kind: 'boolean', required, default: fallback };
}

/**
 * @param {readonly string[]} values
 * @param {{required?: boolean, default?: string}} [spec]
 */
export function oneOf(values, { required = false, default: fallback } = {}) {
  return { kind: 'enum', values, required, default: fallback };
}

const isBlank = (raw) => raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '');

function coerce(rule, raw, fieldName, issues) {
  const blank = isBlank(raw);

  if (blank) {
    if (rule.required) {
      issues.push({ field: fieldName, issue: 'is required' });
      return undefined;
    }
    return rule.default;
  }

  switch (rule.kind) {
    case 'string': {
      const value = typeof raw === 'string' ? raw : String(raw);
      if (rule.min !== undefined && value.length < rule.min) {
        issues.push({ field: fieldName, issue: `must be at least ${rule.min} characters` });
        return undefined;
      }
      if (rule.max !== undefined && value.length > rule.max) {
        issues.push({ field: fieldName, issue: `must be at most ${rule.max} characters` });
        return undefined;
      }
      if (rule.pattern && !rule.pattern.test(value)) {
        issues.push({ field: fieldName, issue: 'has an invalid format' });
        return undefined;
      }
      return value;
    }
    case 'integer': {
      const text = String(raw).trim();
      if (!/^-?\d+$/.test(text)) {
        issues.push({ field: fieldName, issue: 'must be a whole number' });
        return undefined;
      }
      const value = Number.parseInt(text, 10);
      if (rule.min !== undefined && value < rule.min) {
        issues.push({ field: fieldName, issue: `must be at least ${rule.min}` });
        return undefined;
      }
      if (rule.max !== undefined && value > rule.max) {
        issues.push({ field: fieldName, issue: `must be at most ${rule.max}` });
        return undefined;
      }
      return value;
    }
    case 'boolean': {
      const text = String(raw).trim().toLowerCase();
      if (['true', '1', 'yes'].includes(text)) return true;
      if (['false', '0', 'no'].includes(text)) return false;
      issues.push({ field: fieldName, issue: 'must be true or false' });
      return undefined;
    }
    case 'enum': {
      const value = String(raw).trim();
      if (!rule.values.includes(value)) {
        issues.push({ field: fieldName, issue: `must be one of: ${rule.values.join(', ')}` });
        return undefined;
      }
      return value;
    }
    default:
      issues.push({ field: fieldName, issue: 'has an unsupported validation rule' });
      return undefined;
  }
}

function parseRecord(source, schema, { strict = false } = {}) {
  const issues = [];
  const value = {};

  for (const [fieldName, rule] of Object.entries(schema)) {
    const parsed = coerce(rule, source[fieldName], fieldName, issues);
    if (parsed !== undefined) value[fieldName] = parsed;
  }

  if (strict) {
    for (const key of Object.keys(source)) {
      if (!(key in schema) && !isBlank(source[key])) {
        issues.push({ field: key, issue: 'is not a supported parameter' });
      }
    }
  }

  if (issues.length > 0) throw new ValidationError(issues);
  return value;
}

/**
 * @param {URLSearchParams} searchParams
 * @param {Record<string, object>} schema
 * @param {{strict?: boolean}} [options]
 */
export function parseQuery(searchParams, schema, options = {}) {
  /** @type {Record<string, string>} */
  const source = {};
  for (const [key, raw] of searchParams.entries()) {
    if (!(key in source)) source[key] = raw;
  }
  return parseRecord(source, schema, options);
}

/**
 * @param {unknown} input
 * @param {Record<string, object>} schema
 * @param {{strict?: boolean}} [options]
 */
export function parseObject(input, schema, options = {}) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new ValidationError([{ field: 'body', issue: 'must be a JSON object' }]);
  }
  return parseRecord(input, schema, options);
}

/**
 * Reads and validates a JSON request body with a size cap.
 *
 * @param {Request} request
 * @param {Record<string, object>} schema
 * @param {{maxBytes?: number, strict?: boolean}} [options]
 */
export async function readJsonBody(request, schema, { maxBytes = MAX_JSON_BYTES, strict = true } = {}) {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiError({
      code: ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
      message: 'Content-Type must be application/json.',
      status: 415,
      logLevel: 'info',
    });
  }

  const declared = Number.parseInt(request.headers.get('Content-Length') ?? '', 10);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new ApiError({
      code: ErrorCodes.PAYLOAD_TOO_LARGE,
      message: `Request body must be ${maxBytes} bytes or fewer.`,
      status: 413,
      logLevel: 'info',
    });
  }

  const text = await request.text();
  if (text.length > maxBytes) {
    throw new ApiError({
      code: ErrorCodes.PAYLOAD_TOO_LARGE,
      message: `Request body must be ${maxBytes} bytes or fewer.`,
      status: 413,
      logLevel: 'info',
    });
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ValidationError([{ field: 'body', issue: 'must be valid JSON' }]);
  }

  return parseObject(parsed, schema, { strict });
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** @param {unknown} value */
export function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

/**
 * Validates a path parameter that must be a UUID. Rejecting early also keeps
 * unvalidated values out of PostgREST filter strings.
 *
 * @param {string} field
 * @param {unknown} value
 * @returns {string}
 * @throws {ValidationError}
 */
export function assertUuid(field, value) {
  if (!isUuid(value)) {
    throw new ValidationError([{ field, issue: 'must be a UUID' }]);
  }
  return String(value);
}
