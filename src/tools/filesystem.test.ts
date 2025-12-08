import { readFileContent, writeFileContent, listDirectory } from './filesystem';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

describe('Filesystem Tools', () => {
  const testDir = path.join(os.tmpdir(), 'mcp-test');

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('should read file content', async () => {
    const filePath = path.join(testDir, 'test.txt');
    await fs.writeFile(filePath, 'hello world');

    const content = await readFileContent(filePath);
    expect(content).toBe('hello world');
  });

  it('should write file content', async () => {
    const filePath = path.join(testDir, 'write-test.txt');
    await writeFileContent(filePath, 'new content');

    const content = await fs.readFile(filePath, 'utf-8');
    expect(content).toBe('new content');
  });

  it('should list directory contents', async () => {
    await fs.writeFile(path.join(testDir, 'file1.txt'), '');
    await fs.writeFile(path.join(testDir, 'file2.txt'), '');

    const files = await listDirectory(testDir);
    expect(files).toContain('file1.txt');
    expect(files).toContain('file2.txt');
  });
});
