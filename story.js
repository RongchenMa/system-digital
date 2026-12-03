(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const print = byId('print');
  const reader = byId('stories');
  const about = byId('about');
  const masthead = document.querySelector('.topbar');
  const aboutLink = byId('aboutButton');
  const backLink = byId('backFromAbout');
  const settingsButton = byId('settingsButton');
  const help = byId('help');
  const helpButton = byId('helpButton');
  const closeHelpButton = byId('closeHelp');
  const runway = byId('runway');
  const blinds = byId('blinds');
  const printHud = print.querySelectorAll('.hud');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const easing = 'cubic-bezier(.22, 1, .36, 1)';
  const publication = './assets/angle-of-privacy.pdf';
  const storyPath = (index, read = false) => `#story-${index + 1}${read ? '/read' : ''}`;
  const coverArtwork = '<div class="cover-photo" aria-hidden="true"></div><div class="cover-screen" aria-hidden="true"></div>';

  function neighbor(index, step) {
    const target = stories[index + step];
    const direction = step < 0 ? 'previous' : 'next';
    const title = target ? target.title : 'Interactive print';
    const label = target ? (step < 0 ? 'Previous' : 'Next') : 'Print';
    const path = target ? storyPath(index + step) : '#print';
    const arrow = `<span class="direction" aria-hidden="true">${step < 0 ? '←' : '→'}</span>`;
    const words = `<span class="pager-text"><span class="pager-kicker">${label}</span><span class="pager-title">${title}</span></span>`;
    if (!target && step > 0) return '<span></span>';
    return `<a class="pager-link ${direction}" href="${path}" aria-label="${label} · ${title}">${step < 0 ? arrow + words : words + arrow}</a>`;
  }

  function makeIndex(index) {
    return `<div class="index-control" inert>
      <button type="button" class="index-toggle" aria-expanded="false" aria-controls="chapter-index-${index + 1}">
        <span>Contents</span>
        <span aria-hidden="true">＋</span>
      </button>
      <div class="index-panel" id="chapter-index-${index + 1}" inert>
        <ol>${stories.map((entry, next) => `<li><a href="${storyPath(next, true)}"${next === index ? ' aria-current="location"' : ''}>
          <span>${entry.label}</span><span>${entry.title}</span><span aria-hidden="true">↗</span>
        </a></li>`).join('')}</ol>
      </div>
    </div>`;
  }

  reader.innerHTML = '<div class="return-track" aria-hidden="true" hidden></div>' + stories.map((story, index) => {
    const id = `story-${index + 1}`;
    return `<article class="story" id="${id}" aria-labelledby="${id}-title" hidden
      style="--photo: url('./assets/stories/${story.img}.jpg'); --photo-position: ${story.position}; --strip: url('./assets/strips/${story.img}.jpg')">
      <section class="story-cover" aria-labelledby="${id}-title">
        ${coverArtwork}
        <header class="cover-content">
          <p class="cover-label">${story.label}</p>
          <h1 class="cover-title" id="${id}-title" tabindex="-1">${story.title}</h1>
        </header>
      </section>
      <nav class="chapter-nav" aria-label="Chapter navigation">
        ${neighbor(index, -1)}
        <div class="chapter-nav-center">
          <a class="read-link" href="${storyPath(index, true)}">Read chapter <span class="direction" aria-hidden="true">↓</span></a>
          ${makeIndex(index)}
        </div>
        ${neighbor(index, 1)}
      </nav>
      <section class="reading" aria-labelledby="${id}-reading">
        <div class="p-strip" aria-hidden="true"><div class="p-strip-art"></div></div>
        <div class="p-inner">
          <header class="p-head">
            <p class="p-label">${story.label}</p>
            <h2 id="${id}-reading" tabindex="-1">${story.title}</h2>
            <p class="p-quote">“${story.quote}”</p>
            <p class="p-folio edition-label">From the book · pp. ${story.pages}</p>
          </header>
          <div class="p-body">${story.body.map(paragraph => `<p>${paragraph}</p>`).join('')}</div>
          <aside class="p-note" aria-label="Margin note">${story.note}</aside>
        </div>
        ${index === stories.length - 1 ? `<div class="reading-footer">
          <a class="rule-link" href="${publication}" target="_blank" rel="noopener">Read the full publication <span aria-hidden="true">↗</span></a>
          <a class="rule-link" href="#print">Return to the print <span aria-hidden="true">↑</span></a>
        </div>` : ''}
      </section>
    </article>`;
  }).join('');

  const chapters = [...reader.querySelectorAll('.story')].map(article => ({
    article,
    cover: article.querySelector('.story-cover'),
    title: article.querySelector('.cover-title'),
    reading: article.querySelector('.reading'),
    readingTitle: article.querySelector('.p-head h2'),
    strip: article.querySelector('.p-strip-art'),
    nav: article.querySelector('.chapter-nav'),
    readLink: article.querySelector('.read-link'),
    indexControl: article.querySelector('.index-control'),
    toggle: article.querySelector('.index-toggle'),
    index: article.querySelector('.index-panel'),
  }));
  const returnTrack = reader.querySelector('.return-track');

  function parseRoute(hash) {
    if (hash === '#about') return { view: 'about' };
    const match = hash.match(/^#story-([1-5])(\/read)?$/);
    if (match) return { view: 'story', chapter: Number(match[1]) - 1, read: Boolean(match[2]) };
    return { view: 'print' };
  }

  let route = parseRoute('');
  let activeHash = '';
  let requestedHash;
  let requestedEntry;
  let transition;
  let navigationId = 0;
  let scrollFrame = 0;
  let returnFromAbout = '#print';
  let returnPosition = 0;
  let openIndex;
  const positions = new Map();
  let entryId = 0;
  let activeEntry = 0;
  history.scrollRestoration = 'manual';
  history.replaceState({ ...history.state, editionEntry: activeEntry }, '');

  function rememberPosition() {
    const top = route.view === 'story' && route.chapter === 0 ? returnTrack.offsetHeight : 0;
    positions.set(activeEntry, Math.max(top, scrollY));
  }

  const closeAt = .9;
  const stagger = .55;
  const viewportHeight = () => document.documentElement.clientHeight || innerHeight;
  const clamp = value => Math.min(1, Math.max(0, value));
  const ease = value => value < .5 ? 2 * value ** 2 : 1 - (-2 * value + 2) ** 2 / 2;

  let slats = [];
  let introProgress = 0;
  let introFrame = 0;
  let returnProgress = closeAt;
  let returnFrame = 0;

  function sizeIntro() {
    const count = innerWidth < 700 ? 10 : 16;
    runway.style.height = `${(closeAt + 1) * viewportHeight() + 2}px`;
    if (slats.length === count) return;
    blinds.style.setProperty('--h', `${100 / count}svh`);
    blinds.innerHTML = Array.from({ length: count }, (_, index) =>
      `<div class="slat" style="--i:${index}"><div class="face">${coverArtwork}</div></div>`).join('');
    slats = [...blinds.children];
  }

  function slatAngle(progress, index) {
    const phase = progress / closeAt * (1 + stagger) - stagger * index / (slats.length - 1);
    return 90 * (1 - ease(clamp(phase)));
  }

  function previewCover(opacity) {
    const show = opacity > 0;
    if (reader.hasAttribute('data-preview') !== show) {
      const first = chapters[0];
      reader.toggleAttribute('data-preview', show);
      reader.hidden = !show;
      reader.inert = show;
      first.article.hidden = !show;
      if (show) {
        first.article.removeAttribute('data-reading');
        first.article.style.removeProperty('--paper-depth');
        first.nav.style.removeProperty('--paper-edge');
      }
    }
    if (show) reader.style.setProperty('--cover-preview', opacity);
  }

  function paintSlats(progress) {
    slats.forEach((slat, index) => {
      const angle = slatAngle(progress, index);
      slat.style.visibility = Math.abs(angle) >= 89.6 ? 'hidden' : 'visible';
      slat.style.transform = `perspective(1100px) rotateX(${angle.toFixed(2)}deg)`;
      slat.style.setProperty('--shade', (.62 * Math.sin(Math.abs(angle) * Math.PI / 180)).toFixed(3));
    });
  }

  function renderIntro(progress) {
    paintSlats(progress);
    const opening = progress > .04;
    if (document.body.classList.contains('story-mode') !== opening) {
      document.body.classList.toggle('story-mode', opening);
      for (const control of printHud) control.inert = opening || document.body.classList.contains('clean');
      helpButton.inert = opening;
      settingsButton.inert = opening;
    }
    window.__heroHidden = progress >= closeAt;
    previewCover(ease(clamp((progress / closeAt - .55) / .45)));
  }

  function tickIntro() {
    introFrame = 0;
    if (route.view !== 'print') return;
    const target = Math.min(closeAt, Math.max(0, scrollY / viewportHeight()));
    const difference = target - introProgress;
    if (reducedMotion.matches) {
      if (target > .04 && !help.open && parseRoute(location.hash).view === 'print') openFirstStory();
      return;
    }
    introProgress = Math.abs(difference) < .002 ? target : introProgress + difference * .14;
    renderIntro(introProgress);
    if (introProgress === closeAt && !help.open && parseRoute(location.hash).view === 'print') {
      openFirstStory();
    } else if (introProgress !== target) {
      introFrame = requestAnimationFrame(tickIntro);
    }
  }

  function openFirstStory() {
    navigate(storyPath(0), { fromIntro: true });
  }

  function resetIntro() {
    cancelAnimationFrame(introFrame);
    introFrame = 0;
    introProgress = 0;
    renderIntro(0);
  }

  function setReturning(active) {
    if (print.hasAttribute('data-return') === active) return;
    print.toggleAttribute('data-return', active);
    reader.toggleAttribute('data-returning', active);
    print.inert = active;
    chapters[0].nav.inert = active;
    print.hidden = !active && route.view !== 'print';
    if (active) {
      if (openIndex) setIndex(openIndex, false);
      sizeIntro();
      window.__heroHidden = false;
      print.dispatchEvent(new Event('printenter'));
    }
  }

  function resetReturn() {
    cancelAnimationFrame(returnFrame);
    returnFrame = 0;
    returnProgress = closeAt;
    setReturning(false);
    reader.style.removeProperty('--return-offset');
    print.style.removeProperty('--return-opacity');
  }

  function tickReturn() {
    returnFrame = 0;
    if (route.view !== 'story' || route.chapter !== 0) return;
    const height = returnTrack.offsetHeight;
    if (!height || parseRoute(location.hash).view !== 'story') return;
    const y = Math.max(0, scrollY);
    const target = y <= 1 ? 0 : closeAt * clamp(y / height);
    if (target === closeAt && returnProgress === closeAt) return;

    setReturning(true);
    reader.style.setProperty('--return-offset', `${Math.min(0, y - height)}px`);
    const difference = target - returnProgress;
    returnProgress = reducedMotion.matches || Math.abs(difference) < .002
      ? target
      : returnProgress + difference * .16;
    const opacity = reducedMotion.matches ? 0 : clamp((1 - returnProgress / closeAt) * 6);
    print.style.setProperty('--return-opacity', opacity);
    paintSlats(returnProgress);
    if (returnProgress === 0 && !help.open) navigate('#print', { fromReturn: true });
    else if (returnProgress === closeAt) {
      resetReturn();
      paintSlats(0);
    } else if (returnProgress !== target) {
      returnFrame = requestAnimationFrame(tickReturn);
    }
  }

  const firstStory = stories[0];
  blinds.style.setProperty('--photo', `url('./assets/stories/${firstStory.img}.jpg')`);
  blinds.style.setProperty('--photo-position', firstStory.position);
  sizeIntro();
  byId('scrollCue').addEventListener('click', () => {
    if (reducedMotion.matches) openFirstStory();
    else scrollTo({ top: closeAt * viewportHeight() + 1, behavior: 'smooth' });
  });

  function updateReading() {
    scrollFrame = 0;
    if (route.view !== 'story') return;
    const chapter = chapters[route.chapter];
    const readingTop = chapter.reading.getBoundingClientRect().top;
    const header = masthead.getBoundingClientRect();
    const nav = chapter.nav.getBoundingClientRect();
    const distanceToPaper = readingTop - header.bottom - nav.height;
    const returning = reader.hasAttribute('data-returning');
    const reading = !returning && nav.top <= header.bottom + 1 && distanceToPaper <= 1;
    const transition = returning ? 0 : clamp(1 - distanceToPaper / Math.max(76, nav.height * 1.3));
    const paper = reducedMotion.matches ? Number(reading) : transition ** 2.5;
    const depth = (Math.max(0, readingTop) + 18) * paper;
    const edge = readingTop - depth;
    // Share one paper edge across the cover and both navigation layers.
    chapter.article.style.setProperty('--paper-depth', `${depth}px`);
    chapter.nav.style.setProperty('--paper-edge', `${edge - nav.top}px`);
    masthead.style.setProperty('--paper-edge', `${edge - header.top}px`);
    document.body.dataset.tone = reading ? 'paper' : 'dark';
    chapter.article.toggleAttribute('data-reading', reading);
    chapter.readLink.inert = reading;
    chapter.indexControl.inert = !reading;
    if (!reading && openIndex === chapter) setIndex(chapter, false);
    if (reducedMotion.matches) {
      chapter.strip.style.removeProperty('--strip-shift');
      return;
    }
    const distance = Math.max(0, chapter.reading.offsetHeight - innerHeight + header.bottom);
    const progress = distance ? clamp((header.bottom - readingTop) / distance) : 0;
    chapter.strip.style.setProperty('--strip-shift', `${(progress - .5) * 8}%`);
  }

  function onScroll() {
    if (route.view === 'print') {
      if (!introFrame) introFrame = requestAnimationFrame(tickIntro);
      return;
    }
    if (route.view === 'story' && route.chapter === 0 && !returnFrame) {
      returnFrame = requestAnimationFrame(tickReturn);
    }
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateReading);
  }

  function moveToReading(chapter, focus = true) {
    if (focus) chapter.readingTitle.focus({ preventScroll: true });
    chapter.reading.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  function setIndex(chapter, open, restoreFocus = false) {
    chapter.index.toggleAttribute('data-open', open);
    chapter.index.inert = !open;
    chapter.toggle.setAttribute('aria-expanded', open);
    openIndex = open ? chapter : undefined;
    if (restoreFocus) chapter.toggle.focus({ preventScroll: true });
  }

  for (const chapter of chapters) {
    chapter.toggle.addEventListener('click', () => setIndex(chapter, openIndex !== chapter));
  }

  function applyRoute(next, hash, restore, focus) {
    if (openIndex) setIndex(openIndex, false);
    if (route.view === 'print' && next.view !== 'print') print.dispatchEvent(new Event('printleave'));
    resetReturn();
    resetIntro();
    route = next;
    activeHash = hash;

    document.body.setAttribute('data-routing', '');
    document.body.dataset.view = next.view;
    document.body.dataset.tone = next.view === 'story' ? 'dark' : next.view;
    print.hidden = next.view !== 'print';
    reader.hidden = next.view !== 'story';
    returnTrack.hidden = next.view !== 'story' || next.chapter !== 0;
    about.hidden = next.view !== 'about';
    aboutLink.hidden = !about.hidden;
    backLink.hidden = about.hidden;
    backLink.href = returnFromAbout;
    backLink.lastElementChild.textContent = returnFromAbout === '#print' ? 'Back to the print' : 'Back to the chapter';
    settingsButton.hidden = print.hidden;
    masthead.inert = next.view === 'print' && document.body.classList.contains('clean');
    if (!print.hidden) print.dispatchEvent(new Event('printenter'));

    chapters.forEach(({ article }, index) => {
      article.hidden = next.view !== 'story' || next.chapter !== index;
    });

    let heading = next.view === 'about' ? byId('aboutTitle') : byId('stage');
    const coverTop = next.view === 'story' && next.chapter === 0 ? returnTrack.offsetHeight : 0;
    scrollTo({ top: Math.max(coverTop, restore ?? 0), behavior: 'instant' });
    if (next.view === 'story') {
      const chapter = chapters[next.chapter];
      heading = next.read ? chapter.readingTitle : chapter.title;
      if (next.read && restore === undefined) chapter.reading.scrollIntoView({ behavior: 'instant' });
      updateReading();
      document.title = `${stories[next.chapter].title} · Angle of Privacy`;
    } else {
      document.title = next.view === 'about' ? 'About · Angle of Privacy' : 'Angle of Privacy';
    }
    if (focus) heading.focus({ preventScroll: true });
    document.body.getBoundingClientRect();
    document.body.removeAttribute('data-routing');
  }

  function fallbackAnimation(mode, next, oldSignature) {
    if (mode === 'next' || mode === 'previous') {
      chapters[next.chapter].article.animate([
        { transform: `translateX(${mode === 'next' ? 18 : -18}vw)`, opacity: .25 },
        { transform: 'translateX(0)', opacity: 1 },
      ], { duration: 490, easing });
      return;
    }
    if (oldSignature && mode.startsWith('about')) {
      const signature = document.querySelector(next.view === 'about' ? '#aboutTitle .signature' : '#aboutButton');
      const rect = signature.getBoundingClientRect();
      const scale = oldSignature.width / rect.width;
      signature.animate([
        { transform: `translate(${oldSignature.left - rect.left}px, ${oldSignature.top - rect.top}px) scale(${scale}) rotate(-3deg)`, transformOrigin: 'top left' },
        { transform: 'translate(0, 0) scale(1) rotate(-3deg)', transformOrigin: 'top left' },
      ], { duration: 670, easing });
      return;
    }
    const page = next.view === 'print' ? print : next.view === 'about' ? about : reader;
    page.animate([{ opacity: .4 }, { opacity: 1 }], { duration: 320, easing });
  }

  function renderLocation({ initial = false, restore = false, fromIntro = false, fromReturn = false } = {}) {
    const hash = location.hash;
    requestedHash = hash;
    requestedEntry = activeEntry;
    const next = parseRoute(hash);
    const stored = restore ? positions.get(activeEntry) : undefined;
    const sameChapter = route.view === 'story' && next.view === 'story' && route.chapter === next.chapter;

    if (sameChapter && next.read && !route.read && !restore && !initial) {
      route = next;
      activeHash = hash;
      if (openIndex) setIndex(openIndex, false);
      moveToReading(chapters[next.chapter]);
      return;
    }

    const fromAbout = route.view === 'about';
    if (next.view === 'about' && !fromAbout) {
      returnFromAbout = route.view === 'story' ? (activeHash || storyPath(route.chapter)) : '#print';
      returnPosition = scrollY;
    }

    const mode = next.view === 'about' ? 'about-open'
      : fromAbout ? 'about-back'
      : route.view === 'story' && next.view === 'story' && !sameChapter
        ? (next.chapter > route.chapter ? 'next' : 'previous')
        : 'reveal';

    const id = ++navigationId;
    transition?.skipTransition();
    const update = () => {
      if (id === navigationId) applyRoute(next, hash, stored, !initial);
    };

    if (initial || fromIntro || fromReturn || reducedMotion.matches || (sameChapter && mode === 'reveal')) {
      root.removeAttribute('data-transition');
      update();
      return;
    }
    if (document.startViewTransition) {
      root.dataset.transition = mode;
      transition = document.startViewTransition(update);
      transition.ready.catch(() => {});
      transition.finished.catch(() => {}).finally(() => {
        if (id === navigationId) {
          root.removeAttribute('data-transition');
          transition = undefined;
        }
      });
    } else {
      const signature = document.querySelector(fromAbout ? '#aboutTitle .signature' : '#aboutButton');
      const rect = signature.getBoundingClientRect();
      update();
      fallbackAnimation(mode, next, rect.width ? rect : null);
    }
  }

  function navigate(hash, { fromIntro = false, fromReturn = false } = {}) {
    if (hash === location.hash && hash === activeHash) {
      if (route.view === 'story' && route.read) {
        if (openIndex) setIndex(openIndex, false);
        moveToReading(chapters[route.chapter]);
      }
      return;
    }
    if (fromIntro) positions.set(activeEntry, 0);
    else rememberPosition();
    const stored = route.view === 'about' && hash === returnFromAbout ? returnPosition : undefined;
    activeEntry = ++entryId;
    if (stored !== undefined) positions.set(activeEntry, stored);
    history.pushState({ editionEntry: activeEntry }, '', hash);
    renderLocation({ restore: stored !== undefined, fromIntro, fromReturn });
  }

  function syncLocation() {
    const incoming = history.state?.editionEntry;
    if (incoming === requestedEntry && requestedHash === location.hash) return;
    if (incoming !== activeEntry) rememberPosition();
    activeEntry = incoming ?? ++entryId;
    if (incoming === undefined) history.replaceState({ editionEntry: activeEntry }, '');
    renderLocation({ restore: true });
  }

  addEventListener('popstate', syncLocation);
  addEventListener('hashchange', syncLocation);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => {
    if (route.view === 'print') sizeIntro();
    onScroll();
  });
  reducedMotion.addEventListener('change', onScroll);

  document.addEventListener('click', event => {
    if (openIndex && !event.target.closest('.index-control')) setIndex(openIndex, false);
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    navigate(link.hash);
  });

  function stepChapter(step) {
    if (print.hasAttribute('data-return')) return;
    const index = route.chapter + step;
    if (index >= 0 && index < stories.length) navigate(storyPath(index));
  }

  document.addEventListener('keydown', event => {
    if (help.open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape' && openIndex) {
      setIndex(openIndex, false, true);
      return;
    }
    if (route.view !== 'story' || openIndex || event.target.closest('input, textarea, select, [contenteditable]') || getSelection()?.toString()) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepChapter(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  let touchStart;
  reader.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary || event.target.closest('a, button, nav, .index-panel')) {
      touchStart = undefined;
      return;
    }
    touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }, { passive: true });
  reader.addEventListener('pointercancel', () => { touchStart = undefined; }, { passive: true });
  reader.addEventListener('pointerup', event => {
    if (!touchStart || touchStart.id !== event.pointerId) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = undefined;
    if (Math.abs(dx) >= 62 && Math.abs(dx) > Math.abs(dy) * 1.55 && !getSelection()?.toString()) {
      stepChapter(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  let drawerTimer;
  function closeHelp() {
    if (!help.classList.contains('visible')) return;
    help.classList.remove('visible');
    if (reducedMotion.matches) help.close();
    else drawerTimer = setTimeout(() => help.close(), 360);
  }

  helpButton.addEventListener('click', () => {
    if (help.open) return;
    if (openIndex) setIndex(openIndex, false);
    help.showModal();
    help.scrollTop = 0;
    helpButton.setAttribute('aria-expanded', 'true');
    help.getBoundingClientRect();
    help.classList.add('visible');
  });
  closeHelpButton.addEventListener('click', closeHelp);
  help.addEventListener('cancel', event => {
    event.preventDefault();
    closeHelp();
  });
  help.addEventListener('click', event => {
    if (event.target !== help) return;
    const rect = help.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientY < rect.top || event.clientY > rect.bottom) closeHelp();
  });
  help.addEventListener('close', () => {
    clearTimeout(drawerTimer);
    help.classList.remove('visible');
    helpButton.setAttribute('aria-expanded', 'false');
    helpButton.focus({ preventScroll: true });
    onScroll();
  });

  renderLocation({ initial: true });
})();
