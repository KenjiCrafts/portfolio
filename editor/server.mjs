// npm run edit: a local editor for the portfolio. Never deployed (see .github/workflows/deploy.yml).
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseContent, versionOf, writeContent } from './content.mjs';
import { createPublisher } from './publish.mjs';
import { createWebMedia, isWebCopy } from './web-media.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.PORTFOLIO_ROOT || path.join(HERE, '..'));
const UI = path.join(HERE, 'ui');
const IMG = path.join(ROOT, 'img');
const CONTENT = path.join(ROOT, 'js', 'projects.js');
const BACKUP = path.join(ROOT, '.editor-backup');
const SITE_ENTRIES = ['index.html', 'output.css', 'js', 'img', 'projects'];
const MEDIA = /\.(png|jpe?g|gif|webp|avif|svg|mp4|webm|ogg|mov)$/i;
const MAX_FILE = 100 * 1024 * 1024; // GitHub refuses larger files
const FIRST_PORT = Number(process.env.PORT) || 4321;

const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.ogg': 'video/ogg', '.mov': 'video/quicktime'
};

const publisher = createPublisher(ROOT);
const webMedia = createWebMedia(ROOT);
let backedUp = false;

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

// Writes run one after another, so an autosave can never land in the middle of a publish.
let queue = Promise.resolve();
const exclusive = (task) => {
    const run = queue.then(task);
    queue = run.catch(() => {});
    return run;
};

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

async function readBody(req, limit) {
    const tooBig = new HttpError(413, 'This file is over 100 MB, which GitHub does not accept.');
    if (Number(req.headers['content-length']) > limit) throw tooBig;
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) throw tooBig;
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

async function listFiles() {
    const entries = await fsp.readdir(IMG, { withFileTypes: true, recursive: true });
    const files = entries.filter((entry) => entry.isFile() && MEDIA.test(entry.name));
    const listed = await Promise.all(files.map(async (entry) => {
        const full = path.join(entry.parentPath || entry.path, entry.name);
        const stat = await fsp.stat(full);
        const relative = path.relative(ROOT, full).split(path.sep).join('/');
        return { path: relative, size: stat.size, added: stat.mtimeMs };
    }));
    return listed.filter((file) => !isWebCopy(file.path));
}

async function getState() {
    const source = await fsp.readFile(CONTENT, 'utf8');
    try {
        return { ...(await parseContent(source)), version: versionOf(source) };
    } catch (error) {
        throw new HttpError(422, `js/projects.js has a mistake in it: ${error.message}`);
    }
}

async function saveState(body) {
    const source = await fsp.readFile(CONTENT, 'utf8');
    if (versionOf(source) !== body.version) {
        throw new HttpError(409, 'js/projects.js was changed outside the editor.');
    }
    const next = await writeContent({ portfolio: body.portfolio, projects: body.projects }, source);
    if (next === source) return { version: body.version };

    if (!backedUp) {
        await fsp.mkdir(BACKUP, { recursive: true });
        await fsp.writeFile(path.join(BACKUP, `projects-${stamp()}.js`), source);
        backedUp = true;
    }
    const temporary = CONTENT + '.tmp';
    await fsp.writeFile(temporary, next);
    await fsp.rename(temporary, CONTENT);
    return { version: versionOf(next) };
}

async function addFile(requested, data) {
    const extension = path.extname(requested).toLowerCase();
    if (!MEDIA.test(extension)) {
        throw new HttpError(415, `${requested} can't be shown on a web page. Use PNG, JPG, GIF, WebP, MP4 or WebM.`);
    }
    if (!data.length) throw new HttpError(400, `${requested} is empty.`);
    const base = path.basename(requested, path.extname(requested))
        .normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'graphic';

    await fsp.mkdir(IMG, { recursive: true });
    const existing = await listFiles();
    for (const file of existing.filter((item) => item.size === data.length)) {
        if (data.equals(await fsp.readFile(path.join(ROOT, file.path)))) return { path: file.path };
    }
    const taken = new Set(existing.map((file) => file.path.toLowerCase()));
    let name = base + extension;
    for (let n = 2; taken.has(`img/${name}`.toLowerCase()); n += 1) name = `${base}-${n}${extension}`;
    await fsp.writeFile(path.join(IMG, name), data, { flag: 'wx' });
    return { path: `img/${name}` };
}

async function saveWebCopy(requested, copy) {
    const file = (await listFiles()).find((item) => item.path === requested);
    if (!file) throw new HttpError(404, 'This file is already gone.');
    return webMedia.save(file, copy);
}

