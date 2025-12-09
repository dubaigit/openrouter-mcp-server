import type { Response } from 'express';
import type { StreamEvent } from '../agent/types.js';

/**
 * Setup SSE headers on a response
 */
export function setupSSE(res: Response): void {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'X-Accel-Buffering': 'no' // Disable buffering in nginx
  });
}

/**
 * Send an SSE event
 */
export function sendSSE(res: Response, event: StreamEvent): void {
  const data = JSON.stringify({
    type: event.type,
    data: event.data,
    timestamp: event.timestamp.toISOString()
  });

  res.write(`event: ${event.type}\n`);
  res.write(`data: ${data}\n\n`);
}

/**
 * Send a simple SSE message
 */
export function sendSSEMessage(res: Response, type: string, data: any): void {
  sendSSE(res, {
    type: type as any,
    data,
    timestamp: new Date()
  });
}

/**
 * Send an error via SSE
 */
export function sendSSEError(res: Response, error: Error | string): void {
  sendSSEMessage(res, 'error', {
    message: error instanceof Error ? error.message : error,
    stack: error instanceof Error ? error.stack : undefined
  });
}

/**
 * Close an SSE connection
 */
export function closeSSE(res: Response): void {
  res.end();
}

/**
 * Stream agent responses via SSE
 */
export async function streamAgentResponse(
  res: Response,
  agentStream: AsyncGenerator<StreamEvent>
): Promise<void> {
  setupSSE(res);

  try {
    for await (const event of agentStream) {
      sendSSE(res, event);
    }
    closeSSE(res);
  } catch (error) {
    sendSSEError(res, error instanceof Error ? error : new Error(String(error)));
    closeSSE(res);
  }
}

/**
 * Handle SSE connection cleanup
 */
export function handleSSECleanup(res: Response, cleanup: () => void): void {
  res.on('close', () => {
    console.log('🔌 SSE connection closed');
    cleanup();
  });
}
