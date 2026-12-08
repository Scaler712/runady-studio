/**
 * Failure forensics — classify a node-execution error and turn it into a
 * specific, user-actionable diagnosis the canvas agent can surface.
 *
 * Rule-based pattern matching against the Fal / Kie / PiAPI / Anthropic
 * error strings we actually see in production. Pure function — no I/O.
 *
 * If a category matches, we return a concrete suggestion + (when possible)
 * a one-click fix prompt the user can hand to the canvas agent. If nothing
 * matches we return a generic "unknown" verdict so the message at least
 * surfaces the error verbatim.
 */

export type FailureCategory =
  | 'prompt_too_long'
  | 'word_count_overrun'
  | 'audio_too_short'
  | 'audio_too_long'
  | 'audio_invalid'
  | 'image_too_large'
  | 'image_inaccessible'
  | 'aspect_ratio_unsupported'
  | 'duration_unsupported'
  | 'model_capability_mismatch'
  | 'rate_limited'
  | 'quota_exceeded'
  | 'missing_api_key'
  | 'timeout'
  | 'safety_rejected'
  | 'invalid_voice_id'
  | 'network_error'
  | 'unknown';

export type FailureSeverity = 'fatal' | 'recoverable' | 'transient';

export interface FailureDiagnosis {
  category: FailureCategory;
  /** Plain-language explanation of what went wrong (1 sentence). */
  problem: string;
  /** Concrete next step the user should take (1 sentence). */
  suggestion: string;
  /** Optional one-click refinement string for the canvas agent — when set,
   *  the user can tap a chip and the agent will apply this fix. */
  fixPrompt?: string;
  severity: FailureSeverity;
  /** True if a simple retry (without changes) might succeed. */
  retryable: boolean;
}

interface DiagnosticContext {
  /** The node type that failed (video_generation, image_generation, lipsync, …) */
  nodeType?: string;
  /** Display label for the failing node. Used in fix prompts. */
  nodeLabel?: string;
  /** Model id if known — helps tailor model-capability suggestions. */
  modelId?: string;
}

/**
 * Classify a raw error message. Order of checks matters: most-specific
 * patterns first so a timeout that mentions "audio" doesn't get caught by
 * the generic timeout rule.
 */
