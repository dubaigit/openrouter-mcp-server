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

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
console.log(`OpenRouter Agent Tools MCP Server running on port ${PORT}`);
console.log(`Inspector available at: http://localhost:${PORT}/inspector`);
server.listen(PORT);
