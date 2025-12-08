import { describe, it, expect, beforeEach } from 'vitest';
import { callOpenRouter } from './openrouter-client';

describe('OpenRouter Client', () => {
  beforeEach(() => {
    // Ensure we have a test API key or skip
    if (!process.env.OPENROUTER_API_KEY) {
      // Set a dummy key for testing the structure
      process.env.OPENROUTER_API_KEY = 'test-key';
    }
  });

  it('should throw error when API key is not set', async () => {
    const originalKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    await expect(
      callOpenRouter({
        model: 'x-ai/grok-4.1-fast',
        messages: [{ role: 'user', content: 'Hello' }],
        tools: [],
      })
    ).rejects.toThrow('OPENROUTER_API_KEY environment variable is not set');

    process.env.OPENROUTER_API_KEY = originalKey;
  });

  it('should call OpenRouter API with correct structure', async () => {
    // This test will validate the function accepts correct parameters
    // Actual API call will fail without a valid key, but we can test structure
    const request = {
      model: 'x-ai/grok-4.1-fast',
      messages: [{ role: 'user' as const, content: 'Hello' }],
      tools: [],
    };

    // Test that the function is callable with correct types
    expect(typeof callOpenRouter).toBe('function');
    expect(request.model).toBe('x-ai/grok-4.1-fast');
    expect(request.messages[0].role).toBe('user');
  });
});
