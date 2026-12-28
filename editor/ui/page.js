// Turns the previewed site into its own editor. The site's code is not touched:
// everything here is added from outside, matching its elements to the content.
import { mediaOf, setMedia, srcOf, thumbnail } from './media.js';
import { addLinkBar, makeEditable, placeCaret, readField } from './text.js';

function newId(title, projects) {
    const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
    const taken = new Set(projects.map((project) => project.id));
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}-${n}`;
    return id;
}

// Clicking a slide at the side brings it forward; clicking the front one would open it large.
function showSlide(article, index) {
    const slide = article.querySelectorAll('.carousel-slide')[index];
    if (slide && !slide.classList.contains('is-active')) slide.click();
}

export function attachEditor(doc, { store, css, refresh, pick, upload, toast }) {
    const { portfolio, projects } = store.doc;
    const drops = new Map();
    const $ = (selector) => doc.querySelector(selector);
    const sectionOf = (project) => project.section || portfolio.sections[0]?.id;

    const style = doc.createElement('style');
    style.textContent = css;
    doc.head.append(style);
    doc.documentElement.classList.add('ed');

    function button(text, onClick, { label, className = '', disabled = false, pressed } = {}) {
        const element = doc.createElement('button');
        element.type = 'button';
        element.className = `ed-button ${className}`;
        element.textContent = text;
        element.disabled = disabled;
        if (label) {
            element.setAttribute('aria-label', label);
            element.title = label;
        }
        if (pressed !== undefined) element.setAttribute('aria-pressed', String(pressed));
        element.addEventListener('click', onClick);
        return element;
    }

    function box(className, ...children) {
        const element = doc.createElement('div');
        element.className = className;
        element.append(...children);
        return element;
    }

    let fieldCount = 0;
    function text(element, object, key, hint, rich = false) {
        if (!element) return;
        const id = `field-${fieldCount += 1}`;
        if (!object[key]) element.replaceChildren(); // the site may show a fallback
        makeEditable(element, {
            hint,
            rich,
            onInput: (value) => store.change(() => { object[key] = value; }, id),
            onBlur: store.endTyping
        });
    }

    // A list of paragraphs: Enter starts the next one, emptying one removes it.
    function textList({ list, tag, hint, rich, addText, after, save }) {
        const id = `field-${fieldCount += 1}`;
        const commit = () => store.change(() => save([...list.children].map((item) => readField(item, rich)).filter(Boolean)), id);

        function bind(item) {
            makeEditable(item, {
                hint,
                rich,
                onInput: commit,
                onBlur: () => {
                    store.endTyping();
                    if (!item.textContent.trim()) item.remove();
                },
                onEnter: () => {
                    const next = add(item);
                    const selection = doc.getSelection();
                    const rest = selection.getRangeAt(0);
                    rest.deleteContents();
                    rest.setEndAfter(item.lastChild || item);
                    if (item.lastChild) next.append(rest.extractContents());
                    commit();
                    placeCaret(next, false);
                },
                onBackspaceEmpty: () => {
                    const previous = item.previousElementSibling;
                    if (previous) placeCaret(previous); else item.blur();
                }
            });
        }
        function add(previous) {
            const item = doc.createElement(tag);
            if (previous) previous.after(item); else list.append(item);
            bind(item);
            return item;
        }

        [...list.children].forEach(bind);
        after.after(button(addText, () => placeCaret(add()), { className: 'ed-add-line' }));
    }

    function dropZone(element, onFiles) {
        element.dataset.edDrop = '';
        drops.set(element, onFiles);
    }

    // A single graphic: drop on it or choose another.
    function replaceable(element, { label, imagesOnly, set }) {
        const apply = async (paths) => {
            if (!paths.length) return;
            store.change(() => set(paths[0]));
            await refresh();
        };
        element.append(button('Replace', async () => apply(await pick({ mode: 'one', imagesOnly })), { label, className: 'ed-corner' }));
        dropZone(element, async (files) => apply(await upload(files.slice(0, 1), { imagesOnly })));
    }

    function move(list, from, to) {
        list.splice(to, 0, ...list.splice(from, 1));
    }

    function home() {
        const { hero, about } = portfolio;
        text($('#hero-name'), hero, 'name', 'Your name');
        text($('#hero-subtitle'), hero, 'subtitle', 'Line under your name');
        text($('#hero-tagline'), hero, 'tagline', 'Text under the banner');
        replaceable($('.hero-banner'), { label: 'Replace banner', set: (path) => { hero.image = path; } });

        text($('#about-title'), about, 'title', 'Title');
        const paragraphs = $('#about-paragraphs');
        textList({
            list: paragraphs, tag: 'p', hint: 'Paragraph', rich: false, addText: 'Add paragraph', after: paragraphs,
            save: (values) => { about.paragraphs = values; }
        });
        replaceable($('.about-photo-frame'), { label: 'Replace photo', imagesOnly: true, set: (path) => { about.image = path; } });
    }

    function gamejams() {
        const grid = $('#gamejams-grid');
        const jams = portfolio.gamejams;
        const items = [...grid.children];
        jams.filter(Boolean).forEach((jam, index) => {
            const item = items[index];
            text(item.querySelector('.gamejam-name'), jam, 'name', 'Gamejam name');
            replaceable(item.querySelector('.gamejam-icon'), {
                label: `Replace image of ${jam.name || 'gamejam'}`, imagesOnly: true, set: (path) => { jam.image = path; }
            });
            const at = jams.indexOf(jam);
            const shift = (to) => async () => { store.change(() => move(jams, at, to)); await refresh(); };
            item.append(box('ed-jam-tools',
                button('←', shift(at - 1), { label: 'Move left', disabled: at === 0 }),
                button('→', shift(at + 1), { label: 'Move right', disabled: at === jams.length - 1 }),
                button('Delete', async () => {
                    store.change(() => jams.splice(at, 1));
                    await refresh();
                    toast(`${jam.name || 'Gamejam'} deleted.`, { undo: true });
                }, { className: 'ed-end', label: `Delete ${jam.name || 'gamejam'}` })));
        });

        const create = async (paths) => {
            const added = paths.length ? paths.map((image) => ({ name: '', image })) : [{ name: '', image: '' }];
            store.change(() => jams.push(...added));
            await refresh((page) => {
                const names = page.querySelectorAll('.gamejam-name');
                placeCaret(names[names.length - added.length]);
            });
        };
        const add = button('Add gamejam', () => create([]), { className: 'ed-add' });
        dropZone(add, async (files) => {
            const paths = await upload(files, { imagesOnly: true });
            if (paths.length) await create(paths);
        });
        grid.after(add);
    }

    function mediaStrip(project, article) {
        const strip = box('ed-strip');
        const media = mediaOf(project);
        const update = async (entries, showIndex) => {
            const position = [...doc.querySelectorAll('.project-line')].indexOf(article);
            store.change(() => setMedia(project, entries));
            await refresh((page) => {
                const next = page.querySelectorAll('.project-line')[position];
                if (next) showSlide(next, showIndex);
                next?.querySelectorAll('.ed-thumb')[showIndex]?.focus({ preventScroll: true });
            });
        };
        const append = (paths) => paths.length && update([...media, ...paths], media.length);

        let dragged = -1;
        const clearMarks = () => strip.querySelectorAll('.ed-thumb').forEach((thumb) => thumb.classList.remove('ed-before', 'ed-after', 'ed-dragged'));
        const moveTo = (from, to) => {
            if (from === to) return;
            const entries = [...media];
            move(entries, from, to);
            update(entries, to);
        };

        media.forEach((entry, index) => {
            const thumb = doc.createElement('button');
            const name = srcOf(entry).replace(/^img\//, '');
            thumb.type = 'button';
            thumb.className = 'ed-thumb';
            thumb.draggable = true;
            thumb.title = name;
            thumb.setAttribute('aria-label', `${name}, ${index + 1} of ${media.length}. Arrow keys move it.`);
            thumb.append(thumbnail(doc, srcOf(entry)));
            thumb.addEventListener('click', () => showSlide(article, index));
            thumb.addEventListener('keydown', (event) => {
                const to = index + ({ ArrowLeft: -1, ArrowRight: 1 }[event.key] || 0);
                if (to !== index && media[to]) { event.preventDefault(); moveTo(index, to); }
            });
            thumb.addEventListener('dragstart', (event) => {
                dragged = index;
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', name);
                thumb.classList.add('ed-dragged');
            });
            thumb.addEventListener('dragover', (event) => {
                if (dragged < 0) return;
                event.preventDefault();
                thumb.classList.toggle('ed-before', index < dragged);
                thumb.classList.toggle('ed-after', index > dragged);
            });
            thumb.addEventListener('dragleave', () => thumb.classList.remove('ed-before', 'ed-after'));
            thumb.addEventListener('drop', (event) => {
                if (dragged < 0) return;
                event.preventDefault();
                moveTo(dragged, index);
            });
            thumb.addEventListener('dragend', () => { dragged = -1; clearMarks(); });

            const remove = button('×', () => update(media.filter((_, at) => at !== index), Math.max(0, index - 1)),
                { label: `Remove ${name} from this project`, className: 'ed-remove' });
            strip.append(box('ed-slot', thumb, remove));
        });

        strip.append(button('Add graphics', async () => append(await pick({ mode: 'many' }))));
        article.querySelector('.project-media-shell').append(strip);
        dropZone(article, async (files) => append(await upload(files)));
    }

    function projectEditor(project, article, siblings) {
        const title = article.querySelector('.project-title');
        const name = () => project.title || 'Untitled project';

        // the site leaves the year out when there is none
        let year = article.querySelector('.project-date');
        if (!year) {
            year = doc.createElement('p');
            year.className = 'project-date';
            title.after(year);
        }
        text(title, project, 'title', 'Project title');
        text(year, project, !project.year && project.date ? 'date' : 'year', 'Year');
        text(article.querySelector('.project-description'), project, 'description', 'Short description', true);

        let facts = article.querySelector('.fact-list');
        if (!facts) {
            facts = doc.createElement('ul');
            facts.className = 'fact-list';
            article.querySelector('.project-copy').append(facts);
        }
        textList({
            list: facts, tag: 'li', hint: 'Text', rich: true, addText: 'Add text', after: facts,
            save: (values) => { project.facts = values; }
        });

        const at = siblings.indexOf(project);
        const show = (page) => {
            const position = projects.filter((item) => sectionOf(item) === sectionOf(project)).indexOf(project);
            const target = page.querySelectorAll(`#${CSS.escape(sectionOf(project))}-container > .project-line`)[position];
            target?.scrollIntoView({ block: 'center', behavior: 'instant' });
        };
        const swap = (other) => async () => {
            store.change(() => {
                const [a, b] = [projects.indexOf(project), projects.indexOf(other)];
                [projects[a], projects[b]] = [projects[b], projects[a]];
            });
            await refresh(show);
        };
        const gap = box('ed-gap');
        const sectionButtons = portfolio.sections.map((section) => button(section.title || section.id, async () => {
            if (sectionOf(project) === section.id) return;
            store.change(() => {
                project.section = section.id;
                move(projects, projects.indexOf(project), 0);
            });
            await refresh(show);
        }, { pressed: sectionOf(project) === section.id, label: `Show in ${section.title || section.id}` }));

        article.prepend(box('ed-tools',
            button('↑', swap(siblings[at - 1]), { label: 'Move up', disabled: at === 0 }),
            button('↓', swap(siblings[at + 1]), { label: 'Move down', disabled: at === siblings.length - 1 }),
            gap,
            ...sectionButtons,
            button('Delete', async () => {
                store.change(() => projects.splice(projects.indexOf(project), 1));
                await refresh();
                toast(`${name()} deleted.`, { undo: true });
            }, { label: 'Delete project', className: 'ed-end' })));
        mediaStrip(project, article);
    }

    function section(info) {
        const container = $(`#${CSS.escape(info.id)}-container`);
        if (!container) return;
        text($(`[data-section-title="${CSS.escape(info.id)}"]`), info, 'title', 'Section title');
        text($(`[data-section-description="${CSS.escape(info.id)}"]`), info, 'description', 'Section description');

        const siblings = projects.filter((project) => sectionOf(project) === info.id);
        const articles = [...container.querySelectorAll(':scope > .project-line')];
        siblings.forEach((project, index) => projectEditor(project, articles[index], siblings));

        const create = async (images) => {
            store.change(() => projects.unshift({
                id: newId('project', projects),
                section: info.id, title: '', year: String(new Date().getFullYear()),
                description: '', facts: [], images
            }));
            await refresh((page) => {
                const title = page.querySelector(`#${CSS.escape(info.id)}-container .project-title`);
                title.closest('.project-line').scrollIntoView({ block: 'center', behavior: 'instant' });
                placeCaret(title);
            });
        };
        const add = button('Add project', () => create([]), { className: 'ed-add' });
        dropZone(add, async (files) => {
            const paths = await upload(files);
            if (paths.length) await create(paths);
        });
        $(`#${CSS.escape(info.id)} .section-heading`).append(add);
    }

    function fileDrops() {
        let current = null;
        const mark = (element) => {
            if (current === element) return;
            current?.classList.remove('ed-drop');
            current = element;
            current?.classList.add('ed-drop');
        };
        const hasFiles = (event) => event.dataTransfer?.types.includes('Files');
        doc.addEventListener('dragover', (event) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            const target = event.target.closest?.('[data-ed-drop]') || null;
            event.dataTransfer.dropEffect = target ? 'copy' : 'none';
            mark(target);
        });
        doc.addEventListener('dragleave', (event) => { if (!event.relatedTarget) mark(null); });
        doc.addEventListener('drop', (event) => {
            if (!hasFiles(event)) return;
            event.preventDefault();
            const target = event.target.closest?.('[data-ed-drop]');
            mark(null);
            if (target) drops.get(target)([...event.dataTransfer.files]);
        });
    }

    home();
    gamejams();
    portfolio.sections.forEach(section);
    fileDrops();
    addLinkBar(doc);
}
