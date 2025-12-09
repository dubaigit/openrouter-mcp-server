#!/usr/bin/env python3.12
"""
MCP Server Runner - OpenRouter with Desktop Tools

Run this to start the MCP server with inspector enabled on port 3000.
Configure MCP connections in the inspector UI.
"""

from mcp_use.server import MCPServer
import subprocess
import os
from pathlib import Path
import requests
import json

# Create server
server = MCPServer(
    name="openrouter-mcp-server",
    debug=True  # Enables inspector at /inspector
)

# Add basic file tools
@server.tool()
def read_file(path: str) -> str:
    """Read contents of a file"""
    with open(path, 'r') as f:
        return f.read()

@server.tool()
def write_file(path: str, content: str) -> str:
    """Write content to a file"""
    with open(path, 'w') as f:
        f.write(content)
    return f"Wrote {len(content)} characters to {path}"

@server.tool()
def list_directory(path: str = ".") -> str:
    """List files in a directory"""
    items = list(Path(path).iterdir())
    return "\n".join(str(item) for item in items)

@server.tool()
def execute_command(command: str, cwd: str = None) -> str:
    """Execute a shell command"""
    result = subprocess.run(
        command,
        shell=True,
        cwd=cwd,
        capture_output=True,
        text=True,
        timeout=30
    )
    return f"stdout: {result.stdout}\nstderr: {result.stderr}\nexit_code: {result.returncode}"

# Run with HTTP transport
if __name__ == "__main__":
    print("🚀 Starting MCP Server...")
    print("📍 Port: 3000")
    print("🔍 Inspector: http://localhost:3000/inspector")
    print("🔌 MCP Endpoint: http://localhost:3000/mcp")
    print("\nPress Ctrl+C to stop")

    server.run(
        transport="streamable-http",
        host="0.0.0.0",
        port=3000,
        reload=True  # Auto-reload on file changes
    )