export function classifyFailure(
  errorMsg: string,
  ctx: DiagnosticContext = {},
): FailureDiagnosis {
  const e = (errorMsg || '').toLowerCase();
  const label = ctx.nodeLabel ? `"${ctx.nodeLabel}"` : 'this node';

  // ── Prompt length ────────────────────────────────────────────────────
  if (
    /prompt.*too long|exceeds? max(?:imum)? (?:length|tokens?|characters)|prompt length|max[_ ]?(?:prompt[_ ]?length|tokens?)/i.test(errorMsg)
    || /\bprompt\b.*\b(\d{3,})\b.*\bmax\b/i.test(errorMsg)
  ) {
    return {
      category: 'prompt_too_long',
      problem: 'The video model rejected the prompt as too long.',
      suggestion: `Trim ${label}'s text prompt — Seedance/Kling/Veo all cap at ~80–120 words. Aim for 25–35 words of dialog plus 2–3 lines of camera/setting.`,
      fixPrompt: ctx.nodeType === 'video_generation'
        ? `Rewrite ${label}'s prompt so the spoken dialog stays under 30 words and the total prompt body stays under 80 words. Keep the same beat and intent. Lowercase, no marketing language.`
        : undefined,
      severity: 'recoverable',
      retryable: false,
    };
  }

  // ── Audio constraints (Omni voice clone) ─────────────────────────────
  const audioCtx = /(audio|voice[_ ]?(?:clone|clip|sample))/i.test(errorMsg);
  if (audioCtx && /(?:too[_ ]?short|< ?3 ?s|less than 3|minimum.*(?:3 ?s|3 ?seconds?|three seconds?))/i.test(errorMsg)) {
    return {
      category: 'audio_too_short',
      problem: 'The voice-clone audio reference is shorter than the 3-second minimum.',
      suggestion: 'Re-attach a longer voice clip (3–15s) of clean single-speaker speech.',
      severity: 'recoverable',
      retryable: false,
    };
  }
  if (audioCtx && /(?:exceeds?|too[_ ]?long|> ?15 ?s|more than 15|max(?:imum)?.*15|> ?15 ?s)/i.test(errorMsg)) {
    return {
      category: 'audio_too_long',
      problem: 'Voice-clone audio exceeds Seedance Omni\'s 15-second cap.',
      suggestion: 'Trim the voice clip to ≤15s before re-attaching.',
      severity: 'recoverable',
      retryable: false,
    };
  }
  if (audioCtx && /(?:format|codec|invalid|unsupported)/i.test(errorMsg)) {
    return {
      category: 'audio_invalid',
      problem: 'Audio file rejected — wrong format or encoding.',
      suggestion: 'Re-export as MP3 or WAV (mono, 44.1kHz) and re-attach.',
      severity: 'recoverable',
      retryable: false,
    };
  }

  // ── Image constraints ────────────────────────────────────────────────
  if (/(?:image.*too[_ ]?large|file too big|exceeds[_ ]?(?:size|file[_ ]?size)|max(?:imum)?[_ ]?(?:size|file[_ ]?size)\b)/i.test(errorMsg)) {
    return {
      category: 'image_too_large',
      problem: 'Image file exceeds the upload size limit.',
      suggestion: 'Compress or resize the image to ≤8 MB before re-attaching.',
      severity: 'recoverable',
      retryable: false,
    };
  }
  const imageCtx = /\bimage\b|\bphoto\b|reference[_ ]?(?:image|file)/i.test(errorMsg);
  if (imageCtx && /(?:not[_ ]?(?:accessible|found)|404|cannot[_ ]?(?:fetch|access|load)|inaccessible|broken[_ ]?link|unable to (?:fetch|access|load))/i.test(errorMsg)) {
    return {
      category: 'image_inaccessible',
      problem: 'The reference image URL is unreachable from the model provider.',
      suggestion: 'Re-upload the image so it gets a fresh persistent URL, then re-run.',
      severity: 'recoverable',
      retryable: false,
    };
  }

  // ── Aspect / duration mismatches ─────────────────────────────────────
  if (/aspect[_ ]?ratio|invalid.*ratio|unsupported.*(?:9:16|16:9|1:1|3:4|4:3|21:9|2:3)/i.test(errorMsg)) {
    return {
      category: 'aspect_ratio_unsupported',
      problem: `${ctx.modelId ?? 'The chosen model'} doesn\'t accept that aspect ratio.`,
      suggestion: 'Change the aspect ratio in the node config — 9:16 for vertical UGC, 16:9 for landscape, 1:1 for square.',
      fixPrompt: ctx.nodeType === 'video_generation'
        ? `Switch ${label}'s aspectRatio to 9:16 (or whichever the chosen model supports) and re-run.`
        : undefined,
      severity: 'recoverable',
      retryable: false,
    };
  }
  if (/duration.*(?:invalid|unsupported|must be|not allowed)|invalid.*duration/i.test(errorMsg)) {
    return {
      category: 'duration_unsupported',
      problem: `${ctx.modelId ?? 'The chosen model'} doesn\'t accept that scene duration.`,
      suggestion: 'Snap to a supported value (Kling: 5/10/15s; Seedance: 4–15s; Veo: 4/6/8s).',
      fixPrompt: ctx.nodeType === 'video_generation'
        ? `Change ${label}'s duration to a value supported by ${ctx.modelId ?? 'the model'} and re-run.`
        : undefined,
      severity: 'recoverable',
      retryable: false,
    };
  }

  // ── Model capability mismatches ──────────────────────────────────────
  if (/voice[_ ]?id.*(?:invalid|not[_ ]?found|unknown)|invalid.*voice/i.test(errorMsg)) {
    return {
      category: 'invalid_voice_id',
      problem: 'The configured Kling voiceId isn\'t valid for this account / model.',
      suggestion: 'Pick a voice from the brand kit voice library, or remove the voice override and let the model pick.',
      severity: 'recoverable',
      retryable: false,
    };
  }
  if (/generate[_ ]?audio.*(?:not[_ ]?supported|unsupported|disabled)|model.*does[_ ]?not.*support.*audio/i.test(errorMsg)) {
    return {
      category: 'model_capability_mismatch',
      problem: `${ctx.modelId ?? 'The chosen model'} doesn\'t support native audio generation.`,
      suggestion: 'Switch to a model that supports audio (seedance-2, kling-pro, veo-3) — or accept a silent clip.',
      fixPrompt: ctx.nodeType === 'video_generation'
        ? `Change ${label}'s model from ${ctx.modelId ?? 'current model'} to seedance-2-i2v (or kling-pro for talking-head) so native audio works.`
        : undefined,
      severity: 'recoverable',
      retryable: false,
    };
  }

  // ── Auth / quota / rate ──────────────────────────────────────────────
  if (/api[_ ]?key|unauthorized|401|missing.*key|no.*key/i.test(errorMsg)) {
    return {
      category: 'missing_api_key',
      problem: 'The provider rejected the request — API key missing or invalid.',
      suggestion: 'Add or rotate the provider key in Settings → API Keys, then retry.',
      severity: 'fatal',
      retryable: false,
    };
  }
  if (/rate[_ ]?limit(?:ed)?|429|too many requests/i.test(errorMsg)) {
    return {
      category: 'rate_limited',
      problem: 'The provider is throttling your requests right now.',
      suggestion: 'Wait 30–60s and retry. If this keeps happening, stagger your generations or upgrade the provider plan.',
      severity: 'transient',
      retryable: true,
    };
  }
  if (/quota|insufficient[_ ]?(?:credit|funds|balance)|payment[_ ]?required|402|billing/i.test(errorMsg)) {
    return {
      category: 'quota_exceeded',
      problem: 'Provider quota / credit is exhausted.',
      suggestion: 'Top up credits at the provider dashboard, then retry.',
      severity: 'fatal',
      retryable: false,
    };
  }

  // ── Safety / content policy ──────────────────────────────────────────
  if (/safety|content[_ ]?policy|prohibited|nsfw|moderation|flagged/i.test(errorMsg)) {
    return {
      category: 'safety_rejected',
      problem: 'The provider\'s safety filter rejected the prompt or reference image.',
      suggestion: 'Reword the prompt to avoid trigger phrases, or swap the reference image. Use the SFW "character-ref" deconstruction format for talent photos.',
      fixPrompt: ctx.nodeType === 'video_generation'
        ? `Rewrite ${label}'s prompt to be SFW and avoid words that trip safety filters — focus on action + setting + tone, drop any anatomical or charged language.`
        : undefined,
      severity: 'recoverable',
      retryable: false,
    };
  }

  // ── Timeouts ─────────────────────────────────────────────────────────
  if (/timed[_ ]?out|timeout|deadline.*exceeded|504/i.test(errorMsg)) {
    return {
      category: 'timeout',
      problem: 'The generation took longer than the provider\'s ceiling.',
      suggestion: 'Retry once. If it keeps timing out, shorten the duration or split the scene into multiple shorter clips.',
      severity: 'transient',
      retryable: true,
    };
  }

  // ── Network ──────────────────────────────────────────────────────────
  if (/network|fetch[_ ]?failed|econn|enotfound|getaddrinfo|dns/i.test(errorMsg)) {
    return {
      category: 'network_error',
      problem: 'The browser couldn\'t reach the provider — looks like a connectivity hiccup.',
      suggestion: 'Check your internet, then retry. If you\'re on a corporate VPN, the provider domain may be blocked.',
      severity: 'transient',
      retryable: true,
    };
  }

  // ── Word-count overrun (Runady-specific 2.5 wps signal) ───────────────
  if (/word[_ ]?count|words[_ ]?per[_ ]?second|wps|exceeds.*budget|dialog.*too long/i.test(errorMsg)) {
    return {
      category: 'word_count_overrun',
      problem: 'Dialog exceeds the 2.5-words-per-second budget for this scene\'s duration.',
      suggestion: `Trim ${label}'s dialog. At 2.5 wps: 5s → 12 words, 8s → 20, 10s → 25, 15s → 37.`,
      fixPrompt: ctx.nodeType === 'video_generation'
        ? `Tighten ${label}'s dialog to fit the 2.5-words-per-second budget for its duration. Keep the same beat, just trim words.`
        : undefined,
      severity: 'recoverable',
      retryable: false,
    };
  }

  // ── Unknown ──────────────────────────────────────────────────────────
  return {
    category: 'unknown',
    problem: 'The provider returned an error I don\'t recognize.',
    suggestion: 'Read the raw error below — it usually names what to fix. If you\'re stuck, retry once or try a different model.',
    severity: 'recoverable',
    retryable: true,
  };
}

