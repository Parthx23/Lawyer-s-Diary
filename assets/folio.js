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

  const dashboard = document.querySelector('#diaryDashboard');
  const dashboardRight = Array.from(dashboard.querySelectorAll(':scope > :is(.hero, .register)'));
  const recordFrame = document.querySelector('#recordView');
  const recordTurn = recordFrame.querySelector('#recordTurn');
  const recordPages = Array.from(recordFrame.querySelectorAll('.record-page'));
  const recordToolbar = recordFrame.querySelector('.record-toolbar');
  const recordLeaf = recordTurn.querySelector('.record-leaf');
  const leafSections = Array.from(recordLeaf.querySelectorAll('.record-leaf-section'));
  const recordShadow = recordTurn.querySelector('.record-turn-shadow');
  const underpage = recordTurn.querySelector('.record-underpage');
  const pageAudio = document.querySelector('#pageTurnSound');
  const hoverMotion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  pageAudio.volume = .48;

  function playPaperSound() {
    pageAudio.currentTime = 0;
    pageAudio.play().catch(() => {});
  }

  workspace.addEventListener('pointermove', (event) => {
    if (!hoverMotion.matches || diary.hasAttribute('data-page-turn')) return;
    const bounds = workspace.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width - .5;
    const vertical = (event.clientY - bounds.top) / bounds.height - .5;
    diary.style.setProperty('--diary-tilt-x', -vertical);
    diary.style.setProperty('--diary-tilt-y', horizontal);
    diary.style.setProperty('--diary-tilt-strength', Math.hypot(horizontal, vertical) * 4 + 'deg');
  });

  function pageTurnFrames(width) {
    const shadow = [];
    const sections = leafSections.map(() => []);
    const sectionWidth = width / sections.length;
    const samples = 44;
    for (let sample = 0; sample <= samples; sample++) {
      const offset = sample / samples;
      const lift = Math.sin(Math.PI * offset);
      let depth = 0;
      let edge = 0;
      let height = 0;
      sections.forEach((frames, index) => {
        const position = index / (sections.length - 1);
        // The free edge leads the binding, and each strip starts at the preceding strip's edge.
        const travel = offset - .08 * lift + .38 * position ** .8 * lift ** 1.25;
        const angle = -180 * travel ** 2 * (3 - 2 * travel);
        const radians = angle * Math.PI / 180;
        const slope = -.032 * lift * position;
        frames.push({offset, transform: `translate3d(${edge}px, ${height}px, ${depth}px) rotateY(${angle}deg) skewY(${Math.atan(slope)}rad)`});
        edge += sectionWidth * Math.cos(radians);
        depth -= sectionWidth * Math.sin(radians);
        height += sectionWidth * slope;
      });
      shadow.push({offset, opacity: .65 * lift,
        transform: `translateX(${edge * .76}px) scaleX(${.34 + 1.17 * lift})`});
    }
    return {sections, shadow};
  }

  function copyRecordPage(page) {
    if (!page) return null;
    const copy = page.cloneNode(true);
    copy.removeAttribute('id');
    copy.removeAttribute('aria-labelledby');
    copy.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
    return copy;
  }

  function dashboardPrint(compact, width) {
    const sheet = document.createElement('div');
    sheet.className = 'record-dashboard-print';
    const print = copyRecordPage(dashboard);
    print.querySelectorAll('[hidden], details:not([open]) > :not(summary)').forEach(element => element.remove());
    if (!compact) {
      print.querySelectorAll(':scope > :is(.diary-index, .diary-summary)').forEach(element => element.remove());
      print.style.gridTemplateRows = getComputedStyle(dashboard).gridTemplateRows;
    }
    sheet.append(print);

    const calendar = dashboard.querySelector('.calendar-table');
    const printedCalendar = print.querySelector('.calendar-table');
    if (!printedCalendar) return () => sheet.cloneNode(true);

    // Each strip only paints the calendar cells that intersect its piece of the paper.
    const tableLeft = calendar.offsetLeft - (compact ? 0 : width);
    const cells = [...calendar.querySelectorAll('th, td')].map(cell => {
      const left = cell.offsetLeft;
      const cellWidth = cell.offsetWidth;
      const element = cell.cloneNode(true);
      Object.assign(element.style, {left: `${left}px`, top: `${cell.offsetTop}px`,
        width: `${cellWidth}px`, height: `${cell.offsetHeight}px`});
      return {element, left: tableLeft + left, right: tableLeft + left + cellWidth};
    });
    printedCalendar.classList.add('record-calendar-print');
    printedCalendar.style.height = `${calendar.offsetHeight}px`;
    for (const row of printedCalendar.rows) row.replaceChildren();
    while (printedCalendar.tBodies[0].rows.length > 1) printedCalendar.tBodies[0].deleteRow(-1);

    return (index) => {
      const copy = sheet.cloneNode(true);
      const table = copy.querySelector('.record-calendar-print');
      const start = width * index / leafSections.length - 2;
      const end = width * (index + 1) / leafSections.length + 2;
      for (const {element, left, right} of cells) {
        if (right < start || left > end) continue;
        const group = element.tagName === 'TH' ? table.tHead : table.tBodies[0];
        group.rows[0].append(element.cloneNode(true));
      }
      return copy;
    };
  }

  window.playRecordTurn = async ({opening = false, closing = false, backwards = false, outgoingPages = []}) => {
    const changingSection = opening || closing;
    playPaperSound();
    if (reducedMotion.matches || !recordFrame.animate) return;
    const duration = changingSection ? 720 : 680;
    const animations = [];
    const animate = (element, frames, options = {}) => {
      animations.push(element.animate(frames, {duration, fill: 'both', ...options}));
    };

    recordTurn.hidden = false;
    diary.dataset.pageTurn = '';
    diary.style.setProperty('--diary-tilt-strength', '0deg');

    try {
      const [oldLeft, oldRight] = outgoingPages;
      const [newLeft, newRight] = recordPages;
      const compact = matchMedia('(max-width: 880px)').matches;
      const rightOrCompact = compact ? newLeft : newRight;
      const front = backwards ? rightOrCompact : (compact ? oldLeft : oldRight) ?? rightOrCompact;
      const back = backwards ? oldLeft ?? newLeft : newLeft;
      const width = parseFloat(getComputedStyle(recordLeaf).width);
      const frontCopy = changingSection ? null : copyRecordPage(front);
      const frontPage = changingSection ? dashboardPrint(compact, width) : () => frontCopy.cloneNode(true);
      const backPage = copyRecordPage(back);
      const stationary = compact ? (backwards ? oldLeft : null) : backwards ? oldRight : oldLeft;
      if (stationary) {
        underpage.classList.toggle('record-underpage-right', backwards);
        underpage.replaceChildren(copyRecordPage(stationary));
        if (compact) {
          animate(underpage, [
            {clipPath: 'inset(0 0 0 0)'},
            {clipPath: 'inset(0 0 0 0)', offset: .42, easing: 'ease-in-out'},
            {clipPath: 'inset(0 0 0 100%)'}
          ]);
        }
      }
      const turnDirection = backwards ? 'reverse' : 'normal';
      const motion = pageTurnFrames(width);
      leafSections.forEach((section, index) => {
        section.children[0].append(frontPage(index));
        section.children[1].append(backPage.cloneNode(true));
        animate(section, motion.sections[index], {direction: turnDirection});
      });
      animate(recordShadow, motion.shadow, {direction: turnDirection});
      if (changingSection) {
        if (!compact) {
          // Keep the stationary page in the book while the printed face sweeps over it.
          for (const page of [...dashboardRight, newLeft]) animate(page, [{opacity: 0}, {opacity: 0}]);
        } else if (opening) {
          animate(dashboard, [{opacity: 0}, {opacity: 0}]);
        } else {
          for (const page of recordPages) animate(page, [{opacity: 1}, {opacity: 0, offset: .48}, {opacity: 0}]);
        }
        animate(recordToolbar, [{opacity: 0}, {opacity: 0, offset: .82}, {opacity: 1}],
          {direction: turnDirection});
      }
      await Promise.allSettled(animations.map((animation) => animation.finished));
    } finally {
      recordTurn.hidden = true;
      animations.forEach((animation) => animation.cancel());
      underpage.replaceChildren();
      for (const section of leafSections) {
        section.children[0].replaceChildren();
        section.children[1].replaceChildren();
      }
      delete diary.dataset.pageTurn;
    }
  };
})();
