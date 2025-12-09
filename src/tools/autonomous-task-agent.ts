import { MCPAgent, MCPClient } from 'mcp-use';
import { ChatOpenAI } from '@langchain/openai';
import type { ToolContext } from 'mcp-use/server';

/**
 * Task execution state
 */
interface TaskState {
  taskId: string;
  description: string;
  status: 'running' | 'stuck' | 'completed' | 'failed';
  steps: TaskStep[];
  currentStep: number;
  startTime: Date;
}

interface TaskStep {
  stepNumber: number;
  action: string;
  result?: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  timestamp: Date;
}

// Store active tasks
const activeTasks = new Map<string, TaskState>();

// Singleton MCPAgent instance for fallback mode
let mcpAgentInstance: MCPAgent | null = null;
let mcpClientInstance: MCPClient | null = null;

/**
 * Get or create the MCPAgent for fallback mode
 * Uses mcp-use's MCPAgent with OpenRouter LLM and desktop-commander MCP server
 */
async function getMCPAgent(): Promise<MCPAgent> {
  if (mcpAgentInstance) {
    return mcpAgentInstance;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY environment variable not set');
  }

  console.log('🚀 Initializing MCP Agent with desktop-commander...');

  // Create MCPClient connecting to desktop-commander MCP server
  mcpClientInstance = new MCPClient({
    mcpServers: {
      'desktop-commander': {
        command: '/Users/dda573/.npm-global/bin/desktop-commander',
        args: []
      }
    }
  });

  // Create LLM pointing to OpenRouter with Grok
  const llm = new ChatOpenAI({
    modelName: 'x-ai/grok-4.1-fast',
    temperature: 0.3,
    maxTokens: 4000,
    openAIApiKey: apiKey,
    apiKey: apiKey,
    configuration: {
      baseURL: 'https://openrouter.ai/api/v1',
      defaultHeaders: {
        'HTTP-Referer': process.env.OPENROUTER_REFERER || 'http://localhost:3000',
        'X-Title': 'MCP Autonomous Agent'
      }
    }
  });

  // Create MCPAgent - this handles the full agentic loop with tools
  mcpAgentInstance = new MCPAgent({
    llm,
    client: mcpClientInstance,
    maxSteps: 10,
    verbose: true
  });

  console.log('✅ MCP Agent initialized with desktop-commander tools');
  return mcpAgentInstance;
}

/**
 * Check if ctx.sample() is available AND properly configured
 * Note: ctx.sample may exist but fail if no request handler is configured
 */
function hasSamplingCapability(ctx?: ToolContext): boolean {
  // For now, always return false to use MCPAgent fallback
  // Claude Code's sampling requires specific setup that may not be present
  // TODO: Add proper detection of working sampling capability
  return false;
}

/**
 * Autonomous Task Execution Agent
 *
 * This agent:
 * 1. Receives a task from Claude
 * 2. Uses MCPAgent to execute with desktop-commander tools
 * 3. When sampling is available, uses Claude directly
 * 4. Returns results
 */
export async function executeTaskAutonomously(
  task: string,
  ctx?: ToolContext
): Promise<string> {
  const taskId = `task_${Date.now()}`;

  // Initialize task state
  const taskState: TaskState = {
    taskId,
    description: task,
    status: 'running',
    steps: [],
    currentStep: 0,
    startTime: new Date()
  };

  activeTasks.set(taskId, taskState);

  console.log(`\n🎯 Starting autonomous task: ${taskId}`);
  console.log(`📝 Task: ${task}`);
  console.log('─'.repeat(60));

  try {
    let result: string;

    if (hasSamplingCapability(ctx)) {
      // Use Claude's sampling capability (native mode)
      console.log('🤖 Using Claude sampling capability...');
      result = await executeWithSampling(task, ctx!);
    } else {
      // Use MCPAgent with desktop-commander (fallback mode)
      console.log('🔧 Using MCP Agent with desktop-commander (fallback mode)...');
      result = await executeWithMCPAgent(task);
    }

    taskState.status = 'completed';
    const duration = Date.now() - taskState.startTime.getTime();
    console.log(`\n✅ Task completed in ${duration}ms`);

    return result;

  } catch (error) {
    taskState.status = 'failed';
    console.error(`\n❌ Task failed: ${taskId}`, error);
    return `Task failed: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Execute task using MCPAgent with desktop-commander tools
 * This is the proper mcp-use pattern
 */
async function executeWithMCPAgent(task: string): Promise<string> {
  const agent = await getMCPAgent();

  // MCPAgent.run() handles the full agentic loop:
  // - Sends task to LLM
  // - LLM decides which tools to call
  // - Agent executes tools via MCPClient
  // - Returns final result
  const result = await agent.run(task);

  return typeof result === 'string' ? result : JSON.stringify(result);
}

/**
 * Execute task using Claude's sampling capability (native mode)
 */
async function executeWithSampling(task: string, ctx: ToolContext): Promise<string> {
  const prompt = `Execute this task step by step:

Task: "${task}"

You have access to tools for:
- File operations (read, write, list)
- Command execution
- Process management

Execute the task and return the result.`;

  try {
    const result = await ctx.sample({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: prompt
          }
        }
      ],
      maxTokens: 2000
    });

    const content = result?.content;
    if (typeof content === 'string') {
      return content;
    }
    if (content && typeof content === 'object' && 'text' in content) {
      return (content as any).text;
    }
    return 'Task completed (no content returned)';
  } catch (error) {
    throw new Error(`Sampling failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Get task status
 */
export function getTaskStatus(taskId: string): TaskState | undefined {
  return activeTasks.get(taskId);
}

/**
 * List all active tasks
 */
export function listActiveTasks(): TaskState[] {
  return Array.from(activeTasks.values());
}

/**
 * Close the MCP agent and client
 */
export async function closeMCPAgent(): Promise<void> {
  if (mcpClientInstance) {
    await mcpClientInstance.closeAllSessions();
    mcpClientInstance = null;
  }
  mcpAgentInstance = null;
  console.log('🔌 MCP Agent closed');
}
