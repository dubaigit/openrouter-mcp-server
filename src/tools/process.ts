import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export async function executeCommand(
  command: string,
  options?: { cwd?: string; timeout?: number }
): Promise<CommandResult> {
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd: options?.cwd,
      timeout: options?.timeout ?? 30000,
      maxBuffer: 1024 * 1024 * 10, // 10MB
    });

    return {
      stdout,
      stderr,
      exitCode: 0,
    };
  } catch (error: any) {
    return {
      stdout: error.stdout || '',
      stderr: error.stderr || error.message,
      exitCode: error.code || 1,
    };
  }
}

export interface ProcessInfo {
  pid: number;
  name: string;
  cpu: string;
  memory: string;
}

export async function listProcesses(): Promise<ProcessInfo[]> {
  const platform = process.platform;
  let command: string;

  if (platform === 'darwin' || platform === 'linux') {
    command = 'ps aux';
  } else if (platform === 'win32') {
    command = 'tasklist';
  } else {
    throw new Error(`Unsupported platform: ${platform}`);
  }

  const result = await executeCommand(command);

  // Parse ps output (simplified)
  const lines = result.stdout.split('\n').slice(1);
  const processes: ProcessInfo[] = [];

  for (const line of lines.slice(0, 50)) { // Limit to 50 processes
    const parts = line.trim().split(/\s+/);
    if (parts.length >= 11) {
      processes.push({
        pid: parseInt(parts[1]) || 0,
        name: parts[10] || '',
        cpu: parts[2] || '0',
        memory: parts[3] || '0',
      });
    }
  }

  return processes;
}