async function removeFile(requested) {
    const file = (await listFiles()).find((item) => item.path === requested);
    if (!file) throw new HttpError(404, 'This file is already gone.');
    const sources = [CONTENT, path.join(ROOT, 'index.html'), path.join(ROOT, 'input.css')];
    for (const source of sources) {
        if ((await fsp.readFile(source, 'utf8').catch(() => '')).includes(file.path)) {
            throw new HttpError(409, 'This graphic is still used on the site.');
        }
    }
    await fsp.mkdir(BACKUP, { recursive: true });
    await fsp.rename(path.join(ROOT, file.path), path.join(BACKUP, `${stamp()}-${path.basename(file.path)}`));
    await webMedia.pending(await listFiles()); // drops its light copy
    return {};
}

const api = {
    'GET /api/state': () => getState(),
    'PUT /api/state': async (req) => {
        const body = JSON.parse((await readBody(req, 5e6)).toString());
        return exclusive(() => saveState(body));
    },
    'GET /api/files': () => listFiles(),
    'POST /api/files': async (req, url) => {
        const data = await readBody(req, MAX_FILE);
        return exclusive(() => addFile(url.searchParams.get('name') || '', data));
    },
    'DELETE /api/files': (req, url) => exclusive(() => removeFile(url.searchParams.get('path'))),
    'GET /api/web-media': () => exclusive(async () => webMedia.pending(await listFiles())),
    'POST /api/web-media': async (req, url) => {
        const copy = JSON.parse((await readBody(req, MAX_FILE)).toString());
        return exclusive(() => saveWebCopy(url.searchParams.get('path'), copy));
    },
    'GET /api/changes': async () => publisher.summary(await fsp.readFile(CONTENT, 'utf8')),
    'POST /api/publish': () => exclusive(async () => publisher.publish(await fsp.readFile(CONTENT, 'utf8')))
};

function sendJson(res, status, value) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(value));
}

async function sendFile(req, res, base, relative) {
    const file = path.resolve(base, relative);
    const stat = file.startsWith(base + path.sep) && await fsp.stat(file).catch(() => null);
    if (!stat || !stat.isFile()) throw new HttpError(404, 'Not found');

    const headers = {
        'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Accept-Ranges': 'bytes',
        // graphics may be cached between preview reloads, but are always checked first
        'Cache-Control': MEDIA.test(file) ? 'no-cache' : 'no-store',
        'Last-Modified': stat.mtime.toUTCString(),
        'Content-Security-Policy': "frame-ancestors 'self'"
    };
    // videos seek with byte ranges
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
        const start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1;
        if (start > end) {
            res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
            return res.end();
        }
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
        return pipe(fs.createReadStream(file, { start, end }), res);
    }
    if (MEDIA.test(file) && req.headers['if-modified-since'] === headers['Last-Modified']) {
        res.writeHead(304, headers);
        return res.end();
    }
    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
    return pipe(fs.createReadStream(file), res);
}

function pipe(stream, res) {
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
}

async function handle(req, res) {
    // Other websites open in the same browser must not reach the editor.
    const host = (req.headers.host || '').replace(/:\d+$/, '');
    if (host !== 'localhost' && host !== '127.0.0.1') throw new HttpError(403, 'Forbidden');
    if (req.method !== 'GET' && req.headers['x-portfolio-editor'] !== '1') throw new HttpError(403, 'Forbidden');

    const url = new URL(req.url, 'http://localhost');
    const route = api[`${req.method} ${url.pathname}`];
    if (route) return sendJson(res, 200, await route(req, url));
    if (req.method !== 'GET') throw new HttpError(404, 'Not found');

    const pathname = decodeURIComponent(url.pathname);
    if (pathname.startsWith('/site/')) {
        const relative = pathname.slice('/site/'.length) || 'index.html';
        if (!SITE_ENTRIES.includes(relative.split('/')[0])) throw new HttpError(404, 'Not found');
        return sendFile(req, res, ROOT, relative);
    }
    return sendFile(req, res, UI, pathname === '/' ? 'index.html' : pathname.slice(1));
}

const server = http.createServer((req, res) => {
    handle(req, res).catch((error) => {
        if (res.headersSent) return res.destroy();
        if (!error.status && !error.details) console.error(error);
        sendJson(res, error.status || 500, { error: error.message, details: error.details || '' });
    });
});

function openBrowser(url) {
    const [command, args] = {
        darwin: ['open', [url]],
        win32: ['cmd', ['/c', 'start', '', url]]
    }[process.platform] || ['xdg-open', [url]];
    spawn(command, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

let port = FIRST_PORT;
server.on('error', (error) => {
    if (error.code !== 'EADDRINUSE' || port > FIRST_PORT + 20) throw error;
    port += 1;
    server.listen(port, '127.0.0.1');
});
server.on('listening', () => {
    const url = `http://localhost:${port}/`;
    console.log(`\n  Portfolio editor: ${url}\n  Ctrl+C to stop.\n`);
    if (!process.argv.includes('--no-open')) openBrowser(url);
});
server.listen(port, '127.0.0.1');
