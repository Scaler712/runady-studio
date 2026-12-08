import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { NODE_CATALOG } from '../../lib/workflows/constants';

export function registerNodeTypesResource(server: McpServer) {
  server.resource('node-types', 'runady://workflow/node-types', {
    description: 'All available workflow node types with descriptions, categories, and I/O specs',
    mimeType: 'application/json',
  }, async () => {
    const nodes = NODE_CATALOG.map((n) => ({
      type: n.type,
      label: n.label,
      description: n.description,
      category: n.category,
      icon: n.icon,
      has_target: n.hasTarget,
      has_source: n.hasSource,
      output_type: n.outputType,
      input_slots: n.inputSlots,
      output_slots: n.outputSlots,
    }));

    return {
      contents: [{
        uri: 'runady://workflow/node-types',
        text: JSON.stringify(nodes, null, 2),
        mimeType: 'application/json',
      }],
    };
  });
}
