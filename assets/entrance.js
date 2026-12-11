(() => {
  const landing = document.querySelector('#landing');
  const poster = document.querySelector('#courtPoster');
  const chapter = document.querySelector('#sign-in');
  const cover = document.querySelector('#cover');
  const justice = landing.querySelector('.justice-media');
  const canvas = justice.querySelector('canvas');
  const painter = canvas.getContext('2d');
  const urls = canvas.dataset.sheets.split(' ');
  const sheets = new Array(urls.length);
  const framesPerSheet = 8;
  const orbit = {progress: 0};
  const sound = document.querySelector('#landingSound');
  const audio = document.querySelector('#landingAudio');
  const title = document.querySelector('#coverTitle');
  const titleLines = [...title.querySelectorAll('.cover-title-line')];
  const scene = cover.querySelector('.court-scene');
  const introDistance = () => scene.offsetHeight * .72;
  const pieces = [...landing.querySelectorAll('.postcard-piece')];
  const skipLink = document.querySelector('#skipLink');
  const {gsap, ScrollTrigger, Lenis} = window;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 720px)');
  const glide = (progress) => 1 - (1 - progress) ** 3;
  let context;
  let scroller;
  let drawnFrame = -1;
  let prefetched = false;
  let typing;
  let keyAudio;
  let keySample;

  function loadPostcardPieces() {
    for (const piece of pieces) {
      if (!piece.dataset.src) continue;
      piece.src = piece.dataset.src;
      delete piece.dataset.src;
    }
  }

  function prepareKeys() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    keyAudio ??= new AudioContext();
    keyAudio.resume().catch(() => {});
    if (keySample) return;
    keySample = keyAudio.createBuffer(1, Math.round(keyAudio.sampleRate * .065), keyAudio.sampleRate);
    const data = keySample.getChannelData(0);
    let body = 0;
    for (let index = 0; index < data.length; index++) {
      const time = index / keyAudio.sampleRate;
      const noise = Math.random() * 2 - 1;
      body += .16 * (noise - body);
      const downstroke = (body * .62 + noise * .12) * Math.exp(-time * 145);
      const release = time >= .032 ? body * .3 * Math.exp(-(time - .032) * 195) : 0;
      data[index] = (downstroke + release) * Math.min(1, time * 1600);
    }
  }

  function playKey() {
    if (audio.paused || document.hidden || keyAudio?.state !== 'running') return;
    const key = keyAudio.createBufferSource();
    key.buffer = keySample;
    key.playbackRate.value = .9 + Math.random() * .2;
    key.connect(keyAudio.destination);
    key.start();
  }

  function finishTyping() {
    typing?.kill();
    typing = null;
    title.querySelectorAll('.cover-title-typed').forEach((line) => line.remove());
    delete title.dataset.typing;
  }

  function typeTitle() {
    if (!gsap || reducedMotion.matches || landing.hidden || cover.getBoundingClientRect().top < -40) return;
    finishTyping();
    title.dataset.typing = '';
    typing = gsap.timeline();
    let time = .08;
    let previous;
    for (const line of titleLines) {
      const letters = Array.from(line.textContent);
      const copy = document.createElement('span');
      copy.className = 'cover-title-typed';
      copy.setAttribute('aria-hidden', 'true');
      line.append(copy);
      const previousLine = previous;
      letters.forEach((letter, index) => {
        typing.call(() => {
          if (index === 0 && previousLine) delete previousLine.dataset.caret;
          copy.dataset.caret = '';
          copy.textContent += letter;
          playKey();
        }, [], time);
        time += index % 3 === 0 ? .079 : .061;
      });
      previous = copy;
      time += .16;
    }
    titleLines[0].querySelector('.cover-title-typed').dataset.caret = '';
    typing.call(finishTyping, [], time);
  }

  function showJustice() {
    if (!painter || reducedMotion.matches) return;
    const frame = Math.round(orbit.progress * urls.length * framesPerSheet) % (urls.length * framesPerSheet);
    if (frame === drawnFrame) return;
    const sheetIndex = Math.floor(frame / framesPerSheet);
    const sheet = sheets[sheetIndex];
    if (!sheet?.complete || !sheet.naturalWidth) {
      loadSheet(sheetIndex);
      return;
    }
    const tile = frame % framesPerSheet;
    const {width, height} = canvas;
    painter.clearRect(0, 0, width, height);
    painter.drawImage(sheet, tile % 4 * width, Math.floor(tile / 4) * height, width, height, 0, 0, width, height);
    drawnFrame = frame;
    justice.dataset.framesReady = '';
  }

  function loadSheet(index) {
    if (sheets[index]) return;
    const sheet = new Image();
    sheets[index] = sheet;
    sheet.decoding = 'async';
    sheet.onload = showJustice;
    sheet.src = urls[index];
  }

  function tick(seconds) {
    scroller?.raf(seconds * 1000);
  }

  function startScrolling() {
    if (reducedMotion.matches || !gsap || !Lenis) return;
    scroller = new Lenis({lerp: .083, smoothWheel: true, syncTouch: true, syncTouchLerp: .09});
    if (ScrollTrigger) scroller.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
  }

  function fingertipsOffset() {
    const fit = Math.min(justice.offsetWidth / canvas.width, justice.offsetHeight / canvas.height);
    const frameTop = (justice.offsetHeight - canvas.height * fit) / 2;
    return (frameTop + 43 * fit) + 'px';
  }

  function onPage() {
    if (landing.hidden || reducedMotion.matches || !gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    landing.dataset.assembly = '';
    cover.dataset.assembly = '';
    loadPostcardPieces();
    context = gsap.context(() => {
      orbit.progress = 0;
      gsap.set('.justice-rail', {autoAlpha: 0});
      const opening = gsap.timeline({
        defaults: {ease: 'sine.inOut'},
        scrollTrigger: {
          trigger: cover, start: 'top top', end: () => '+=' + introDistance(),
          scrub: true, invalidateOnRefresh: true
        }
      });
      const titleY = () => scene.offsetHeight / 2 - title.parentElement.offsetTop - title.offsetTop - title.offsetHeight / 2;
      opening.from(titleLines, {
        x: (_, line) => scene.offsetWidth / 2 - title.parentElement.offsetLeft - title.offsetLeft - line.offsetLeft - line.offsetWidth / 2,
        y: titleY,
        duration: 1
      }, 0)
        .fromTo(title, {'--cover-title-color': '#362019', '--cover-title-shadow': '#38241a22'}, {
          '--cover-title-color': '#fff2dc', '--cover-title-shadow': '#170b10a6', duration: .75
        }, .10)
        .fromTo(title, {'--cover-title-edge': '#30171100'}, {
          '--cover-title-edge': '#301711b8', duration: .24, yoyo: true, repeat: 1
        }, .26)
        .to('.cover-opening', {opacity: 0, duration: .96}, .04)
        .from(cover.querySelectorAll('.court-session, .cover-description'), {autoAlpha: 0, duration: .45}, .52)
        .set('.postcard-assemblage', {visibility: 'visible'}, .20)
        .to('.cover-art', {'--cover-edge-opacity': .32, duration: .60}, .24);
      pieces.forEach((piece, index) => {
        const start = .20 + index * .60 / pieces.length;
        const travel = () => Math.min(innerHeight, 950) * Number(piece.dataset.rise);
        const drift = () => Math.min(innerWidth, 1200) * Number(piece.dataset.drift) / 900;
        opening.fromTo(piece, {
          opacity: 0,
          x: drift,
          y: travel,
          rotation: Number(piece.dataset.tilt)
        }, {opacity: 1, x: 0, y: 0, rotation: 0, duration: .18, immediateRender: true}, start);
      });
      const statueReveal = gsap.timeline({
        scrollTrigger: {
          trigger: cover, start: () => 'top top-=' + introDistance(), end: 'bottom bottom',
          scrub: true, invalidateOnRefresh: true,
          onUpdate: ({progress}) => {
            if (progress > .085 && typing) finishTyping();
            if (progress < .36 || prefetched || !painter) return;
            prefetched = true;
            urls.forEach((_, index) => loadSheet(index));
          }
        }
      });
      statueReveal.to('.justice-rail', {autoAlpha: 1, duration: .12, ease: 'sine.out'}, .16)
        .fromTo(justice, {
          '--statue-reveal': fingertipsOffset
        }, {
          '--statue-reveal': () => justice.offsetHeight + 72 + 'px',
          duration: .84,
          ease: 'power2.out'
        }, .16);

      gsap.to(orbit, {
        progress: 1,
        ease: 'none',
        onUpdate: showJustice,
        scrollTrigger: {trigger: chapter, start: 'top bottom', end: 'bottom bottom', scrub: true}
      });

      gsap.to(justice, {
        x: () => innerWidth * (narrow.matches ? .245 : .205),
        y: () => innerHeight * (narrow.matches ? -.333 : .06),
        scale: () => narrow.matches ? .7 : .9,
        transformOrigin: 'center top',
        ease: 'none',
        scrollTrigger: {trigger: chapter, start: 'top bottom', end: 'top top', scrub: true, invalidateOnRefresh: true}
      });
      const entry = gsap.timeline({
        defaults: {ease: 'sine.inOut'},
        scrollTrigger: {trigger: chapter, start: 'top 125%', end: 'top top', scrub: true}
      });
      entry.to('.entry-art', {opacity: 1}, 0)
        .to('.cover-art', {opacity: 0}, 0)
        .to('.landing-shade', {opacity: .36}, 0)
        .from(chapter.querySelector('.shell'), {opacity: .55, y: 24}, 0);
    }, landing);
  }

  function leavePage() {
    finishTyping();
    context?.revert();
    context = null;
    delete landing.dataset.assembly;
    delete cover.dataset.assembly;
    orbit.progress = 0;
  }

  function jumpTo(event, target, animated) {
    event.preventDefault();
    (target === cover ? poster : target).focus({preventScroll: true});
    if (scroller) scroller.scrollTo(target, {duration: 1.17, easing: glide, immediate: !animated});
    else target.scrollIntoView({behavior: animated && !reducedMotion.matches ? 'smooth' : 'instant'});
  }

  landing.addEventListener('click', (event) => {
    const link = event.target.closest('a[href="#sign-in"], a[href="#cover"]');
    if (link) jumpTo(event, link.hash === '#cover' ? cover : chapter, true);
  });
  skipLink.addEventListener('click', (event) => {
    if (!landing.hidden) jumpTo(event, chapter, false);
  });
  audio.volume = .38;
  sound.addEventListener('click', () => {
    if (audio.paused) {
      audio.play().catch(() => {});
      prepareKeys();
      typeTitle();
    } else audio.pause();
  });
  audio.addEventListener('play', () => sound.setAttribute('aria-pressed', 'true'));
  audio.addEventListener('pause', () => sound.setAttribute('aria-pressed', 'false'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pause();
  });

  document.addEventListener('diary:opening', () => {
    audio.pause();
    leavePage();
    scroller?.scrollTo(0, {immediate: true});
  });
  document.addEventListener('diary:closed', () => {
    onPage();
    ScrollTrigger?.refresh();
    scroller?.resize();
    if (scroller) scroller.scrollTo(chapter, {immediate: true});
    else chapter.scrollIntoView({behavior: 'instant'});
  });
  reducedMotion.addEventListener('change', () => {
    leavePage();
    gsap?.ticker.remove(tick);
    scroller?.destroy();
    scroller = null;
    startScrolling();
    onPage();
  });
  startScrolling();
  onPage();
  typeTitle();
})();
