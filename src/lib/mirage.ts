// ---------------------------------------------------------------------------
// Mirage AI — server-side API wrapper
// API Base: https://api.mirage.app
// Auth: x-api-key header
// ---------------------------------------------------------------------------

const MIRAGE_BASE = 'https://api.mirage.app';

function getApiKey(): string {
  const key = process.env.MIRAGE_API_KEY;
  if (!key) throw new Error('MIRAGE_API_KEY is not set');
  return key;
}

function headers(): Record<string, string> {
  return {
    'x-api-key': getApiKey(),
  };
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MAVideo {
  id: string;
  status: string;
  progress?: number;
  download_url?: string;
  downloadUrl?: string;
  video_id?: string; // For caption tasks, the output video ID
  source_video_id?: string;
  caption_template_id?: string;
}

export interface MACaptionTemplate {
  id: string;
  name: string;
  preview_url?: string;
  previewUrl?: string;
  thumbnail_url?: string;
  thumbnailUrl?: string;
}

export interface MACreator {
  name: string;
  display_name?: string;
  thumbnail_url?: string;
}

// ---------------------------------------------------------------------------
// Video Upload
// ---------------------------------------------------------------------------

/** Upload a video by URL → returns video object (downloads first, then uploads as file) */
export async function mirageUploadVideoByUrl(videoUrl: string): Promise<MAVideo> {
  // Download the video from the URL first
  const downloadRes = await fetch(videoUrl);
  if (!downloadRes.ok) {
    throw new Error(`Failed to download video from URL (${downloadRes.status})`);
  }
  const videoBuffer = await downloadRes.arrayBuffer();
  const contentType = downloadRes.headers.get('content-type') || 'video/mp4';

  // Upload as file to the v1 endpoint
  const formData = new FormData();
  const ext = contentType.includes('quicktime') ? 'mov' : 'mp4';
  formData.append('video', new Blob([videoBuffer], { type: contentType }), `video.${ext}`);

  const res = await fetch(`${MIRAGE_BASE}/v1/videos`, {
    method: 'POST',
    headers: headers(),
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage video upload failed (${res.status}): ${text}`);
  }
  return res.json();
}

/**
 * Add captions to a video in one step — downloads the video from URL,
 * uploads it to the captions endpoint with the template ID.
 * Returns the captioned video object directly.
 */
export async function mirageAddCaptionsFromUrl(
  videoUrl: string,
  templateId: string,
): Promise<MAVideo> {
  // Download the video
  const downloadRes = await fetch(videoUrl);
  if (!downloadRes.ok) {
    throw new Error(`Failed to download video for captioning (${downloadRes.status})`);
  }
  const videoBuffer = await downloadRes.arrayBuffer();
  const contentType = downloadRes.headers.get('content-type') || 'video/mp4';

  // Upload directly to captions endpoint with template
  const formData = new FormData();
  const ext = contentType.includes('quicktime') ? 'mov' : 'mp4';
  formData.append('video', new Blob([videoBuffer], { type: contentType }), `video.${ext}`);
  formData.append('caption_template_id', templateId);

  const res = await fetch(`${MIRAGE_BASE}/v1/videos/captions`, {
    method: 'POST',
    headers: headers(),
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage captions failed (${res.status}): ${text}`);
  }
  return res.json();
}

/** Upload a video file (multipart) → returns video object */
export async function mirageUploadVideo(file: ArrayBuffer, mimeType: string): Promise<MAVideo> {
  const formData = new FormData();
  formData.append('file', new Blob([file], { type: mimeType }), 'video.mp4');

  const res = await fetch(`${MIRAGE_BASE}/videos`, {
    method: 'POST',
    headers: headers(),
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage upload failed (${res.status}): ${text}`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// Captions
// ---------------------------------------------------------------------------

/** Create a caption task for a video */
export async function mirageCreateCaptionTask(
  videoId: string,
  templateId: string,
): Promise<MAVideo> {
  const formData = new FormData();
  formData.append('video_id', videoId);
  formData.append('caption_template_id', templateId);

  const res = await fetch(`${MIRAGE_BASE}/v1/videos/captions`, {
    method: 'POST',
    headers: headers(),
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage caption task failed (${res.status}): ${text}`);
  }
  return res.json();
}

/** Get available caption templates */
export async function mirageGetCaptionTemplates(): Promise<MACaptionTemplate[]> {
  const res = await fetch(`${MIRAGE_BASE}/v1/videos/captions/templates?limit=100`, {
    method: 'GET',
    headers: headers(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage get templates failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  // API may return { templates: [...] } or array directly
  return Array.isArray(data) ? data : (data.templates || data.data || []);
}

// ---------------------------------------------------------------------------
// Video Status & Content
// ---------------------------------------------------------------------------

/** Get video status */
export async function mirageGetVideo(videoId: string): Promise<MAVideo> {
  const res = await fetch(`${MIRAGE_BASE}/v1/videos/${videoId}`, {
    method: 'GET',
    headers: headers(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage get video failed (${res.status}): ${text}`);
  }
  return res.json();
}

/** Get video content URL (follows redirect) */
export async function mirageGetVideoContent(videoId: string): Promise<string> {
  const contentUrl = `${MIRAGE_BASE}/v1/videos/${videoId}/content`;

  // First try with redirect: manual to capture the redirect URL
  const res = await fetch(contentUrl, {
    method: 'GET',
    headers: headers(),
    redirect: 'manual',
  });

  console.log(`[Mirage] Content endpoint response: status=${res.status}, location=${res.headers.get('location') || 'none'}, content-type=${res.headers.get('content-type') || 'none'}`);

  // Handle any 3xx redirect (301, 302, 303, 307, 308)
  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get('location');
    if (location) return location;
  }

  // If 200, check content type — might be JSON with URL or binary video
  if (res.ok) {
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('json')) {
      const data = await res.json();
      return data.url || data.download_url || data.downloadUrl || '';
    }
    // Binary video response — use redirect: follow to get the final URL
    // The URL we need is where this endpoint redirects to
  }

  // Fallback: try with redirect: follow and capture the final response URL
  // This handles cases where manual redirect didn't give us what we need
  if (res.status >= 300 || res.ok) {
    try {
      const followRes = await fetch(contentUrl, {
        method: 'HEAD',
        headers: headers(),
        redirect: 'follow',
      });
      if (followRes.ok && followRes.url && followRes.url !== contentUrl) {
        console.log(`[Mirage] Content URL via follow-redirect: ${followRes.url}`);
        return followRes.url;
      }
    } catch (e) {
      console.warn(`[Mirage] Follow-redirect fallback failed:`, e);
    }
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Mirage get content failed (${res.status}): ${text}`);
  }

  return '';
}

// ---------------------------------------------------------------------------
// Video Generation (image + audio → talking head)
// ---------------------------------------------------------------------------

/** Create video from image + audio files */
export async function mirageCreateVideo(
  imageFile: ArrayBuffer,
  audioFile: ArrayBuffer,
): Promise<MAVideo> {
  const formData = new FormData();
  formData.append('image', new Blob([imageFile], { type: 'image/png' }), 'portrait.png');
  formData.append('audio', new Blob([audioFile], { type: 'audio/mpeg' }), 'audio.mp3');

  const res = await fetch(`${MIRAGE_BASE}/v1/videos`, {
    method: 'POST',
    headers: headers(),
    body: formData,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage create video failed (${res.status}): ${text}`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// AI Creator (script → video)
// ---------------------------------------------------------------------------

export async function mirageSubmitCreator(
  script: string,
  creatorName: string,
  resolution: string,
): Promise<{ operationId: string }> {
  const res = await fetch(`${MIRAGE_BASE}/creator/submit`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ script, creator_name: creatorName, resolution }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage creator submit failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return { operationId: data.operation_id || data.operationId || data.id };
}

export async function miragePollCreator(
  operationId: string,
): Promise<{ status: string; progress?: number; url?: string }> {
  const res = await fetch(`${MIRAGE_BASE}/creator/poll`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ operation_id: operationId }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage creator poll failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return {
    status: data.status,
    progress: data.progress,
    url: data.url || data.download_url || data.downloadUrl,
  };
}

export async function mirageListCreators(): Promise<MACreator[]> {
  const res = await fetch(`${MIRAGE_BASE}/creator/list`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage list creators failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : (data.creators || data.data || []);
}

// ---------------------------------------------------------------------------
// AI Ads (script + media → ad video)
// ---------------------------------------------------------------------------

export async function mirageSubmitAd(
  script: string,
  creatorName: string,
  mediaUrls: string[],
  resolution: string,
): Promise<{ operationId: string }> {
  const res = await fetch(`${MIRAGE_BASE}/ads/submit`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      script,
      creator_name: creatorName,
      media_urls: mediaUrls,
      resolution,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage ads submit failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return { operationId: data.operation_id || data.operationId || data.id };
}

export async function miragePollAd(
  operationId: string,
): Promise<{ status: string; progress?: number; url?: string }> {
  const res = await fetch(`${MIRAGE_BASE}/ads/poll`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ operation_id: operationId }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage ads poll failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return {
    status: data.status,
    progress: data.progress,
    url: data.url || data.download_url || data.downloadUrl,
  };
}

export async function mirageListAdCreators(): Promise<MACreator[]> {
  const res = await fetch(`${MIRAGE_BASE}/ads/list-creators`, {
    method: 'POST',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Mirage list ad creators failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return Array.isArray(data) ? data : (data.creators || data.data || []);
}

// ---------------------------------------------------------------------------
// Hardcoded caption template fallback
// ---------------------------------------------------------------------------

export const MIRAGE_CAPTION_TEMPLATES: MACaptionTemplate[] = [
  { id: 'ctpl_yvE0ZnYzEj6ClCD2ee1f', name: 'Buzz', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/1FA3A381-5DDF-4ECD-936B-63D7CF16DEB0.mp4' },
  { id: 'ctpl_yNnJyDLSH5oIouKdjQx2', name: 'Medusa', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/9035C498-6FEA-4A5B-A161-2065E5047E30.mp4' },
  { id: 'ctpl_xCFRVbYyA4OShvj3jPA8', name: 'Cartwheel Black', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/47778C94-153B-4D7C-9E78-F8445D4D094B.mp4' },
  { id: 'ctpl_wR9PXfmxW1DFxEUuATFg', name: 'Drive', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/8A06A96C-02A1-4212-8E15-A962CC3FD7E3.mp4' },
  { id: 'ctpl_vrs1M2VrxvzQWNRypRvh', name: 'Magazine', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/0D20548E-05E2-4631-9C54-1DA5AEC39D27.mp4' },
  { id: 'ctpl_tkuSt0SUnBuxNT6b2LNG', name: 'Monster', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/D1FE3AF8-B905-4C63-9528-CDD507FC077D.mp4' },
  { id: 'ctpl_tWgDpYUXw4wyU7tB7eOG', name: 'Dimidium', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/70B38469-7D53-468D-85DF-8AA42B203BC5.mp4' },
  { id: 'ctpl_tN68l72WH2RFjl1eMhwg', name: 'Scene', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/8A074BB7-9CA9-4595-9CA3-5B644169103E.mp4' },
  { id: 'ctpl_slCGoQERGj5Dn9Cr1Whd', name: 'Recess', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/2F6DE10E-188F-466D-882D-8CB352DDF580.mp4' },
  { id: 'ctpl_rn0HysnZUu5UzZEJw8gq', name: 'Pollux', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/EBBC74F6-7F76-441F-813C-0ADF184C9176.mp4' },
  { id: 'ctpl_qdtwV5Vi2GbkQZ9THLcW', name: 'Vitamin C', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/1AC81755-82C9-4432-AB48-0DC93D5EF9FC.mp4' },
  { id: 'ctpl_pwQ0QiBOYuuRvDuEYzmr', name: 'Altair', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/EA84DFE9-E595-4371-BF92-7FA567E09641.mp4' },
  { id: 'ctpl_pUtOSPltDzsoYJgLBYmo', name: 'Aries', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/65ACE75F-1BC4-40FF-B622-4FA2EFA43B73.mp4' },
  { id: 'ctpl_oofP3mxbx8CaEPNYqnKD', name: 'Energy', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/2EEEFFCD-F841-4BE4-94C6-9C1210C84203.mp4' },
  { id: 'ctpl_ojEuI2F9lnZ9u91YkYjo', name: 'Acamar', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/DAAA998B-EC41-4569-9FB0-38F229F19153.mp4' },
  { id: 'ctpl_miZu2nLWyP7X8oEAAHcM', name: 'Sirius', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/A3865035-498F-4A31-850D-467C0D7BA378.mp4' },
  { id: 'ctpl_lXEe3rYgxCKh2MnCymqC', name: 'Helios', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/E7FE377A-01FE-410B-9B52-573E9AD1E8A5.mp4' },
  { id: 'ctpl_jcTmJGX77Uwz2AqLOX4S', name: 'Milky Way', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/18742EFF-A422-40E2-855C-34825FCE48E7.mp4' },
  { id: 'ctpl_iusqRnf5W08ENWPOVvkz', name: 'Energy II', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/C18AABAB-2800-49A1-891C-5CAB45A4E404.mp4' },
  { id: 'ctpl_iqX03uuwVIqPJOV4MGgr', name: 'Finlay', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/9FE6D8A0-A013-4152-B1CB-13526FDD0A0F.mp4' },
  { id: 'ctpl_idIjDO4Mtwu9nquVB0OV', name: 'Mizar', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/3A90F35C-FCDE-4441-BEAB-0046EBE48FFD.mp4' },
  { id: 'ctpl_iV3lX880qcCe9AURc4XA', name: 'Note', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/2C3AD329-EBA0-4947-B931-EC5067C642F5.mp4' },
  { id: 'ctpl_hfkGwYGSIPHijM4vWRqH', name: 'Neon', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/89832981-4551-437B-BEBC-FA9F261F8B41.mp4' },
  { id: 'ctpl_hVijUCESRcnAG1TqV8Bv', name: 'Eclipse', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/12532E04-87FE-4755-88CA-9B199ADA7412.mp4' },
  { id: 'ctpl_hQisXGK98sAN8E5M4g8h', name: 'Baseline', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/4BB2543A-4B50-45AA-9F52-B3D10089126B.mp4' },
  { id: 'ctpl_hMydc4rk9l4yC3Hw6MKK', name: 'Nova', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/C8B421E2-6E86-4BF5-9314-5798EB32C7BF.mp4' },
  { id: 'ctpl_grdfFHRFNm6sBARtdVRy', name: 'Minima', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/BC84694F-C1ED-4564-8C69-94F7EBFC728E.mp4' },
  { id: 'ctpl_fsR2Jc3zhDrsMEOPb9mo', name: 'Marigold', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/2401C030-61F5-490E-85BD-E4BEBA04ED0F.mp4' },
  { id: 'ctpl_fYTszWbhnFlgJp2cU4vI', name: 'Closed Cap', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/24168B5A-62D0-44EC-B796-9F16727EC712.mp4' },
  { id: 'ctpl_epPY6aFemTA34RuDT9yv', name: 'Hustle v3', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/05287B42-FED9-4D2B-88CD-D4DAEB388AE6.mp4' },
  { id: 'ctpl_bKvIxXSn2sZvmt7RbFV1', name: 'Pacific', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/88FF55D6-D961-4489-A502-25F03F351E8E.mp4' },
  { id: 'ctpl_ZLUhoYk5omnYGzcKY1aQ', name: 'Pulse', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/4315D216-6473-4AE1-98CE-3D2248F94C72.mp4' },
  { id: 'ctpl_XZwWZdooFDLbmiZ524p5', name: 'Footprint v3', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/49EA4416-299C-4CB0-BB69-B4EB5266AE71.mp4' },
  { id: 'ctpl_X20BklSG9zplCCfMrZJI', name: 'Blueprint', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/9B5ED614-1397-4D07-95D2-064701A19F52.mp4' },
  { id: 'ctpl_UoxfGUNJyd21EOr8kClC', name: 'Messages', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/306F261C-42C5-4B3A-819A-6D4B6108EA56.mp4' },
  { id: 'ctpl_UK5Mjc782KB2qouPo709', name: 'Betelgeuse', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/0F739EA7-80CB-49FE-B138-90D814517E6D.mp4' },
  { id: 'ctpl_SprKAix4SRgIUFwpxOZ1', name: 'Freshly', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/9DBDEBBC-C0B9-4969-9F29-50B278FEF122.mp4' },
  { id: 'ctpl_SP9YZolOKiJv8tJqMeYC', name: 'Flair', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/5E751096-865C-4AAD-8778-749048262699.mp4' },
  { id: 'ctpl_SHr4UDH7uqZPfXVYIlBC', name: 'Alcyone', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/1CFD6965-FBF5-455F-8F53-8ABEAA64AC24.mp4' },
  { id: 'ctpl_RbfrMonqCaUZbIWZGlG4', name: 'Vitamin B', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/7DEBFE71-70CD-4ED0-8722-6CD13C273151.mp4' },
  { id: 'ctpl_P1qdlnbSk4NZERdu6tIO', name: 'Glow', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/D1E7A509-EB12-45F8-BC21-120826E6F3EF.mp4' },
  { id: 'ctpl_NVTtZ8SY0Jo4UUFokB8p', name: 'Runway', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/A0E4F2FD-5A47-4210-8A98-BFBE291696C9.mp4' },
  { id: 'ctpl_NCLdW43y7fggCYnS5miH', name: 'Orbitar Black', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/752892A1-5A0D-495F-B5A0-66CD54AEA2B4.mp4' },
  { id: 'ctpl_NBpLQoUt2a6hRPdSD3Qp', name: 'Doodle', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/993C9AD9-CF06-46B6-9085-9DC43E677002.mp4' },
  { id: 'ctpl_LWMH1tfwvAHpzq0LAK7V', name: 'Thuban', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/202757E5-6433-4179-99F2-42EE4E395C81.mp4' },
  { id: 'ctpl_JtJChccdjhEQEC1wiQcn', name: 'Cygnus A', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/93486B1E-BF12-41FB-A47A-C70FAAC806E3.mp4' },
  { id: 'ctpl_JJFaDOxMmHWj5B5qSklN', name: 'Orion', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/063EA13B-5048-438E-8FBD-07FAAA762C2E.mp4' },
  { id: 'ctpl_J6YuQpoLwYlBVgSKTIrw', name: 'Lumin', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/7E837F34-F4FD-4A40-856A-4A6AA8B52AF1.mp4' },
  { id: 'ctpl_Fy5WxiGPPAV393kth8mZ', name: 'Linear', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/43CA63F4-F1AC-4E97-A499-4A67DF9EE686.mp4' },
  { id: 'ctpl_FbiwB6xaJm9CQA3Ot4Tx', name: 'Cove', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/06EB1482-E985-4117-B1A8-B61D23DA363F.mp4' },
  { id: 'ctpl_DxflLOnuKkb198FNdI9E', name: 'Heat', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/0021BB09-AEA4-4B3B-8E93-4FBFD63FB5D0.mp4' },
  { id: 'ctpl_Dujj8gkcMe6hoaptLWwU', name: 'Arion Pink', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/51FC225E-4B42-4CF3-A053-F485B2120F56.mp4' },
  { id: 'ctpl_DcsGeQFyiKLSqHAfC5fF', name: 'Suzy', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/128152FF-FE67-48D2-90D4-D8A79A3CE6AB.mp4' },
  { id: 'ctpl_Ck8XVyVLYN2YRzwzzwxm', name: 'Chronicle', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/D9D38900-5208-49DE-BFC3-0E3BF0627FCF.mp4' },
  { id: 'ctpl_Ce9huKC7BtvGK6tQcoXX', name: 'Cartwheel Purple', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/4CB4742B-F65B-46F9-A306-8ABBBA09E9A9.mp4' },
  { id: 'ctpl_Av1JgOg6DoJlXJLwfFFm', name: 'Castor', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/553FCE5E-36B9-4D1A-BCFE-8CE6E232894A.mp4' },
  { id: 'ctpl_A503B1LAyB7A4U2x84p7', name: 'Growth', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/C46A845F-059F-4CB1-869C-E213704FC848.mp4' },
  { id: 'ctpl_A1AMNbzmIat0CEiwrgfI', name: 'Million', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/F4935BA4-6221-4244-9A38-DAC4830C0187.mp4' },
  { id: 'ctpl_9YoEtziK8O9WvuWYzNZ7', name: 'Daily Mail', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/117A9ECC-A7E3-4A69-B84E-E764AFB0CC3D.mp4' },
  { id: 'ctpl_7uui8xzgcjbzVVl1WKaE', name: 'Andromeda', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/49FF054E-8264-44A7-AAB9-75E3DB49C743.mp4' },
  { id: 'ctpl_7ukpFvJbH1PplZLpCz8t', name: 'Zodiac', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/0416ADF5-4DE4-4D09-B901-873B7BFA9571.mp4' },
  { id: 'ctpl_5RaXhC2spDHYw40DsgFF', name: 'Poem', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/2EC84EB5-8FA0-4321-B036-FE2971C6055D.mp4' },
  { id: 'ctpl_3PwgOIKd3tbOstKPPC4E', name: 'Techwave', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/5B5ABDB9-2BEB-4163-BE1C-38755040694A.mp4' },
  { id: 'ctpl_3NY2lfJiFAULlIG2COz9', name: 'Alhena', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/D44A0015-E074-4651-A516-47D17BD6C4C0.mp4' },
  { id: 'ctpl_2sOSSKWNXgQu3C5eE60l', name: 'Script', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/D632A7E0-7994-4231-A6EE-5C99260AA4EC.mp4' },
  { id: 'ctpl_2ryQmZz2Iq4XRX4F8pCU', name: 'Garnet', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/C9A1770D-DC57-456B-A824-48740BE027D3.mp4' },
  { id: 'ctpl_17zhen9AkxDAtWNL67ir', name: 'Fuel', preview_url: 'https://captions-cdn.xyz/studio-assets/captions-style-previews/72BE26AD-72F7-4EED-AA10-F84C7EA2A547.mp4' },
];
