import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { callOpenRouter } from './openrouter-client.js';
import type { OpenRouterTool } from './openrouter-client.js';

// Mock node-fetch at module level
vi.mock('node-fetch', () => {
  return {
    default: vi.fn(),
  };
});

describe('OpenRouter Client', () => {
  const originalApiKey = process.env.OPENROUTER_API_KEY;
  let mockFetch: any;

  beforeEach(async () => {
    // Reset API key before each test
    process.env.OPENROUTER_API_KEY = 'test-api-key';

    // Get the mocked fetch
    const fetch = await import('node-fetch');
    mockFetch = fetch.default as any;
    mockFetch.mockClear();
  });

  afterEach(() => {
    // Restore original API key
    process.env.OPENROUTER_API_KEY = originalApiKey;
    vi.restoreAllMocks();
  });

  it('should throw error when API key is missing', async () => {
    delete process.env.OPENROUTER_API_KEY;

    await expect(
      callOpenRouter({
        model: 'x-ai/grok-4.1-fast',
        messages: [{ role: 'user', content: 'Hello' }],
      })
    ).rejects.toThrow('OPENROUTER_API_KEY environment variable is not set');
  });

  it('should call OpenRouter API with basic message', async () => {
    // Mock fetch to avoid actual API calls
    const mockResponse = {
      id: 'test-id',
      choices: [
        {
          message: {
            role: 'assistant',
            content: 'Hello! How can I help you?',
          },
          finish_reason: 'stop',
        },
      ],
      usage: {
        prompt_tokens: 10,
        completion_tokens: 8,
        total_tokens: 18,
      },
    };

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await callOpenRouter({
      model: 'x-ai/grok-4.1-fast',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    expect(result).toHaveProperty('id');
    expect(result).toHaveProperty('choices');
    expect(result.choices[0].message.content).toBe('Hello! How can I help you?');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('should call OpenRouter API with tools', async () => {
    const tools: OpenRouterTool[] = [
      {
        type: 'function',
        function: {
          name: 'read_file',
          description: 'Read a file',
          parameters: {
            type: 'object',
            properties: {
              path: { type: 'string' },
            },
            required: ['path'],
          },
        },
      },
    ];

    const mockResponse = {
      id: 'test-id',
      choices: [
        {
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call-1',
                type: 'function',
                function: {
                  name: 'read_file',
                  arguments: '{"path": "/tmp/test.txt"}',
                },
              },
            ],
          },
          finish_reason: 'tool_calls',
        },
      ],
      usage: {
        prompt_tokens: 50,
        completion_tokens: 20,
        total_tokens: 70,
      },
    };

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await callOpenRouter({
      model: 'x-ai/grok-4.1-fast',
      messages: [{ role: 'user', content: 'Read /tmp/test.txt' }],
      tools,
    });

    expect(result.choices[0].message.tool_calls).toBeDefined();
    expect(result.choices[0].message.tool_calls![0].function.name).toBe('read_file');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Verify tools were passed in request
    const fetchCall = mockFetch.mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    expect(requestBody.tools).toEqual(tools);
  });

  it('should handle API errors gracefully', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized: Invalid API key',
    });

    await expect(
      callOpenRouter({
        model: 'x-ai/grok-4.1-fast',
        messages: [{ role: 'user', content: 'Hello' }],
      })
    ).rejects.toThrow('OpenRouter API error: 401 - Unauthorized: Invalid API key');
  });

  it('should handle network errors', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'));

    await expect(
      callOpenRouter({
        model: 'x-ai/grok-4.1-fast',
        messages: [{ role: 'user', content: 'Hello' }],
      })
    ).rejects.toThrow('Network error');
  });

  it('should use default temperature and max_tokens', async () => {
    const mockResponse = {
      id: 'test-id',
      choices: [
        {
          message: { role: 'assistant', content: 'Response' },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    };

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    await callOpenRouter({
      model: 'x-ai/grok-4.1-fast',
      messages: [{ role: 'user', content: 'Hello' }],
    });

    const fetchCall = mockFetch.mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    expect(requestBody.temperature).toBe(0.7);
    expect(requestBody.max_tokens).toBe(4000);
  });

  it('should use custom temperature and max_tokens', async () => {
    const mockResponse = {
      id: 'test-id',
      choices: [
        {
          message: { role: 'assistant', content: 'Response' },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    };

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    await callOpenRouter({
      model: 'x-ai/grok-4.1-fast',
      messages: [{ role: 'user', content: 'Hello' }],
      temperature: 0.3,
      max_tokens: 1000,
    });

    const fetchCall = mockFetch.mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    expect(requestBody.temperature).toBe(0.3);
    expect(requestBody.max_tokens).toBe(1000);
  });

  it('should handle system prompts correctly', async () => {
    const mockResponse = {
      id: 'test-id',
      choices: [
        {
          message: { role: 'assistant', content: 'Response' },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    };

    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    await callOpenRouter({
      model: 'x-ai/grok-4.1-fast',
      messages: [
        { role: 'system', content: 'You are a helpful assistant' },
        { role: 'user', content: 'Hello' },
      ],
    });

    const fetchCall = mockFetch.mock.calls[0];
    const requestBody = JSON.parse(fetchCall[1].body);
    expect(requestBody.messages).toHaveLength(2);
    expect(requestBody.messages[0].role).toBe('system');
    expect(requestBody.messages[1].role).toBe('user');
  });
});
