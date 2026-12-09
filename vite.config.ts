import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function git(args: string): string {
  try {
    return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

export default defineConfig({
  define: {
    __COMMIT_HASH__: JSON.stringify(git('rev-parse HEAD')),
    __COMMIT_DATE__: JSON.stringify(git('log -1 --format=%cs')),
    __COMMIT_DIRTY__: JSON.stringify(git('status --porcelain') !== ''),
  },
  base: '/GeneKit/',
  plugins: [react(), tailwindcss()],
  // Agent worktrees live under .claude/; edits there must not reload the dev server's page.
  server: { watch: { ignored: ['**/.claude/**'] } },
  test: { include: ['tests/**/*.test.ts'] },
});