/**
 * Render the diagnosis as a markdown message body for the canvas agent
 * chat panel. Keeps the raw error inline so the user can read it themselves
 * if our classifier missed a nuance.
 */
export function formatFailureMessage(args: {
  diagnosis: FailureDiagnosis;
  rawError: string;
  nodeLabel: string;
}): string {
  const { diagnosis: d, rawError, nodeLabel } = args;
  const severityIcon = d.severity === 'fatal' ? '⛔' : d.severity === 'transient' ? '🔄' : '⚠';
  const lines: string[] = [];
  lines.push(`${severityIcon} **${nodeLabel} failed** — ${d.problem}`);
  lines.push('');
  lines.push(`**Try this:** ${d.suggestion}`);
  if (d.retryable) {
    lines.push('');
    lines.push('_(This one\'s often a transient hiccup — a plain retry sometimes just works.)_');
  }
  if (d.fixPrompt) {
    lines.push('');
    lines.push('I can fix this for you — tap **Apply fix** below or paste this into chat:');
    lines.push('');
    lines.push(`> ${d.fixPrompt}`);
  }
  lines.push('');
  lines.push('<details><summary>Raw error from provider</summary>');
  lines.push('');
  lines.push('```');
  lines.push(rawError.slice(0, 2_000));
  lines.push('```');
  lines.push('</details>');
  return lines.join('\n');
}
