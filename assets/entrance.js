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
  const skipLink = document.querySelector('#skipLink');
  const {gsap, ScrollTrigger, Lenis} = window;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 720px)');
  const glide = (progress) => 1 - (1 - progress) ** 3;
  let context;
  let scroller;
  let drawnFrame = -1;
  let prefetched = false;

  function showJustice() {
    if (!painter || reducedMotion.matches) return;
    const frame = Math.round(orbit.progress * urls.length * framesPerSheet) % (urls.length * framesPerSheet);
    if (frame === drawnFrame) return;
    const sheetIndex = Math.floor(frame / framesPerSheet);
    const sheet = sheets[sheetIndex];
    if (!sheet?.naturalWidth) {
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

  function onPage() {
    if (landing.hidden || reducedMotion.matches || !gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    landing.dataset.assembly = '';
    cover.dataset.assembly = '';
    context = gsap.context(() => {
      const pieces = [...landing.querySelectorAll('.postcard-piece')];
      orbit.progress = 0;
      gsap.set('.cover-type', {opacity: 0, y: 28});
      gsap.set('.postcard-plate', {opacity: .09});
      gsap.set('.justice-rail', {autoAlpha: 0});
      const assembly = gsap.timeline({
        defaults: {ease: 'power2.out'},
        scrollTrigger: {
          trigger: cover, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true,
          onUpdate: ({progress}) => {
            if (progress < .36 || prefetched || !painter) return;
            prefetched = true;
            urls.forEach((_, index) => loadSheet(index));
          }
        }
      });
      assembly.to('.cover-type', {opacity: 1, y: 0, duration: .09}, .01);
      pieces.forEach((piece, index) => {
        const start = .12 + index * .62 / pieces.length;
        const travel = () => Math.min(innerHeight, 950) * Number(piece.dataset.rise);
        const drift = () => Math.min(innerWidth, 1200) * Number(piece.dataset.drift) / 900;
        assembly.fromTo(piece, {
          opacity: .14,
          x: () => narrow.matches ? travel() : drift(),
          y: () => narrow.matches ? -drift() : travel(),
          rotation: Number(piece.dataset.tilt)
        }, {opacity: 1, x: 0, y: 0, rotation: 0, duration: .062, immediateRender: true}, start);
      });
      assembly.to('.postcard-plate', {opacity: 1, duration: .07}, .75)
        .set('.postcard-assemblage', {visibility: 'hidden'}, .82)
        .to('.justice-rail', {autoAlpha: 1, duration: .16}, .84);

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
      gsap.to('.landing-shade', {
        opacity: 0,
        ease: 'none',
        scrollTrigger: {trigger: chapter, start: 'top 67%', end: 'top top', scrub: true}
      });
    }, landing);
  }

  function leavePage() {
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
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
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
})();
