import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { TIERS, PRICING_DISPLAY, FEATURE_LABELS } from '../../lib/tiers';

export function registerPricingResource(server: McpServer) {
  server.resource('pricing', 'runady://pricing', {
    description: 'Subscription tiers, features, and pricing (BYOK model — no credits)',
    mimeType: 'application/json',
  }, async () => ({
    contents: [{
      uri: 'runady://pricing',
      text: JSON.stringify({
        model: 'BYOK (Bring Your Own Key) — users connect their own AI provider API keys',
        tiers: TIERS,
        display: PRICING_DISPLAY,
        feature_labels: FEATURE_LABELS,
      }, null, 2),
      mimeType: 'application/json',
    }],
  }));
}
