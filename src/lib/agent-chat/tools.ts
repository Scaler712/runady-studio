/**
 * Tool registry for the in-canvas agent.
 *
 * Tools are defined here once and used by:
 *   - The Anthropic API call (server-side, /api/agent/chat) — to declare
 *     the tool schema to the model.
 *   - The client-side dispatcher (tool-executor.ts) — to actually run them
 *     against the workflow Zustand store.
 *
 * Splits:
 *   - READ_TOOLS — usable in both Ask and Agent modes
 *   - WRITE_TOOLS — Agent mode only
 *
 * Tool inputs and outputs are validated client-side; the server simply
 * relays the model's tool_use blocks down to the client.
 */

export interface AgentTool {
  name: string;
  description: string;
  /** Anthropic input_schema — JSON Schema subset. */
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
  /** Whether the tool mutates state. Used to gate by mode. */
  write: boolean;
}

const READ_TOOLS: AgentTool[] = [
  {
    name: 'get_canvas_state',
    description:
      'Read the current canvas state — list of nodes (id, type, label, key config), edges (source/target/handles), and which node is selected. Always call this first before suggesting any change so you know what already exists.',
    input_schema: {
      type: 'object',
      properties: {
        include_full_config: {
          type: 'boolean',
          description: 'If true, includes the full config object for every node. Default false (returns only key fields like model, prompt preview, duration).',
        },
      },
    },
    write: false,
  },
  {
    name: 'list_templates',
    description:
      'List the workspace template library — pre-built workflow patterns. Each entry has id, name, description, folder, nodeCount, and a fingerprint (key node types + key models) so you can match user intent to a template. ALWAYS call this BEFORE materialize_plan or before building from scratch — if a template fits the user\'s intent (talking-head/podcast → vsl-ad-talking-head, two-speaker interview → street-interview-v2-omni, product ASMR → asmr-product-reveal), CLONE it via clone_template and customize. Templates encode canonical wiring (start_frame edges, voice_id binding, character anchors) that you would otherwise miss.',
    input_schema: {
      type: 'object',
      properties: {
        folder: {
          type: 'string',
          description: 'Optional folder filter: "personal", "ecommerce", "saas", "ad-frameworks", etc. Omit for all available templates.',
        },
      },
    },
    write: false,
  },
  {
    name: 'list_models',
    description:
      'List available video and image generation models with their capabilities (durations, supportsAudio, supportsImageInput, supportsMultiShot, supportsElements, qualityTier). Call this when the user asks "what models can I use" or before recommending a model swap.',
    input_schema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['video', 'image', 'audio', 'all'],
          description: 'Which model category to list. Default "all".',
        },
      },
    },
    write: false,
  },
  {
    name: 'list_node_types',
    description:
      'List all available workflow node types with their categories, input/output handles (slots), and brief descriptions. Use this to verify a node type exists before adding it, or to discover new node types.',
    input_schema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['control', 'input', 'generation', 'processing', 'output', 'all'],
          description: 'Filter by category. Default "all".',
        },
      },
    },
    write: false,
  },
];

