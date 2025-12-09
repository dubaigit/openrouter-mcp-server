#!/bin/bash

echo "🔍 Checking Global Setup for OpenRouter Agent MCP Server"
echo "=" | head -c 60 && echo

# Check 1: OpenRouter API Key in shell profile
echo "1. OpenRouter API Key in ~/.zshrc:"
if grep -q "OPENROUTER_API_KEY" ~/.zshrc 2>/dev/null; then
  echo "   ✅ Found in ~/.zshrc"
  grep "OPENROUTER_API_KEY" ~/.zshrc | head -1
else
  echo "   ❌ Not found in ~/.zshrc"
  echo "   To add: echo 'export OPENROUTER_API_KEY=\"your-key-here\"' >> ~/.zshrc"
fi
echo

# Check 2: Current environment
echo "2. Current Terminal Session:"
if [ -n "$OPENROUTER_API_KEY" ]; then
  echo "   ✅ OPENROUTER_API_KEY is set"
  echo "   Value: ${OPENROUTER_API_KEY:0:20}..."
else
  echo "   ❌ OPENROUTER_API_KEY not set in current session"
  echo "   Run: source ~/.zshrc"
fi
echo

# Check 3: Claude Code config
echo "3. Claude Code Configuration:"
CLAUDE_CONFIG="$HOME/.config/claude/config.json"
if [ -f "$CLAUDE_CONFIG" ]; then
  echo "   ✅ Config file exists at ~/.config/claude/config.json"

  if grep -q "openrouter-agent" "$CLAUDE_CONFIG" 2>/dev/null; then
    echo "   ✅ openrouter-agent is configured"
  else
    echo "   ⚠️  openrouter-agent not found in config"
    echo "   Run: claude mcp add openrouter-agent --transport sse --url http://localhost:3000/mcp"
  fi
else
  echo "   ❌ Claude config file not found"
  echo "   It will be created when you run: claude mcp add ..."
fi
echo

# Check 4: Code execution server path
echo "4. Code Execution MCP Server:"
CODE_EXEC_PATH="/Users/dda573/mcp-server-code-execution-mode/mcp_server_code_execution_mode.py"
if [ -f "$CODE_EXEC_PATH" ]; then
  echo "   ✅ Found at: $CODE_EXEC_PATH"
else
  echo "   ❌ Not found at: $CODE_EXEC_PATH"
  echo "   Update config.json with correct path"
fi
echo

# Check 5: UV command (for code execution)
echo "5. UV Command (for code execution):"
if command -v uv &> /dev/null; then
  echo "   ✅ uv is installed: $(which uv)"
else
  echo "   ❌ uv not found"
  echo "   Install: curl -LsSf https://astral.sh/uv/install.sh | sh"
fi
echo

# Check 6: Server build status
echo "6. Server Build Status:"
if [ -d "dist" ]; then
  echo "   ✅ dist/ directory exists (built)"
  echo "   Last built: $(stat -f "%Sm" -t "%Y-%m-%d %H:%M:%S" dist 2>/dev/null || stat -c "%y" dist 2>/dev/null)"
else
  echo "   ❌ Not built yet"
  echo "   Run: npm run build"
fi
echo

# Summary
echo "=" | head -c 60 && echo
echo "📋 Summary:"
echo
echo "To start using globally:"
echo "1. Make sure current session has API key: source ~/.zshrc"
echo "2. Start server: npm run dev"
echo "3. Add to Claude Code: claude mcp add openrouter-agent --transport sse --url http://localhost:3000/mcp"
echo "4. Verify: claude mcp list"
echo
echo "Once added, the server will be available in ALL Claude Code sessions!"
echo

