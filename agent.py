#!/usr/bin/env python3.12
"""
OpenRouter Agent with MCP Integration

This agent connects OpenRouter's Grok model to MCP servers,
allowing the AI to use desktop commander and other MCP tools.
"""

import asyncio
import os
import sys
from typing import Dict, Any, List

# Check if we have the required packages
try:
    from langchain_openai import ChatOpenAI
    from langchain.agents import AgentExecutor, create_tool_calling_agent
    from langchain.prompts import ChatPromptTemplate, MessagesPlaceholder
    from mcp_use.client import MCPClient
    from mcp_use.adapters import LangChainAdapter
except ImportError as e:
    print(f"Error: Missing required package. Please install dependencies:")
    print("pip install mcp-use langchain langchain-openai")
    sys.exit(1)


class OpenRouterAgent:
    """Agent that connects OpenRouter Grok to MCP servers."""

    def __init__(self, model: str = "x-ai/grok-2-1212"):
        """
        Initialize the OpenRouter agent.

        Args:
            model: OpenRouter model identifier (default: grok-2-1212)
        """
        self.model = model
        self.api_key = os.getenv("OPENROUTER_API_KEY")

        if not self.api_key:
            raise ValueError("OPENROUTER_API_KEY environment variable is required")

        self.client = None
        self.adapter = None
        self.agent_executor = None

    async def initialize(self, mcp_servers: List[Dict[str, Any]]):
        """
        Initialize MCP client and connect to servers.

        Args:
            mcp_servers: List of MCP server configurations
                Example: [{
                    "name": "desktop-commander",
                    "transport": "stdio",
                    "command": "npx",
                    "args": ["-y", "@modelcontextprotocol/server-desktop-commander"]
                }]
        """
        # Create MCP client configuration
        config = {"mcpServers": {}}
        for server in mcp_servers:
            config["mcpServers"][server["name"]] = {
                "command": server["command"],
                "args": server.get("args", []),
                "env": server.get("env", {})
            }

        # Initialize MCP client
        self.client = MCPClient()
        await self.client.connect_to_servers(config["mcpServers"])

        # Create adapter and get tools
        self.adapter = LangChainAdapter()
        tools = await self.adapter.create_tools(self.client)

        # Initialize OpenRouter LLM
        # OpenRouter uses OpenAI-compatible API
        llm = ChatOpenAI(
            model=self.model,
            openai_api_key=self.api_key,
            openai_api_base="https://openrouter.ai/api/v1",
            model_kwargs={
                "headers": {
                    "HTTP-Referer": "http://localhost:3000",
                    "X-Title": "OpenRouter MCP Agent"
                }
            }
        )

        # Create prompt template
        prompt = ChatPromptTemplate.from_messages([
            ("system", """You are a helpful AI assistant with access to system tools via MCP.

You can:
- Execute commands on the system
- Read and write files
- List processes
- Manage directories
- Access other MCP tools

Always explain what you're going to do before using tools.
Be careful with destructive operations."""),
            MessagesPlaceholder(variable_name="chat_history", optional=True),
            ("human", "{input}"),
            MessagesPlaceholder(variable_name="agent_scratchpad"),
        ])

        # Build and execute agent
        agent = create_tool_calling_agent(llm=llm, tools=tools, prompt=prompt)
        self.agent_executor = AgentExecutor(
            agent=agent,
            tools=tools,
            verbose=True,
            max_iterations=10,
            handle_parsing_errors=True
        )

    async def run(self, query: str) -> str:
        """
        Run a query through the agent.

        Args:
            query: The user's query

        Returns:
            The agent's response
        """
        if not self.agent_executor:
            raise RuntimeError("Agent not initialized. Call initialize() first.")

        result = await self.agent_executor.ainvoke({
            "input": query,
            "chat_history": []
        })

        return result["output"]

    async def cleanup(self):
        """Cleanup resources."""
        if self.client:
            await self.client.cleanup()


async def main():
    """Main entry point for the agent."""

    # Configure MCP servers to connect to
    mcp_servers = [
        {
            "name": "desktop-commander",
            "command": "npx",
            "args": ["-y", "@modelcontextprotocol/server-desktop-commander"],
            "transport": "stdio"
        }
    ]

    # Create and initialize agent
    agent = OpenRouterAgent(model="x-ai/grok-2-1212")

    try:
        print("Initializing OpenRouter Agent with MCP servers...")
        await agent.initialize(mcp_servers)
        print("Agent initialized successfully!")
        print("\nAvailable tools loaded from MCP servers.")
        print("\nType 'quit' or 'exit' to stop.\n")

        # Interactive loop
        while True:
            try:
                query = input("You: ").strip()

                if query.lower() in ['quit', 'exit', 'q']:
                    print("Goodbye!")
                    break

                if not query:
                    continue

                print("\nAgent:")
                response = await agent.run(query)
                print(f"{response}\n")

            except KeyboardInterrupt:
                print("\n\nGoodbye!")
                break
            except Exception as e:
                print(f"Error: {e}\n")

    finally:
        await agent.cleanup()


if __name__ == "__main__":
    # Check for API key
    if not os.getenv("OPENROUTER_API_KEY"):
        print("Error: OPENROUTER_API_KEY environment variable is required")
        print("\nSet it with:")
        print("  export OPENROUTER_API_KEY=your_key_here")
        sys.exit(1)

    # Run the agent
    asyncio.run(main())
