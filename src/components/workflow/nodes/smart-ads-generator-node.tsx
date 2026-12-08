'use client';

import { type Node, type NodeProps } from '@xyflow/react';
import { BarChart3 } from 'lucide-react';
import type { WorkflowNodeData, SmartAdsGeneratorNodeConfig } from '@/lib/workflows/types';
import { NODE_CATALOG } from '@/lib/workflows/constants';
import { useWorkflowStore } from '@/lib/workflows/store';
import { BaseNode } from './base-node';
import { NodeExpandedContent, NodeOutputBadges } from './node-expanded-content';
import { InlineInput, InlineTextarea } from './node-inline-editor';

const SMART_ADS_INPUT_SLOTS = NODE_CATALOG.find((n) => n.type === 'smart_ads_generator')?.inputSlots;

export function SmartAdsGeneratorNode({ id, data, selected }: NodeProps<Node<WorkflowNodeData>>) {
  const config = data.config as SmartAdsGeneratorNodeConfig;
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const nodeStatus = useWorkflowStore((s) => s.execution?.nodeStates?.[id]?.status);

  // Calculate expected creative count
  const angleCount = config.angleIds?.length || 0;
  const styleCount = config.styleIds?.length || 0;
  const variationCount = config.variationCount || 3;

  // Build subtitle
  let subtitle = 'Not configured';
  if (angleCount > 0 && styleCount > 0) {
    subtitle = `${variationCount} creatives`;
  } else if (config.sourceMode === 'url' && config.productUrl) {
    subtitle = 'Select angles & styles';
  } else if (config.sourceMode === 'manual' && config.productDescription) {
    subtitle = 'Select angles & styles';
  }

  // Check if configured
  const isConfigured =
    ((config.sourceMode === 'url' && !!config.productUrl) ||
      (config.sourceMode === 'manual' && !!config.productDescription)) &&
    angleCount > 0 &&
    styleCount > 0;

  const executeSingleNode = useWorkflowStore((s) => s.executeSingleNode);
  const executeFromNode = useWorkflowStore((s) => s.executeFromNode);
  const isRunning = nodeStatus === 'running' || nodeStatus === 'polling';

  const inlineContent = (
    <div className="space-y-2.5">
      {config.sourceMode === 'url' ? (
        <InlineInput
          label="Product URL"
          value={config.productUrl}
          onChange={(v) => updateNodeConfig(id, { productUrl: v })}
          placeholder="https://example.com/product"
        />
      ) : (
        <InlineTextarea
          label="Product Description"
          value={config.productDescription}
          onChange={(v) => updateNodeConfig(id, { productDescription: v })}
          placeholder="Describe the product to generate ads for..."
          minRows={3}
          maxRows={6}
        />
      )}
      <NodeExpandedContent nodeId={id} type="smart_ads_generator" config={config} outputOnly />
    </div>
  );

  return (
    <BaseNode
      type="smart_ads_generator"
      selected={!!selected}
      label={data.label}
      subtitle={subtitle}
      icon={<BarChart3 className="h-5 w-5" />}
      hasTarget={true}
      hasSource={true}
      inputSlots={SMART_ADS_INPUT_SLOTS}
      isConfigured={isConfigured}
      nodeId={id}
      content={inlineContent}
      onPlay={() => executeSingleNode(id)}
      onRunDownstream={() => executeFromNode(id)}
      isRunning={isRunning}
      outputBadges={<NodeOutputBadges nodeId={id} />}
    />
  );
}
