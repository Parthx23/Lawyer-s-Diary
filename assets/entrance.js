(() => {
  const landing = document.querySelector('#landing');
  const cover = document.querySelector('#cover');
  const poster = document.querySelector('#courtPoster');
  const film = document.querySelector('#courtFilm');
  const filmLayer = film.parentElement;
  const filmTrack = document.querySelector('#filmTrack');
  const title = cover.querySelector('.cover-type');
  const pieces = [...landing.querySelectorAll('.postcard-piece')];
  const chapter = document.querySelector('#sign-in');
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
  const introDuration = .95;
  // The center of the matching doorway frame in the 30 FPS website video.
  const doorwayTime = 5.25;
  let context;
  let scroller;
  let drawnFrame = -1;
  let prefetched = false;
  let intro = 'waiting';
  let introEnd = 0;
  let filmFrame = 0;
  let bufferedUrl;
  let buffering = false;

  function pauseIntro() {
    if (intro === 'finished') return;
    intro = 'finished';
    introEnd = film.currentTime;
    film.pause();
  }

  function updateFilm() {
    filmFrame = 0;
    if (!cover.hasAttribute('data-film') || landing.hidden || document.hidden) return;
    const distance = filmTrack.offsetHeight;
    if (distance <= 0) return;
    const progress = Math.max(0, Math.min(1, -cover.getBoundingClientRect().top / distance));
    cover.style.setProperty('--film-progress', progress);

    if (progress > 0) pauseIntro();
    if (intro === 'waiting' && film.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      intro = 'playing';
      film.play().catch(pauseIntro);
      return;
    }
    if (intro !== 'finished' || film.seeking || !Number.isFinite(film.duration)) return;

    const stopTime = Math.max(0, Math.min(doorwayTime, film.duration - 1 / 30));
    const startTime = Math.min(introEnd, stopTime);
    const time = startTime + progress * (stopTime - startTime);
    if (Math.abs(film.currentTime - time) < 1 / 60) return;
    const ranges = film.seekable;
    if (!bufferedUrl && (!ranges.length || ranges.end(ranges.length - 1) < time)) {
      bufferFilm();
      return;
    }
    film.currentTime = time;
  }

  function queueFilm() {
    if (!filmFrame) filmFrame = requestAnimationFrame(updateFilm);
  }

  function startFilm() {
    if (reducedMotion.matches || film.error) return;
    cover.dataset.film = '';
    film.preload = 'auto';
    if (!film.hasAttribute('src')) {
      if (film.hasAttribute('data-buffer-film') && !bufferedUrl) bufferFilm();
      else film.src = bufferedUrl || film.dataset.src;
    }
    queueFilm();
  }

  async function bufferFilm() {
    if (buffering) return;
    buffering = true;
    try {
      // A local object URL stays seekable when the server ignores byte range requests.
      const response = await fetch(film.dataset.src);
      if (!response.ok) throw new Error('Unable to load the opening film');
      bufferedUrl = URL.createObjectURL(await response.blob());
      if (cover.hasAttribute('data-film')) film.src = bufferedUrl;
    } catch {
      filmUnavailable();
    } finally {
      buffering = false;
    }
  }

  function showPoster() {
    delete cover.dataset.film;
    cover.style.removeProperty('--film-progress');
    pauseIntro();
  }

  function filmUnavailable() {
    showPoster();
    scroller?.resize();
    ScrollTrigger?.refresh();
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
    if (reducedMotion.matches || !Lenis) return;
    scroller = new Lenis({lerp: .083, smoothWheel: true, syncTouch: true, syncTouchLerp: .09, autoRaf: !gsap});
    if (ScrollTrigger) scroller.on('scroll', ScrollTrigger.update);
    gsap?.ticker.add(tick);
  }

  function loadPostcardPieces() {
    for (const piece of pieces) {
      if (!piece.dataset.src) continue;
      piece.src = piece.dataset.src;
      delete piece.dataset.src;
    }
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

      const assembly = gsap.timeline({
        defaults: {ease: 'sine.inOut'},
        onUpdate() {
          filmLayer.toggleAttribute('data-doorway', this.progress() > 0);
        },
        scrollTrigger: {
          trigger: cover,
          start: () => 'top top-=' + filmTrack.offsetHeight,
          end: () => '+=' + poster.offsetHeight * .90,
          scrub: true,
          invalidateOnRefresh: true
        }
      });
      assembly.to(filmLayer, {
        '--doorway-open': 1, '--doorway-height': '153%', duration: .53, ease: 'sine.inOut'
      }, 0)
        .to(filmLayer, {'--doorway-width': '120%', duration: .53, ease: 'power2.in'}, 0)
        .to(filmLayer, {autoAlpha: 0, duration: .18}, .37)
        .to(title, {'--title-reveal': 1, duration: .31, ease: 'power2.out'}, .26)
        .to('.cover-art', {'--cover-edge-opacity': .32, duration: .38, ease: 'power1.out'}, 0)
        .set('.postcard-assemblage', {visibility: 'visible'}, .44);
      pieces.forEach((piece, index) => {
        assembly.fromTo(piece, {
          opacity: 0,
          x: () => Math.min(innerWidth, 1200) * Number(piece.dataset.drift) / 900,
          y: () => Math.min(innerHeight, 950) * Number(piece.dataset.rise),
          rotation: Number(piece.dataset.tilt)
        }, {opacity: 1, x: 0, y: 0, rotation: 0, duration: .18}, .46 + index * .074);
      });

      const statueReveal = gsap.timeline({
        scrollTrigger: {
          trigger: cover,
          start: () => 'top top-=' + (filmTrack.offsetHeight + poster.offsetHeight),
          end: () => '+=' + (cover.offsetHeight - filmTrack.offsetHeight - 2 * poster.offsetHeight) * .8,
          scrub: true,
          invalidateOnRefresh: true,
          onEnter: () => {
            if (prefetched || !painter) return;
            prefetched = true;
            urls.forEach((_, index) => loadSheet(index));
          }
        }
      });
      statueReveal.to('.justice-rail', {autoAlpha: 1, duration: .12}, .08)
        .fromTo(justice, {'--statue-reveal': fingertipsOffset}, {
          '--statue-reveal': () => justice.offsetHeight + 72 + 'px',
          duration: .72,
          ease: 'power2.out'
        }, .08);

      gsap.to(orbit, {
        progress: 1,
        ease: 'none',
        onUpdate: showJustice,
        scrollTrigger: {trigger: chapter, start: 'top bottom', end: 'bottom bottom', scrub: true}
      });

      const entry = gsap.timeline({
        defaults: {ease: 'sine.inOut'},
        scrollTrigger: {
          trigger: chapter, start: 'top bottom', end: 'top top', scrub: true, invalidateOnRefresh: true
        }
      });
      entry.to('.entry-art', {opacity: 1}, 0)
        .to('.cover-art', {opacity: 0}, 0)
        .to('.landing-shade', {opacity: .36}, 0)
        .from(chapter.querySelector('.shell'), {opacity: .55, y: 24}, 0)
        .to(justice, {
          x: () => innerWidth * (narrow.matches ? .231 : .225),
          y: () => innerHeight * (narrow.matches ? -.353 : -.012),
          scale: () => narrow.matches ? .78 : 1.02,
          transformOrigin: 'center top'
        }, 0);
    }, landing);
  }

  function leavePage() {
    context?.revert();
    context = null;
    filmLayer.removeAttribute('data-doorway');
    delete landing.dataset.assembly;
    delete cover.dataset.assembly;
    orbit.progress = 0;
  }

  function jumpTo(event, target, animated) {
    event.preventDefault();
    pauseIntro();
    (target === cover ? poster : target).focus({preventScroll: true});
    if (scroller) {
      scroller.resize();
      scroller.scrollTo(target, {duration: 1.17, easing: glide, immediate: !animated});
    } else {
      target.scrollIntoView({behavior: animated && !reducedMotion.matches ? 'smooth' : 'instant'});
    }
  }

  window.addEventListener('scroll', queueFilm, {passive: true});
  window.addEventListener('resize', queueFilm, {passive: true});
  window.addEventListener('pageshow', queueFilm);
  film.addEventListener('loadeddata', queueFilm);
  film.addEventListener('loadedmetadata', queueFilm);
  film.addEventListener('seeked', queueFilm);
  film.addEventListener('timeupdate', () => {
    if (intro === 'playing' && film.currentTime >= introDuration) pauseIntro();
  });
  film.addEventListener('error', filmUnavailable);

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
    if (document.hidden) {
      audio.pause();
      pauseIntro();
    } else queueFilm();
  });

  document.addEventListener('diary:opening', () => {
    audio.pause();
    pauseIntro();
    leavePage();
    scroller?.scrollTo(0, {immediate: true});
  });
  document.addEventListener('diary:closed', () => {
    onPage();
    ScrollTrigger?.refresh();
    scroller?.resize();
    if (scroller) scroller.scrollTo(chapter, {immediate: true});
    else chapter.scrollIntoView({behavior: 'instant'});
    queueFilm();
  });
  reducedMotion.addEventListener('change', () => {
    leavePage();
    gsap?.ticker.remove(tick);
    scroller?.destroy();
    scroller = null;
    if (reducedMotion.matches) {
      showPoster();
      if (film.hasAttribute('src')) {
        film.removeAttribute('src');
        film.load();
        introEnd = 0;
      }
    } else startFilm();
    startScrolling();
    onPage();
  });
  startFilm();
  startScrolling();
  onPage();
})();
