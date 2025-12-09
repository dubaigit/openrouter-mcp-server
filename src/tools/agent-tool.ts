import { getAgent, closeAgent } from '../agent/openrouter-agent.js';
import { OPENROUTER_CONFIG } from '../agent/config.js';
import type { AgentResponse } from '../agent/types.js';

/**
 * Tool parameters for invoking the agent
 */
export interface AskAgentParams {
  message: string;
  stream?: boolean;
}

/**
 * Initialize the agent (call this once at server startup)
 */
export async function initializeAgent(): Promise<void> {
  try {
    const agent = getAgent(OPENROUTER_CONFIG);
    await agent.initialize();
    console.log('✅ Agent tool initialized');
  } catch (error) {
    console.error('❌ Failed to initialize agent tool:', error);
    throw error;
  }
}

/**
 * Ask the agent a question
 */
export async function askAgent(params: AskAgentParams): Promise<AgentResponse> {
  try {
    const agent = getAgent();

    if (params.stream) {
      // For streaming, we'll return a placeholder
      // Actual streaming is handled via SSE endpoint
      return {
        success: true,
        content: 'Streaming response (see SSE endpoint)',
        steps: [],
      };
    }

    const response = await agent.run(params.message);
    return response;
  } catch (error) {
    console.error('❌ Agent execution error:', error);
    return {
      success: false,
      content: '',
      steps: [],
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

/**
 * Get agent conversation history
 */
export function getAgentHistory(): any[] {
  try {
    const agent = getAgent();
    return agent.getHistory();
  } catch (error) {
    console.error('❌ Failed to get agent history:', error);
    return [];
  }
}

/**
 * Clear agent conversation history
 */
export function clearAgentHistory(): void {
  try {
    const agent = getAgent();
    agent.clearHistory();
    console.log('✅ Agent history cleared');
  } catch (error) {
    console.error('❌ Failed to clear agent history:', error);
  }
}

/**
 * Cleanup agent resources
 */
export async function cleanupAgent(): Promise<void> {
  await closeAgent();
  console.log('✅ Agent cleanup complete');
}
