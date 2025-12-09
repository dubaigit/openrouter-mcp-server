import { AgentConfig, MCPServerConfig } from './types.js';

// OpenRouter Grok 4.1 Fast configuration
export const OPENROUTER_CONFIG: AgentConfig = {
  model: 'x-ai/grok-4.1-fast',
  apiKey: process.env.OPENROUTER_API_KEY || '',
  temperature: 0.7,
  maxTokens: 4000,
  maxSteps: 20,
  systemPrompt: `You are a helpful AI assistant with access to code execution tools via MCP (Model Context Protocol).

You have access to a code execution environment where you can:
- Execute Python code
- Run code in isolated environments
- Access conda runtime for package management
- Test and debug code snippets
- Process data and generate results

Always be careful with code execution. When running code, explain what it does and why.

Use the code execution tools available to you to help the user accomplish their tasks efficiently and safely.`,
  disallowedTools: [] // No restrictions by default, but can be configured
};

// Code Execution MCP Server configuration
export const CODE_EXECUTION_CONFIG: MCPServerConfig = {
  name: 'mcp-server-code-execution-mode',
  command: 'uv',
  args: [
    'run',
    '--directory',
    '/Users/dda573/mcp-server-code-execution-mode',
    'python',
    'mcp_server_code_execution_mode.py'
  ],
  env: {
    MCP_BRIDGE_RUNTIME: 'conda'
  }
};

// Complete MCP servers configuration for mcp-use client
export const MCP_SERVERS_CONFIG = {
  mcpServers: {
    [CODE_EXECUTION_CONFIG.name]: {
      command: CODE_EXECUTION_CONFIG.command,
      args: CODE_EXECUTION_CONFIG.args,
      env: CODE_EXECUTION_CONFIG.env
    }
  }
};

// Validate OpenRouter API key
export function validateOpenRouterKey(): void {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error(
      'OPENROUTER_API_KEY environment variable is required. ' +
      'Please set it in your terminal or .env file.'
    );
  }
}
