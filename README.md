# OpenRouter Agent Tools - MCP Server

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-blue.svg)](https://www.typescriptlang.org/)

An MCP (Model Context Protocol) server that bridges AI agents running on OpenRouter with local system capabilities. It exposes file operations, process management, and command execution through the MCP protocol, enabling the x-ai/grok-4.1-fast model to interact with your system intelligently.

## Security Warning ⚠️

**THIS SERVER PROVIDES DIRECT SYSTEM ACCESS. READ BEFORE USING.**

This MCP server grants unrestricted access to:
- Your entire file system
- All shell commands with user privileges
- Running process information
- Any capability of the running user account

**This server is NOT suitable for production or untrusted environments.**

For critical security details, file access restrictions, and recommended safeguards, see the [Security Warnings section in USAGE.md](./docs/USAGE.md#security-warnings).

## Features

**9 System Tools:**
- 🗂️ **File System** (6 tools): `read_file`, `write_file`, `list_directory`, `create_directory`, `delete_file`, `get_file_info`
- ⚙️ **Process Management** (2 tools): `execute_command`, `list_processes`
- 🤖 **AI Integration** (1 tool): `ask_grok` - Query the OpenRouter Grok model with access to all tools

**Framework & Integration:**
- Built on **mcp-use** framework for reliable MCP protocol support
- Integrated with **x-ai/grok-4.1-fast** model on OpenRouter
- TypeScript with full type safety
- Hot reload development mode with Inspector UI

## Quick Start

### Prerequisites

- Node.js 18 or higher
- npm 8 or higher
- OpenRouter API key (free tier available)

### 1. Get an OpenRouter API Key

1. Visit https://openrouter.ai
2. Sign up (free) or log in
3. Go to your [API Keys page](https://openrouter.ai/keys)
4. Copy your API key (starts with `sk-or-v1-`)

### 2. Clone & Install

```bash
git clone https://github.com/your-org/openrouter-mcp-server.git
cd openrouter-mcp-server
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` and add your API key:

```bash
OPENROUTER_API_KEY=sk-or-v1-your-actual-api-key-here
```

### 4. Start the Server

**Development mode (with hot reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm run build
npm start
```

Expected output:
```
OpenRouter Agent Tools MCP Server running on port 3000
Inspector available at: http://localhost:3000/inspector
```

### 5. Test with Inspector UI

Open http://localhost:3000/inspector in your browser to:
- Browse all available tools
- Test tools interactively
- See responses and error messages
- Verify your setup is working

## Available Tools

### File System Tools

| Tool | Description | Parameters |
|------|-------------|------------|
| `read_file` | Read file contents | `path` (string) |
| `write_file` | Write to file | `path`, `content` (strings) |
| `list_directory` | List directory contents | `path` (string) |
| `create_directory` | Create new directory | `path` (string) |
| `delete_file` | Delete a file | `path` (string) |
| `get_file_info` | Get file metadata (size, dates) | `path` (string) |

### Process Tools

| Tool | Description | Parameters |
|------|-------------|------------|
| `execute_command` | Run shell commands | `command` (string), `cwd` (optional) |
| `list_processes` | List running processes | None |

### AI Agent Tool

| Tool | Description | Parameters |
|------|-------------|------------|
| `ask_grok` | Query Grok with tool access | `query` (string), `system_prompt` (optional) |

## Usage Examples

### Example 1: List Files in a Directory

**Using Inspector:**
1. Select `list_directory` tool
2. Enter path: `/tmp`
3. Click Execute

**Response:** Shows all files and directories in `/tmp`

### Example 2: Use Grok to Create a Report

```json
{
  "query": "Create a file called report.txt in /tmp containing today's date and time, then list all .txt files in /tmp",
  "system_prompt": "You are a helpful assistant. Be concise and accurate."
}
```

Grok will:
1. Understand you want to create a file with date/time
2. Use `execute_command` to get current date
3. Use `write_file` to create the report
4. Use `execute_command` or list_directory to find txt files
5. Return the results

### Example 3: Execute a Command Directly

```json
{
  "command": "npm list --depth=0",
  "cwd": "/Users/username/projects/my-app"
}
```

## Testing with claude-mcp-cli

When testing parameterless tools with `claude-mcp-cli`, you must provide an empty object:

```bash
# Correct: Provide empty object for parameterless tools
claude-mcp-cli -s openrouter-agent tool call get_agent_history -i '{}'
claude-mcp-cli -s openrouter-agent tool call list_active_tasks -i '{}'
claude-mcp-cli -s openrouter-agent tool call clear_agent_history -i '{}'

# Incorrect: Omitting -i flag will cause validation error
claude-mcp-cli -s openrouter-agent tool call get_agent_history
# Error: Invalid input: expected record, received null
```

**Why?** The MCP specification requires empty objects `{}` for tools without parameters. Some CLI tools send `null` instead, causing validation errors. This is expected behavior per the MCP spec.

**Note**: This limitation only affects CLI testing. When used from Claude Code/Desktop, these tools work correctly without any special handling.

### Testing Tools with Parameters

```bash
# execute_task_autonomously requires task parameter
claude-mcp-cli -s openrouter-agent tool call execute_task_autonomously -i '{"task": "Calculate 2 + 2"}'

# get_task_status requires taskId parameter
claude-mcp-cli -s openrouter-agent tool call get_task_status -i '{"taskId": "some-task-id"}'
```

### Known Limitations

The `execute_task_autonomously` tool requires Claude Code's sampling capability and cannot be tested via claude-mcp-cli. Test this tool directly from Claude Code instead.

See [TEST_REPORT.md](TEST_REPORT.md) for comprehensive test results including validation, error handling, and concurrent request testing.

## Architecture Overview

```
┌────────────────────────────────────┐
│    Your Application / CLI          │
└────────────────┬───────────────────┘
                 │ (MCP Protocol)
┌────────────────▼───────────────────┐
│   OpenRouter MCP Server            │
│                                    │
│  ┌──────────────────────────────┐  │
│  │  File System Tools (6)       │  │
│  │  Process Tools (2)           │  │
│  │  OpenRouter Integration (1)  │  │
│  └──────────────────────────────┘  │
└────────────────┬───────────────────┘
                 │ (HTTPS)
         ┌───────▼────────┐
         │ OpenRouter API │
         │  Grok 4.1 Fast │
         └────────────────┘
```

**How it works:**
1. You send queries to the `ask_grok` tool
2. The server sends your query to OpenRouter with tool definitions
3. Grok analyzes your request and decides which tools to use
4. Grok returns its reasoning and the tools it would call (or can execute them)
5. You get back the results

## Development

### Run Tests

```bash
npm test              # Run all tests once
npm run test:watch   # Run tests in watch mode
```

### Build for Production

```bash
npm run build
```

Outputs to `dist/` directory.

### Available Scripts

```bash
npm run dev       # Development with hot reload
npm run build     # Build for production
npm start         # Run production build
npm test          # Run tests once
npm test:watch   # Run tests in watch mode
npm run deploy    # Deploy (if configured)
```

## Documentation

- **[Complete Usage Guide](./docs/USAGE.md)** - Detailed documentation, security warnings, configuration, troubleshooting, and examples
- **[OpenRouter API Docs](https://openrouter.ai/docs)** - OpenRouter API reference
- **[MCP Protocol](https://modelcontextprotocol.io/)** - Model Context Protocol specification
- **[Implementation Plan](./docs/plans/2025-12-08-openrouter-agent-tools.md)** - Development plan and task breakdown

## Configuration

Environment variables (create `.env` from `.env.example`):

```bash
# Required
OPENROUTER_API_KEY=sk-or-v1-...        # Your OpenRouter API key

# Optional
PORT=3000                               # Server port (default: 3000)
MCP_URL=http://localhost:3000          # Base URL for MCP server
OPENROUTER_REFERER=http://localhost:3000  # Referer for OpenRouter
NODE_ENV=development                    # development or production
```

## Troubleshooting

### Port Already in Use
```bash
PORT=3001 npm run dev
```

### API Key Error
Ensure `.env` file exists with valid `OPENROUTER_API_KEY`

### Permission Denied Errors
Check file permissions and ensure the server process has access to the paths you're trying to use

**For more troubleshooting help, see [USAGE.md Troubleshooting section](./docs/USAGE.md#troubleshooting)**

## Project Structure

```
openrouter-mcp-server/
├── index.ts                          # Main MCP server entry point
├── src/
│   ├── openrouter-client.ts          # OpenRouter API client
│   ├── tools/
│   │   ├── filesystem.ts             # File system tool implementations
│   │   ├── filesystem.test.ts        # File system tests
│   │   ├── process.ts                # Process tool implementations
│   │   └── process.test.ts           # Process tests
│   └── openrouter-client.test.ts     # Client tests
├── docs/
│   ├── USAGE.md                      # Complete usage documentation
│   └── plans/
│       └── 2025-12-08-openrouter-agent-tools.md  # Implementation plan
├── .env.example                      # Environment template
├── package.json                      # Dependencies
├── tsconfig.json                     # TypeScript config
└── README.md                         # This file
```

## License

MIT - See LICENSE file for details

## Support & Feedback

- Check the [USAGE.md](./docs/USAGE.md) documentation first
- Review the [Troubleshooting section](./docs/USAGE.md#troubleshooting)
- Report issues on GitHub with:
  - Clear description of the problem
  - Steps to reproduce
  - Error messages (sanitized of API keys)
  - OS and Node.js version

---

**Happy building!** Start the server and open the Inspector at http://localhost:3000/inspector to begin exploring the tools.
