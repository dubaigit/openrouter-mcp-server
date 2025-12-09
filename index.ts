import { createMCPServer } from "mcp-use/server";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  initializeAgent,
  getAgentHistory,
  clearAgentHistory,
  cleanupAgent
} from "./src/tools/agent-tool.js";
import {
  executeTaskAutonomously,
  getTaskStatus,
  listActiveTasks
} from "./src/tools/autonomous-task-agent.js";

const server = createMCPServer("openrouter-agent", {
  version: "1.0.0",
  description: "Autonomous agent powered by Grok 4.1 Fast via OpenRouter with code execution capabilities",
  baseUrl: process.env.MCP_URL || "http://localhost:3000",
});

// === TOOLS FOR CLAUDE ===

// 1. Execute Task
server.tool({
  name: "execute_task_autonomously",
  description: "Send a task to the autonomous agent. The agent will break it down into steps, execute them, and ask Claude for help (via sampling) when stuck. The agent has access to Python code execution. You can send multiple tasks - they will run concurrently.",
  inputs: [
    { name: "task", type: "string", required: true }
  ],
  cb: async (params: Record<string, any>, ctx?: any) => {
    try {
      const result = await executeTaskAutonomously(params.task as string, ctx);
      return {
        content: [{ type: "text", text: result }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

// 2. Get Agent History
server.tool({
  name: "get_agent_history",
  description: "View the conversation history with the Grok agent",
  inputs: [],
  cb: async () => {
    try {
      const history = getAgentHistory();
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(history, null, 2),
          },
        ],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

// 3. Clear Agent History
server.tool({
  name: "clear_agent_history",
  description: "Clear the agent's conversation history (useful to start fresh)",
  inputs: [],
  cb: async () => {
    try {
      clearAgentHistory();
      return {
        content: [{ type: "text", text: "Agent history cleared" }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

// 4. Get Task Status
server.tool({
  name: "get_task_status",
  description: "Check the status of a specific running task by its ID",
  inputs: [
    { name: "taskId", type: "string", required: true }
  ],
  cb: async (params: Record<string, any>) => {
    try {
      const status = getTaskStatus(params.taskId as string);
      if (!status) {
        return {
          content: [{ type: "text", text: "Task not found" }],
          isError: true,
        };
      }
      return {
        content: [{ type: "text", text: JSON.stringify(status, null, 2) }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

// 5. List Active Tasks
server.tool({
  name: "list_active_tasks",
  description: "See all currently running autonomous tasks",
  inputs: [],
  cb: async () => {
    try {
      const tasks = listActiveTasks();
      return {
        content: [{ type: "text", text: JSON.stringify(tasks, null, 2) }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

// === AGENT SETUP ===
// The agent internally has access to run_python from mcp-server-code-execution-mode

// Auto-rotate ports if in use
async function findAvailablePort(startPort: number = 3000, maxAttempts: number = 10): Promise<number> {
  const net = await import('net');

  for (let port = startPort; port < startPort + maxAttempts; port++) {
    const isAvailable = await new Promise<boolean>((resolve) => {
      const testServer = net.createServer();

      testServer.once('error', (err: any) => {
        if (err.code === 'EADDRINUSE') {
          resolve(false);
        } else {
          resolve(false);
        }
      });

      testServer.once('listening', () => {
        testServer.close();
        resolve(true);
      });

      testServer.listen(port);
    });

    if (isAvailable) {
      return port;
    }
  }

  throw new Error(`No available ports found in range ${startPort}-${startPort + maxAttempts - 1}`);
}

// Initialize agent on startup
console.log('🤖 Initializing OpenRouter Agent...');
try {
  await initializeAgent();
  console.log('✅ Agent ready');
} catch (error) {
  console.error('❌ Failed to initialize agent:', error);
  console.log('⚠️  Server will start but agent tools will not be available');
}

// Note: Custom Express routes removed - OpenRouter agent is now just an MCP server
// that provides tools for Claude to use. The agent internally connects to
// mcp-server-code-execution-mode for code execution capabilities.
console.log('✅ OpenRouter Agent MCP Server ready');

// Detect stdio mode: when stdin is piped (not a TTY), we're in stdio mode
const isStdioMode = !process.stdin.isTTY;

if (!isStdioMode) {
  // Start HTTP server only when NOT in stdio mode
  const preferredPort = process.env.PORT ? parseInt(process.env.PORT) : 3000;
  const PORT = await findAvailablePort(preferredPort);

  if (PORT !== preferredPort) {
    console.log(`⚠️  Port ${preferredPort} was in use, using port ${PORT} instead`);
  }

  console.log(`✓ OpenRouter Agent Tools MCP Server running on port ${PORT}`);
  console.log(`✓ Inspector available at: http://localhost:${PORT}/inspector`);
  console.log(`✓ MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`✓ Agent SSE endpoint: http://localhost:${PORT}/agent/stream`);
  console.log(`✓ Agent status: http://localhost:${PORT}/agent/status`);
  server.listen(PORT);
} else {
  // In stdio mode, connect the native MCP server to stdio transport
  console.error('✓ Running in stdio mode');
  const transport = new StdioServerTransport();
  // Access the native server through the deprecated 'server' getter
  await (server as any).server.connect(transport);
  console.error('✓ Stdio transport connected');
}

// Add graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 SIGTERM received, shutting down gracefully...');
  await cleanupAgent();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 SIGINT received, shutting down gracefully...');
  await cleanupAgent();
  process.exit(0);
});
