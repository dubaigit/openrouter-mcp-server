# MCP-USE Framework Reference

Quick reference for the mcp-use framework based on official documentation and source code analysis.

## Sources
- `~/mcp-use` - Full source repository (indexed with docdex)
- `mcp-use-docs-complete.md` - 30,090 lines from mcp-use.com (121 pages)

---

## 1. Server Creation

### TypeScript

```typescript
import { MCPServer } from "mcp-use/server";

const server = new MCPServer({
  name: "my-server",
  version: "1.0.0",
  description: "Server description",
  baseUrl: "http://localhost:3000",  // Optional
});
```

### Legacy Factory (backward compatible)
```typescript
import { createMCPServer } from "mcp-use/server";
const server = createMCPServer("my-server", { version: "1.0.0" });
```

---

## 2. Tool Registration

### Basic Tool
```typescript
server.tool({
  name: "my-tool",
  description: "Tool description",
  inputs: [
    { name: "param1", type: "string", required: true },
    { name: "param2", type: "number", required: false },
  ],
  cb: async (params, ctx) => {
    return `Result: ${params.param1}`;
  },
});
```

### With Zod Schema
```typescript
import { z } from "zod";

server.tool(
  {
    name: "my-tool",
    description: "Tool with zod schema",
    schema: z.object({
      input: z.string(),
      count: z.number().optional(),
    }),
  },
  async (params, ctx) => {
    return { content: [{ type: "text", text: `Got: ${params.input}` }] };
  }
);
```

### Return Helpers
```typescript
import { text, json } from "mcp-use/server";

// Text response
return text("Hello World");

// JSON response  
return json({ key: "value" });
```

---

## 3. Sampling (LLM Requests)

Sampling allows tools to request LLM completions from the client during execution.

### Simple String API
```typescript
server.tool({
  name: "analyze",
  cb: async (params, ctx) => {
    // Simple: just pass a string prompt
    const result = await ctx.sample(`Analyze this: ${params.text}`);
    return text(result.content[0].text);
  },
});
```

### Full Control API
```typescript
const result = await ctx.sample(
  {
    messages: [
      { role: "user", content: { type: "text", text: prompt } }
    ],
    modelPreferences: {
      intelligencePriority: 0.8,
      speedPriority: 0.5,
    },
    maxTokens: 100,
  },
  {
    onProgress: ({ message }) => console.log(message),
    timeout: 30000,
  }
);
```

### String with Options
```typescript
const result = await ctx.sample(`Analyze: ${text}`, {
  maxTokens: 50,
  temperature: 0.3,
  timeout: 30000,
});
```

---

## 4. Transport Configuration

### HTTP Transport (Default)
```typescript
// Starts HTTP server with Inspector UI
await server.listen(3000);

// Endpoints served:
// - /mcp - MCP protocol endpoint
// - /sse - SSE streaming
// - /inspector - Debug UI
```

### Stdio Transport (For Claude Code/Desktop)

mcp-use TypeScript doesn't have built-in stdio - access native server:

```typescript
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// Detect stdio mode
const isStdioMode = !process.stdin.isTTY;

if (!isStdioMode) {
  // HTTP mode - start web server
  await server.listen(3000);
} else {
  // Stdio mode - connect native server to stdio transport
  const transport = new StdioServerTransport();
  await (server as any).server.connect(transport);
  // Note: Use server.server (deprecated) or server.nativeServer
}
```

### Native Server Access
```typescript
// Preferred (new)
server.nativeServer  // OfficialMcpServer from @modelcontextprotocol/sdk

// Deprecated (still works)
server.server        // Same as nativeServer
```

---

## 5. Resources & Prompts

### Resources
```typescript
server.resource({
  uri: "file://config",
  name: "Config File",
  description: "Application configuration",
  mimeType: "application/json",
  readCallback: async () => {
    return JSON.stringify({ key: "value" });
  },
});
```

### Prompts
```typescript
server.prompt({
  name: "greeting",
  description: "Generate a greeting",
  args: [
    { name: "name", type: "string", required: true },
  ],
  cb: async ({ name }) => {
    return `Hello, ${name}! How can I help you?`;
  },
});
```

---

## 6. Claude Code Configuration

### ~/.claude.json - Stdio Transport
```json
{
  "mcpServers": {
    "my-server": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "mcp-use", "start"],
      "cwd": "/path/to/server",
      "env": {
        "API_KEY": "your-key"
      }
    }
  }
}
```

### ~/.claude.json - SSE Transport
```json
{
  "mcpServers": {
    "my-server": {
      "type": "sse",
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

---

## 7. CLI Commands

```bash
# Development with hot reload
npx mcp-use dev

# Production build + start
npx mcp-use build
npx mcp-use start

# Create new project
npx create-mcp-use-app my-app
```

---

## 8. Inspector UI

Access at `http://localhost:PORT/inspector` when running in HTTP mode.

Features:
- Multi-server management
- Tool testing with schema validation
- Resource browser
- Prompt manager
- Chat interface with LLM integration
- OAuth support
- Session persistence

---

## 9. Docdex Search

Index created for both repos:

```bash
# Search mcp-use repo
docdexd query --repo ~/mcp-use --query "sampling ctx.sample" --limit 5

# Search openrouter-mcp-server
docdexd query --repo ~/openrouter/openrouter-mcp-server --query "execute_task" --limit 5
```

---

## 10. Key Files in mcp-use Repo

| Path | Description |
|------|-------------|
| `libraries/typescript/packages/mcp-use/src/server/mcp-server.ts` | MCPServer class (1273 lines) |
| `libraries/typescript/packages/mcp-use/src/server/README.md` | Server API docs (331 lines) |
| `examples/typescript/server/sampling/` | Sampling example |
| `examples/typescript/server/simple/` | Hello world example |
| `docs/` | Documentation source (mdx files) |

---

## Quick Reference Card

| Task | Code |
|------|------|
| Create server | `new MCPServer({name, version})` |
| Register tool | `server.tool({name, cb: async (p,ctx) => ...})` |
| Request LLM | `await ctx.sample("prompt")` |
| Start HTTP | `await server.listen(3000)` |
| Stdio mode | `await server.server.connect(new StdioServerTransport())` |
| Native access | `server.nativeServer` or `server.server` |
