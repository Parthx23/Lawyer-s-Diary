(() => {
  const landing = document.querySelector('#landing');
  const stage = document.querySelector('#entranceStage');
  const poster = document.querySelector('#courtPoster');
  const chapter = document.querySelector('#sign-in');
  const cover = document.querySelector('#cover');
  const skipLink = document.querySelector('#skipLink');
  const {gsap, ScrollTrigger, Lenis} = window;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let context;
  let scroller;
  function tick(seconds) {
    scroller?.raf(seconds * 1000);
  }

  function startScrolling() {
    if (reducedMotion.matches || !gsap || !Lenis) return;
    scroller = new Lenis({lerp: .105});
    if (ScrollTrigger) scroller.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
  }

  function onPage() {
    if (landing.hidden || reducedMotion.matches || !gsap || !ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);

    stage.classList.add('entrance-animated');
    const cutouts = [
      ['.newsprint-top', {xPercent: -64, yPercent: -25}, .87, 0],
      ['.law-books', {xPercent: -64, yPercent: 18}, 1, .04],
      ['.judge-gavel', {xPercent: 65, yPercent: -20}, 1, .09],
      ['.justice-scales', {xPercent: -52, yPercent: 46}, 1, .14],
      ['.newsprint-bottom', {xPercent: 64, yPercent: 22}, .89, .18]
    ];
    context = gsap.context(() => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: cover,
          start: 'top top',
          end: 'bottom top',
          pin: poster,
          pinSpacing: false,
          scrub: true
        }
      });
      for (const [selector, offset, opacity, start] of cutouts) {
        timeline.fromTo(selector, {...offset, opacity: 0}, {
          xPercent: 0, yPercent: 0, opacity, duration: .28, ease: 'power3.out'
        }, start);
      }
      timeline
        .to('.cover-type', {scale: 1.12, duration: .16, ease: 'power2.out'}, .48)
        .to('.cover-collage', {opacity: .28, scale: 1.04, duration: .23}, .48)
        .to('.cover-type', {autoAlpha: 0, duration: .12}, .61)
        .to('.cover-scroll', {autoAlpha: 0, duration: .14}, .53)
        .fromTo('.cover-statue img', {autoAlpha: 0, y: 24, scale: .87},
          {autoAlpha: 1, y: 0, scale: 1, duration: .13, ease: 'power2.out'}, .62)
        .to('.cover-statue img', {rotationY: -180, scale: 1.08, duration: .21, ease: 'power2.inOut'}, .77)
        .set(poster, {pointerEvents: 'none'}, .87)
        .to(poster, {autoAlpha: 0, duration: .11}, .87)
        .set(poster, {autoAlpha: 0}, 1);
      timeline.scrollTrigger.refresh();
    }, landing);
    scroller?.resize();
  }

  function leavePage() {
    context?.revert();
    context = null;
    stage.classList.remove('entrance-animated');
  }

  function jumpTo(target, animated, focus = true) {
    const toSignIn = target === chapter;
    const top = target.getBoundingClientRect().top + window.scrollY;
    const destination = toSignIn ? chapter : poster;
    if (focus) destination.focus({preventScroll: true});
    if (scroller) scroller.scrollTo(top, {duration: 1.5, immediate: !animated, force: true});
    else window.scrollTo({top, behavior: animated && !reducedMotion.matches ? 'smooth' : 'instant'});
  }

  landing.addEventListener('click', (event) => {
    const link = event.target.closest('a[href="#sign-in"], a[href="#cover"]');
    if (!link) return;
    event.preventDefault();
    jumpTo(link.hash === '#cover' ? cover : chapter, true);
  });
  skipLink.addEventListener('click', (event) => {
    if (landing.hidden) return;
    event.preventDefault();
    jumpTo(chapter, false);
  });

  document.addEventListener('diary:opening', () => {
    leavePage();
    scroller?.scrollTo(0, {immediate: true});
  });
  document.addEventListener('diary:closed', () => {
    onPage();
    ScrollTrigger?.refresh();
    scroller?.resize();
    jumpTo(chapter, false, false);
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
  if (location.hash === '#sign-in') jumpTo(chapter, false, false);
})();
