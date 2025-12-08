import { executeCommand, listProcesses } from './process';

describe('Process Tools', () => {
  it('should execute simple command', async () => {
    const result = await executeCommand('echo "test"');
    expect(result.stdout).toContain('test');
    expect(result.exitCode).toBe(0);
  });

  it('should handle command errors', async () => {
    const result = await executeCommand('false');
    expect(result.exitCode).not.toBe(0);
  });

  it('should list processes', async () => {
    const processes = await listProcesses();
    expect(Array.isArray(processes)).toBe(true);
    expect(processes.length).toBeGreaterThan(0);
  });
});
