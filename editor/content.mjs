// Reads js/projects.js as data and writes it back in the same hand-editable style.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

export function versionOf(source) {
    return createHash('sha1').update(source).digest('hex');
}

export async function parseContent(source) {
    const url = 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
    const { portfolio, projects } = await import(url);
    if (!portfolio || !Array.isArray(projects)) {
        throw new Error('js/projects.js must export "portfolio" and "projects".');
    }
    // JSON round trip: plain data only, no module bindings
    return JSON.parse(JSON.stringify({ portfolio, projects }));
}

export async function writeContent({ portfolio, projects }, previousSource) {
    const start = previousSource.indexOf('export const portfolio');
    const header = start > 0 ? previousSource.slice(0, start) : '';
    const source = `${header}export const portfolio = ${format(portfolio)};\n\nexport const projects = ${format(projects)};\n`;

    const readBack = await parseContent(source);
    if (!isDeepStrictEqual(readBack, { portfolio, projects })) {
        throw new Error('The content could not be written safely, so the file was left alone.');
    }
    return source;
}

function format(value, indent = '') {
    if (typeof value === 'string') return quote(value);
    if (value === null || typeof value !== 'object') return String(value);

    const inner = indent + '    ';
    if (Array.isArray(value)) {
        if (value.length === 0) return '[]';
        const items = value.map((item) => format(item, inner));
        const oneLine = `[${items.join(', ')}]`;
        const simple = value.every((item) => item === null || typeof item !== 'object');
        if (simple && oneLine.length <= 100) return oneLine;
        return `[\n${items.map((item) => inner + item).join(',\n')}\n${indent}]`;
    }

    const entries = Object.entries(value);
    if (entries.length === 0) return '{}';
    const lines = entries.map(([key, item]) => {
        const name = /^[A-Za-z_$][\w$]*$/.test(key) ? key : quote(key);
        return `${inner}${name}: ${format(item, inner)}`;
    });
    return `{\n${lines.join(',\n')}\n${indent}}`;
}

function quote(text) {
    const mark = text.includes("'") && !text.includes('"') ? '"' : "'";
    const body = text
        .replace(/\\/g, '\\\\')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029')
        .replaceAll(mark, '\\' + mark);
    return mark + body + mark;
}
