import { portfolio, projects } from './projects.js';
import { marked } from 'https://cdn.jsdelivr.net/npm/marked/lib/marked.esm.js';

const normalizedProjects = projects.map(normalizeProject);
const projectMap = new Map(normalizedProjects.map((project) => [project.id, project]));

function asArray(value) {
    if (Array.isArray(value)) {
        return value.filter(Boolean);
    }

    if (value === undefined || value === null || value === '') {
        return [];
    }

    return [value];
}

function slugify(value) {
    return String(value || 'project')
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatTextWithLinks(value) {
    return String(value).replace(
        /<a\s+([^>]*?)>(.*?)<\/a>/gi,
        (fullMatch, attributes, label) => {
            const hrefMatch = attributes.match(/href\s*=\s*(["'])(.*?)\1/i);
            if (!hrefMatch) {
                return escapeHtml(fullMatch);
            }

            return `<a href="${escapeHtml(hrefMatch[2])}" target="_blank" rel="noreferrer noopener">${escapeHtml(label)}</a>`;
        }
    ).split(/(<a\s[^>]*>.*?<\/a>)/gi).map((part) => {
        if (/^<a\s/i.test(part)) {
            return part;
        }
        return escapeHtml(part);
    }).join('');
}

function isVideoSource(src) {
    return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(String(src || ''));
}

function inferMediaType(src) {
    return isVideoSource(src) ? 'video' : 'image';
}

function normalizeLink(link) {
    if (!link) {
        return null;
    }

    if (typeof link === 'string') {
        return {
            label: 'Open link',
            href: link
        };
    }

    if (!link.href) {
        return null;
    }

    return {
        label: link.label || 'Open link',
        href: link.href
    };
}

function normalizeMedia(project) {
    const media = [];

    asArray(project.media).forEach((entry) => {
        if (!entry) {
            return;
        }

        if (typeof entry === 'string') {
            media.push({
                type: inferMediaType(entry),
                src: entry,
                alt: project.title,
                poster: project.poster || ''
            });
            return;
        }

        if (!entry.src) {
            return;
        }

        media.push({
            type: entry.type === 'video' ? 'video' : 'image',
            src: entry.src,
            alt: entry.alt || project.title,
            poster: entry.poster || project.image || asArray(project.images)[0] || ''
        });
    });

    asArray(project.image).forEach((src) => {
        media.push({
            type: inferMediaType(src),
            src,
            alt: project.title,
            poster: project.poster || asArray(project.images).find((image) => !isVideoSource(image)) || ''
        });
    });

    asArray(project.images).forEach((src) => {
        media.push({
            type: inferMediaType(src),
            src,
            alt: project.title,
            poster: project.poster || ''
        });
    });

    asArray(project.video).forEach((src) => {
        media.push({
            type: 'video',
            src,
            alt: project.title,
            poster: project.poster || project.image || asArray(project.images)[0] || ''
        });
    });

    asArray(project.videos).forEach((src) => {
        media.push({
            type: 'video',
            src,
            alt: project.title,
            poster: project.poster || project.image || asArray(project.images)[0] || ''
        });
    });

    const normalizedMedia = media.filter((entry) => Boolean(entry.src));

    if (normalizedMedia.length === 0) {
        return [{ type: 'placeholder', src: '', alt: project.title }];
    }

    return normalizedMedia;
}

function normalizeProject(project) {
    return {
        id: project.id || slugify(project.title),
        section: project.section || portfolio.sections[0]?.id || 'creations',
        title: project.title || 'Untitled project',
        role: project.role || '',
        year: project.year || project.date || '',
        description: project.description || 'Add short project description in js/projects.js.',
        details: asArray(project.details),
        facts: asArray(project.facts),
        tools: asArray(project.tools || project.tags),
        links: asArray(project.links).map(normalizeLink).filter(Boolean),
        detailsFile: project.detailsFile || '',
        media: normalizeMedia(project)
    };
}

function updateMetaByName(name, content) {
    const element = document.querySelector(`meta[name="${name}"]`);
    if (element && content) {
        element.setAttribute('content', content);
    }
}

function updateMetaByProperty(property, content) {
    const element = document.querySelector(`meta[property="${property}"]`);
    if (element && content) {
        element.setAttribute('content', content);
    }
}

function applySiteMeta() {
    if (portfolio.siteTitle) {
        document.title = portfolio.siteTitle;
        updateMetaByProperty('og:title', portfolio.siteTitle);
    }

    if (portfolio.metaDescription) {
        updateMetaByName('description', portfolio.metaDescription);
        updateMetaByProperty('og:description', portfolio.metaDescription);
    }

    const heroPoster = portfolio.hero?.poster;
    const heroImage = portfolio.hero?.image;

    if (heroPoster) {
        updateMetaByProperty('og:image', heroPoster);
    } else if (heroImage && !isVideoSource(heroImage)) {
        updateMetaByProperty('og:image', heroImage);
    }
}

function createHeroVideo(src, className, { hidden = false, label = '' } = {}) {
    const video = document.createElement('video');
    video.src = src;
    video.className = className;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = 'auto';
    video.hidden = hidden;

    if (label) {
        video.setAttribute('aria-label', label);
    } else {
        video.setAttribute('aria-hidden', 'true');
    }

    return video;
}

function setHeroBannerMedia(src, poster = '') {
    const bannerShell = document.querySelector('.hero-banner-shell');
    const bannerContainer = document.querySelector('.hero-banner');
    const bannerGlow = document.getElementById('hero-banner-glow');
    const banner = document.getElementById('hero-banner-image');
    const bannerBlur = document.getElementById('hero-banner-blur');
    const overlay = bannerContainer.querySelector('.hero-overlay');

    bannerContainer.querySelectorAll('.hero-banner-video').forEach((element) => element.remove());
    bannerGlow.innerHTML = '';
    bannerContainer.classList.remove('hero-banner--video');
    bannerShell?.classList.remove('hero-banner-shell--video');

    if (!src) {
        banner.hidden = false;
        bannerBlur.hidden = false;
        banner.removeAttribute('src');
        bannerBlur.removeAttribute('src');
        return;
    }

    if (isVideoSource(src)) {
        banner.hidden = true;
        bannerBlur.hidden = true;
        bannerContainer.classList.add('hero-banner--video');
        bannerShell?.classList.add('hero-banner-shell--video');

        const videoMain = createHeroVideo(src, 'hero-banner-media hero-banner-video', {
            label: 'Portfolio banner'
        });
        const videoGlow = createHeroVideo(src, 'hero-banner-glow-media hero-banner-video');

        if (poster) {
            videoMain.poster = poster;
            videoGlow.poster = poster;
        }

        bannerContainer.insertBefore(videoMain, overlay);
        bannerGlow.appendChild(videoGlow);

        videoMain.play().catch(() => {});
        videoGlow.play().catch(() => {});
        return;
    }

    banner.hidden = false;
    bannerBlur.hidden = false;
    banner.src = src;
    bannerBlur.src = src;
}

function renderHero() {
    const hero = portfolio.hero || {};

    document.getElementById('hero-eyebrow').textContent = hero.eyebrow || '';
    document.getElementById('hero-name').textContent = hero.name || '';
    document.getElementById('hero-subtitle').textContent = hero.subtitle || '';
    document.getElementById('hero-tagline').textContent = hero.tagline || '';

    setHeroBannerMedia(hero.image, hero.poster || '');

    const actions = document.getElementById('hero-actions');
    actions.innerHTML = '';

    if (hero.primaryAction?.href && hero.primaryAction?.label) {
        const action = document.createElement('a');
        action.href = hero.primaryAction.href;
        action.className = 'hero-button hero-button-primary';
        action.textContent = hero.primaryAction.label;
        actions.appendChild(action);
    }

    actions.hidden = actions.childElementCount === 0;
}

function renderGamejams() {
    const grid = document.getElementById('gamejams-grid');
    if (!grid) {
        return;
    }

    grid.innerHTML = '';

    asArray(portfolio.gamejams).forEach((jam) => {
        const item = document.createElement('article');
        item.className = 'gamejam-item';

        const icon = document.createElement('div');
        icon.className = 'gamejam-icon';
        icon.dataset.initial = (jam.name || 'G').trim().charAt(0);

        if (jam.image) {
            const image = document.createElement('img');
            image.src = jam.image;
            image.alt = jam.name || 'Gamejam';
            icon.appendChild(image);
        }

        const name = document.createElement('p');
        name.className = 'gamejam-name';
        name.textContent = jam.name || 'Gamejam';

        item.appendChild(icon);
        item.appendChild(name);
        grid.appendChild(item);
    });
}

function renderAbout() {
    const about = portfolio.about || {};
    const sideLabel = about.sideLabel || about.title || 'about me';
    const repeatedLabel = Array.from({ length: 8 }, () => sideLabel).join('   ');

    document.getElementById('about-title').textContent = about.title || 'About';
    document.querySelectorAll('.about-side-text').forEach((element) => {
        element.textContent = repeatedLabel;
    });

    const image = document.getElementById('about-image');
    if (about.image) {
        image.src = about.image;
    }

    const paragraphs = document.getElementById('about-paragraphs');
    paragraphs.innerHTML = '';

    asArray(about.paragraphs).forEach((text) => {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        paragraphs.appendChild(paragraph);
    });
}

function renderSectionHeaders() {
    (portfolio.sections || []).forEach((section) => {
        const label = document.querySelector(`[data-section-label="${section.id}"]`);
        const title = document.querySelector(`[data-section-title="${section.id}"]`);
        const description = document.querySelector(`[data-section-description="${section.id}"]`);

        if (label) {
            label.textContent = section.kicker || section.navLabel || section.id;
        }

        if (title) {
            title.textContent = section.title || section.id;
        }

        if (description) {
            description.textContent = section.description || '';
        }
    });
}

function createSocialLink(social, className) {
    if (!social?.href) {
        return null;
    }

    const link = document.createElement('a');
    link.href = social.href;
    link.target = '_blank';
    link.rel = 'noreferrer noopener';
    link.className = className;

    if (social.icon) {
        const icon = document.createElement('img');
        icon.src = social.icon;
        icon.alt = social.label || 'social icon';
        icon.className = 'social-icon';
        link.appendChild(icon);
    }

    const label = document.createElement('span');
    label.textContent = social.label || 'Link';
    link.appendChild(label);

    return link;
}

function createMediaSlide(media, title) {
    if (media.type === 'video') {
        const posterAttribute = media.poster ? ` poster="${escapeHtml(media.poster)}"` : '';
        return `
            <figure class="carousel-slide" data-media-type="video">
                <video src="${escapeHtml(media.src)}"${posterAttribute} muted loop playsinline preload="metadata" aria-label="${escapeHtml(title)}"></video>
            </figure>
        `;
    }

    if (media.type === 'placeholder') {
        return `
            <figure class="carousel-slide" data-media-type="placeholder">
                <div class="media-fallback">
                    <span>Visual coming soon</span>
                </div>
            </figure>
        `;
    }

    return `
        <figure class="carousel-slide" data-media-type="image" data-lightbox-src="${escapeHtml(media.src)}" data-lightbox-alt="${escapeHtml(media.alt || title)}">
            <img src="${escapeHtml(media.src)}" alt="${escapeHtml(media.alt || title)}" loading="lazy" draggable="false" />
        </figure>
    `;
}

function createProjectLine(project) {
    const article = document.createElement('article');
    article.className = 'project-line reveal';
    article.dataset.projectId = project.id;

    const factsMarkup = project.facts.length
        ? `<ul class="fact-list">${project.facts.map((fact) => `<li>${formatTextWithLinks(fact)}</li>`).join('')}</ul>`
        : '';

    article.innerHTML = `
        <div class="project-media-shell">
            <div class="project-carousel" data-carousel>
                <div class="carousel-stage">
                    <div class="carousel-viewport">
                        ${project.media.map((media) => createMediaSlide(media, project.title)).join('')}
                    </div>
                    <div class="carousel-glow" aria-hidden="true"></div>
                </div>
                <div class="carousel-footer">
                    <button class="carousel-nav carousel-nav-prev" type="button" aria-label="Previous image">‹</button>
                    <div class="carousel-dots"></div>
                    <button class="carousel-nav carousel-nav-next" type="button" aria-label="Next image">›</button>
                </div>
            </div>
        </div>

        <div class="project-copy">
            <p class="project-meta">${escapeHtml([project.role, project.year].filter(Boolean).join(' • '))}</p>
            <h3 class="project-title">${escapeHtml(project.title)}</h3>
            <p class="project-description">${formatTextWithLinks(project.description)}</p>
            ${factsMarkup}
        </div>
    `;

    initializeCarousel(article.querySelector('[data-carousel]'));
    return article;
}

function getCarouselOffset(slideIndex, activeIndex, total) {
    if (total <= 1) {
        return 0;
    }

    let diff = slideIndex - activeIndex;

    if (diff > total / 2) {
        diff -= total;
    } else if (diff < -total / 2) {
        diff += total;
    }

    return diff;
}

function initializeCarousel(root) {
    if (!root) {
        return;
    }

    const viewport = root.querySelector('.carousel-viewport');
    const slides = Array.from(viewport.querySelectorAll('.carousel-slide'));
    const dotsContainer = root.querySelector('.carousel-dots');
    const prevButton = root.querySelector('.carousel-nav-prev');
    const nextButton = root.querySelector('.carousel-nav-next');
    const AUTO_MS = 18000;
    let activeIndex = 0;
    let timerId = null;
    let isVisible = true;

    const showSlide = (index) => {
        activeIndex = ((index % slides.length) + slides.length) % slides.length;

        slides.forEach((slide, slideIndex) => {
            const offset = getCarouselOffset(slideIndex, activeIndex, slides.length);
            const clamped = Math.max(-2, Math.min(2, offset));
            const isHidden = Math.abs(offset) > 2;

            slide.dataset.pos = String(clamped);
            slide.classList.toggle('is-active', offset === 0);
            slide.classList.toggle('is-hidden', isHidden);
            slide.style.zIndex = String(10 - Math.abs(offset));
            slide.setAttribute('aria-hidden', offset === 0 ? 'false' : 'true');
        });

        if (dotsContainer) {
            Array.from(dotsContainer.children).forEach((dot, dotIndex) => {
                dot.classList.toggle('active', dotIndex === activeIndex);
            });
        }

        syncCarouselVideo(viewport, activeIndex);
    };

    const stopAutoplay = () => {
        if (timerId) {
            clearInterval(timerId);
            timerId = null;
        }
    };

    const startAutoplay = () => {
        stopAutoplay();

        if (slides.length <= 1 || !isVisible || !document.getElementById('media-lightbox')?.classList.contains('hidden')) {
            return;
        }

        timerId = setInterval(() => {
            showSlide(activeIndex + 1);
        }, AUTO_MS);
    };

    if (slides.length > 1 && dotsContainer) {
        slides.forEach((_, index) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'carousel-dot';
            dot.setAttribute('aria-label', `Go to slide ${index + 1}`);
            dot.addEventListener('click', () => {
                showSlide(index);
                startAutoplay();
            });
            dotsContainer.appendChild(dot);
        });
    } else if (dotsContainer) {
        dotsContainer.innerHTML = '';
    }

    if (slides.length <= 1) {
        if (prevButton) {
            prevButton.hidden = true;
        }
        if (nextButton) {
            nextButton.hidden = true;
        }
    } else {
        prevButton?.addEventListener('click', () => {
            showSlide(activeIndex - 1);
            startAutoplay();
        });
        nextButton?.addEventListener('click', () => {
            showSlide(activeIndex + 1);
            startAutoplay();
        });
    }

    slides.forEach((slide, index) => {
        slide.addEventListener('click', () => {
            const offset = getCarouselOffset(index, activeIndex, slides.length);

            if (offset !== 0) {
                showSlide(index);
                startAutoplay();
                return;
            }

            if (slide.dataset.lightboxSrc) {
                openMediaLightbox(slide.dataset.lightboxSrc, slide.dataset.lightboxAlt || '');
            }
        });
    });

    root.addEventListener('mouseenter', stopAutoplay);
    root.addEventListener('mouseleave', startAutoplay);

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(
            ([entry]) => {
                isVisible = entry.isIntersecting;
                if (isVisible) {
                    startAutoplay();
                } else {
                    stopAutoplay();
                }
            },
            { threshold: 0.35 }
        );
        observer.observe(root);
    }

    root.classList.toggle('is-single', slides.length <= 1);
    showSlide(0);
    startAutoplay();

    root._restartCarousel = startAutoplay;
    root._pauseCarousel = stopAutoplay;
}

function syncCarouselVideo(viewport, activeIndex) {
    const slides = Array.from(viewport.querySelectorAll('.carousel-slide'));
    slides.forEach((slide, index) => {
        const video = slide.querySelector('video');
        if (!video) {
            return;
        }

        if (index === activeIndex) {
            video.play().catch(() => {});
        } else {
            video.pause();
            video.currentTime = 0;
        }
    });
}

function pauseAllCarousels() {
    document.querySelectorAll('[data-carousel]').forEach((carousel) => {
        carousel._pauseCarousel?.();
    });
}

function resumeAllCarousels() {
    document.querySelectorAll('[data-carousel]').forEach((carousel) => {
        carousel._restartCarousel?.();
    });
}

function openMediaLightbox(src, alt = '') {
    const lightbox = document.getElementById('media-lightbox');
    const image = document.getElementById('media-lightbox-image');

    if (!lightbox || !image || !src) {
        return;
    }

    image.src = src;
    image.alt = alt;
    image.classList.remove('is-zoomed');
    lightbox.classList.remove('hidden');
    requestAnimationFrame(() => {
        lightbox.classList.add('is-open');
    });
    lightbox.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('no-scroll');
    pauseAllCarousels();
}

function closeMediaLightbox() {
    const lightbox = document.getElementById('media-lightbox');
    const image = document.getElementById('media-lightbox-image');

    if (!lightbox || lightbox.classList.contains('hidden')) {
        return;
    }

    lightbox.classList.remove('is-open');
    lightbox.classList.add('hidden');
    lightbox.setAttribute('aria-hidden', 'true');
    image.classList.remove('is-zoomed');
    image.removeAttribute('src');
    document.documentElement.classList.remove('no-scroll');
    resumeAllCarousels();
}

function initMediaLightbox() {
    const lightbox = document.getElementById('media-lightbox');
    const image = document.getElementById('media-lightbox-image');
    const backdrop = lightbox?.querySelector('.media-lightbox-backdrop');

    if (!lightbox || !image || !backdrop) {
        return;
    }

    backdrop.addEventListener('click', closeMediaLightbox);

    image.addEventListener('click', (event) => {
        event.stopPropagation();
        image.classList.toggle('is-zoomed');
    });

    lightbox.addEventListener('click', (event) => {
        if (event.target === lightbox) {
            closeMediaLightbox();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !lightbox.classList.contains('hidden')) {
            closeMediaLightbox();
        }
    });
}

function renderEmptyState(container) {
    const state = document.createElement('div');
    state.className = 'empty-state';
    state.innerHTML = `
        <p>No project here yet.</p>
    `;
    container.appendChild(state);
}

function renderSections() {
    renderSectionHeaders();

    (portfolio.sections || []).forEach((section) => {
        const container = document.getElementById(`${section.id}-container`);
        if (!container) {
            return;
        }

        container.innerHTML = '';
        const sectionProjects = normalizedProjects.filter((project) => project.section === section.id);

        if (sectionProjects.length === 0) {
            renderEmptyState(container);
            return;
        }

        sectionProjects.forEach((project) => {
            container.appendChild(createProjectLine(project));
        });
    });
}

function renderFooter() {
    const footerSocials = document.getElementById('footer-socials');
    footerSocials.innerHTML = '';

    (portfolio.socials || []).forEach((social) => {
        const link = createSocialLink(social, 'footer-social-link');
        if (link) {
            footerSocials.appendChild(link);
        }
    });

    const footerNote = document.getElementById('footer-note');
    footerNote.textContent = portfolio.footerNote || '';
    footerNote.hidden = !portfolio.footerNote;
}

function renderPopupMedia(project) {
    return project.media.map((media) => {
        if (media.type === 'video') {
            const posterAttribute = media.poster ? ` poster="${escapeHtml(media.poster)}"` : '';
            return `
                <figure class="popup-media-card">
                    <video src="${escapeHtml(media.src)}"${posterAttribute} controls preload="metadata"></video>
                </figure>
            `;
        }

        if (media.type === 'placeholder') {
            return `
                <figure class="popup-media-card popup-media-placeholder">
                    <div class="media-fallback">
                        <span>No media yet</span>
                    </div>
                </figure>
            `;
        }

        return `
            <figure class="popup-media-card">
                <img src="${escapeHtml(media.src)}" alt="${escapeHtml(media.alt || project.title)}" loading="lazy" />
            </figure>
        `;
    }).join('');
}

function renderPopupBase(project) {
    const detailsMarkup = project.details.length
        ? project.details.map((detail) => `<p>${formatTextWithLinks(detail)}</p>`).join('')
        : '';

    const factsMarkup = project.facts.length
        ? `<ul class="fact-list popup-facts">${project.facts.map((fact) => `<li>${formatTextWithLinks(fact)}</li>`).join('')}</ul>`
        : '';

    return `
        <div class="popup-layout">
            <div class="popup-gallery">
                ${renderPopupMedia(project)}
            </div>
            <div class="popup-copy-block">
                <p class="project-meta">${escapeHtml([project.role, project.year].filter(Boolean).join(' • '))}</p>
                <h4>${escapeHtml(project.title)}</h4>
                <p class="popup-description">${formatTextWithLinks(project.description)}</p>
                <div class="popup-detail-text">
                    ${detailsMarkup}
                </div>
                ${factsMarkup}
                <div class="markdown-content" data-markdown-slot></div>
            </div>
        </div>
    `;
}

function openPopup(projectId) {
    const project = projectMap.get(projectId);
    if (!project) {
        return;
    }

    const popup = document.getElementById('popup');
    const content = document.getElementById('popup-content');
    document.getElementById('popup-title').textContent = project.title;
    content.innerHTML = renderPopupBase(project);

    popup.classList.remove('hidden');
    document.documentElement.classList.add('no-scroll');

    if (project.detailsFile) {
        fetch(project.detailsFile)
            .then((response) => {
                if (!response.ok) {
                    throw new Error('Missing markdown file');
                }
                return response.text();
            })
            .then((markdown) => {
                marked.setOptions({ breaks: true, gfm: true });
                const target = content.querySelector('[data-markdown-slot]');
                if (!target) {
                    return;
                }
                target.innerHTML = marked.parse(markdown);
                processMarkdownElements(target);
            })
            .catch(() => {});
    }
}

function closePopup() {
    const popup = document.getElementById('popup');
    popup.classList.add('hidden');
    document.documentElement.classList.remove('no-scroll');

    document.querySelectorAll('.popup-content video').forEach((video) => {
        video.pause();
    });
}

function processMarkdownElements(container) {
    container.querySelectorAll('img').forEach((img) => {
        img.loading = 'lazy';
    });

    container.querySelectorAll('video').forEach((video) => {
        video.controls = true;
        video.preload = 'metadata';
    });

    container.querySelectorAll('a').forEach((link) => {
        if (!link.href.startsWith(window.location.origin)) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
    });
}

function initScrollTracking() {
    const navLinks = Array.from(document.querySelectorAll('.nav-link'));
    const sections = Array.from(document.querySelectorAll('[data-scroll-section]'));

    const updateActiveLink = () => {
        const center = window.innerHeight * 0.35;
        let activeId = 'home';

        sections.forEach((section) => {
            const rect = section.getBoundingClientRect();
            if (rect.top <= center && rect.bottom >= center) {
                activeId = section.id;
            }
        });

        navLinks.forEach((link) => {
            link.classList.toggle('active', link.dataset.target === activeId);
        });
    };

    window.addEventListener('scroll', updateActiveLink, { passive: true });
    updateActiveLink();
}

function initRevealAnimations() {
    const elements = document.querySelectorAll('.reveal');
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.18 });

    elements.forEach((element) => observer.observe(element));
}

function checkHashProject() {
    const hash = window.location.hash;
    if (!hash.startsWith('#project-')) {
        return;
    }

    const projectId = hash.replace('#project-', '');
    if (projectMap.has(projectId)) {
        openPopup(projectId);
    }
}

function initPopupControls() {
    const popup = document.getElementById('popup');
    const closeButton = document.getElementById('popup-close');

    closeButton.addEventListener('click', closePopup);

    popup.addEventListener('click', (event) => {
        const container = popup.querySelector('[data-popup-container]');
        if (!container.contains(event.target)) {
            closePopup();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (!popup.classList.contains('hidden') && event.key === 'Escape') {
            closePopup();
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    applySiteMeta();
    renderHero();
    renderGamejams();
    renderAbout();
    renderSections();
    initScrollTracking();
    initRevealAnimations();
    initPopupControls();
    initMediaLightbox();
    checkHashProject();
});

window.closePopup = closePopup;
