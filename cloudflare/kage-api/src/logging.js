/**
 * Structured, redacted logging.
 *
 * Every line is a single JSON object so it is queryable. Values whose keys look like
 * credentials are replaced before serialization; request bodies, headers, and raw IP
 * addresses are never logged.
 */

const LEVEL_WEIGHT = { debug: 10, info: 20, warn: 30, error: 40 };
const REDACTED = '[redacted]';
const SENSITIVE_KEY = /(authorization|cookie|token|secret|password|passwd|api[-_]?key|service[-_]?role|credential|signature)/i;
const MAX_STRING = 300;
const MAX_DEPTH = 4;

/**
 * Deep-copies a value, redacting sensitive keys and truncating long strings.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function sanitize(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Error) {
    return { name: value.name, message: sanitize(value.message, depth + 1) };
  }
  if (depth >= MAX_DEPTH) return '[truncated]';
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitize(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY.test(key) ? REDACTED : sanitize(item, depth + 1);
    }
    return out;
  }
  return String(value);
}

/**
 * @param {object} options
 * @param {string} options.requestId
 * @param {string} options.environment
 * @param {string} [options.level] Minimum level to emit.
 * @param {Record<string, unknown>} [options.base] Fields added to every line.
 */
export function createLogger({ requestId, environment, level = 'info', base = {} }) {
  const threshold = LEVEL_WEIGHT[level] ?? LEVEL_WEIGHT.info;

  const emit = (levelName, message, fields) => {
    if (LEVEL_WEIGHT[levelName] < threshold) return;
    const line = {
      level: levelName,
      message,
      service: 'kage-api',
      environment,
      requestId,
      timestamp: new Date().toISOString(),
      ...sanitize(base),
      ...(fields ? sanitize(fields) : {}),
    };
    const serialized = JSON.stringify(line);
    if (levelName === 'error') console.error(serialized);
    else if (levelName === 'warn') console.warn(serialized);
    else console.log(serialized);
  };

  return {
    debug: (message, fields) => emit('debug', message, fields),
    info: (message, fields) => emit('info', message, fields),
    warn: (message, fields) => emit('warn', message, fields),
    error: (message, fields) => emit('error', message, fields),
  };
}
