import { z } from 'zod';

// Message types for agent conversations
export interface AgentMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: Date;
}

// Step tracking for agent execution
export interface AgentStep {
  stepNumber: number;
  tool: string;
  toolInput: any;
  observation: string;
  timestamp: Date;
}

// Agent configuration
export interface AgentConfig {
  model: string;
  apiKey: string;
  temperature?: number;
  maxTokens?: number;
  maxSteps?: number;
  systemPrompt?: string;
  disallowedTools?: string[];
}

// Agent response format
export interface AgentResponse {
  success: boolean;
  content: string;
  steps: AgentStep[];
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  error?: string;
}

// Streaming event types
export type StreamEventType =
  | 'agent_start'
  | 'agent_step'
  | 'agent_tool_call'
  | 'agent_tool_result'
  | 'agent_complete'
  | 'agent_error';

export interface StreamEvent {
  type: StreamEventType;
  data: any;
  timestamp: Date;
}

// MCP Server configuration
export interface MCPServerConfig {
  name: string;
  command: string;
  args: string[];
  env?: Record<string, string>;
}
