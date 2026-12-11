interface RedirectLocation {
  pathname?: unknown;
  search?: unknown;
  hash?: unknown;
}

const AUTH_ONLY_PATHS = new Set(['/login', '/register']);

/**
 * Resolves a safe post-authentication destination from router state,
 * preserving pathname, search, and hash while preventing redirects back
 * into auth-only routes or protocol-relative URLs.
 */
export function resolvePostAuthRedirect(
  locationState: unknown,
  fallback = '/events'
): string {
  if (!locationState || typeof locationState !== 'object') {
    return fallback;
  }

  const from = (locationState as { from?: RedirectLocation }).from;
  if (!from || typeof from !== 'object' || typeof from.pathname !== 'string') {
    return fallback;
  }

  const pathname = from.pathname.trim();
  if (!pathname.startsWith('/') || pathname.startsWith('//') || AUTH_ONLY_PATHS.has(pathname)) {
    return fallback;
  }

  const search = typeof from.search === 'string' ? from.search : '';
  const hash = typeof from.hash === 'string' ? from.hash : '';
  return `${pathname}${search}${hash}`;
}
