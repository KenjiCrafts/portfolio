// Click-to-type fields inside the previewed page, with links in rich ones.
const SAFE_LINK = /^(https?:|mailto:)/i;

function toUrl(text) {
    const value = text.trim();
    if (!value) return '';
    if (SAFE_LINK.test(value)) return value;
    if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(value)) return `mailto:${value}`;
    return /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value) ? '' : `https://${value}`;
}

// The site stores links as <a href="...">label</a> inside otherwise plain text.
export function readRich(node) {
    let text = '';
    node.childNodes.forEach((child) => {
        if (child.nodeType === 3) text += child.data;
        else if (child.nodeName === 'A' && child.getAttribute('href')) {
            text += `<a href="${child.getAttribute('href').replace(/"/g, '%22')}">${child.textContent}</a>`;
        } else text += readRich(child);
    });
    return text;
}

const clean = (text) => text.replace(/[\u00a0\n]/g, ' ').trim();
export const readField = (element, rich) => clean(rich ? readRich(element) : element.textContent);

export function placeCaret(element, atEnd = true) {
    element.focus();
    const range = element.ownerDocument.createRange();
    range.selectNodeContents(element);
    range.collapse(!atEnd);
    const selection = element.ownerDocument.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
}

export function makeEditable(element, { hint, rich = false, onInput, onBlur, onEnter, onBackspaceEmpty }) {
    const doc = element.ownerDocument;
    element.classList.add('ed-text');
    element.contentEditable = 'true';
    element.setAttribute('role', 'textbox');
    element.setAttribute('aria-label', hint);
    element.dataset.edHint = hint;
    if (rich) element.dataset.edRich = '';

    element.addEventListener('input', () => {
        if (!element.textContent) element.replaceChildren(); // browsers leave a stray <br>
        onInput(readField(element, rich));
    });
    element.addEventListener('blur', () => onBlur?.());
    element.addEventListener('beforeinput', (event) => {
        if (/^(format|insertFromDrop|insertLineBreak|insertParagraph)/.test(event.inputType)) event.preventDefault();
    });
    element.addEventListener('keydown', (event) => {
        if (event.isComposing) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            if (onEnter) onEnter(); else element.blur();
        } else if (event.key === 'Escape') {
            event.stopPropagation();
            element.blur();
        } else if (event.key === 'Backspace' && !element.textContent && onBackspaceEmpty) {
            event.preventDefault();
            onBackspaceEmpty();
        }
    });
    element.addEventListener('paste', (event) => {
        event.preventDefault();
        const text = event.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ');
        const selection = doc.getSelection();
        if (rich && /^https?:\/\/\S+$/.test(text.trim()) && selection.rangeCount) {
            const link = wrapInLink(doc, selection.getRangeAt(0), text.trim(), text.trim());
            selection.collapse(link.parentNode, [...link.parentNode.childNodes].indexOf(link) + 1);
            element.dispatchEvent(new Event('input'));
        } else doc.execCommand('insertText', false, text);
    });
}

function wrapInLink(doc, range, href, emptyLabel = '') {
    const link = doc.createElement('a');
    link.href = href;
    link.textContent = range.toString() || emptyLabel;
    range.deleteContents();
    range.insertNode(link);
    return link;
}

// One small bar near the caret: select words to link them, or click a link to change it.
export function addLinkBar(doc) {
    const bar = doc.createElement('div');
    bar.className = 'ed-link';
    bar.hidden = true;
    const linkButton = button('Add link');
    const input = doc.createElement('input');
    input.type = 'text';
    input.placeholder = 'https://';
    input.setAttribute('aria-label', 'Link address');
    const removeButton = button('Remove link');
    bar.append(linkButton, input, removeButton);
    doc.body.append(bar);

    let field = null;
    let link = null;
    let range = null;

    function button(text) {
        const element = doc.createElement('button');
        element.type = 'button';
        element.className = 'ed-button';
        element.textContent = text;
        element.addEventListener('mousedown', (event) => event.preventDefault()); // keep the selection
        return element;
    }

    function show(rect, editing) {
        linkButton.hidden = editing;
        input.hidden = !editing;
        removeButton.hidden = !editing || !link;
        bar.hidden = false;
        const view = doc.defaultView;
        const left = Math.min(rect.left, doc.documentElement.clientWidth - bar.offsetWidth - 8);
        bar.style.left = `${Math.max(8, left) + view.scrollX}px`;
        bar.style.top = `${rect.bottom + 8 + view.scrollY}px`;
    }

    function update() {
        if (doc.activeElement === input) return;
        const selection = doc.getSelection();
        const node = selection.rangeCount && selection.anchorNode;
        const element = node && (node.nodeType === 1 ? node : node.parentElement);
        field = element?.closest('[data-ed-rich]') || null;
        if (!field || !field.contains(selection.focusNode) || doc.activeElement !== field) {
            bar.hidden = true;
            return;
        }
        range = selection.getRangeAt(0).cloneRange();
        link = element.closest('a');
        if (link) {
            input.value = link.getAttribute('href');
            show(link.getBoundingClientRect(), true);
        } else if (!selection.isCollapsed) show(range.getBoundingClientRect(), false);
        else bar.hidden = true;
    }

    function changed() {
        field.normalize();
        field.dispatchEvent(new Event('input'));
        bar.hidden = true;
    }

    function commit() {
        const href = toUrl(input.value);
        if (!field || bar.hidden) return;
        if (!href) {
            bar.hidden = true;
            return;
        }
        if (link) link.href = href;
        else wrapInLink(doc, range, href);
        changed();
    }

    linkButton.addEventListener('click', () => {
        input.value = '';
        show(range.getBoundingClientRect(), true);
        input.focus();
    });
    removeButton.addEventListener('click', () => {
        link.replaceWith(...link.childNodes);
        changed();
    });
    input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); commit(); }
        if (event.key === 'Escape') { event.stopPropagation(); bar.hidden = true; }
    });
    input.addEventListener('blur', commit);
    doc.addEventListener('selectionchange', update);
}
