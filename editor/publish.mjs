// What changed since the last publish, and sending it to GitHub.
// Only the content, the graphics and their light copies are ever committed from here.
import { execFile } from 'node:child_process';
import { parseContent } from './content.mjs';
import { isWebCopy } from './web-media.mjs';

const PATHS = ['js/projects.js', 'js/media.js', 'img'];
const PUBLISH_BRANCHES = ['main', 'master'];

export function createPublisher(root) {
    const git = (...args) => new Promise((resolve, reject) => {
        execFile('git', args, { cwd: root, timeout: 180000, maxBuffer: 1 << 26 }, (error, stdout, stderr) => {
            if (!error) return resolve(stdout.trim());
            error.details = (stderr || stdout || error.message).trim();
            reject(error);
        });
    });
    const tryGit = (...args) => git(...args).catch(() => '');

    async function changes() {
        const branch = await tryGit('rev-parse', '--abbrev-ref', 'HEAD');
        if (!branch) return { available: false, items: [], commits: [] };

        const upstream = await tryGit('rev-parse', '--abbrev-ref', '@{upstream}');
        const base = (upstream && await tryGit('merge-base', 'HEAD', upstream)) || 'HEAD';

        const [diff, untracked, commits, before, remote] = await Promise.all([
            tryGit('-c', 'core.quotepath=off', 'diff', '--no-renames', '--name-status', base, '--', ...PATHS),
            tryGit('-c', 'core.quotepath=off', 'ls-files', '--others', '--exclude-standard', '--', ...PATHS),
            tryGit('log', '--format=%s', `${base}..HEAD`),
            tryGit('show', `${base}:js/projects.js`),
            tryGit('remote', 'get-url', 'origin')
        ]);

        const files = diff.split('\n').filter(Boolean).map((line) => line.split('\t'));
        untracked.split('\n').filter(Boolean).forEach((file) => files.push(['A', file]));

        return {
            available: Boolean(remote),
            branch,
            publishes: PUBLISH_BRANCHES.includes(branch),
            files,
            commits: commits.split('\n').filter(Boolean),
            before,
            siteUrl: pagesUrl(remote)
        };
    }

    async function summary(currentSource) {
        const state = await changes();
        if (!state.available) return state;
        const { before, files, ...rest } = state;
        const contentChanged = files.some(([, file]) => file === 'js/projects.js');
        const items = contentChanged ? await describeContent(before, currentSource) : [];
        items.push(...describeGraphics(files.filter(([, file]) => file.startsWith('img/') && !isWebCopy(file))));
        if (!items.length && files.length) items.push('Lighter graphics for slow connections');
        return { ...rest, items };
    }

    async function publish(currentSource) {
        const state = await summary(currentSource);
        if (!state.available) throw friendly('This folder is not connected to GitHub.');
        if (!state.publishes) {
            throw friendly(`This copy is on the branch "${state.branch}". The site is published from main.`);
        }

        try {
            await git('add', '-A', '--', ...PATHS);
            const staged = await git('diff', '--cached', '--name-only', '--', ...PATHS);
            if (staged) {
                await git('commit', '-m', 'Update portfolio', '-m', state.items.join('\n') || 'Content', '--', ...PATHS);
            }
        } catch (error) {
            const who = /user\.(name|email)|tell me who you are/i.test(error.details);
            throw friendly(who
                ? 'Git does not know your name yet. Set user.name and user.email once, then publish again.'
                : 'Your changes could not be committed.', error);
        }

        if (await tryGit('rev-parse', '--abbrev-ref', '@{upstream}')) {
            try {
                await git('pull', '--rebase', '--autostash');
            } catch (error) {
                const conflict = await tryGit('diff', '--name-only', '--diff-filter=U');
                await tryGit('rebase', '--abort');
                throw friendly(conflict
                    ? 'Someone else changed the same thing on GitHub. Nothing was published, and your version is still saved here.'
                    : 'GitHub could not be reached. Nothing was published, and your changes are still saved here.', error);
            }
        }

        try {
            await git('push', '-u', 'origin', 'HEAD');
        } catch (error) {
            throw friendly('GitHub refused the upload. Check that this computer is signed in to GitHub, then publish again.', error);
        }
        return { siteUrl: state.siteUrl };
    }

    return { summary, publish };
}

function friendly(message, cause) {
    const error = new Error(message);
    error.details = cause?.details || '';
    return error;
}

function pagesUrl(remote) {
    const match = remote.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?\/?$/i);
    if (!match) return '';
    const [, owner, repo] = match;
    const host = `${owner.toLowerCase()}.github.io`;
    return repo.toLowerCase() === host ? `https://${host}/` : `https://${host}/${repo}/`;
}

function describeGraphics(files) {
    const count = (letter) => files.filter(([status]) => status[0] === letter).length;
    const line = (n, verb) => (n ? [`${n} graphic${n > 1 ? 's' : ''} ${verb}`] : []);
    return [...line(count('A'), 'added'), ...line(count('M'), 'replaced'), ...line(count('D'), 'deleted')];
}

const HOME_PARTS = { hero: 'Banner', about: 'About me', gamejams: 'Gamejams', sections: 'Section titles' };

async function describeContent(beforeSource, afterSource) {
    let before;
    try {
        before = await parseContent(beforeSource);
    } catch {
        return ['Site content'];
    }
    const after = await parseContent(afterSource);
    // blank entries never show on the site, so they do not count as an edit
    const print = (value) => JSON.stringify(value, (_, item) => (Array.isArray(item) ? item.filter((x) => x !== '') : item));
    const items = new Set();

    for (const key of new Set([...Object.keys(before.portfolio), ...Object.keys(after.portfolio)])) {
        if (print(before.portfolio[key]) !== print(after.portfolio[key])) items.add(HOME_PARTS[key] || 'Site info');
    }

    const same = new Set(before.projects.map(print).filter((p) => after.projects.map(print).includes(p)));
    const oldLeft = before.projects.filter((p) => !same.has(print(p)));
    const newLeft = after.projects.filter((p) => !same.has(print(p)));
    const added = [];
    for (const project of newLeft) {
        let match = oldLeft.findIndex((old) => old.title === project.title);
        if (match < 0) match = oldLeft.findIndex((old) => old.id === project.id);
        if (match < 0) added.push(project);
        else {
            oldLeft.splice(match, 1);
            items.add(`${project.title || 'Untitled project'} edited`);
        }
    }
    added.forEach((project) => items.add(`${project.title || 'Untitled project'} added`));
    oldLeft.forEach((project) => items.add(`${project.title || 'Untitled project'} removed`));

    const order = (list) => list.map(print).filter((p) => same.has(p)).join();
    if (order(before.projects) !== order(after.projects)) items.add('Project order');
    return [...items];
}
