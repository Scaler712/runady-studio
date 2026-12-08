export type AgentChatMode = 'ask' | 'agent';

export type AgentChatRole = 'user' | 'assistant' | 'system';

export interface AgentChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  size: number;
}

export interface AgentChatMessage {
  id: string;
  role: AgentChatRole;
  content: string;
  attachments?: AgentChatAttachment[];
  createdAt: number;
  // Tasks the agent kicked off in response to this message (Phase 4+)
  taskIds?: string[];
}

export interface AgentChatTask {
  id: string;
  title: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  detail?: string;
  createdAt: number;
}

export interface AgentChatSession {
  id: string;
  mode: AgentChatMode;
  agentSlug: string;
  messages: AgentChatMessage[];
  tasks: AgentChatTask[];
  createdAt: number;
  updatedAt: number;
  /** Workflow scope key — real workflow id, or '__new__' for an unsaved workflow.
   *  Older persisted sessions may be missing this field (treated as unscoped). */
  workflowId?: string;
}

export interface AgentDescriptor {
  slug: string;
  name: string;
  tagline: string;
}
