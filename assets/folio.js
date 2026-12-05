(() => {
  const {gsap} = window;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const overlay = document.querySelector('#folioTransition');
  const stage = overlay.querySelector('.folio-stage');
  const scrim = overlay.querySelector('.folio-scrim');
  const model = overlay.querySelector('.folio-model');
  const leaf = overlay.querySelector('.folio-leaf');
  const ribbon = overlay.querySelector('.folio-ribbon');
  const sheets = Array.from(overlay.querySelectorAll('.folio-sheet'));
  const light = overlay.querySelector('.folio-light');
  const shadow = overlay.querySelector('.folio-shadow');
  const wipe = overlay.querySelector('.folio-wipe');
  const landing = document.querySelector('#landing');
  const workspace = document.querySelector('#workspace');
  const header = document.querySelector('#workspaceHeader');
  const views = [landing, workspace, header];

  function turnBook(opening) {
    gsap.set(stage, {visibility: 'visible'});
    gsap.set([scrim, light], {opacity: 0});
    gsap.set(wipe, {visibility: 'hidden'});
    gsap.set(light, {xPercent: opening ? -11 : 8, yPercent: -5});
    gsap.set(shadow, {opacity: 0, scaleX: opening ? .52 : 1.12});
    gsap.set(model, opening
      ? {xPercent: -18, yPercent: 22, scale: .76, rotationX: 32, rotationY: -15, rotationZ: -14}
      : {xPercent: 2, yPercent: -3, scale: 1.18, rotationX: 4, rotationY: 4, rotationZ: 3});
    gsap.set(leaf, {rotationY: opening ? -2 : -174, z: 9});
    gsap.set(ribbon, {rotation: opening ? 22 : -17, scaleY: opening ? .76 : 1, z: 2});
    gsap.set(sheets, {rotationY: (index) => opening ? 0 : -170 + index * 3, z: (index) => 2 + index * 2});

    const shot = gsap.timeline({defaults: {ease: 'power3.inOut'}});
    shot.to([scrim, light], {opacity: 1, duration: .23, ease: 'power2.out'}, 0)
      .to(light, {xPercent: opening ? 10 : -7, yPercent: 2, duration: 1.1, ease: 'power2.inOut'}, 0)
      .to(shadow, {opacity: .82, scaleX: opening ? 1 : .6, duration: .9, ease: 'power2.out'}, .08)
      .to(model, opening
        ? {xPercent: -4, yPercent: -5, scale: 1.07, rotationX: 15, rotationY: 10, rotationZ: -3, duration: .68, ease: 'power3.out'}
        : {xPercent: -14, yPercent: 3, scale: .88, rotationX: 19, rotationY: -12, rotationZ: -8, duration: .9}, .02)
      .to(model, opening
        ? {xPercent: 0, yPercent: 0, scale: 1.06, rotationX: 0, rotationY: 0, rotationZ: 0, duration: .48, ease: 'power2.inOut'}
        : {xPercent: -25, yPercent: -2, scale: .94, rotationX: 0, rotationY: 0, rotationZ: 0, duration: .38, ease: 'power2.inOut'}, opening ? .67 : .87)
      .to(leaf, {rotationY: opening ? -162 : -9, duration: .64}, opening ? .22 : .34)
      .to(leaf, {rotationY: opening ? -176 : 0, duration: .28, ease: 'power2.out'}, opening ? .85 : .96)
      .to(sheets, {
        rotationY: (index) => opening ? -173 + index * 2.5 : 0,
        duration: .43, stagger: .072, ease: 'power2.inOut'
      }, opening ? .51 : .13)
      .to(ribbon, {rotation: opening ? -24 : 16, scaleY: 1, duration: .55, ease: 'power2.inOut'}, .27)
      .to(ribbon, {rotation: opening ? -8 : 4, duration: .37, ease: 'power2.out'}, .79);
    return shot;
  }

  function surfaceFrame(surface) {
    const rect = surface.getBoundingClientRect();
    const viewport = overlay.getBoundingClientRect();
    return {x: rect.left - viewport.left, y: rect.top - viewport.top,
      scaleX: rect.width / viewport.width, scaleY: rect.height / viewport.height, xPercent: 0};
  }

  function revealView(opening) {
    const destination = opening ? workspace : landing;
    const elements = opening
      ? [header.querySelector('.masthead-inner'), workspace.querySelector('.hero-content'), workspace.querySelector('.add-button'),
        workspace.querySelector('.metrics'), workspace.querySelector('.workspace-grid')]
      : Array.from(landing.querySelectorAll('.back-cover, .entry-cover-frame, .entry-page'));
    const reveal = gsap.timeline();
    reveal.to(wipe, {xPercent: 101, duration: .47, ease: 'power3.inOut'}, 0);
    if (!destination.hidden) {
      reveal.from(elements, {
        y: opening ? 24 : 17, opacity: 0, duration: .45, stagger: .035,
        ease: 'power3.out', clearProps: 'transform,opacity'
      }, .06);
    }
    return reveal;
  }

  window.playDiaryTurn = async (opening, swap) => {
    if (!gsap || reducedMotion.matches) return swap();
    views.forEach((view) => { view.inert = true; });
    overlay.dataset.direction = opening ? 'open' : 'close';
    overlay.hidden = false;
    // A long browser frame must not jump over the hinge or the page turn.
    gsap.ticker.lagSmoothing(110, 24);

    try {
      await turnBook(opening);
      const surface = overlay.querySelector(opening ? '.folio-pages' : '.folio-front');
      gsap.set(wipe, {...surfaceFrame(surface), visibility: 'visible', opacity: 0});
      await gsap.timeline()
        .to(model, {scale: 1.32, xPercent: opening ? -9 : -26, duration: .36, ease: 'power2.in'}, 0)
        .to(wipe, {opacity: 1, duration: .16, ease: 'power2.in'}, 0)
        .to(wipe, {x: 0, y: 0, scaleX: 1, scaleY: 1, duration: .36, ease: 'power3.inOut'}, 0);
      gsap.set(stage, {visibility: 'hidden'});
      try {
        await swap();
      } finally {
        // Even a failed request releases the wipe to the view that is still on screen.
        gsap.ticker.lagSmoothing(110, 24);
        await revealView(opening);
      }
    } finally {
      gsap.ticker.lagSmoothing(0);
      overlay.hidden = true;
      views.forEach((view) => { view.inert = false; });
    }
  };
})();
