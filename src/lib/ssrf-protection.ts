/**
 * Shared SSRF protection utilities for all proxy/download routes.
 * Validates URLs against a domain allowlist and blocks private IPs.
 */

// Domains that our proxy routes are allowed to fetch from
export const ALLOWED_PROXY_DOMAINS = [
  // Instagram/Meta CDNs
  'instagram.com',
  'cdninstagram.com',
  'fbcdn.net',
  'scontent.cdninstagram.com',
  'scontent-', // scontent-*.cdninstagram.com
  // AI generation CDNs
  'fal.media',
  'v3.fal.media',
  'fal.run',
  'storage.googleapis.com',
  'captions-cdn.xyz',
  'wavespeed.ai',
  'api.wavespeed.ai',
  'cdn.kie.ai',
  'kie.ai',
  'api.kie.ai',
  'tempfile.aiquickdraw.com',
  'replicate.delivery',
  'pbxt.replicate.delivery',
  // Supabase storage
  'supabase.co',
];

/**
 * Check if a hostname resolves to a private/internal IP range.
 */
function isPrivateHostname(hostname: string): boolean {
  // Block common private/reserved hostnames
  if (hostname === 'localhost') return true;
  if (hostname === '127.0.0.1' || hostname === '0.0.0.0') return true;
  if (hostname === '[::1]' || hostname === '::1') return true;
  if (hostname === '169.254.169.254') return true; // Cloud metadata
  if (hostname.endsWith('.internal') || hostname.endsWith('.local')) return true;

  // Block private IP ranges
  if (hostname.startsWith('10.')) return true;
  if (hostname.startsWith('192.168.')) return true;
  if (hostname.startsWith('172.')) {
    const second = parseInt(hostname.split('.')[1], 10);
    if (second >= 16 && second <= 31) return true;
  }
  // Block link-local
  if (hostname.startsWith('169.254.')) return true;

  return false;
}

/**
 * Validates a URL against the allowlist and blocks SSRF vectors.
 * Returns true if the URL is safe to fetch.
 */
export function isAllowedProxyUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    const hostname = url.hostname.toLowerCase();

    // Only allow HTTPS
    if (url.protocol !== 'https:') return false;

    // Block private/internal IPs
    if (isPrivateHostname(hostname)) return false;

    // Check domain allowlist
    return ALLOWED_PROXY_DOMAINS.some(domain =>
      hostname === domain || hostname.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}

/**
 * Validates that a redirect target is also on the allowlist.
 * Call this after fetch() completes to check response.url.
 */
export function isAllowedRedirectUrl(responseUrl: string | undefined): boolean {
  if (!responseUrl) return true; // No redirect
  return isAllowedProxyUrl(responseUrl);
}
