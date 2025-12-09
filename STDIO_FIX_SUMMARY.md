# Stdio Transport Fix Summary

## Problem
Claude Code couldn't connect to the openrouter-agent MCP server via stdio transport. Connection would fail with "MCP error -32000: Connection closed" after a few seconds.

## Root Cause
The mcp-use framework's `createMCPServer()` only supports HTTP/SSE transports. When `server.listen()` is skipped, the process exits immediately because there's no event loop keeping it alive, and the MCP endpoints are never mounted.

## Solution
Modified `index.ts` to support BOTH HTTP and stdio transports:

### Changes Made:
1. **Import stdio transport** (line 2):
   ```typescript
   import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
   ```

2. **Detect transport mode** (line 189):
   ```typescript
   const isStdioMode = !process.stdin.isTTY;
   ```

3. **Conditional server startup** (lines 191-213):
   - **HTTP mode**: Start HTTP server with `server.listen(PORT)`
   - **Stdio mode**: Connect to stdio transport with `server.server.connect(new StdioServerTransport())`

### How it Works:
- When stdin is a TTY (terminal), start HTTP server on port 3000
- When stdin is piped (spawned by Claude Code), connect to stdio transport
- The same server code works for both transport methods
- All tools, agents, and resources work identically in both modes

## Verification
Test stdio mode manually:
```bash
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}}}' | npx -y mcp-use start
```

Expected output includes:
```
✓ Running in stdio mode
✓ Stdio transport connected
{"result":{"protocolVersion":"2024-11-05",...}}
```

## Claude Code Configuration
The `.claude.json` configuration remains unchanged:
```json
"openrouter-agent": {
  "type": "stdio",
  "command": "npx",
  "args": ["-y", "mcp-use", "start"],
  "cwd": "/Users/dda573/openrouter/openrouter-mcp-server",
  "env": {
    "OPENROUTER_API_KEY": "sk-or-v1-..."
  }
}
```

Claude Code will now successfully connect and have access to all 5 tools:
- execute_task_autonomously
- get_agent_history
- clear_agent_history
- get_task_status
- list_active_tasks
