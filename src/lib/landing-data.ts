/* Showcase videos for the onboarding screen.
 * By default the two bundled AI example clips in public/showcase are used.
 * Set NEXT_PUBLIC_SHOWCASE_VIDEO_BASE_URL to a public folder that holds
 * showcase-01.mp4 ... showcase-20.mp4 to use your own set instead.
 */

const SHOWCASE_BASE = process.env.NEXT_PUBLIC_SHOWCASE_VIDEO_BASE_URL || "";

const BUNDLED_SHOWCASE_VIDEOS = ["/showcase/showcase-01.mp4", "/showcase/showcase-02.mp4"];

export const ALL_SHOWCASE_VIDEOS: string[] = SHOWCASE_BASE
  ? Array.from({ length: 20 }, (_, i) => `${SHOWCASE_BASE.replace(/\/$/, "")}/showcase-${String(i + 1).padStart(2, "0")}.mp4`)
  : BUNDLED_SHOWCASE_VIDEOS;
