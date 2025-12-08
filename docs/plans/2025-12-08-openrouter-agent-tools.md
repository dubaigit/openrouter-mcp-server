# OpenRouter Agent Tools Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an MCP server that provides Desktop Commander-style tools accessible to AI agents running on OpenRouter (specifically x-ai/grok-4.1-fast), enabling remote command execution and file operations on the local machine.

**Architecture:** The MCP server exposes file system operations, process management, and command execution as MCP tools. An OpenRouter client tool allows invoking the Grok model with access to all registered MCP tools, creating a powerful agent that can reason through tasks and execute them locally through the MCP protocol.

**Tech Stack:** TypeScript, mcp-use framework, OpenRouter API, Node.js child_process, fs/promises

---

## Task 1: Install Dependencies

**Files:**
- Modify: `openrouter-mcp-server/package.json`

**Step 1: Add OpenRouter and system operation dependencies**

Navigate to project directory and install:

```bash
cd openrouter-mcp-server
npm install node-fetch@2
```

**Step 2: Verify installation**

Run: `npm list node-fetch`
Expected: node-fetch@2.x.x listed

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "feat: add openrouter dependencies"
```

---

## Task 2: Create OpenRouter Client Module

**Files:**
- Create: `openrouter-mcp-server/src/openrouter-client.ts`

**Step 1: Write failing test**

Create: `openrouter-mcp-server/src/openrouter-client.test.ts`

```typescript
import { callOpenRouter } from './openrouter-client';

