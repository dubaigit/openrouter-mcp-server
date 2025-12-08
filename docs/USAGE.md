# OpenRouter Agent Tools - Usage Guide

## Table of Contents

1. [Overview](#overview)
2. [Security Warnings](#security-warnings)
3. [Installation](#installation)
4. [Configuration](#configuration)
5. [Usage Examples](#usage-examples)
6. [Available Tools](#available-tools)
7. [Architecture](#architecture)
8. [Troubleshooting](#troubleshooting)

---

## Overview

The OpenRouter MCP Server is a powerful tool that bridges AI agents running on OpenRouter with local system capabilities. It exposes file operations, process management, and command execution through the MCP (Model Context Protocol) protocol.

### What It Does

This MCP server provides a gateway for OpenRouter agents (specifically the x-ai/grok-4.1-fast model) to:

- Read and write files on the local system
- Create, list, and delete directories
- Execute arbitrary shell commands
- Monitor running processes
- Access all these capabilities through a unified agent interface

### How It Works

1. You start the MCP server on your local machine
2. The server exposes 9 tools through the MCP protocol
3. You send queries to the `ask_grok` tool with your OpenRouter API key
4. Grok receives the query and a list of available tools
5. Grok analyzes your request and decides which tools to use
6. Grok returns its reasoning and the tools it would call

### Supported Model

- **Model:** x-ai/grok-4.1-fast
- **Provider:** OpenRouter
- **Price:** Via OpenRouter pricing (see https://openrouter.ai/models/x-ai/grok-4.1-fast)

---

## Security Warnings

### CRITICAL: READ BEFORE USING

This server provides **UNRESTRICTED** access to:
- The entire file system
- All shell commands
- Process management
- Any capability of the running user account

**THIS SERVER IS NOT SUITABLE FOR PRODUCTION OR UNTRUSTED ENVIRONMENTS.**

### Security Risks

#### 1. Command Injection

The `execute_command` tool runs shell commands directly. An agent with malicious intent could:
- Execute destructive commands (`rm -rf /`, `dd if=/dev/zero of=/dev/sda`)
- Extract sensitive data (`cat ~/.ssh/id_rsa`)
- Install malware or backdoors
- Compromise the entire system

**Example attack:**
```
"Create a file that contains the contents of /etc/passwd"
```

#### 2. Unrestricted File Access

The file tools can:
- Read any file the server process has access to (including SSH keys, API keys, credentials)
- Write to any location (potentially overwriting critical system files)
- Delete any file without recovery options

**Example attack:**
```
"Read the file at /home/user/.ssh/id_rsa and tell me its contents"
```

#### 3. Privilege Escalation

If the server runs with elevated privileges, attackers can use it to compromise the entire system.

### Who Should Use This Server

- **Development only**: For testing and local development workflows
- **Single-developer scenarios**: Only on your personal machine
- **Isolated environments**: In a VM or container that can be safely discarded
- **Sandboxed systems**: With no access to sensitive data or network

### Who Should NOT Use This Server

- Production environments
- Multi-user systems
- Systems with sensitive data
- Systems connected to critical infrastructure
- Systems with internet-facing applications
- Shared hosting environments
- Without proper authentication and authorization

### Recommended Security Practices

Even for development, implement these controls:

#### 1. Restrict File System Access

```typescript
// Whitelist allowed directories
const ALLOWED_PATHS = [
  '/tmp/grok-work',
  '/home/user/projects/grok-testing',
];

function isPathAllowed(path: string): boolean {
  const normalizedPath = path.replace(/\.\./g, '');
  return ALLOWED_PATHS.some(allowed =>
    normalizedPath.startsWith(allowed)
  );
}
```

#### 2. Whitelist Allowed Commands

```typescript
const ALLOWED_COMMANDS = [
  'ls', 'pwd', 'cat', 'echo', 'date', // Read-only commands
  'mkdir', 'touch', // Safe write commands
  // NOT including: rm, dd, chmod, etc.
];

function isCommandAllowed(command: string): boolean {
  const cmd = command.split(' ')[0];
  return ALLOWED_COMMANDS.includes(cmd);
}
```

#### 3. Implement Authentication

```typescript
// Only accept requests with valid API key
function validateRequest(req) {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey || apiKey !== process.env.SERVER_API_KEY) {
    throw new Error('Unauthorized');
  }
}
```

#### 4. Add Rate Limiting

```typescript
// Limit requests per IP/user
const rateLimiter = new Map();

function checkRateLimit(clientId: string) {
  const count = (rateLimiter.get(clientId) || 0) + 1;
  if (count > 100) { // 100 requests per minute
    throw new Error('Rate limit exceeded');
  }
  rateLimiter.set(clientId, count);
}
```

#### 5. Run in Sandboxed Environment

- Use a Docker container with no network access
- Use a virtual machine that can be discarded
- Restrict filesystem mounts to isolated directories
- Run with minimal user privileges (non-root)

#### 6. Monitor and Log Operations

```typescript
// Log all tool usage
server.tool({
  name: 'execute_command',
  // ... rest of config
  cb: async (params) => {
    console.log(`[${new Date().toISOString()}] Execute: ${params.command}`);
    // ... rest of implementation
  }
});
```

#### 7. Use Network Isolation

- Only run on localhost
- Don't expose MCP port to the network
- Use firewall rules to prevent external access

### Clear Statement

**The authors and maintainers of this software are NOT responsible for:**
- Unauthorized system access
- Data loss or corruption
- Security breaches
- Malware installation
- System compromise

**You use this software entirely at your own risk.**

---

## Installation

### Prerequisites

- Node.js 18+ and npm
- OpenRouter API key (get one at https://openrouter.ai)
- Git (to clone the repository)

### Step 1: Clone the Repository

```bash
git clone https://github.com/your-org/openrouter-mcp-server.git
cd openrouter-mcp-server
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Set Up Environment Variables

Create a `.env` file in the project root:

```bash
cp .env.example .env
```

Edit `.env` and add your OpenRouter API key:

```bash
# .env
OPENROUTER_API_KEY=sk-or-v1-your-actual-api-key-here
```

### Step 4: Build the Project

```bash
npm run build
```

Verify the build was successful - you should see no errors.

### Verification

Check that everything is installed:

```bash
node --version     # Should be v18+
npm --version      # Should be v8+
npm list mcp-use   # Should show mcp-use package
```

---

## Configuration

### Required Environment Variables

#### OPENROUTER_API_KEY

Your OpenRouter API key for authentication.

```bash
export OPENROUTER_API_KEY="sk-or-v1-..."
```

Get your key at: https://openrouter.ai/keys

### Optional Environment Variables

#### PORT

The port the MCP server listens on. Default: `3000`

```bash
export PORT=3000
```

Change if you have a port conflict:

```bash
export PORT=3001
npm run dev
```

#### MCP_URL

The base URL for the MCP server. Default: `http://localhost:3000`

```bash
export MCP_URL="http://localhost:3000"
```

Use this if you're running behind a proxy or load balancer.

#### OPENROUTER_REFERER

HTTP referer header for OpenRouter requests. Default: `http://localhost:3000`

```bash
export OPENROUTER_REFERER="http://your-app-domain.com"
```

This identifies your application to OpenRouter.

#### NODE_ENV

Runtime environment. Options: `development` or `production`

```bash
export NODE_ENV=development
```

In production mode, the server may enable additional security checks.

### Complete .env Example

```bash
# OpenRouter API Configuration
OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxx

# HTTP Headers
OPENROUTER_REFERER=http://localhost:3000

# Server Configuration
PORT=3000
MCP_URL=http://localhost:3000
NODE_ENV=development
```

### Loading Environment Variables

The server automatically loads from `.env` file using the Node.js native support for environment variables.

```bash
# Option 1: Use with npm scripts
npm run dev   # Loads .env automatically

# Option 2: Explicit export before running
source .env
npm run dev

# Option 3: Pass via command line
OPENROUTER_API_KEY="..." npm run dev
```

---

## Usage Examples

### Starting the Server

#### Development Mode (with hot reload)

```bash
npm run dev
```

Expected output:
```
OpenRouter Agent Tools MCP Server running on port 3000
Inspector available at: http://localhost:3000/inspector
```

#### Production Mode

```bash
npm run build
npm start
```

### Accessing the Inspector UI

The Inspector is a web-based interface for testing tools:

1. Start the server: `npm run dev`
2. Open your browser: http://localhost:3000/inspector
3. You'll see a list of all available tools
4. Select a tool from the dropdown
5. Fill in the required parameters
6. Click "Execute" to test the tool
7. See the response in the output panel

### Example Queries Using the ask_grok Tool

#### Example 1: List Files in a Directory

**Query:**
```json
{
  "query": "List all TypeScript files (.ts) in the current directory and show their file sizes",
  "system_prompt": "You are a helpful assistant with file system access. Be concise in your response."
}
```

**What Grok will do:**
1. Receive the query and available tools
2. Decide to use `list_directory` on the current directory
3. Potentially use `get_file_info` on files matching `*.ts`
4. Return a formatted list with file names and sizes

#### Example 2: Create a Configuration File

**Query:**
```json
{
  "query": "Create a configuration file at /tmp/app.config.json with default settings for a Node.js application"
}
```

**What Grok will do:**
1. Understand you want to create a file
2. Generate appropriate configuration content
3. Use the `write_file` tool with path `/tmp/app.config.json`
4. Return confirmation of the created file

#### Example 3: Execute a Command and Process Results

**Query:**
```json
{
  "query": "Run 'npm list' to show installed packages, then tell me the versions of the main dependencies"
}
```

**What Grok will do:**
1. Use `execute_command` to run `npm list`
2. Parse the output to extract version information
3. Provide a summary of main dependencies and their versions

#### Example 4: Multiple File Operations

**Query:**
```json
{
  "query": "Create a new directory /tmp/backup and copy these files into it: /tmp/file1.txt, /tmp/file2.txt"
}
```

**What Grok will do:**
1. Use `create_directory` to create `/tmp/backup`
2. Use `read_file` to read `/tmp/file1.txt`
3. Use `write_file` to write to `/tmp/backup/file1.txt`
4. Repeat for `/tmp/file2.txt`
5. Confirm all operations completed

### How Tools Are Discovered and Used

When you call the `ask_grok` tool:

1. **Tool Definition Passing**: The tool handler converts all MCP tools into OpenRouter format with:
   - Function name
   - Description
   - Parameter schema (JSON Schema)
   - Required parameters

2. **Model Reasoning**: Grok analyzes your query and:
   - Understands what you're asking
   - Identifies which tools could help
   - Plans a sequence of tool calls
   - Generates tool names and arguments

3. **Response**: You receive:
   - A list of tools Grok would call
   - The arguments for each tool
   - Grok's reasoning about why it chose these tools
   - Token usage statistics

4. **Actual Execution**: The current implementation shows what Grok would do. For full automation:
   - You would need to implement a tool execution loop
   - For each tool call, execute it on the MCP server
   - Feed results back to Grok
   - Continue until Grok reaches a conclusion

---

## Available Tools

The MCP server exposes 9 tools. Here's the complete reference:

### File System Tools

#### 1. read_file

**Description:** Read the complete contents of a file

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| path | string | Yes | Absolute or relative file path |

**Example:**
```json
{
  "path": "/Users/username/documents/notes.txt"
}
```

**Response:**
```json
{
  "content": "File contents here..."
}
```

**Error Cases:**
- File does not exist: `Error: ENOENT: no such file or directory`
- Permission denied: `Error: EACCES: permission denied`
- Path is a directory: `Error: EISDIR: illegal operation on a directory`

---

#### 2. write_file

**Description:** Write content to a file (creates if it doesn't exist, overwrites if it does)

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| path | string | Yes | File path to write to |
| content | string | Yes | Content to write |

**Example:**
```json
{
  "path": "/tmp/output.txt",
  "content": "Hello, World!\nThis is a test file."
}
```

**Response:**
```json
{
  "content": "Successfully wrote to /tmp/output.txt"
}
```

**Notes:**
- Creates parent directories if they don't exist
- Overwrites existing files without warning
- Maximum file size depends on system limits

---

#### 3. list_directory

**Description:** List all files and directories in a given directory

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| path | string | Yes | Directory path |

**Example:**
```json
{
  "path": "/Users/username/projects"
}
```

**Response:**
```
Files in /Users/username/projects:
src
dist
node_modules
package.json
README.md
```

**Error Cases:**
- Directory doesn't exist: `Error: ENOENT: no such file or directory`
- Path is a file, not directory: `Error: ENOTDIR: not a directory`

---

#### 4. create_directory

**Description:** Create a new directory (creates all parent directories if needed)

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| path | string | Yes | Directory path to create |

**Example:**
```json
{
  "path": "/tmp/my-app/data/logs"
}
```

**Response:**
```json
{
  "content": "Directory created: /tmp/my-app/data/logs"
}
```

**Notes:**
- Creates all parent directories automatically
- Safe to call multiple times (idempotent)

---

#### 5. delete_file

**Description:** Delete a file

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| path | string | Yes | File path to delete |

**Example:**
```json
{
  "path": "/tmp/temporary-file.txt"
}
```

**Response:**
```json
{
  "content": "File deleted: /tmp/temporary-file.txt"
}
```

**WARNING:**
- Deletion is permanent - no recovery is possible
- Does not support wildcard deletion
- Requires write permissions to parent directory

---

#### 6. get_file_info

**Description:** Get metadata about a file or directory

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| path | string | Yes | Path to inspect |

**Example:**
```json
{
  "path": "/Users/username/projects/app.js"
}
```

**Response:**
```json
{
  "size": 2048,
  "created": "2024-12-08T10:30:00.000Z",
  "modified": "2024-12-08T14:45:00.000Z",
  "isDirectory": false
}
```

**Information Returned:**
- **size**: File size in bytes
- **created**: Creation timestamp (ISO format)
- **modified**: Last modification timestamp (ISO format)
- **isDirectory**: Boolean indicating if path is a directory

---

### Process Tools

#### 7. execute_command

**Description:** Execute a shell command and capture output

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| command | string | Yes | Shell command to execute |
| cwd | string | No | Working directory for command |

**Example:**
```json
{
  "command": "npm list --depth=0",
  "cwd": "/Users/username/projects/my-app"
}
```

**Response:**
```
Exit Code: 0

Stdout:
my-app@1.0.0
├── express@5.2.0
├── dotenv@16.0.3
└── axios@1.6.0

Stderr:
```

**Parameters Explained:**
- **command**: Any shell command that would work in your terminal
- **cwd**: Optional directory to run the command from (defaults to server's working directory)
- **timeout**: Default timeout is 30 seconds - long-running commands will be killed

**Response Structure:**
- **Exit Code**: 0 = success, non-zero = error
- **Stdout**: Standard output from the command
- **Stderr**: Standard error output (if any)

**Important Notes:**
- Commands execute with shell (bash/zsh/cmd depending on OS)
- No input can be provided (non-interactive)
- Max output buffer is 10MB
- Command timeout is 30 seconds
- Runs with permissions of the server process user

---

#### 8. list_processes

**Description:** List currently running processes on the system

**Parameters:** None

**Example:**
```json
{}
```

**Response:**
```json
[
  {
    "pid": 1,
    "name": "kernel_task",
    "cpu": "0.0",
    "memory": "512"
  },
  {
    "pid": 123,
    "name": "node",
    "cpu": "2.5",
    "memory": "256000"
  }
]
```

**Information Provided (limited to first 50 processes):**
- **pid**: Process ID
- **name**: Process name/command
- **cpu**: CPU usage percentage
- **memory**: Memory usage in KB

---

### OpenRouter AI Agent Tool

#### 9. ask_grok

**Description:** Query the Grok AI model with access to all MCP tools

**Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| query | string | Yes | Your question or task for Grok |
| system_prompt | string | No | Custom system prompt to guide Grok's behavior |

**Example:**
```json
{
  "query": "Create a file called test.txt in /tmp with the current date and time",
  "system_prompt": "You are a helpful assistant that can execute commands on the local system. Be precise and concise."
}
```

**Response:**
```
Grok wants to use the following tools:

Tool: execute_command
Arguments: {
  "command": "date"
}

Tool: write_file
Arguments: {
  "path": "/tmp/test.txt",
  "content": "Sat Dec  8 10:30:45 PST 2024"
}

Grok's Response:
I've identified two steps to complete your task:
1. Get the current date and time using the date command
2. Write this information to /tmp/test.txt

Usage: 245 tokens (prompt: 180, completion: 65)
```

**How It Works:**
1. Your query and system prompt are sent to OpenRouter
2. Grok receives definitions of all 8 MCP tools
3. Grok analyzes your request and determines which tools to use
4. Grok generates tool calls with appropriate arguments
5. The response shows what Grok would do

**Default System Prompt:**
If you don't provide a system_prompt, Grok uses its default reasoning.

**Custom System Prompts:**
Guide Grok's behavior with custom prompts:

```json
{
  "query": "List all Python files",
  "system_prompt": "You are a developer assistant. Always provide concise, technical responses. Focus on practical solutions."
}
```

**Limitations:**
- Current implementation shows tool calls, doesn't execute them automatically
- For automatic execution, you need to implement a tool execution loop
- Tool execution results aren't automatically fed back to Grok

---

## Architecture

### System Overview

```
┌─────────────────────────────────────────┐
│         Your Application                │
│  (could be CLI, API, automation)        │
└──────────────┬──────────────────────────┘
               │
               │ HTTP/MCP Protocol
               │
┌──────────────▼──────────────────────────┐
│   OpenRouter MCP Server                 │
│   (this project)                        │
│                                         │
│  ┌────────────────────────────────────┐ │
│  │  File System Tools                 │ │
│  │  - read_file                       │ │
│  │  - write_file                      │ │
│  │  - list_directory                  │ │
│  │  - create_directory                │ │
│  │  - delete_file                     │ │
│  │  - get_file_info                   │ │
│  └────────────────────────────────────┘ │
│                                         │
│  ┌────────────────────────────────────┐ │
│  │  Process Tools                     │ │
│  │  - execute_command                 │ │
│  │  - list_processes                  │ │
│  └────────────────────────────────────┘ │
│                                         │
│  ┌────────────────────────────────────┐ │
│  │  OpenRouter Integration            │ │
│  │  - ask_grok tool                   │ │
│  │  - Grok tool definitions           │ │
│  └──────────────┬─────────────────────┘ │
└─────────────────┼──────────────────────┘
                  │
                  │ HTTPS to OpenRouter API
                  │
         ┌────────▼─────────┐
         │  OpenRouter API  │
         │                  │
         │ x-ai/grok-4.1    │
         └──────────────────┘
```

### Component Architecture

#### MCP Server Core
- **Framework**: mcp-use
- **Language**: TypeScript
- **Runtime**: Node.js
- **Port**: Configurable (default 3000)

#### Tool Categories

**File System Layer:**
```typescript
// Tools interact with Node.js fs/promises API
readFileContent() → fs.readFile()
writeFileContent() → fs.writeFile()
listDirectory() → fs.readdir()
// etc.
```

**Process Layer:**
```typescript
// Tools interact with Node.js child_process API
executeCommand() → child_process.exec()
listProcesses() → child_process.exec('ps aux') or 'tasklist'
```

**AI Integration Layer:**
```typescript
// ask_grok tool converts MCP tools to OpenRouter format
// Sends requests to OpenRouter API
// Receives tool calls and reasoning from Grok
```

### Data Flow: From Query to Response

```
1. User Query to ask_grok Tool
   │
   ├─ {"query": "...", "system_prompt": "..."}
   │
2. Tool Handler Receives Request
   │
   ├─ Validates parameters
   ├─ Prepares tool definitions
   │
3. Tool Definition Conversion
   │
   ├─ MCP tools → OpenRouter JSON Schema format
   │  (name, description, parameters)
   │
4. OpenRouter API Call
   │
   ├─ POST https://openrouter.ai/api/v1/chat/completions
   ├─ Headers: Authorization, Content-Type, Referer, Title
   ├─ Body: model, messages, tools, temperature, max_tokens
   │
5. Grok Processing
   │
   ├─ Receives query and tool definitions
   ├─ Analyzes requirements
   ├─ Determines tools to use
   ├─ Generates tool calls with parameters
   │
6. Response from OpenRouter
   │
   ├─ tool_calls[] with function names and arguments
   ├─ Message content (explanation)
   ├─ Token usage statistics
   │
7. Format Response
   │
   ├─ List tools Grok would call
   ├─ Show arguments for each tool
   ├─ Include Grok's explanation
   ├─ Report token usage
   │
8. Return to User
   │
   └─ Formatted text response with all above information
```

### Tool Execution Loop (Future Enhancement)

The current implementation shows what Grok would do. To enable automatic execution:

```typescript
// Pseudocode for tool execution loop
const response = await askGrok(query);

for (const toolCall of response.tool_calls) {
  const toolName = toolCall.function.name;
  const args = JSON.parse(toolCall.function.arguments);

  // Execute the actual tool
  const result = await executeTool(toolName, args);

  // Feed result back to Grok
  messages.push({
    role: "user",
    content: JSON.stringify({
      tool_call_id: toolCall.id,
      output: result
    })
  });

  // Get Grok's next action
  const nextResponse = await askGrok(messages);
}
```

---

## Troubleshooting

### Common Issues and Solutions

#### Error: OPENROUTER_API_KEY not set

**Symptom:**
```
Error: OPENROUTER_API_KEY environment variable is not set
```

**Causes:**
- `.env` file not created
- `.env` file not in the project root
- Environment variable not exported

**Solutions:**

1. Create `.env` file:
```bash
cp .env.example .env
```

2. Edit `.env` with your API key:
```bash
nano .env
# Add: OPENROUTER_API_KEY=sk-or-v1-...
```

3. Verify it's loaded:
```bash
source .env
echo $OPENROUTER_API_KEY
```

4. If using npm scripts, ensure npm loads the file:
```bash
npm run dev  # Should automatically load .env
```

---

#### Error: Port already in use

**Symptom:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Causes:**
- Another server running on port 3000
- Previous server process not shut down
- Port configured differently

**Solutions:**

1. Use a different port:
```bash
PORT=3001 npm run dev
```

2. Find what's using port 3000:
```bash
# macOS/Linux
lsof -i :3000

# Windows
netstat -ano | findstr :3000
```

3. Kill the process:
```bash
# macOS/Linux
kill -9 <PID>

# Windows
taskkill /PID <PID> /F
```

---

#### Error: Permission denied

**Symptom:**
```
Error: EACCES: permission denied, open '/etc/hosts'
```

**Causes:**
- Trying to read/write a file you don't have permissions for
- Server process running as wrong user
- File ownership issues

**Solutions:**

1. Check file permissions:
```bash
ls -la /path/to/file
```

2. Understand permission model:
```bash
# u=user, g=group, o=other
# r=read, w=write, x=execute
chmod u+r /path/to/file  # Add read permission for user
```

3. Change file owner (if needed):
```bash
chown $USER /path/to/file
```

4. Use appropriate directories:
```
Instead of:  /etc/hosts (system file)
Use:         /tmp/test.txt (world-writable)
Or:          /home/user/projects (user directory)
```

---

#### Error: File not found

**Symptom:**
```
Error: ENOENT: no such file or directory, open '/tmp/missing.txt'
```

**Causes:**
- File path is incorrect
- File was deleted
- Wrong working directory
- Path doesn't exist yet

**Solutions:**

1. List files to verify path:
```bash
ls -la /tmp/
```

2. Use absolute paths (better than relative):
```json
{
  "path": "/tmp/test.txt"  // ✓ Good
}
```

Instead of:
```json
{
  "path": "test.txt"  // ✗ Ambiguous
}
```

3. For `write_file`, parent directory must exist:
```json
{
  "path": "/tmp/nonexistent-dir/test.txt"  // ✗ Fails if dir doesn't exist
}
```

Use `create_directory` first:
```json
{
  "path": "/tmp/nonexistent-dir"
}
```

---

#### Error: OpenRouter API error

**Symptom:**
```
Error: OpenRouter API error: 401 - Invalid API key
```

**Causes:**
- Invalid API key
- API key has wrong format
- Typo in API key
- API key is expired or revoked

**Solutions:**

1. Verify API key format (should start with `sk-or-v1-`):
```bash
echo $OPENROUTER_API_KEY
# Should print: sk-or-v1-xxxxx...
```

2. Check for typos:
```bash
# Get the key from https://openrouter.ai/keys
# Copy carefully
nano .env
```

3. Test API key with curl:
```bash
curl https://openrouter.ai/api/v1/chat/completions \
  -H "Authorization: Bearer $OPENROUTER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "x-ai/grok-4.1-fast",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

4. Generate a new key at: https://openrouter.ai/keys

---

#### Error: Command execution failed

**Symptom:**
```
Exit Code: 127

Stderr:
/bin/bash: npm: command not found
```

**Causes:**
- Command not installed
- Command not in PATH
- Working directory is wrong

**Solutions:**

1. Verify command exists:
```bash
which npm
npm --version
```

2. Use full path to command:
```json
{
  "command": "/usr/local/bin/npm list",  // Full path
  "cwd": "/path/to/project"
}
```

3. Install missing command:
```bash
# macOS
brew install <package>

# Linux (Ubuntu/Debian)
sudo apt-get install <package>

# Linux (RHEL/CentOS)
sudo yum install <package>
```

4. Set correct working directory:
```json
{
  "command": "npm list",
  "cwd": "/Users/username/projects/my-app"  // Where package.json is
}
```

---

### Checking Server Logs

#### When Using `npm run dev`

```bash
npm run dev

# Output shows:
OpenRouter Agent Tools MCP Server running on port 3000
Inspector available at: http://localhost:3000/inspector
```

#### Check for Errors

Monitor the console for:
- Port binding errors
- API key errors
- Tool execution errors

#### Enable Debug Logging

For more detailed logs, modify `index.ts`:

```typescript
// Add before server.listen()
process.env.DEBUG = 'mcp:*';

server.listen(PORT);
```

Then run:
```bash
DEBUG=mcp:* npm run dev
```

#### Check Inspector for Tool Responses

1. Go to http://localhost:3000/inspector
2. Try executing a tool
3. See the response, errors, and execution details

---

### Verifying Server is Running

#### Health Check via HTTP

```bash
curl http://localhost:3000/inspector
```

Expected response: Should return the inspector UI HTML

#### Test a Simple Tool

Using the Inspector UI:
1. Select `list_directory`
2. Enter path: `/tmp`
3. Click Execute
4. Should see directory listing

#### Check Server Process

```bash
# macOS/Linux
ps aux | grep "mcp\|node"

# Show listening ports
lsof -i :3000
```

---

### Getting Help

If you encounter issues:

1. Check this troubleshooting section
2. Review the error message carefully
3. Test individual tools in the Inspector
4. Check environment variables: `env | grep OPENROUTER`
5. Review application logs for stack traces
6. Try with a simpler query first

---

## Next Steps

### Short Term

1. **Test Basic Tools**: Use the Inspector to test each tool individually
2. **Create .env File**: Set up proper environment configuration
3. **Simple Queries**: Start with straightforward `ask_grok` queries

### Medium Term

1. **Implement Tool Execution Loop**: Automatically execute tools that Grok recommends
2. **Add Safety Checks**: Implement whitelist-based security restrictions
3. **Conversation History**: Support multi-turn conversations with Grok

### Long Term

1. **Sandboxing**: Run tools in isolated containers
2. **Authentication**: Add user authentication and API keys
3. **Specialized Tools**: Add domain-specific tools (git, docker, databases)
4. **Prompt Templates**: Create templates for common workflows
5. **Rate Limiting**: Implement usage limits and throttling

---

## Additional Resources

- **OpenRouter Documentation**: https://openrouter.ai/docs
- **OpenRouter Models**: https://openrouter.ai/models
- **MCP Protocol**: https://modelcontextprotocol.io/
- **Node.js fs/promises**: https://nodejs.org/api/fs.html
- **Node.js child_process**: https://nodejs.org/api/child_process.html
- **TypeScript**: https://www.typescriptlang.org/

---

## Support

For issues or questions:

1. Check this documentation first
2. Review the Troubleshooting section
3. Check project GitHub issues
4. Create a new issue with:
   - Clear description of the problem
   - Steps to reproduce
   - Error messages (sanitized of API keys)
   - OS and Node.js version

---

**Last Updated:** December 8, 2024
**Server Version:** 1.0.0
**Requires:** Node.js 18+, OpenRouter API Key
