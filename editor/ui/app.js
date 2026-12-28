import { createStore, request } from './store.js';
import { createLibrary, uploadFiles } from './media.js';
import { attachEditor } from './page.js';
import { prepareMissing } from './web-copy.js';

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
const status = $('#status');
const toastBox = $('#toast');
let mode = 'edit';
let frame = null;
let refreshCount = 0;
let toastTimer = 0;
let changesTimer = 0;
let changes = null;
let preparing = Promise.resolve();

function toast(message, { undo = false, error = false, actions = [] } = {}) {
    clearTimeout(toastTimer);
    const label = document.createElement('span');
    label.textContent = message;
    const all = undo ? [['Undo', () => travel(store.undo)]] : actions;
    if (error && !all.length) all.push(['Close', () => {}]);
    toastBox.replaceChildren(label, ...all.map(([text, run]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.addEventListener('click', () => { toastBox.hidden = true; run(); });
        return button;
    }));
    toastBox.classList.toggle('error', error);
    toastBox.hidden = false;
    // a modal dialog covers everything outside it
    (document.querySelector('dialog[open]') || document.body).append(toastBox);
    if (!error && !actions.length) toastTimer = setTimeout(() => { toastBox.hidden = true; }, 6000);
}
const fail = (error) => toast(error.message, { error: true });

const store = createStore({
    onStatus(state, message) {
        status.classList.toggle('error', state === 'failed');
        status.textContent = { saving: 'Saving', saved: 'Saved', failed: message }[state];
        $('#undo').disabled = !store?.canUndo;
        $('#redo').disabled = !store?.canRedo;
        if (state === 'saved') {
            clearTimeout(changesTimer);
            changesTimer = setTimeout(checkChanges, 300);
        }
    },
    onConflict() {
        toast('js/projects.js was changed outside the editor.', {
            error: true,
            actions: [
                ['Use the file', () => reload().catch(fail)],
                ['Keep my version', () => store.overwrite().catch(fail)]
            ]
        });
    }
});

async function checkChanges() {
    changes = await request('/api/changes').catch(() => null);
    const pending = Boolean(changes?.available && (changes.items.length || changes.commits.length));
    $('#open-publish').disabled = !pending;
    if (status.textContent === 'Saved' && pending) status.textContent = 'Saved, not published';
}

async function upload(files, options = {}) {
    return uploadFiles(files, {
        ...options,
        onProgress: (message) => { status.textContent = message || 'Saved'; if (!message) checkChanges(); },
        onError: (message) => toast(message, { error: true })
    });
}

const openLibrary = createLibrary({
    dialog: $('#library'),
    getDoc: () => store.doc,
    upload,
    onError: (message) => toast(message, { error: true }),
    onDeleted: (name) => { toast(`${name} moved to .editor-backup.`); checkChanges(); }
});

const overlayCss = fetch('overlay.css').then((response) => response.text());

// The next version of the page loads behind the current one, then takes its place without a flash.
async function refresh(after) {
    const turn = refreshCount += 1;
    frame?.classList.add('leaving');
    try {
        await store.flush();
        const next = document.createElement('iframe');
        next.title = 'Portfolio';
        next.className = 'waiting';
        next.src = '/site/index.html';
        stage.append(next);
        const loaded = await pageReady(next, () => turn !== refreshCount);
        if (!loaded) return next.remove();

        const view = next.contentWindow;
        const page = next.contentDocument;
        if (mode === 'edit') {
            attachEditor(page, { store, css: await overlayCss, refresh, pick: openLibrary, upload, toast });
        } else page.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
        page.addEventListener('keydown', shortcuts);
        view.scrollTo({ top: frame?.contentWindow.scrollY || 0, behavior: 'instant' });

        stage.querySelectorAll('iframe').forEach((old) => { if (old !== next) old.remove(); });
        stage.querySelector('.failure')?.remove();
        next.classList.remove('waiting');
        frame = next;
        if (mode === 'edit') after?.(page);
    } catch (error) {
        frame?.classList.remove('leaving');
        if (turn !== refreshCount) return;
        stage.querySelectorAll('.waiting').forEach((old) => old.remove());
        if (error.status !== 409) fail(error);
    }
}

function pageReady(next, cancelled) {
    const started = performance.now();
    return new Promise((resolve, reject) => {
        const timer = setInterval(() => {
            const page = next.contentDocument;
            const rendered = page?.readyState !== 'loading' && page?.querySelector('.project-line, .empty-state');
            const waited = performance.now() - started;
            if (cancelled()) done(resolve, false);
            else if (rendered && (page.fonts.status === 'loaded' || waited > 1500)) done(resolve, true);
            else if (waited > 15000) done(reject, new Error('The page did not load.'));
        }, 30);
        const done = (settle, value) => { clearInterval(timer); settle(value); };
    });
}

async function reload() {
    await store.load();
    await refresh();
}

async function travel(step) {
    if (step()) await refresh();
}

