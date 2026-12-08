/**
 * Fetches an external URL through our server-side proxy to avoid CSP/CORS issues.
 * Uses /api/image-proxy for public access (no auth required).
 *
 * For direct blob downloads with Content-Disposition, use /api/workflows/download instead.
 */
export async function proxyFetch(externalUrl: string): Promise<Response> {
  // If it's already a same-origin URL, fetch directly
  if (externalUrl.startsWith('/') || externalUrl.startsWith(window.location.origin)) {
    return fetch(externalUrl);
  }

  const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(externalUrl)}`;
  return fetch(proxyUrl);
}

/**
 * Downloads a file via the server-side proxy and triggers a browser download.
 */
export async function proxyDownload(externalUrl: string, filename: string): Promise<void> {
  try {
    const response = await proxyFetch(externalUrl);
    if (!response.ok) throw new Error(`Proxy fetch failed: ${response.status}`);
    const blob = await response.blob();
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    console.error('Proxy download failed:', error);
    window.open(externalUrl, '_blank');
  }
}
