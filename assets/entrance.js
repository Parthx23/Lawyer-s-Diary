(() => {
  const landing = document.querySelector('#landing');
  const poster = document.querySelector('#courtPoster');
  const chapter = document.querySelector('#sign-in');
  const cover = document.querySelector('#cover');
  const skipLink = document.querySelector('#skipLink');
  const {gsap, ScrollTrigger, Lenis} = window;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let context;
  let scroller;

  function onPage() {
    if (landing.hidden || reducedMotion.matches || !gsap || !ScrollTrigger || !Lenis) return;
    gsap.registerPlugin(ScrollTrigger);

    // Lenis and the collage share GSAP's ticker. Touch scrolling stays native.
    const lenis = new Lenis({lerp: .105});
    scroller = lenis;
    const tick = (seconds) => lenis.raf(seconds * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const cutouts = [
      ['.newsprint-top', {xPercent: -44, yPercent: -20, opacity: .4}, .87, 0],
      ['.law-books', {xPercent: -48, yPercent: 18, opacity: .16, scale: .83}, 1, .1],
      ['.judge-gavel', {xPercent: 55, yPercent: -20, opacity: .19, scale: .85}, 1, .23],
      ['.justice-scales', {xPercent: -32, yPercent: 46, opacity: .2, scale: .9}, 1, .37],
      ['.newsprint-bottom', {xPercent: 47, yPercent: 22, opacity: .38}, .89, .46]
    ];

    context = gsap.context(() => {
      const collage = gsap.timeline({
        scrollTrigger: {
          trigger: cover,
          start: 'top top',
          end: () => '+=' + Math.round(poster.offsetHeight * .74),
          pin: poster,
          scrub: .24,
          invalidateOnRefresh: true
        }
      });
      for (const [selector, start, opacity, at] of cutouts) {
        collage.fromTo(selector, start, {
          xPercent: 0, yPercent: 0, opacity, scale: 1, duration: .48, ease: 'power3.out'
        }, at);
      }
    }, landing);

    context.add(() => () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    });
  }

  function leavePage() {
    context?.revert();
    context = null;
    scroller = null;
  }

  function jumpTo(event, target, animated) {
    event.preventDefault();
    const destination = target === chapter ? chapter : poster;
    destination.focus({preventScroll: true});
    const top = target === cover ? 0 : target.getBoundingClientRect().top + window.scrollY;
    if (scroller) scroller.scrollTo(Math.ceil(top), {duration: 1.5, immediate: !animated});
    else window.scrollTo({top, behavior: animated && !reducedMotion.matches ? 'smooth' : 'instant'});
  }

  landing.addEventListener('click', (event) => {
    const link = event.target.closest('a[href="#sign-in"], a[href="#cover"]');
    if (!link) return;
    jumpTo(event, link.hash === '#cover' ? cover : chapter, true);
  });
  skipLink.addEventListener('click', (event) => {
    if (!landing.hidden) jumpTo(event, chapter, false);
  });

  document.addEventListener('diary:opening', leavePage);
  document.addEventListener('diary:closed', () => {
    onPage();
    ScrollTrigger?.refresh();
    chapter.scrollIntoView({behavior: 'instant'});
    scroller?.resize();
  });
  reducedMotion.addEventListener('change', () => {
    leavePage();
    onPage();
  });
  onPage();
})();
