// Makes the light copy and the blurred stand-in of a graphic, in the browser.
import { request } from './store.js';
import { isVideo } from './media.js';

const MAX_WIDTH = 1920;
const QUALITY = 0.9;
const BLUR_WIDTH = 24;
const WORTH_IT = 0.8; // keep the original when the copy is not clearly lighter

function once(target, good) {
    return new Promise((resolve, reject) => {
        target.addEventListener(good, resolve, { once: true });
        target.addEventListener('error', () => reject(new Error('This graphic could not be read.')), { once: true });
        setTimeout(() => reject(new Error('This graphic took too long to read.')), 20000);
    });
}

function draw(source, width, height, maxWidth) {
    const scale = Math.min(1, maxWidth / width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: maxWidth === BLUR_WIDTH });
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
}

function pixels(canvas) {
    return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
}

// WebP where the browser can write it. Safari cannot: JPEG then, unless that would lose transparency.
async function encode(canvas, quality, opaque) {
    const toBlob = (type) => new Promise((resolve) => { canvas.toBlob(resolve, type, quality); });
    const webp = await toBlob('image/webp');
    if (webp?.type === 'image/webp') return webp;
    return opaque ? toBlob('image/jpeg') : null;
}

const toDataUrl = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
});

// The first frame, so the video takes over without a jump. A black opening gives way to a later frame.
async function videoFrame(url) {
    const video = document.createElement('video');
    Object.assign(video, { muted: true, preload: 'auto', src: url });
    await once(video, 'loadeddata');
    const data = pixels(draw(video, video.videoWidth, video.videoHeight, BLUR_WIDTH));
    const brightness = data.reduce((sum, value, index) => sum + (index % 4 < 3 ? value : 0), 0) / (data.length * 0.75);
    if (brightness < 12 && video.duration > 1) {
        const seeked = once(video, 'seeked');
        video.currentTime = Math.min(2, video.duration / 2);
        await seeked;
    }
    return { source: video, width: video.videoWidth, height: video.videoHeight };
}

async function isAnimated(blob, path) {
    if (/\.gif$/i.test(path)) return true;
    if (!/\.png$/i.test(path)) return false;
    return (await blob.slice(0, 4096).text()).includes('acTL');
}

async function makeCopy(path) {
    const url = `/site/${path}`;
    let source, width, height, original = Infinity, keepOriginal = false;
    if (isVideo(path)) ({ source, width, height } = await videoFrame(url));
    else {
        const blob = await (await fetch(url)).blob();
        source = await createImageBitmap(blob);
        ({ width, height } = source);
        original = blob.size;
        keepOriginal = !/\.(png|jpe?g)$/i.test(path) || await isAnimated(blob, path);
    }

    const small = draw(source, width, height, BLUR_WIDTH);
    const data = pixels(small);
    const opaque = !data.some((value, index) => index % 4 === 3 && value < 255);
    // a stand-in behind a see-through graphic would show around its edges
    const blurBlob = opaque && await encode(small, 0.6, true);
    const blur = blurBlob ? await toDataUrl(blurBlob) : '';

    const copy = keepOriginal ? null : await encode(draw(source, width, height, MAX_WIDTH), QUALITY, opaque);
    if (isVideo(path)) source.removeAttribute('src');
    if (!copy || copy.size > original * WORTH_IT) return { blur };
    return { blur, type: copy.type, data: (await toDataUrl(copy)).split(',')[1] };
}

// A graphic that cannot be converted still works: the site shows the original.
export async function prepare(path) {
    const copy = await makeCopy(path).catch((error) => {
        console.warn(path, error.message);
        return {};
    });
    await request(`/api/web-media?path=${encodeURIComponent(path)}`, { method: 'POST', body: JSON.stringify(copy) });
}

export async function prepareMissing(onProgress) {
    const paths = await request('/api/web-media');
    for (const [index, path] of paths.entries()) {
        onProgress(`Preparing graphics, ${index + 1} of ${paths.length}`);
        await prepare(path);
    }
    return paths.length;
}
