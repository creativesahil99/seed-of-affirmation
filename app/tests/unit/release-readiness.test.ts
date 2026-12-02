import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Phase 09 Release & Final QA automated readiness checks', () => {
  it('ships a standalone store-ready privacy.html with required disclosures and deletion anchor', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'public/privacy.html'), 'utf8');
    expect(html).toContain('not a medical');
    expect(html).toContain('Zero raw audio storage');
    expect(html).toContain('Speech recognition disclosure');
    expect(html).toContain('physical trees');
    expect(html).toContain('id="delete-account"');
    expect(html).toContain('Export progress');
  });

  it('excludes /privacy.html from Workbox SPA navigateFallback so store policy URLs always load', () => {
    const viteCfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain('navigateFallbackDenylist');
    expect(viteCfg).toContain('privacy');
  });

  it('configures Firebase Hosting security headers and no-cache rules for /sw.js and /index.html', () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8');
    const json = JSON.parse(raw) as {
      hosting: {
        public: string;
        headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
      };
    };
    expect(json.hosting.public).toBe('dist');
    const headerKeys = json.hosting.headers.flatMap((h) => h.headers.map((x) => x.key));
    expect(headerKeys).toContain('X-Content-Type-Options');
    expect(headerKeys).toContain('Referrer-Policy');
    expect(headerKeys).toContain('Permissions-Policy');
    expect(json.hosting.headers.some((h) => h.source === '/sw.js')).toBe(true);
    expect(json.hosting.headers.some((h) => h.source === '/index.html')).toBe(true);
  });

  it('strictly guards developer simulation tools behind import.meta.env.DEV', () => {
    const devTools = fs.readFileSync(
      path.resolve(process.cwd(), 'src/dev/DevTools.tsx'),
      'utf8'
    );
    const appTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(devTools).toContain('import.meta.env.DEV');
    expect(appTsx).toContain('import.meta.env.DEV ? <DevTools /> : null');
  });

  it('bundles all 25 local Kokoro-82M affirmation MP3 voice clips inside public/audio/affirmations', () => {
    const dir = path.resolve(process.cwd(), 'public/audio/affirmations');
    const mp3s = fs.readdirSync(dir).filter((f) => f.endsWith('.mp3'));
    expect(mp3s).toHaveLength(25);
    for (const fileName of mp3s) {
      const fullPath = path.join(dir, fileName);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(2000);
    }
  });
});
