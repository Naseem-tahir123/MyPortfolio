/* global document */
// Prerenders the public routes (/, /projects, /projects/:slug) into dist/ after `vite build`.
// Admin routes are never visited. Uses playwright-core (no browser download): it drives
// a Chromium/Chrome/Edge already on the machine. If no browser or API is available the
// step is skipped and the plain SPA shell is still served; set PRERENDER_STRICT=1 to fail instead.
import { createReadStream, existsSync, mkdirSync, statSync, copyFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { apiBase, fetchProjects } from './shared.mjs';

const DIST = resolve('dist');
const STRICT = process.env.PRERENDER_STRICT === '1';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml', '.woff2': 'font/woff2' };

const skip = (reason) => {
    console.warn(`[prerender] skipped: ${reason}`);
    process.exit(STRICT ? 1 : 0);
};

if (!existsSync(join(DIST, 'index.html'))) skip('dist/index.html not found (run vite build first)');
const base = apiBase();
if (!base) skip('API base URL is not set');
const projects = await fetchProjects();
if (!projects) skip('API unreachable, so pages would render error states');

// Keep the untouched SPA shell: used for client-only routes (/admin, 404s). Point the
// host's SPA rewrite at /200.html so those routes do not receive prerendered home HTML.
const SHELL = join(DIST, '200.html');
if (!existsSync(SHELL)) copyFileSync(join(DIST, 'index.html'), SHELL);

const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[\\/]+/, '');
    let file = join(DIST, path);
    if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) file = SHELL;
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${server.address().port}`;

const launch = async () => {
    const attempts = [{}, { channel: 'chrome' }, { channel: 'msedge' }];
    if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) attempts.unshift({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    for (const opts of attempts) {
        try {
            return await chromium.launch(opts);
        } catch {
            /* try the next one */
        }
    }
    return null;
};

const browser = await launch();
if (!browser) {
    server.close();
    skip('no Chromium, Chrome or Edge found (set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH)');
}

const routes = ['/', '/projects', ...projects.map((p) => `/projects/${encodeURIComponent(p.slug)}`)];
const failed = [];

const context = await browser.newContext();
// The API allows only the deployed origin, so answer its calls from Node (no CORS involved).
await context.route(`${base}/**`, async (route) => {
    try {
        const response = await route.fetch();
        await route.fulfill({ response, headers: { ...response.headers(), 'access-control-allow-origin': '*' } });
    } catch {
        await route.abort();
    }
});

for (const route of routes) {
    const page = await context.newPage();
    try {
        await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('main[data-ready]:not(:has([aria-busy="true"]))', { timeout: 20000 });
        await page.waitForTimeout(200); // let a late request start, then re-check
        await page.waitForSelector('main[data-ready]:not(:has([aria-busy="true"])) h1', { timeout: 10000 });
        if (await page.locator('[role="alert"]').count()) throw new Error('page rendered an error state');
        const html = '<!doctype html>\n' + (await page.evaluate(() => document.documentElement.outerHTML));
        const dir = route === '/' ? DIST : join(DIST, ...route.split('/').filter(Boolean));
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, 'index.html'), html);
        console.log(`[prerender] ${route}`);
    } catch (err) {
        failed.push(route);
        console.warn(`[prerender] failed ${route}: ${err.message.split('\n')[0]}`);
    } finally {
        await page.close();
    }
}

await browser.close();
server.close();
if (failed.length) process.exit(STRICT ? 1 : 0);
