import { createMCPServer } from "mcp-use/server";
import {
  readFileContent,
  writeFileContent,
  listDirectory,
  createDirectory,
  deleteFile,
  getFileInfo,
} from "./src/tools/filesystem.js";
import { executeCommand, listProcesses } from "./src/tools/process.js";
import { callOpenRouter, OpenRouterTool } from "./src/openrouter-client.js";

const server = createMCPServer("openrouter-agent-tools", {
  version: "1.0.0",
  description: "MCP server providing system tools for OpenRouter agents",
  baseUrl: process.env.MCP_URL || "http://localhost:3000",
});

// File System Tools
server.tool({
  name: "read_file",
  description: "Read the contents of a file",
  inputs: [{ name: "path", type: "string", required: true }],
  cb: async (params: Record<string, any>) => {
    try {
      const content = await readFileContent(params.path as string);
      return {
        content: [{ type: "text", text: content }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

server.tool({
  name: "write_file",
  description: "Write content to a file",
  inputs: [
    { name: "path", type: "string", required: true },
    { name: "content", type: "string", required: true },
  ],
  cb: async (params: Record<string, any>) => {
    try {
      await writeFileContent(params.path as string, params.content as string);
      return {
        content: [{ type: "text", text: `Successfully wrote to ${params.path}` }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

server.tool({
  name: "list_directory",
  description: "List contents of a directory",
  inputs: [{ name: "path", type: "string", required: true }],
  cb: async (params: Record<string, any>) => {
    try {
      const files = await listDirectory(params.path as string);
      return {
        content: [
          { type: "text", text: `Files in ${params.path}:\n${files.join('\n')}` },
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

server.tool({
  name: "create_directory",
  description: "Create a new directory",
  inputs: [{ name: "path", type: "string", required: true }],
  cb: async (params: Record<string, any>) => {
    try {
      await createDirectory(params.path as string);
      return {
        content: [{ type: "text", text: `Directory created: ${params.path}` }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

server.tool({
  name: "delete_file",
  description: "Delete a file",
  inputs: [{ name: "path", type: "string", required: true }],
  cb: async (params: Record<string, any>) => {
    try {
      await deleteFile(params.path as string);
      return {
        content: [{ type: "text", text: `File deleted: ${params.path}` }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true,
      };
    }
  },
});

server.tool({
  name: "get_file_info",
  description: "Get information about a file or directory",
  inputs: [{ name: "path", type: "string", required: true }],
  cb: async (params: Record<string, any>) => {
    try {
      const info = await getFileInfo(params.path as string);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(info, null, 2),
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

// Process Tools
server.tool({
  name: "execute_command",
  description: "Execute a shell command",
  inputs: [
    { name: "command", type: "string", required: true },
    { name: "cwd", type: "string", required: false },
  ],
  cb: async (params: Record<string, any>) => {
    try {
      const result = await executeCommand(params.command as string, {
        cwd: params.cwd as string | undefined,
      });
      return {
        content: [
          {
            type: "text",
            text: `Exit Code: ${result.exitCode}\n\nStdout:\n${result.stdout}\n\nStderr:\n${result.stderr}`,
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

server.tool({
  name: "list_processes",
  description: "List running processes",
  inputs: [],
  cb: async () => {
    try {
      const processes = await listProcesses();
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(processes, null, 2),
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

// OpenRouter Agent Tool
server.tool({
  name: "ask_grok",
  description: "Send a query to Grok AI (x-ai/grok-4.1-fast) with access to all MCP tools. Grok can use tools to complete tasks.",
  inputs: [
    { name: "query", type: "string", required: true },
    { name: "system_prompt", type: "string", required: false },
  ],
  cb: async (params: Record<string, any>) => {
    try {
      // Convert all registered MCP tools into OpenRouter tool format
      const tools: OpenRouterTool[] = [
        {
          type: "function",
          function: {
            name: "read_file",
            description: "Read the contents of a file",
            parameters: {
              type: "object",
              properties: {
                path: { type: "string", description: "File path to read" },
              },
              required: ["path"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "write_file",
            description: "Write content to a file",
            parameters: {
              type: "object",
              properties: {
                path: { type: "string", description: "File path to write" },
                content: { type: "string", description: "Content to write" },
              },
              required: ["path", "content"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "list_directory",
            description: "List contents of a directory",
            parameters: {
              type: "object",
              properties: {
                path: { type: "string", description: "Directory path" },
              },
              required: ["path"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "create_directory",
            description: "Create a new directory",
            parameters: {
              type: "object",
              properties: {
                path: { type: "string", description: "Directory path to create" },
              },
              required: ["path"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "delete_file",
            description: "Delete a file",
            parameters: {
              type: "object",
              properties: {
                path: { type: "string", description: "File path to delete" },
              },
              required: ["path"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "get_file_info",
            description: "Get information about a file or directory",
            parameters: {
              type: "object",
              properties: {
                path: { type: "string", description: "Path to inspect" },
              },
              required: ["path"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "execute_command",
            description: "Execute a shell command",
            parameters: {
              type: "object",
              properties: {
                command: { type: "string", description: "Command to execute" },
                cwd: { type: "string", description: "Working directory (optional)" },
              },
              required: ["command"],
            },
          },
        },
        {
          type: "function",
          function: {
            name: "list_processes",
            description: "List running processes",
            parameters: { type: "object", properties: {} },
          },
        },
      ];

      // Build messages array
      const messages = [];

      if (params.system_prompt) {
        messages.push({
          role: "system" as const,
          content: params.system_prompt as string,
        });
      }

      messages.push({
        role: "user" as const,
        content: params.query as string,
      });

      // Call OpenRouter with tools
      const response = await callOpenRouter({
        model: "x-ai/grok-4.1-fast",
        messages,
        tools,
        temperature: 0.7,
      });

      const choice = response.choices[0];
      let result = "";

      // Handle tool calls
      if (choice.message.tool_calls && choice.message.tool_calls.length > 0) {
        result += "Grok wants to use the following tools:\n\n";

        for (const toolCall of choice.message.tool_calls) {
          const toolName = toolCall.function.name;
          const toolArgs = JSON.parse(toolCall.function.arguments);

          result += `Tool: ${toolName}\n`;
          result += `Arguments: ${JSON.stringify(toolArgs, null, 2)}\n\n`;
        }

        result += "\nNote: Tool execution results would require a follow-up implementation with tool execution loop.\n";
      }

      if (choice.message.content) {
        result += `\nGrok's Response:\n${choice.message.content}`;
      }

      result += `\n\nUsage: ${response.usage.total_tokens} tokens (prompt: ${response.usage.prompt_tokens}, completion: ${response.usage.completion_tokens})`;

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

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
console.log(`OpenRouter Agent Tools MCP Server running on port ${PORT}`);
console.log(`Inspector available at: http://localhost:${PORT}/inspector`);
server.listen(PORT);
