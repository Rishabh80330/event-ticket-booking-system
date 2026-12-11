import { CorsOptions } from 'cors';

/**
 * Parses a comma-separated CORS_ORIGIN environment value into normalized origins.
 */
export function parseAllowedOrigins(rawOrigins: string | undefined): string[] {
  if (!rawOrigins) {
    return [];
  }

  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

/**
 * Builds CORS options bound to CORS_ORIGIN at request time.
 * Never falls back to wildcard '*' when CORS_ORIGIN is missing.
 */
export function createCorsOptions(): CorsOptions {
  return {
    origin: (requestOrigin, callback) => {
      if (!requestOrigin) {
        callback(null, true);
        return;
      }

      const allowedOrigins = parseAllowedOrigins(process.env.CORS_ORIGIN);
      if (allowedOrigins.length === 0) {
        callback(null, false);
        return;
      }

      callback(null, allowedOrigins.includes(requestOrigin));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
}