function shortcuts(event) {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === 's') {
        event.preventDefault();
        store.flush().catch(() => {});
    }
    const typing = event.target.isContentEditable || /^(INPUT|TEXTAREA)$/.test(event.target.tagName);
    if (typing || document.querySelector('dialog[open]')) return;
    if (key === 'z' || key === 'y') {
        event.preventDefault();
        travel(key === 'y' || event.shiftKey ? store.redo : store.undo);
    }
}

document.querySelectorAll('[data-segments]').forEach((group) => {
    group.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button || button.getAttribute('aria-pressed') === 'true') return;
        group.querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        if (group.dataset.segments === 'size') stage.dataset.size = button.dataset.value;
        else {
            mode = button.dataset.value;
            refresh();
        }
    });
});

$('#undo').addEventListener('click', () => travel(store.undo));
$('#redo').addEventListener('click', () => travel(store.redo));
$('#open-library').addEventListener('click', () => openLibrary());

const info = $('#info');
$('#open-info').addEventListener('click', () => {
    const { portfolio } = store.doc;
    const form = info.querySelector('form');
    form.siteTitle.value = portfolio.siteTitle || '';
    form.metaDescription.value = portfolio.metaDescription || '';
    form.sideLabel.value = portfolio.about.sideLabel || '';
    info.showModal();
});
info.addEventListener('input', ({ target }) => {
    store.change(({ portfolio }) => {
        (target.name === 'sideLabel' ? portfolio.about : portfolio)[target.name] = target.value.trim();
    }, target.name);
});
info.addEventListener('close', () => { store.endTyping(); refresh(); });

const publish = $('#publish');
const publishBody = publish.querySelector('.publish-body');
const publishTitle = publish.querySelector('h2');
const publishConfirm = publish.querySelector('[data-confirm]');
const publishClose = publish.querySelector('[data-close]');

function line(tag, text, className = '') {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
}

$('#open-publish').addEventListener('click', async () => {
    try {
        await store.flush();
        await checkChanges();
    } catch { return; }
    if (!changes) return;
    const list = document.createElement('ul');
    list.append(...changes.items.map((item) => line('li', item)));
    publishBody.replaceChildren(list);
    if (changes.commits.length) {
        const earlier = document.createElement('ul');
        earlier.append(...changes.commits.map((commit) => line('li', commit)));
        publishBody.append(line('p', 'Also sends these commits, not on GitHub yet:'), earlier);
    }
    publishTitle.textContent = 'Publish these changes?';
    publishConfirm.hidden = false;
    publishConfirm.disabled = false;
    publishConfirm.textContent = 'Publish';
    publishClose.textContent = 'Cancel';
    publish.showModal();
});
publishClose.addEventListener('click', () => publish.close());
publish.addEventListener('cancel', (event) => { if (publishClose.disabled) event.preventDefault(); });
publishConfirm.addEventListener('click', async () => {
    publishConfirm.disabled = true;
    publishClose.disabled = true;
    publishConfirm.textContent = 'Publishing';
    try {
        await preparing;
        await store.flush();
        const { siteUrl } = await request('/api/publish', { method: 'POST' });
        publishTitle.textContent = 'Sent to GitHub';
        const message = line('p', 'The site updates when GitHub finishes building it. ');
        if (siteUrl) {
            const link = line('a', 'Open the site');
            Object.assign(link, { href: siteUrl, target: '_blank', rel: 'noopener' });
            message.append(link);
        }
        publishBody.replaceChildren(message);
        publishConfirm.hidden = true;
        publishClose.textContent = 'Close';
        // publishing may have brought in someone else's changes
        if (await store.changedOnDisk()) await reload();
        else status.textContent = 'Saved';
    } catch (error) {
        publishTitle.textContent = 'Not published';
        publishBody.replaceChildren(line('p', error.message, 'error'));
        if (error.details) publishBody.append(line('pre', error.details));
        publishConfirm.textContent = 'Try again';
        publishConfirm.disabled = false;
    }
    publishClose.disabled = false;
    await checkChanges();
});

document.addEventListener('keydown', shortcuts);
// a file dropped beside the page must not replace the editor
['dragover', 'drop'].forEach((type) => document.addEventListener(type, (event) => event.preventDefault()));
window.addEventListener('beforeunload', (event) => {
    if (store.doc && store.dirty) {
        store.flush().catch(() => {});
        event.preventDefault();
    }
});
// pick up edits made in a code editor or by git
window.addEventListener('focus', async () => {
    if (!store.doc || store.dirty || document.querySelector('dialog[open]')) return;
    if (await store.changedOnDisk().catch(() => false)) await reload().catch(fail);
});

// Graphics added by hand or by git get their light copy the next time the editor opens.
async function catchUp() {
    const made = await prepareMissing((message) => { status.textContent = message; }).catch((error) => console.warn(error.message));
    if (!made) return;
    status.textContent = 'Saved';
    checkChanges();
}

reload()
    .then(() => { preparing = catchUp(); })
    .catch((error) => stage.replaceChildren(line('p', error.message, 'failure')));
