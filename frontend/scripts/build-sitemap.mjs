// Writes public/sitemap.xml (copied to dist/ by Vite). Lists /, /projects and every
// published project. If the API is unreachable it falls back to the two static routes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { SITE_URL, fetchProjects } from './shared.mjs';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const projects = await fetchProjects();
if (!projects) console.warn('[sitemap] falling back to static routes only');

const entries = [
    { path: '/' },
    { path: '/projects' },
    ...(projects || []).map((p) => ({
        path: `/projects/${encodeURIComponent(p.slug)}`,
        lastmod: p.updated_at ? new Date(p.updated_at).toISOString().slice(0, 10) : undefined,
    })),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
    .map((e) => `  <url><loc>${esc(SITE_URL + e.path)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`)
    .join('\n')}
</urlset>
`;

mkdirSync('public', { recursive: true });
writeFileSync('public/sitemap.xml', xml);
console.log(`[sitemap] wrote ${entries.length} URLs`);
