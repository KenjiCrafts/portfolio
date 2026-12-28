// The content being edited: autosave, undo and redo.
export async function request(path, options = {}) {
    let response;
    try {
        response = await fetch(path, { ...options, headers: { 'X-Portfolio-Editor': '1', ...options.headers } });
    } catch {
        throw new Error('The editor is not running any more. Start it again with "npm run edit".');
    }
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status, details: data.details });
    return data;
}

const SAVE_DELAY = 350;
const MAX_STEPS = 200;

export function createStore({ onStatus, onConflict }) {
    let doc = null;
    let version = '';
    let saved = '';
    let undoSteps = [];
    let redoSteps = [];
    let lastKey = null;
    let timer = 0;
    let saving = null;
    let blocked = false;

    const snapshot = () => JSON.stringify(doc);

    async function write() {
        const content = snapshot();
        if (content === saved || blocked) return;
        onStatus('saving');
        try {
            const result = await request('/api/state', { method: 'PUT', body: JSON.stringify({ ...doc, version }) });
            version = result.version;
            saved = content;
            onStatus('saved');
        } catch (error) {
            if (error.status === 409) {
                blocked = true;
                onConflict();
            }
            onStatus('failed', error.message);
            throw error;
        }
    }

    // Resolves once everything typed so far is on disk.
    async function flush() {
        clearTimeout(timer);
        if (saving) await saving.catch(() => {});
        if (snapshot() === saved) return;
        saving = write().finally(() => { saving = null; });
        await saving;
    }

    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(() => flush().catch(() => {}), SAVE_DELAY);
    }

    function step(from, to) {
        if (!from.length) return false;
        to.push(snapshot());
        doc = JSON.parse(from.pop());
        lastKey = null;
        schedule();
        return true;
    }

    return {
        get doc() { return doc; },
        get canUndo() { return undoSteps.length > 0; },
        get canRedo() { return redoSteps.length > 0; },
        get dirty() { return snapshot() !== saved; },

        async load() {
            const { version: next, ...content } = await request('/api/state');
            doc = content;
            doc.portfolio.gamejams ||= [];
            version = next;
            saved = snapshot();
            blocked = false;
            undoSteps = [];
            redoSteps = [];
            onStatus('saved');
        },
        async changedOnDisk() {
            return (await request('/api/state')).version !== version;
        },
        // Keep the editor's content even though the file changed.
        async overwrite() {
            version = (await request('/api/state')).version;
            blocked = false;
            saved = '';
            await flush();
        },
        // Typing in one field shares a key, so it undoes as one step.
        change(edit, key = null) {
            const before = snapshot();
            edit(doc);
            if (snapshot() === before) return;
            if (key === null || key !== lastKey) undoSteps.push(before);
            if (undoSteps.length > MAX_STEPS) undoSteps.shift();
            redoSteps = [];
            lastKey = key;
            schedule();
            onStatus('saving');
        },
        endTyping() { lastKey = null; },
        undo: () => step(undoSteps, redoSteps),
        redo: () => step(redoSteps, undoSteps),
        flush
    };
}
