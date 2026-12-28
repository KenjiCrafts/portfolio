// Graphics: how a project stores them, uploading, and the picker.
import { request } from './store.js';
import { prepare } from './web-copy.js';

const VIDEO = /\.(mp4|webm|ogg|mov)$/i;
export const isVideo = (path) => VIDEO.test(path);
export const srcOf = (entry) => (typeof entry === 'string' ? entry : entry.src);

const list = (value) => (Array.isArray(value) ? value : [value]).filter(Boolean);
const FIELDS = ['media', 'image', 'images', 'video', 'videos'];

// Same order as normalizeMedia() in js/enhanced_portfolio.js
export const mediaOf = (project) => FIELDS.flatMap((field) => list(project[field])).filter(srcOf);

export function setMedia(project, entries) {
    FIELDS.forEach((field) => delete project[field]);
    project[entries.every((entry) => typeof entry === 'string') ? 'images' : 'media'] = entries;
}

// The first frame of a video stands in for it until it is hovered.
export function thumbnail(doc, path) {
    const element = doc.createElement(isVideo(path) ? 'video' : 'img');
    element.src = isVideo(path) ? `/site/${path}#t=0.1` : `/site/${path}`;
    if (isVideo(path)) Object.assign(element, { muted: true, loop: true, playsInline: true, preload: 'metadata' });
    else Object.assign(element, { alt: '', loading: 'lazy', draggable: false });
    return element;
}

export async function uploadFiles(files, { imagesOnly = false, onProgress, onError }) {
    const paths = [];
    for (const [index, file] of files.entries()) {
        if (imagesOnly && isVideo(file.name)) {
            onError(`${file.name} is a video. This spot only takes an image.`);
            continue;
        }
        onProgress(`Adding ${file.name}${files.length > 1 ? ` (${index + 1} of ${files.length})` : ''}`);
        try {
            const result = await request(`/api/files?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file });
            await prepare(result.path);
            paths.push(result.path);
        } catch (error) {
            onError(error.message);
        }
    }
    onProgress('');
    return paths;
}

const sizeText = (bytes) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

export function createLibrary({ dialog, getDoc, upload, onError, onDeleted }) {
    const tiles = dialog.querySelector('.tiles');
    const input = dialog.querySelector('input[type=file]');
    const addButton = dialog.querySelector('[data-add]');
    const title = dialog.querySelector('h2');
    let mode = 'browse'; // browse | one | many
    let imagesOnly = false;
    let chosen = [];
    let resolve = () => {};

    function usedIn(path) {
        const { portfolio, projects } = getDoc();
        const contains = (value) => JSON.stringify(value).includes(JSON.stringify(path));
        const places = projects.filter(contains).map((project) => project.title || 'Untitled project');
        if (contains(portfolio)) places.unshift('Home');
        return places;
    }

    function finish(paths) {
        resolve(paths);
        resolve = () => {};
        dialog.close();
    }

    function markChosen() {
        tiles.querySelectorAll('[data-path]').forEach((tile) => {
            const order = chosen.indexOf(tile.dataset.path);
            tile.setAttribute('aria-pressed', String(order >= 0));
            tile.dataset.order = order + 1;
        });
        addButton.disabled = chosen.length === 0;
        addButton.textContent = chosen.length ? `Add ${chosen.length}` : 'Add';
    }

    function tile(file) {
        const name = file.path.replace(/^img\//, '');
        const places = usedIn(file.path);
        const root = document.createElement('div');
        root.className = 'tile';

        const picture = document.createElement(mode === 'browse' ? 'div' : 'button');
        picture.className = 'tile-pick';
        const media = thumbnail(document, file.path);
        picture.append(media);
        if (isVideo(file.path)) {
            picture.addEventListener('mouseenter', () => media.play().catch(() => {}));
            picture.addEventListener('mouseleave', () => media.pause());
        }
        if (mode !== 'browse') {
            picture.type = 'button';
            picture.setAttribute('aria-label', name);
            picture.addEventListener('click', () => {
                if (mode === 'one') return finish([file.path]);
                chosen = chosen.includes(file.path) ? chosen.filter((path) => path !== file.path) : [...chosen, file.path];
                markChosen();
            });
            if (mode === 'many') picture.dataset.path = file.path;
        }

        const label = document.createElement('p');
        label.textContent = name;
        label.title = name;
        const row = document.createElement('div');
        row.className = 'tile-row';
        const facts = document.createElement('small');
        facts.textContent = `${sizeText(file.size)}, ${places.length ? places.join(', ') : 'not used'}`;
        row.append(facts);
        if (mode === 'browse' && !places.length) {
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.textContent = 'Delete';
            remove.setAttribute('aria-label', `Delete ${name}`);
            remove.addEventListener('click', async () => {
                try {
                    await request(`/api/files?path=${encodeURIComponent(file.path)}`, { method: 'DELETE' });
                    root.remove();
                    onDeleted(name);
                } catch (error) {
                    onError(error.message);
                }
            });
            row.append(remove);
        }
        root.append(picture, label, row);
        return root;
    }

    async function render() {
        const files = (await request('/api/files'))
            .filter((file) => !imagesOnly || !isVideo(file.path))
            .sort((a, b) => b.added - a.added || a.path.localeCompare(b.path));
        tiles.replaceChildren(...files.map(tile));
        if (!files.length) {
            const empty = document.createElement('p');
            empty.className = 'empty';
            empty.textContent = 'No graphics yet';
            tiles.append(empty);
        }
        if (mode === 'many') markChosen();
    }

    async function take(files) {
        if (!files.length) return;
        const paths = await upload([...files], { imagesOnly });
        if (!paths.length) return;
        if (mode === 'browse') await render();
        else finish(mode === 'one' ? paths.slice(0, 1) : [...chosen, ...paths]);
    }

    dialog.querySelector('[data-upload]').addEventListener('click', () => input.click());
    dialog.querySelector('[data-close]').addEventListener('click', () => finish([]));
    addButton.addEventListener('click', () => finish(chosen));
    dialog.addEventListener('close', () => { resolve([]); resolve = () => {}; tiles.replaceChildren(); });
    input.addEventListener('change', async () => {
        const files = [...input.files];
        input.value = '';
        await take(files);
    });
    dialog.addEventListener('dragover', (event) => { event.preventDefault(); dialog.classList.add('dropping'); });
    dialog.addEventListener('dragleave', () => dialog.classList.remove('dropping'));
    dialog.addEventListener('drop', (event) => {
        event.preventDefault();
        dialog.classList.remove('dropping');
        take(event.dataTransfer.files);
    });

    return async function open(options = {}) {
        mode = options.mode || 'browse';
        imagesOnly = Boolean(options.imagesOnly);
        chosen = [];
        title.textContent = { browse: 'Graphics', one: 'Choose a graphic', many: 'Add graphics' }[mode];
        addButton.hidden = mode !== 'many';
        input.multiple = mode !== 'one';
        input.accept = imagesOnly ? 'image/*' : 'image/*,video/mp4,video/webm,video/ogg,video/quicktime';
        try {
            await render();
        } catch (error) {
            onError(error.message);
            return [];
        }
        const result = new Promise((done) => { resolve = done; });
        dialog.showModal();
        return result;
    };
}