const WRITE_TOOLS: AgentTool[] = [
  {
    name: 'materialize_plan',
    description:
      'Build a complete WorkflowPlan onto the canvas in one shot — adds all nodes + edges, runs auto-layout, single undo step. Use this for any "build me a workflow" request with 3+ scenes. Plan must conform to WorkflowPlanSchema (nodes[], edges[], reasoning, estimatedCostUsd, estimatedDurationSec). Returns the IDs of added nodes.',
    input_schema: {
      type: 'object',
      properties: {
        plan: {
          type: 'object',
          description:
            'WorkflowPlan object. Required fields: id (any string, will be normalized), nodes[] (each with id, type, config{}, why, optional label and position), edges[] (each with source, target, optional sourceHandle, targetHandle), reasoning (1-2 sentences), estimatedCostUsd (number), estimatedDurationSec (number). Optional: skillsApplied[], warnings[]. Edge source/target reference plan node ids, NOT global ids.',
        },
      },
      required: ['plan'],
    },
    write: true,
  },
  {
    name: 'add_node',
    description:
      'Add a single node to the canvas at the given position (or auto-place near existing nodes if position omitted). Returns the new node id. Use when extending an existing workflow with one or two extra nodes.',
    input_schema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          description: 'Node type from NODE_CATALOG (e.g., "text_note", "image_generation", "video_generation", "audio_generation", "lipsync", "audio_video_merge", "media").',
        },
        config: {
          type: 'object',
          description: 'Initial config — merged with the catalog default. Optional.',
        },
        label: {
          type: 'string',
          description: 'Optional display label override.',
        },
        position: {
          type: 'object',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
          },
          description: 'Canvas coordinates. If omitted, the node is placed to the right of the rightmost existing node.',
        },
      },
      required: ['type'],
    },
    write: true,
  },
  {
    name: 'update_node_config',
    description:
      'Patch a node\'s config (model swap, duration change, prompt edit, etc.). Only the keys in the patch are changed; everything else is preserved. Pushes one undo step.',
    input_schema: {
      type: 'object',
      properties: {
        node_id: {
          type: 'string',
          description: 'Global node id (from get_canvas_state).',
        },
        config: {
          type: 'object',
          description: 'Partial config to merge into the node. Examples: { model: "veo-3-fast" }, { duration: 10 }, { prompt: "..." }.',
        },
      },
      required: ['node_id', 'config'],
    },
    write: true,
  },
  {
    name: 'update_scene_text_note',
    description:
      'Convenience tool: edit the text content of a text_note node. Equivalent to update_node_config with { content: "..." }. Use this when refining a per-scene image prompt, video prompt, or voice script.',
    input_schema: {
      type: 'object',
      properties: {
        node_id: {
          type: 'string',
          description: 'Global node id of the text_note.',
        },
        content: {
          type: 'string',
          description: 'New text body. Replaces the entire current content.',
        },
      },
      required: ['node_id', 'content'],
    },
    write: true,
  },
  {
    name: 'add_edge',
    description:
      'Connect two existing nodes via a typed handle. Use the targetHandle to specify which input slot (text_prompt, reference_image, element_image, start_frame, image_input, text_input, audio_input, source_media). Returns the new edge id.',
    input_schema: {
      type: 'object',
      properties: {
        source: {
          type: 'string',
          description: 'Source node id.',
        },
        target: {
          type: 'string',
          description: 'Target node id.',
        },
        sourceHandle: {
          type: 'string',
          description: 'Source output handle (defaults to "circle-handle").',
        },
        targetHandle: {
          type: 'string',
          description: 'Target input handle (e.g., "text_prompt", "reference_image", "element_image", "start_frame"). Critical for correct wiring.',
        },
      },
      required: ['source', 'target'],
    },
    write: true,
  },
  {
    name: 'delete_node',
    description:
      'Remove a node from the canvas. Also removes all connected edges. Use sparingly — prefer update_node_config when possible.',
    input_schema: {
      type: 'object',
      properties: {
        node_id: {
          type: 'string',
          description: 'Global node id to delete.',
        },
      },
      required: ['node_id'],
    },
    write: true,
  },
  {
    name: 'build_podcast_workflow',
    description:
      'PODCAST ONLY (format=podcast, 2-3 named speakers, conversational/interview vibe, verbatim script). FORBIDDEN for news_broadcast, VSL, single-anchor, single-speaker, or anything where the user did not explicitly ask for a podcast/interview format. The composite tool bakes in podcast-specific staging vocabulary (walnut desk, Shure SM7B boom mic, off-camera gaze toward an interviewer) that is wrong for a news broadcast or VSL — using it on those briefs produces broken output. For non-podcast formats use clone_template (vsl-ad-talking-head, street-interview-v2-omni, asmr-product-reveal, claymation-ad-v1) or materialize_plan. When format=podcast IS confirmed: one-shot composite that takes the user\'s script split by speaker turn + character info, produces a Kling 3.0 Pro podcast canvas in a single call. Auto-snaps each turn\'s duration via the Kling word→duration table (≤12w=5s, 13-25w=10s, 26-37w=15s, 38+w splits). Generates one master gpt-image-2 character anchor per speaker, wires start_frame + element_image edges to every clip that speaker appears in, sets voiceIds + <<<voice_N>>> tokens, builds assembly + export.',
    input_schema: {
      type: 'object',
      properties: {
        script_turns: {
          type: 'array',
          description: 'The user\'s verbatim script, ONE entry per speaker turn, IN ORDER. Each entry: { speaker: "Host" | "Antoine" | etc., line: "the exact words the user pasted" }. Do not paraphrase or add filler — use the user\'s exact wording.',
          items: {
            type: 'object',
            properties: {
              speaker: { type: 'string', description: 'The character name as the user wrote it (e.g. "Host", "Antoine", "Speaker 1"). Same name across turns = same character = same voice slot.' },
              line: { type: 'string', description: 'The exact dialog the user provided for this turn.' },
            },
            required: ['speaker', 'line'],
          },
        },
        characters: {
          type: 'array',
          description: 'One entry per unique speaker name appearing in script_turns. Order determines voice slot: first character gets voice_1, second gets voice_2, etc.',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Must match the speaker name in script_turns exactly.' },
              image_description: { type: 'string', description: 'Master character image prompt for gpt-image-2. DERIVE every demographic (gender, age range, ethnicity, hair, wardrobe) from the user\'s brief — NEVER copy the example values from character-creation.md (Host = mid-30s male, Antoine = early 40s male) as defaults. Apply the Universal Master Image Production Rules from character-creation.md: gaze recipe (HEAD FACING CAMERA + 5° lean + 10° eye drift + both ears visible + full frontal face geometry) to defeat owl-stare; multi-character lock+mirror (lock setting, mirror mic-boom/key-light/accent/plant); N-axis differentiation with explicit NOT-clauses naming the OTHER character\'s wardrobe; no negative-prompt contradictions; single header. Apply the `podcast` staging vocabulary (walnut desk, Shure SM7B, vertical LED accent, monstera, off-camera gaze toward shared interviewer). Default cut direction = shared interviewer (both speakers\' eyes drift toward the interviewer\'s off-camera position). If omitted, an empty media node is created instead and the user uploads.' },
              voice_id: { type: 'string', description: 'Optional Kling voice ID. If omitted, voiceIds slot is created with empty id (placeholder) and user binds in UI.' },
            },
            required: ['name'],
          },
        },
        aspect_ratio: {
          type: 'string',
          enum: ['9:16', '16:9', '1:1'],
          description: 'Defaults to 9:16 (TikTok/Reels/Shorts). Use 16:9 for YouTube.',
        },
        setting_description: {
          type: 'string',
          description: 'Brief shared setting description used as the staging baseline in every clip\'s prompt (e.g., "modern podcast studio, sleek desk, warm LED accent lighting, acoustic panels, condenser microphone on boom arm"). Defaults to a generic modern podcast set if omitted.',
        },
      },
      required: ['script_turns', 'characters'],
    },
    write: true,
  },
  {
    name: 'clone_template',
    description:
      'Drop a workflow template (by id from list_templates) onto the current canvas — adds all its nodes + edges with fresh ids, runs auto-layout, single undo step. Returns an idMap (templateNodeId → realNodeId) so you can immediately patch the cloned scenes (update_scene_text_note for dialog, update_node_config for model/duration tweaks). PREFER this over materialize_plan when the user\'s intent matches a known template — templates encode start_frame wiring, voice_id binding, and character anchors that ad-hoc plans miss. After cloning, customize: rewrite each text_note to the user\'s actual script, name the media node(s) for character images, set workspace voiceIds.',
    input_schema: {
      type: 'object',
      properties: {
        template_id: {
          type: 'string',
          description: 'The template id from list_templates (e.g. "framework-pas").',
        },
        position_offset: {
          type: 'object',
          properties: {
            x: { type: 'number' },
            y: { type: 'number' },
          },
          description: 'Optional offset added to every cloned node\'s position so the new graph doesn\'t overlap existing canvas content. Defaults to placing the clone to the right of any existing nodes.',
        },
      },
      required: ['template_id'],
    },
    write: true,
  },
  {
    name: 'wire_character_consistency',
    description:
      'Higher-level helper: given a master image_generation node id and a list of target video_generation node ids, wires reference_image edges (and element_image edges if any target uses Kling 3.0) for character consistency across scenes. Returns the list of edges added.',
    input_schema: {
      type: 'object',
      properties: {
        master_image_node_id: {
          type: 'string',
          description: 'The image_generation node that owns the character master frame.',
        },
        target_video_node_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'video_generation node ids to wire the master image into.',
        },
      },
      required: ['master_image_node_id', 'target_video_node_ids'],
    },
    write: true,
  },
  {
    name: 'refine_prompt',
    description:
      "Replace a node's primary prompt/text with an improved version. Works on text_note, image_generation, video_generation, music_generation, audio_generation, llm, and script_generator nodes. Use this for a focused polish pass on one node's prompt without needing to know its config field name. For other fields use update_node_config.",
    input_schema: {
      type: 'object',
      properties: {
        node_id: { type: 'string', description: 'The node whose prompt to refine.' },
        prompt: { type: 'string', description: 'The improved prompt/text to write into the node.' },
      },
      required: ['node_id', 'prompt'],
    },
    write: true,
  },
];

export const ALL_TOOLS: AgentTool[] = [...READ_TOOLS, ...WRITE_TOOLS];

export function toolsForMode(mode: 'ask' | 'agent'): AgentTool[] {
  return mode === 'ask' ? READ_TOOLS : ALL_TOOLS;
}

export type ToolName = (typeof ALL_TOOLS)[number]['name'];
