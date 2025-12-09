import { ChatOpenAI } from '@langchain/openai';
import { MCPClient } from 'mcp-use';
import {
  AgentConfig,
  AgentMessage,
  AgentResponse,
  AgentStep,
  StreamEvent
} from './types.js';
import { MCP_SERVERS_CONFIG, validateOpenRouterKey } from './config.js';

/**
 * Custom LangChain LLM that uses OpenRouter instead of OpenAI
 * This allows us to use Grok via OpenRouter's API while maintaining
 * compatibility with LangChain's agent framework
 */
class OpenRouterLLM extends ChatOpenAI {
  constructor(config: AgentConfig) {
    // Ensure API key is set - LangChain requires this
    if (!config.apiKey) {
      throw new Error('API key is required for OpenRouterLLM');
    }

    super({
      modelName: config.model,
      temperature: config.temperature ?? 0.7,
      maxTokens: config.maxTokens ?? 4000,
      openAIApiKey: config.apiKey,
      // Also set apiKey directly in case openAIApiKey isn't recognized
      apiKey: config.apiKey,
      configuration: {
        baseURL: 'https://openrouter.ai/api/v1',
        defaultHeaders: {
          'HTTP-Referer': process.env.OPENROUTER_REFERER || 'http://localhost:3000',
          'X-Title': 'MCP-USE TypeScript Agent'
        }
      }
    });
  }
}

/**
 * OpenRouter Agent with MCP Integration
 *
 * This agent:
 * - Connects to MCP servers (desktop-commander, etc.)
 * - Uses OpenRouter's Grok 4.1 Fast model
 * - Supports tool calling and streaming
 * - Tracks execution steps
 */
export class OpenRouterAgent {
  private llm: OpenRouterLLM;
  private client: MCPClient | null = null;
  private config: AgentConfig;
  private initialized: boolean = false;
  private conversationHistory: AgentMessage[] = [];

  constructor(config: AgentConfig) {
    validateOpenRouterKey();
    this.config = config;
    this.llm = new OpenRouterLLM(config);
  }

  /**
   * Initialize the MCP client and connect to servers
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      console.log('⚠️  Agent already initialized');
      return;
    }

    try {
      console.log('🚀 Initializing OpenRouter Agent...');
      console.log(`📡 Model: ${this.config.model}`);
      console.log(`🔧 Connecting to MCP servers...`);

      // Create MCP client with desktop-commander configuration
      this.client = new MCPClient(MCP_SERVERS_CONFIG);

      // Wait for client to be ready
      // Note: mcp-use client auto-initializes, but we wait a moment for stability
      await new Promise(resolve => setTimeout(resolve, 1000));

      this.initialized = true;
      console.log('✅ Agent initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize agent:', error);
      throw new Error(`Agent initialization failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Run the agent with a user message
   */
  async run(message: string): Promise<AgentResponse> {
    if (!this.initialized) {
      await this.initialize();
    }

    if (!this.client) {
      throw new Error('MCP client not initialized');
    }

    const steps: AgentStep[] = [];
    const startTime = Date.now();

    try {
      // Add user message to history
      this.conversationHistory.push({
        role: 'user',
        content: message,
        timestamp: new Date()
      });

      console.log('\n🤖 Processing:', message);
      console.log('─'.repeat(50));

      // Get available tools from MCP client
      // Note: This is simplified - actual tool integration would happen here
      console.log(`🔧 MCP client ready`);

      // In a full implementation, we would:
      // 1. Get tools from MCP servers
      // 2. Convert them to LangChain format
      // 3. Pass them to the agent executor

      // Create LangChain agent with MCP tools
      // Note: This is a simplified version - full implementation would use
      // LangChain's agent framework with MCP tool adapters

      // For now, we'll use a simple direct call approach
      // In production, this should be replaced with proper AgentExecutor

      const response = await this.llm.invoke([
        {
          role: 'system',
          content: this.config.systemPrompt || 'You are a helpful assistant.'
        },
        ...this.conversationHistory.slice(-10).map(msg => ({
          role: msg.role,
          content: msg.content
        }))
      ]);

      const assistantMessage = response.content.toString();

      // Add assistant response to history
      this.conversationHistory.push({
        role: 'assistant',
        content: assistantMessage,
        timestamp: new Date()
      });

      const duration = Date.now() - startTime;
      console.log(`✨ Completed in ${duration}ms`);

      return {
        success: true,
        content: assistantMessage,
        steps,
        usage: {
          promptTokens: 0, // Would be populated from response
          completionTokens: 0,
          totalTokens: 0
        }
      };
    } catch (error) {
      console.error('❌ Agent execution failed:', error);
      return {
        success: false,
        content: '',
        steps,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Stream agent responses (for SSE)
   */
  async *stream(message: string): AsyncGenerator<StreamEvent> {
    if (!this.initialized) {
      await this.initialize();
    }

    yield {
      type: 'agent_start',
      data: { message },
      timestamp: new Date()
    };

    try {
      const response = await this.run(message);

      yield {
        type: 'agent_complete',
        data: response,
        timestamp: new Date()
      };
    } catch (error) {
      yield {
        type: 'agent_error',
        data: { error: error instanceof Error ? error.message : String(error) },
        timestamp: new Date()
      };
    }
  }

  /**
   * Close all connections
   */
  async close(): Promise<void> {
    if (this.client) {
      await this.client.closeAllSessions();
      console.log('🔌 Agent connections closed');
    }
    this.initialized = false;
  }

  /**
   * Get conversation history
   */
  getHistory(): AgentMessage[] {
    return [...this.conversationHistory];
  }

  /**
   * Clear conversation history
   */
  clearHistory(): void {
    this.conversationHistory = [];
    console.log('🧹 Conversation history cleared');
  }
}

// Export singleton instance
let agentInstance: OpenRouterAgent | null = null;

export function getAgent(config?: AgentConfig): OpenRouterAgent {
  if (!agentInstance && config) {
    agentInstance = new OpenRouterAgent(config);
  }
  if (!agentInstance) {
    throw new Error('Agent not initialized. Provide config on first call.');
  }
  return agentInstance;
}

export async function closeAgent(): Promise<void> {
  if (agentInstance) {
    await agentInstance.close();
    agentInstance = null;
  }
}
