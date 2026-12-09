import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';

function git(args: string): string {
  try {
    return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

/**
 * Content-Security-Policy for the built site (GitHub Pages cannot send headers, so it goes in a <meta> tag). Only
 * GeneKit's own scripts and workers run; fetches may go to any https site (From URL, NCBI); images and fonts may be
 * data: or blob: URLs (favicon, PNG export). 'unsafe-inline' styles are needed for React style attributes; there
 * are no inline scripts. Not used by the dev server, whose hot reload needs inline scripts and a websocket.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentSecurityPolicy: Plugin = {
  name: 'genekit-content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' }],
};

export default defineConfig({
  define: {
    __COMMIT_HASH__: JSON.stringify(git('rev-parse HEAD')),
    __COMMIT_DATE__: JSON.stringify(git('log -1 --format=%cs')),
    __COMMIT_DIRTY__: JSON.stringify(git('status --porcelain') !== ''),
  },
  base: '/GeneKit/',
  plugins: [react(), tailwindcss(), contentSecurityPolicy],
  // Agent worktrees live under .claude/; edits there must not reload the dev server's page.
  server: { watch: { ignored: ['**/.claude/**'] } },
  test: { include: ['tests/**/*.test.ts'] },
});