describe('OpenRouter Client', () => {
  it('should call OpenRouter API with tools', async () => {
    const result = await callOpenRouter({
      model: 'x-ai/grok-4.1-fast',
      messages: [{ role: 'user', content: 'Hello' }],
      tools: [],
    });

    expect(result).toHaveProperty('content');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- openrouter-client.test.ts`
Expected: FAIL with "Cannot find module './openrouter-client'"

**Step 3: Implement OpenRouter client**

Create: `openrouter-mcp-server/src/openrouter-client.ts`

```typescript
import fetch from 'node-fetch';

export interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface OpenRouterTool {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: any;
  };
}

export interface OpenRouterRequest {
  model: string;
  messages: OpenRouterMessage[];
  tools?: OpenRouterTool[];
  temperature?: number;
  max_tokens?: number;
}

export interface OpenRouterResponse {
  id: string;
  choices: Array<{
    message: {
      role: string;
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: {
          name: string;
          arguments: string;
        };
      }>;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export async function callOpenRouter(
  request: OpenRouterRequest
): Promise<OpenRouterResponse> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY environment variable is not set');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.OPENROUTER_REFERER || 'http://localhost:3000',
      'X-Title': 'OpenRouter MCP Server',
    },
    body: JSON.stringify({
      model: request.model,
      messages: request.messages,
      tools: request.tools,
      temperature: request.temperature ?? 0.7,
      max_tokens: request.max_tokens ?? 4000,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenRouter API error: ${response.status} - ${error}`);
  }

  return await response.json() as OpenRouterResponse;
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- openrouter-client.test.ts`
Expected: PASS (with valid API key in env)

**Step 5: Commit**

```bash
git add src/openrouter-client.ts src/openrouter-client.test.ts
git commit -m "feat: add openrouter api client"
```

---

## Task 3: Create File System Tools

**Files:**
- Create: `openrouter-mcp-server/src/tools/filesystem.ts`

**Step 1: Write failing test**

Create: `openrouter-mcp-server/src/tools/filesystem.test.ts`

```typescript
import { readFileContent, writeFileContent, listDirectory } from './filesystem';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

describe('Filesystem Tools', () => {
  const testDir = path.join(os.tmpdir(), 'mcp-test');

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('should read file content', async () => {
    const filePath = path.join(testDir, 'test.txt');
    await fs.writeFile(filePath, 'hello world');

    const content = await readFileContent(filePath);
    expect(content).toBe('hello world');
  });

  it('should write file content', async () => {
    const filePath = path.join(testDir, 'write-test.txt');
    await writeFileContent(filePath, 'new content');

    const content = await fs.readFile(filePath, 'utf-8');
    expect(content).toBe('new content');
  });

  it('should list directory contents', async () => {
    await fs.writeFile(path.join(testDir, 'file1.txt'), '');
    await fs.writeFile(path.join(testDir, 'file2.txt'), '');

    const files = await listDirectory(testDir);
    expect(files).toContain('file1.txt');
    expect(files).toContain('file2.txt');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- filesystem.test.ts`
Expected: FAIL with "Cannot find module './filesystem'"

**Step 3: Implement filesystem tools**

Create: `openrouter-mcp-server/src/tools/filesystem.ts`

```typescript
import fs from 'fs/promises';
import path from 'path';

export async function readFileContent(filePath: string): Promise<string> {
  const content = await fs.readFile(filePath, 'utf-8');
  return content;
}

export async function writeFileContent(
  filePath: string,
  content: string
): Promise<void> {
  await fs.writeFile(filePath, content, 'utf-8');
}

export async function listDirectory(dirPath: string): Promise<string[]> {
  const entries = await fs.readdir(dirPath);
  return entries;
}

export async function createDirectory(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function deleteFile(filePath: string): Promise<void> {
  await fs.unlink(filePath);
}

export async function getFileInfo(filePath: string): Promise<{
  size: number;
  created: Date;
  modified: Date;
  isDirectory: boolean;
}> {
  const stats = await fs.stat(filePath);
  return {
    size: stats.size,
    created: stats.birthtime,
    modified: stats.mtime,
    isDirectory: stats.isDirectory(),
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- filesystem.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tools/filesystem.ts src/tools/filesystem.test.ts
git commit -m "feat: add filesystem tools"
```

---

## Task 4: Create Process Execution Tools

**Files:**
- Create: `openrouter-mcp-server/src/tools/process.ts`

**Step 1: Write failing test**

Create: `openrouter-mcp-server/src/tools/process.test.ts`

```typescript
import { executeCommand, listProcesses } from './process';

describe('Process Tools', () => {
  it('should execute simple command', async () => {
    const result = await executeCommand('echo "test"');
    expect(result.stdout).toContain('test');
    expect(result.exitCode).toBe(0);
  });

  it('should handle command errors', async () => {
    const result = await executeCommand('false');
    expect(result.exitCode).not.toBe(0);
  });

  it('should list processes', async () => {
    const processes = await listProcesses();
    expect(Array.isArray(processes)).toBe(true);
    expect(processes.length).toBeGreaterThan(0);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- process.test.ts`
Expected: FAIL with "Cannot find module './process'"

**Step 3: Implement process tools**

Create: `openrouter-mcp-server/src/tools/process.ts`

```typescript
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export async function executeCommand(
  command: string,
  options?: { cwd?: string; timeout?: number }
): Promise<CommandResult> {
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd: options?.cwd,
      timeout: options?.timeout ?? 30000,
      maxBuffer: 1024 * 1024 * 10, // 10MB
    });

    return {
      stdout,
      stderr,
      exitCode: 0,
    };
  } catch (error: any) {
    return {
      stdout: error.stdout || '',
      stderr: error.stderr || error.message,
      exitCode: error.code || 1,
    };
  }
}

export interface ProcessInfo {
  pid: number;
  name: string;
  cpu: string;
  memory: string;
}

export async function listProcesses(): Promise<ProcessInfo[]> {
  const platform = process.platform;
  let command: string;

  if (platform === 'darwin' || platform === 'linux') {
    command = 'ps aux';
  } else if (platform === 'win32') {
    command = 'tasklist';
  } else {
    throw new Error(`Unsupported platform: ${platform}`);
  }

  const result = await executeCommand(command);

  // Parse ps output (simplified)
  const lines = result.stdout.split('\n').slice(1);
  const processes: ProcessInfo[] = [];

  for (const line of lines.slice(0, 50)) { // Limit to 50 processes
    const parts = line.trim().split(/\s+/);
    if (parts.length >= 11) {
      processes.push({
        pid: parseInt(parts[1]) || 0,
        name: parts[10] || '',
        cpu: parts[2] || '0',
        memory: parts[3] || '0',
      });
    }
  }

  return processes;
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- process.test.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/tools/process.ts src/tools/process.test.ts
git commit -m "feat: add process execution tools"
```

---

## Task 5: Register Tools in MCP Server

**Files:**
- Modify: `openrouter-mcp-server/index.ts`

**Step 1: Remove example tools and add filesystem tools**

Replace content in `openrouter-mcp-server/index.ts`:

```typescript
import { createMCPServer } from "mcp-use/server";
import {
  readFileContent,
  writeFileContent,
  listDirectory,
  createDirectory,
  deleteFile,
  getFileInfo,
} from "./src/tools/filesystem";
import { executeCommand, listProcesses } from "./src/tools/process";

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
```

**Step 2: Build and test**

Run: `npm run build`
Expected: Clean build with no errors

**Step 3: Start server and test with inspector**

Run: `npm run dev`
Expected: Server starts on port 3000

Open: `http://localhost:3000/inspector`
Test: Execute `read_file` tool with path to existing file

**Step 4: Commit**

```bash
git add index.ts
git commit -m "feat: register filesystem and process tools in mcp server"
```

---

## Task 6: Create OpenRouter Agent Tool

**Files:**
- Modify: `openrouter-mcp-server/index.ts`

**Step 1: Add OpenRouter agent tool**

Add to `openrouter-mcp-server/index.ts` after existing tools:

```typescript
import { callOpenRouter } from "./src/openrouter-client";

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
      // Get all registered tools from server
      const tools = [
        {
          type: "function" as const,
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
          type: "function" as const,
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
          type: "function" as const,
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
          type: "function" as const,
          function: {
            name: "execute_command",
            description: "Execute a shell command",
            parameters: {
              type: "object",
              properties: {
                command: { type: "string", description: "Command to execute" },
                cwd: { type: "string", description: "Working directory" },
              },
              required: ["command"],
            },
          },
        },
        {
          type: "function" as const,
          function: {
            name: "list_processes",
            description: "List running processes",
            parameters: { type: "object", properties: {} },
          },
        },
      ];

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
        result += "Grok used the following tools:\n\n";

        for (const toolCall of choice.message.tool_calls) {
          const toolName = toolCall.function.name;
          const toolArgs = JSON.parse(toolCall.function.arguments);

          result += `Tool: ${toolName}\nArguments: ${JSON.stringify(toolArgs, null, 2)}\n\n`;
        }

        result += "\nNote: Tool execution results would require a follow-up implementation with tool execution loop.";
      }

      if (choice.message.content) {
        result += `\n\nGrok's Response:\n${choice.message.content}`;
      }

      result += `\n\nUsage: ${response.usage.total_tokens} tokens`;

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
```

**Step 2: Build and test**

Run: `npm run build`
Expected: Clean build

**Step 3: Test with inspector**

Run: `npm run dev`

Open: `http://localhost:3000/inspector`
Test: Execute `ask_grok` tool with query: "List files in the current directory"

**Step 4: Commit**

```bash
git add index.ts
git commit -m "feat: add openrouter grok agent tool"
```

---

## Task 7: Create Usage Documentation

**Files:**
- Create: `openrouter-mcp-server/docs/USAGE.md`

**Step 1: Write usage documentation**

Create: `openrouter-mcp-server/docs/USAGE.md`

```markdown
# OpenRouter Agent Tools - Usage Guide

## Overview

This MCP server provides Desktop Commander-style tools that can be used by AI agents running on OpenRouter (specifically Grok 4.1 Fast). The server exposes file operations, process management, and command execution through the MCP protocol.

## Setup

### 1. Environment Variables

Set your OpenRouter API key:

```bash
export OPENROUTER_API_KEY="your-api-key-here"
```

Optional:
```bash
export OPENROUTER_REFERER="http://localhost:3000"
export PORT=3000
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Run the Server

Development mode (with hot reload):
```bash
npm run dev
```

Production mode:
```bash
npm run build
npm start
```

## Available Tools

### File System Tools

#### `read_file`
Read the contents of a file.

**Parameters:**
- `path` (string, required): File path to read

**Example:**
```json
{
  "path": "/Users/username/test.txt"
}
```

#### `write_file`
Write content to a file.

**Parameters:**
- `path` (string, required): File path to write
- `content` (string, required): Content to write

**Example:**
```json
{
  "path": "/Users/username/output.txt",
  "content": "Hello, World!"
}
```

#### `list_directory`
List contents of a directory.

**Parameters:**
- `path` (string, required): Directory path

**Example:**
```json
{
  "path": "/Users/username/Documents"
}
```

#### `create_directory`
Create a new directory.

**Parameters:**
- `path` (string, required): Directory path to create

#### `delete_file`
Delete a file.

**Parameters:**
- `path` (string, required): File path to delete

#### `get_file_info`
Get information about a file or directory (size, dates, type).

**Parameters:**
- `path` (string, required): Path to inspect

### Process Tools

#### `execute_command`
Execute a shell command.

**Parameters:**
- `command` (string, required): Shell command to execute
- `cwd` (string, optional): Working directory

**Example:**
```json
{
  "command": "ls -la",
  "cwd": "/Users/username"
}
```

#### `list_processes`
List currently running processes.

**Parameters:** None

### OpenRouter Agent Tool

#### `ask_grok`
Send a query to Grok AI with access to all MCP tools.

**Parameters:**
- `query` (string, required): Question or task for Grok
- `system_prompt` (string, optional): Custom system prompt

**Example:**
```json
{
  "query": "Create a file called hello.txt with the content 'Hello from Grok' in /tmp",
  "system_prompt": "You are a helpful assistant that can execute commands on the local system."
}
```

**How it works:**
1. Grok receives your query and a list of available tools
2. Grok reasons about which tools to use
3. Grok indicates which tools it would call
4. Response includes tool names and arguments

**Note:** Full tool execution loop (where Grok's tool calls are automatically executed and results fed back) requires additional implementation.

## Testing with Inspector

1. Start the server: `npm run dev`
2. Open: `http://localhost:3000/inspector`
3. Select a tool from the dropdown
4. Fill in parameters
5. Click "Execute"

## Security Considerations

⚠️ **WARNING:** This server provides direct file system and command execution access.

**Production recommendations:**
1. Implement authentication/authorization
2. Restrict file system access to specific directories
3. Whitelist allowed commands
4. Add rate limiting
5. Run in sandboxed environment
6. Monitor and log all operations

## Example Workflow

### 1. Create a file
```bash
# Use ask_grok tool
Query: "Create a new directory at /tmp/test-dir and write a file called info.txt with today's date"
```

### 2. Execute system command
```bash
# Use execute_command tool
{
  "command": "date",
  "cwd": "/tmp"
}
```

### 3. Read results
```bash
# Use read_file tool
{
  "path": "/tmp/test-dir/info.txt"
}
```

## Architecture

```
┌─────────────────────┐
│   MCP Client        │
│  (Claude Desktop,   │
│   Claude Code)      │
└──────────┬──────────┘
           │
           │ MCP Protocol
           │
┌──────────▼──────────┐
│   MCP Server        │
│  (This Server)      │
│                     │
│  ┌───────────────┐  │
│  │ File Tools    │  │
│  ├───────────────┤  │
│  │ Process Tools │  │
│  ├───────────────┤  │
│  │ OpenRouter    │──┼──► OpenRouter API
│  │ Agent Tool    │  │    (Grok 4.1 Fast)
│  └───────────────┘  │
└─────────────────────┘
           │
           │ Node.js APIs
           │
┌──────────▼──────────┐
│   Local System      │
│  (Files, Process,   │
│   Commands)         │
└─────────────────────┘
```

## Troubleshooting

### Error: OPENROUTER_API_KEY not set
Solution: `export OPENROUTER_API_KEY="your-key"`

### Error: Permission denied
Solution: Check file/directory permissions

### Port already in use
Solution: `PORT=3001 npm run dev`

### Tool execution fails
Solution: Check inspector for detailed error messages

## Next Steps

1. Implement full tool execution loop in `ask_grok`
2. Add conversation history support
3. Implement safety checks and sandboxing
4. Add more specialized tools
5. Create prompt templates for common workflows
```

**Step 2: Commit**

```bash
git add docs/USAGE.md
git commit -m "docs: add usage guide"
```

---

## Task 8: Create Environment Template

**Files:**
- Create: `openrouter-mcp-server/.env.example`

**Step 1: Create env template**

Create: `openrouter-mcp-server/.env.example`

```bash
# OpenRouter API Configuration
OPENROUTER_API_KEY=sk-or-v1-...

# Optional: HTTP Referer for OpenRouter
OPENROUTER_REFERER=http://localhost:3000

# Server Configuration
PORT=3000
MCP_URL=http://localhost:3000

# Node Environment
NODE_ENV=development
```

**Step 2: Update .gitignore**

Add to `openrouter-mcp-server/.gitignore`:

```
.env
.env.local
```

**Step 3: Commit**

```bash
git add .env.example .gitignore
git commit -m "chore: add environment configuration template"
```

---

## Task 9: Update README

**Files:**
- Modify: `openrouter-mcp-server/README.md`

**Step 1: Replace README content**

Replace `openrouter-mcp-server/README.md`:

```markdown
# OpenRouter Agent Tools MCP Server

An MCP server that provides Desktop Commander-style tools accessible to AI agents running on OpenRouter (specifically x-ai/grok-4.1-fast).

## Features

- 🗂️ **File System Operations**: Read, write, list, create, delete files and directories
- ⚙️ **Process Management**: Execute commands, list processes
- 🤖 **OpenRouter Integration**: Direct access to Grok AI with tool-use capabilities
- 🔍 **Built-in Inspector**: Web-based testing interface
- 🔥 **Hot Reload**: Development mode with auto-reload

## Quick Start

### 1. Set API Key

```bash
export OPENROUTER_API_KEY="your-api-key-here"
```

### 2. Install & Run

```bash
npm install
npm run dev
```

### 3. Test

Open: http://localhost:3000/inspector

## Available Tools

### File Operations
- `read_file` - Read file contents
- `write_file` - Write to file
- `list_directory` - List directory contents
- `create_directory` - Create directory
- `delete_file` - Delete file
- `get_file_info` - Get file metadata

### Process Operations
- `execute_command` - Run shell commands
- `list_processes` - List running processes

### AI Agent
- `ask_grok` - Query Grok AI with tool access

## Usage Example

```typescript
// Using the ask_grok tool
{
  "query": "List all TypeScript files in the current directory and show their sizes",
  "system_prompt": "You are a helpful assistant with file system access."
}
```

## Documentation

- [Usage Guide](./docs/USAGE.md) - Complete usage documentation
- [Implementation Plan](./docs/plans/2025-12-08-openrouter-agent-tools.md) - Development plan

## Security Warning

⚠️ This server provides direct system access. Use with caution and implement proper security measures in production.

## Architecture

```
MCP Client → MCP Server → [File Tools, Process Tools, OpenRouter API] → Local System
```

## License

MIT
```

**Step 2: Commit**

```bash
git add README.md
git commit -m "docs: update readme with project overview"
```

---

## Summary

This plan creates a complete MCP server with:

1. **OpenRouter Integration** - Direct API access to x-ai/grok-4.1-fast
2. **File System Tools** - Read, write, list, create, delete operations
3. **Process Tools** - Command execution and process listing
4. **Agent Tool** - `ask_grok` that gives Grok access to all MCP tools
5. **Development Tools** - Inspector UI, hot reload, TypeScript
6. **Documentation** - Usage guide, README, implementation plan

**Key Files:**
- `index.ts` - Main MCP server with all tools
- `src/openrouter-client.ts` - OpenRouter API client
- `src/tools/filesystem.ts` - File system operations
- `src/tools/process.ts` - Process operations
- `docs/USAGE.md` - Complete usage documentation

**Next Steps:**
1. Implement tool execution loop (let Grok automatically execute tools)
2. Add conversation history support
3. Implement security/sandboxing
4. Add more specialized tools (git, docker, etc.)
