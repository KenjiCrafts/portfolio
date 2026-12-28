// Light copies of the graphics (img/web/) and the list the site reads (js/media.js).
// The originals are never changed: the site opens them when a visitor clicks an image.
import fs from 'node:fs/promises';
import path from 'node:path';

const FOLDER = 'img/web';
const LIST = 'js/media.js';
const HEADER = `// Written by "npm run edit". Do not edit by hand.
// For each graphic: the light copy shown on the page (web) and a tiny blurred stand-in (blur).
`;

export const isWebCopy = (file) => file.startsWith(`${FOLDER}/`);

export function createWebMedia(root) {
    const inRoot = (file) => path.join(root, file);

    async function read() {
        const source = await fs.readFile(inRoot(LIST), 'utf8').catch(() => '');
        const start = source.indexOf('{');
        try {
            return JSON.parse(source.slice(start, source.lastIndexOf('}') + 1));
        } catch {
            return {}; // missing or damaged: everything is made again
        }
    }

    async function write(entries) {
        const lines = Object.keys(entries).sort().map((key) => `    ${JSON.stringify(key)}: ${JSON.stringify(entries[key])}`);
        const body = lines.length ? `{\n${lines.join(',\n')}\n}` : '{}';
        const temporary = inRoot(`${LIST}.tmp`);
        await fs.writeFile(temporary, `${HEADER}export const webMedia = ${body};\n`);
        await fs.rename(temporary, inRoot(LIST));
    }

    // Graphics that are new, or were replaced under the same name. Also forgets the ones that are gone.
    async function pending(files) {
        const entries = await read();
        const originals = new Map(files.map((file) => [file.path, file]));
        const gone = Object.keys(entries).filter((key) => !originals.has(key));
        for (const key of gone) {
            if (entries[key].web) await fs.rm(inRoot(entries[key].web), { force: true });
            delete entries[key];
        }
        if (gone.length) await write(entries);

        const present = new Set(await fs.readdir(inRoot(FOLDER)).catch(() => []));
        return files.filter(({ path: key, size }) => {
            const entry = entries[key];
            return !entry || entry.size !== size || (entry.web && !present.has(path.basename(entry.web)));
        }).map((file) => file.path);
    }

    async function save(file, { data, type, blur }) {
        const entries = await read();
        const entry = { size: file.size };
        const old = entries[file.path]?.web;
        if (data) {
            const extension = type === 'image/webp' ? 'webp' : 'jpg';
            entry.web = `${FOLDER}/${file.path.slice('img/'.length).replaceAll('/', '--')}.${extension}`;
            await fs.mkdir(inRoot(FOLDER), { recursive: true });
            await fs.writeFile(inRoot(entry.web), Buffer.from(data, 'base64'));
        }
        if (old && old !== entry.web) await fs.rm(inRoot(old), { force: true });
        if (/^data:image\/(webp|jpeg);base64,[\w+/=]+$/.test(blur || '')) entry.blur = blur;
        entries[file.path] = entry;
        await write(entries);
        return entry;
    }

    return { pending, save };
}
