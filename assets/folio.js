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
  const diary = workspace.querySelector('.diary-volume');
  const hero = diary.querySelector('.hero-content');
  const diaryDetails = Array.from(diary.querySelectorAll('.diary-index, .register, .diary-summary, .add-button'));
  const views = [landing, workspace];
  overlay.addEventListener('wheel', (event) => event.preventDefault(), {passive: false});

  function turnBook(opening) {
    gsap.set(stage, {visibility: 'visible'});
    gsap.set(model, {x: 0, y: 0, opacity: 1});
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

  async function zoomIntoDiary(swap) {
    await swap();
    const source = model.getBoundingClientRect();
    const target = diary.getBoundingClientRect();

    // Both books travel through the same rectangle so the paper stays under the camera.
    gsap.set(diary, {
      transformOrigin: 'top left',
      willChange: 'transform',
      x: source.left - target.left,
      y: source.top - target.top,
      scaleX: source.width / target.width,
      scaleY: source.height / target.height
    });
    gsap.set([hero, ...diaryDetails], {opacity: 0});

    try {
      const travel = {duration: .76, ease: 'power2.inOut'};
      await gsap.timeline()
        .to(diary, {x: 0, y: 0, scaleX: 1, scaleY: 1, ...travel}, 0)
        .to(model, {
          x: target.left + target.width / 2 - source.left - source.width / 2,
          y: target.top + target.height / 2 - source.top - source.height / 2,
          scaleX: target.width / model.offsetWidth,
          scaleY: target.height / model.offsetHeight,
          ...travel
        }, 0)
        .to([scrim, light, shadow], {opacity: 0, duration: .36, ease: 'power1.inOut'}, .1)
        .to(model, {opacity: 0, duration: .32, ease: 'sine.inOut'}, .36)
        .to(hero, {opacity: 1, duration: .26, ease: 'sine.out'}, .54)
        .fromTo(diaryDetails, {y: 7}, {y: 0, opacity: 1, duration: .32, stagger: .035, ease: 'power2.out'}, .69);
    } finally {
      gsap.set(diary, {clearProps: 'transform,transformOrigin,willChange'});
      gsap.set([hero, ...diaryDetails], {clearProps: 'opacity,transform'});
    }
  }

  function revealLanding() {
    const elements = landing.querySelectorAll('.back-cover, .entry-page');
    const reveal = gsap.timeline();
    reveal.to(wipe, {xPercent: 101, duration: .47, ease: 'power3.inOut'}, 0);
    if (!landing.hidden) {
      reveal.from(elements, {
        y: 17, opacity: 0, duration: .45, stagger: .035,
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

    try {
      await turnBook(opening);
      if (opening) {
        try {
          await zoomIntoDiary(swap);
        } catch (error) {
          await gsap.to(stage, {opacity: 0, duration: .23, clearProps: 'opacity'});
          throw error;
        }
        return;
      }
      const surface = overlay.querySelector('.folio-front');
      gsap.set(wipe, {...surfaceFrame(surface), visibility: 'visible', opacity: 0});
      await gsap.timeline()
        .to(model, {scale: 1.32, xPercent: -26, duration: .36, ease: 'power2.in'}, 0)
        .to(wipe, {opacity: 1, duration: .16, ease: 'power2.in'}, 0)
        .to(wipe, {x: 0, y: 0, scaleX: 1, scaleY: 1, duration: .36, ease: 'power3.inOut'}, 0);
      gsap.set(stage, {visibility: 'hidden'});
      try {
        await swap();
      } finally {
        await revealLanding();
      }
    } finally {
      overlay.hidden = true;
      views.forEach((view) => { view.inert = false; });
    }
  };

  const recordDialog = document.querySelector('#recordDialog');
  const recordFrame = recordDialog.querySelector('.record-frame');
  const recordTurn = recordDialog.querySelector('#recordTurn');
  const recordContent = Array.from(recordFrame.querySelectorAll('.record-toolbar .button, .record-page'));
  const recordLeaf = recordTurn.querySelector('.record-leaf');
  const recordShadow = recordTurn.querySelector('.record-turn-shadow');

  const leafFrames = [
    {offset: 0, transform: 'rotateY(-2deg) rotateZ(0deg)', easing: 'ease-in'},
    {offset: .18, transform: 'rotateY(-10deg) rotateZ(-.6deg)', easing: 'cubic-bezier(.38, .02, .55, .95)'},
    {offset: .54, transform: 'rotateY(-106deg) rotateZ(-2.2deg)', easing: 'cubic-bezier(.18, .63, .32, 1)'},
    {offset: .91, transform: 'rotateY(-174deg) rotateZ(-.2deg)', easing: 'ease-out'},
    {offset: 1, transform: 'rotateY(-177deg) rotateZ(0deg)'}
  ];

  function recordZoom(source) {
    const frame = recordFrame.getBoundingClientRect();
    const visibleTop = Math.max(0, frame.top);
    const visibleHeight = Math.min(innerHeight, frame.bottom) - visibleTop;
    const centerX = frame.left + frame.width / 2;
    const centerY = visibleTop + visibleHeight / 2;
    const x = Math.min(innerWidth - 24, Math.max(24, source.left + source.width / 2));
    const y = Math.min(innerHeight - 24, Math.max(24, source.top + source.height / 2));
    const scale = Math.min(.28, Math.max(.1, (source.width * 1.15) / frame.width));
    const tilt = x < centerX ? -4 : 4;
    return {
      transformOrigin: `50% ${centerY - frame.top}px`,
      compact: `translate3d(${x - centerX}px, ${y - centerY}px, 0) scale(${scale}) rotate(${tilt}deg)`,
      full: 'translate3d(0, 0, 0) scale(1) rotate(0deg)'
    };
  }

  window.playRecordTurn = async ({source, closing = false, backwards = false}) => {
    if (reducedMotion.matches || !recordFrame.animate) return;
    const zooming = Boolean(source);
    const duration = zooming ? (closing ? 460 : 660) : 440;
    const animations = [];
    const animate = (element, frames, options = {}) => {
      animations.push(element.animate(frames, {duration, fill: 'both', ...options}));
    };

    recordTurn.hidden = false;
    recordContent.forEach((element) => { element.inert = true; });

    try {
      if (zooming) {
        const {transformOrigin, compact, full} = recordZoom(source);
        recordFrame.style.transformOrigin = transformOrigin;
        recordDialog.style.setProperty('--record-duration', duration + 'ms');
        recordDialog.dataset.motion = closing ? 'closing' : 'opening';
        const direction = closing ? 'reverse' : 'normal';
        const easing = closing ? 'cubic-bezier(.24, .44, .43, 1)' : 'cubic-bezier(.16, .72, .24, 1)';
        animate(recordFrame, [{transform: compact}, {transform: full}], {direction, easing});
        animate(recordFrame, [{opacity: 0}, {opacity: 1, offset: .16}, {opacity: 1}], {direction});
      }
      animate(recordLeaf, leafFrames, {direction: backwards ? 'reverse' : 'normal'});
      animate(recordTurn, [
        {opacity: 1},
        {opacity: 1, offset: .72},
        {opacity: 0}
      ], {direction: closing ? 'reverse' : 'normal'});
      animate(recordShadow, [{opacity: 0}, {opacity: .57, offset: .53}, {opacity: 0}]);
      for (const element of recordContent) {
        animate(element, closing
          ? [{opacity: 1, easing: 'ease-in'}, {opacity: 0, offset: .32}, {opacity: 0}]
          : [{opacity: 0}, {opacity: 0, offset: .4, easing: 'ease-out'}, {opacity: 1}]);
      }
      await Promise.allSettled(animations.map((animation) => animation.finished));
    } finally {
      recordTurn.hidden = true;
      animations.forEach((animation) => animation.cancel());
      recordFrame.style.removeProperty('transform-origin');
      recordDialog.style.removeProperty('--record-duration');
      delete recordDialog.dataset.motion;
      recordContent.forEach((element) => { element.inert = false; });
    }
  };
})();
