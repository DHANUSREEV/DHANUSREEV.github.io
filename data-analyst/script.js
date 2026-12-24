/* Progressive enhancement. All content remains readable if CDN libraries fail. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const scenes = $$('.scene');
  const heroScene = $('.hero');
  const progressBar = $('.progress span');
  const storyText = $('.story-text').textContent;
  const rail = $$('.scene-rail a');
  const nav = $('#main-nav');
  let lenis = null, galleryTrigger = null, galleryTween = null;
  let activeScene = -1, activeProject = 0, frame = 0, toastTimer = 0;

  function toast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }
  function themeLabel() {
    $('#theme-toggle').setAttribute('aria-label', 'Switch to ' + (root.dataset.theme === 'dark' ? 'light' : 'dark') + ' theme');
  }
  try {
    const saved = localStorage.getItem('dhanusree-theme');
    if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  } catch (_) {}
  themeLabel();
  $('#theme-toggle').addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('dhanusree-theme', root.dataset.theme); } catch (_) {}
    themeLabel();
    refreshChartTheme();
    toast('Theme updated');
  });
  function setMenu(open) {
    nav.classList.toggle('open', open);
    $('#menu-toggle').setAttribute('aria-expanded', String(open));
  }
  $('#menu-toggle').addEventListener('click', () => setMenu(!nav.classList.contains('open')));

  // The opening curtain types the name, zooms, then reveals the first page.
  const intro = $('.intro-overlay');
  const introBackground = $$('header, main, footer, .scene-rail, .quick-contact');
  let introDone = false, introFrameId = 0, introTimeout = 0;
  function finishIntro() {
    if (introDone) return;
    introDone = true;
    if (introFrameId) cancelAnimationFrame(introFrameId);
    clearTimeout(introTimeout);
    intro.hidden = true;
    introBackground.forEach(el => { el.inert = false; });
    heroScene.classList.add('hero-ready');
  }
  if (!motion.matches && !sessionStorageSafe('portfolio-intro')) {
    intro.hidden = false;
    introBackground.forEach(el => { el.inert = true; });
    $('#skip-intro').focus({ preventScroll: true });
    const start = performance.now(), name = 'Dhanusree V';
    function openingFrame(now) {
      if (introDone) return;
      const elapsed = now - start;
      const count = Math.floor(clamp((elapsed - 250) / 850, 0, 1) * name.length);
      $('#opening-typed').textContent = name.slice(0, count);
      if (elapsed >= 1150) intro.classList.add('zoom-away');
      if (elapsed >= 2150) finishIntro();
      else introFrameId = requestAnimationFrame(openingFrame);
    }
    introFrameId = requestAnimationFrame(openingFrame);
    introTimeout = setTimeout(finishIntro, 2500);
    $('#skip-intro').addEventListener('click', finishIntro, { once: true });
    try { sessionStorage.setItem('portfolio-intro', 'seen'); } catch (_) {}
  } else finishIntro();

  // The supplied introduction is played only after an explicit visitor action.
  const introAudio = $('#intro-audio');
  const introButton = $('#intro-audio-toggle');
  const introSeek = $('#intro-audio-seek');
  const introTime = $('#intro-audio-time');
  const player = $('.intro-player');
  function audioTime(seconds) {
    if (!Number.isFinite(seconds)) return '0:00';
    const whole = Math.max(0, Math.floor(seconds));
    return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
  }
  function updateAudio() {
    const duration = Number.isFinite(introAudio.duration) ? introAudio.duration : 0;
    const current = Number.isFinite(introAudio.currentTime) ? introAudio.currentTime : 0;
    introSeek.value = duration ? Math.round(current / duration * 1000) : 0;
    introSeek.style.setProperty('--audio-progress', (duration ? current / duration * 100 : 0) + '%');
    introTime.textContent = audioTime(current) + ' / ' + audioTime(duration);
    introButton.textContent = introAudio.paused ? 'Play introduction' : 'Pause introduction';
    introButton.setAttribute('aria-pressed', String(!introAudio.paused));
  }
  introButton.addEventListener('click', async () => {
    if (introAudio.paused) {
      try { await introAudio.play(); }
      catch (_) { toast('Audio could not be played. Please try again.'); }
    } else introAudio.pause();
  });
  introSeek.addEventListener('input', () => {
    if (Number.isFinite(introAudio.duration)) introAudio.currentTime = Number(introSeek.value) / 1000 * introAudio.duration;
    updateAudio();
  });
  ['loadedmetadata', 'timeupdate', 'play', 'pause', 'ended'].forEach(event => introAudio.addEventListener(event, updateAudio));
  introAudio.addEventListener('play', () => player.classList.add('is-playing'));
  ['pause', 'ended'].forEach(event => introAudio.addEventListener(event, () => player.classList.remove('is-playing')));
  // Video is optional and never starts with audible autoplay.
  const portrait = $('.portrait-stage');
  const portraitVideo = $('video', portrait);
  const portraitPlay = $('.portrait-play');
  if (portrait.dataset.video) {
    portraitVideo.src = portrait.dataset.video;
    portraitPlay.hidden = false;
    portraitPlay.addEventListener('click', async () => {
      portraitVideo.hidden = false;
      $('img', portrait).hidden = true;
      try { await portraitVideo.play(); }
      catch (_) { toast('Press play on the video to start the introduction.'); }
      portraitPlay.hidden = true;
    });
    portraitVideo.addEventListener('error', () => {
      portraitVideo.hidden = true;
      $('img', portrait).hidden = false;
      portraitPlay.hidden = true;
      toast('Introduction video is unavailable.');
    });
  }
  function sessionStorageSafe(key) {
    try { return sessionStorage.getItem(key); } catch (_) { return null; }
  }

  // Count up real figures when visible. Static HTML already contains the final values.
  const counted = new WeakSet();
  function countUp(el) {
    if (counted.has(el) || motion.matches) return;
    counted.add(el);
    const end = Number(el.dataset.count), decimals = Number(el.dataset.decimals || 0), suffix = el.dataset.suffix || '';
    const start = performance.now();
    function step(now) {
      const p = clamp((now - start) / 800, 0, 1);
      el.textContent = (end * (1 - Math.pow(1 - p, 3))).toFixed(decimals) + (p >= 1 ? suffix : '');
      if (p < 1 && !motion.matches) requestAnimationFrame(step);
      else el.textContent = end.toFixed(decimals) + suffix;
    }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      if (entry.target.matches('[data-count]')) countUp(entry.target);
      else entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    }), { threshold: .15 });
    $$('[data-count], .case, .timeline li').forEach(el => observer.observe(el));
  }

  // Scroll state is batched into one animation frame.
  function updateScroll() {
    frame = 0;
    const height = document.documentElement.scrollHeight - innerHeight;
    const progress = height > 0 ? clamp(scrollY / height, 0, 1) : 0;
    const heroRect = heroScene.getBoundingClientRect();
    const timeline = $('.timeline');
    const rect = timeline.getBoundingClientRect();
    let current = 0;
    scenes.forEach((scene, i) => {
      if (scene.getBoundingClientRect().top <= innerHeight * .4) current = i;
    });
    if (current !== activeScene) {
      activeScene = current;
      rail.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
      $$('.main-nav a').forEach(a => a.hash === '#' + scenes[current].id ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
    }
    progressBar.style.transform = 'scaleX(' + progress + ')';
    if (!motion.matches && heroRect.bottom > 0) {
      heroScene.style.setProperty('--aurora-scroll', clamp(-heroRect.top * .08, -50, 0) + 'px');
    }
    timeline.style.setProperty('--timeline-progress', String(clamp((innerHeight * .8 - rect.top) / Math.max(1, rect.height), 0, 1)));
  }
  function scheduleScroll() { if (!frame) frame = requestAnimationFrame(updateScroll); }
  addEventListener('scroll', scheduleScroll, { passive: true });
  addEventListener('resize', scheduleScroll);
  updateScroll();

  // A read-only SQL demo over the exact skills listed in the portfolio.
  const toolkit = [
    ['Python','Data'],['SQL','Data'],['PostgreSQL','Data'],['Data collection','Data'],
    ['Power BI','Visualization'],['AWS','Cloud'],['Microsoft Azure','Cloud'],
    ['Git/GitHub','Tools'],['Postman','Tools'],['Linux','Tools'],['Agile','Tools'],['Technical documentation','Tools'],
    ['Data cleaning','Data'],['Exploratory data analysis','Data'],['Log analysis','Data'],['Data quality checks','Data'],['Data modeling','Data'],['Java','Tools'],['Windows','Tools']
  ];
  const nodes = $$('.skill-card');
  const skillUsage = {
    'Python': 'Used in VibeTrace and the AWS CI/CD Pipeline.',
    'SQL': 'Used for NeuroBridge dashboard queries.',
    'PostgreSQL': 'Used for VibeTrace vector storage and the NeuroBridge data model.',
    'Power BI': 'Part of my data analysis foundation and visualization toolkit.',
    'AWS': 'Used in the AWS CI/CD Pipeline.',
    'Data collection': 'Part of my foundation in data analysis.'
  };
  function selectSkill(name) {
    const row = toolkit.find(([skill]) => skill === name);
    if (!row) return;
    nodes.forEach(node => {
      node.classList.toggle('active', node.dataset.skill === name);
      node.setAttribute('aria-pressed', String(node.dataset.skill === name));
    });
    $('#skill-name').textContent = row[0];
    $('#skill-category').textContent = '/ ' + row[1];
    $('#skill-usage').textContent = skillUsage[name] || 'Listed in my ' + row[1].toLowerCase() + ' toolkit.';
  }
  nodes.forEach(node => node.addEventListener('click', () => selectSkill(node.dataset.skill)));
  $$('[data-skill-filter]').forEach(button => {
    button.addEventListener('click', () => {
      const category = button.dataset.skillFilter;
      $$('[data-skill-filter]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      nodes.forEach(node => { node.hidden = category !== 'All' && node.dataset.category !== category; });
      const selected = nodes.find(node => node.getAttribute('aria-pressed') === 'true');
      if (!selected || selected.hidden) {
        const first = nodes.find(node => !node.hidden);
        if (first) selectSkill(first.dataset.skill);
      }
    });
  });
  selectSkill('Python');
  const queries = {
    all: { sql: 'SELECT skill FROM toolkit;', rows: toolkit },
    data: { sql: "SELECT skill FROM toolkit WHERE category = 'Data';", rows: toolkit.filter(r => r[1] === 'Data') },
    cloud: { sql: "SELECT skill FROM toolkit WHERE category = 'Cloud';", rows: toolkit.filter(r => r[1] === 'Cloud') }
  };
  let queryRun = 0;
  function runQuery(key) {
    const query = queries[key];
    if (!query) return;
    const run = ++queryRun;
    $('#query-code').textContent = query.sql;
    $$('.query-actions button').forEach(b => {
      b.classList.toggle('active', b.dataset.query === key);
      b.setAttribute('aria-pressed', String(b.dataset.query === key));
    });
    const results = $('#query-results');
    results.setAttribute('aria-busy', 'true');
    results.textContent = 'skill\n------------------------';
    query.rows.forEach(([skill], i) => {
      setTimeout(() => {
        if (run !== queryRun) return;
        results.textContent += '\n' + skill;
        if (i === query.rows.length - 1) {
          results.textContent += '\n(' + query.rows.length + ' rows)';
          results.setAttribute('aria-busy', 'false');
        }
      }, motion.matches ? 0 : i * 65);
    });
  }
  $$('.query-actions button').forEach(b => b.addEventListener('click', () => runQuery(b.dataset.query)));
  runQuery('all');

  // Report slicers and pages are driven by the same listed toolkit records.
  const report = $('#portfolio-report');
  const reportHost = $('#report-host');
  const reportDialog = $('#report-dialog');
  const categoryColors = ['#a3162f', '#73132d', '#b75a69', '#e0ad9c'];
  const categories = ['Data', 'Visualization', 'Cloud', 'Tools'];
  let reportCategory = 'All';
  function filterReport(category) {
    reportCategory = category;
    $$('[data-report-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.reportFilter === category)));
    $$('[data-bar-category]').forEach(bar => { bar.hidden = category !== 'All' && bar.dataset.barCategory !== category; });
    const count = category === 'All' ? toolkit.length : toolkit.filter(row => row[1] === category).length;
    $('#report-selection').textContent = category === 'All'
      ? 'Showing all ' + count + ' listed skills.'
      : 'Showing ' + count + ' listed ' + category.toLowerCase() + ' skills.';
    $('#report-donut-count').textContent = count;
    $('#report-donut-sub').textContent = category === 'All' ? 'All listed skills' : category + ' selection';
    $('#skill-chart').setAttribute('aria-label', category === 'All'
      ? 'Data 9, Visualization 1, Cloud 2, Tools 7'
      : category + ': ' + count + ' listed skills');
    const donut = $('.report-donut');
    donut.style.background = category === 'All' ? '' : categoryColors[categories.indexOf(category)];
    const chart = chartInstances.skills;
    if (chart) {
      chart.data.datasets[0].data = categories.map(cat => category === 'All' || category === cat
        ? toolkit.filter(row => row[1] === cat).length : 0);
      chart.update(motion.matches ? 'none' : undefined);
    }
  }
  const assessmentEntities = {
    profiles: ['Profiles', 'Profiles connect quiz results and manager feedback in the assessment model.'],
    results: ['Quiz results', 'Quiz results are related to profiles and can be included in dashboard queries.'],
    feedback: ['Manager feedback', 'Manager feedback is linked to profiles alongside quiz results.']
  };
  $$('[data-entity-view]').forEach(button => {
    button.addEventListener('click', () => {
      const key = button.dataset.entityView;
      const entity = assessmentEntities[key];
      if (!entity) return;
      $$('[data-entity-view]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      $('#report-entity-title').textContent = entity[0];
      $('#report-entity-description').textContent = entity[1];
    });
  });
  $$('[data-report-filter]').forEach(button => button.addEventListener('click', () => filterReport(button.dataset.reportFilter)));
  $$('[data-report-page]').forEach(button => {
    button.addEventListener('click', () => {
      const page = button.dataset.reportPage;
      $$('[data-report-page]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      $$('[data-report-panel]').forEach(panel => { panel.hidden = panel.dataset.reportPanel !== page; });
      if (page === 'toolkit') requestAnimationFrame(() => chartInstances.skills?.resize());
    });
  });
  $('#report-expand').addEventListener('click', () => {
    $('#report-dialog-content').append(report);
    reportDialog.showModal();
    requestAnimationFrame(() => chartInstances.skills?.resize());
  });
  $('#report-close').addEventListener('click', () => reportDialog.close());
  reportDialog.addEventListener('close', () => {
    reportHost.append(report);
    requestAnimationFrame(() => chartInstances.skills?.resize());
  });
  report.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]') && reportDialog.open) reportDialog.close();
  });

  // Project interfaces are interactive concepts. The expanded view keeps the selected pane.
  function selectAppPane(ui, key) {
    $$('.app-tabs button', ui).forEach(button => button.setAttribute('aria-pressed', String(button.dataset.appTab === key)));
    $$('[data-app-pane]', ui).forEach(pane => { pane.hidden = pane.dataset.appPane !== key; });
  }
  document.addEventListener('click', event => {
    const tab = event.target.closest('[data-app-tab]');
    if (tab) selectAppPane(tab.closest('.app-ui'), tab.dataset.appTab);
    const expand = event.target.closest('[data-open-app]');
    if (expand) {
      const visual = expand.closest('.case-visual');
      const ui = visual.querySelector('.app-ui, .project-screenshot');
      $('#app-dialog-content').replaceChildren(ui.cloneNode(true));
      $('#app-dialog-title').textContent = visual.closest('.case').querySelector('h3').textContent + ' interface';
      $('#app-dialog').showModal();
    }
  });
  $('#app-close').addEventListener('click', () => $('#app-dialog').close());

  // Horizontal gallery: native scroll on small screens, pinned GSAP scene on large screens.
  const viewport = $('#gallery-viewport');
  const cards = $$('.case', viewport);
  const track = $('.gallery-track');
  const stage = $('.gallery-stage');
  const table = $('.project-table');
  const tableToggle = $('#table-toggle');
  function setProject(index) {
    activeProject = clamp(index, 0, cards.length - 1);
    $('#project-position').textContent = String(activeProject + 1).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0');
    $('#project-prev').disabled = activeProject === 0;
    $('#project-next').disabled = activeProject === cards.length - 1;
  }
  function goToProject(index) {
    index = clamp(index, 0, cards.length - 1);
    if (galleryTrigger) {
      const p = index / (cards.length - 1);
      const y = galleryTrigger.start + p * (galleryTrigger.end - galleryTrigger.start);
      scrollToY(y);
    } else {
      viewport.scrollTo({ left: cards[index].offsetLeft - cards[0].offsetLeft, behavior: motion.matches ? 'auto' : 'smooth' });
    }
    setProject(index);
  }
  viewport.addEventListener('scroll', () => {
    if (galleryTrigger) return;
    let best = 0;
    cards.forEach((card, i) => {
      if (Math.abs(card.offsetLeft - cards[0].offsetLeft - viewport.scrollLeft) <
          Math.abs(cards[best].offsetLeft - cards[0].offsetLeft - viewport.scrollLeft)) best = i;
    });
    setProject(best);
  }, { passive: true });
  $('#project-prev').addEventListener('click', () => goToProject(activeProject - 1));
  $('#project-next').addEventListener('click', () => goToProject(activeProject + 1));
  setProject(0);
  function destroyGallery() {
    if (galleryTrigger) { galleryTrigger.kill(); galleryTrigger = null; }
    if (galleryTween) { galleryTween.kill(); galleryTween = null; }
    if (window.gsap) window.gsap.set(track, { clearProps: 'transform' });
    stage.classList.remove('pinned');
  }
  function setupGallery() {
    destroyGallery();
    if (!window.gsap || !window.ScrollTrigger || motion.matches || tableToggle.checked ||
        !matchMedia('(min-width: 1100px) and (min-height: 760px)').matches) return;
    const neededHeight = track.offsetHeight + $('.gallery-heading').offsetHeight + $('.gallery-footer').offsetHeight + $('.site-header').offsetHeight + 64;
    if (neededHeight > innerHeight) return;
    const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
    stage.classList.add('pinned');
    viewport.scrollLeft = 0;
    galleryTween = gsap.to(track, {
      x: () => -distance(), ease: 'none',
      scrollTrigger: {
        trigger: stage, start: 'top ' + parseInt(getComputedStyle(root).getPropertyValue('--header')),
        end: () => '+=' + distance(), pin: true, scrub: .6, invalidateOnRefresh: true,
        onUpdate: self => setProject(Math.round(self.progress * (cards.length - 1)))
      }
    });
    galleryTrigger = galleryTween.scrollTrigger;
    ScrollTrigger.refresh();
  }
  tableToggle.addEventListener('change', () => {
    destroyGallery();
    viewport.hidden = tableToggle.checked;
    $('.gallery-controls').hidden = tableToggle.checked;
    table.hidden = !tableToggle.checked;
    if (!tableToggle.checked) setupGallery();
    else scrollToY($('#projects').getBoundingClientRect().top + scrollY - $('.site-header').offsetHeight);
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });

  function scrollToY(y) {
    if (lenis) lenis.scrollTo(y, { immediate: motion.matches });
    else window.scrollTo({ top: y, behavior: motion.matches ? 'auto' : 'smooth' });
  }
  function navigate(hash) {
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return false;
    setMenu(false);
    closeHire();
    const index = cards.indexOf(target);
    if (index >= 0) {
      if (tableToggle.checked) { tableToggle.checked = false; tableToggle.dispatchEvent(new Event('change')); }
      if (galleryTrigger) goToProject(index);
      else {
        scrollToY($('#projects').getBoundingClientRect().top + scrollY - $('#main-nav').closest('header').offsetHeight);
        goToProject(index);
      }
    } else scrollToY(target.getBoundingClientRect().top + scrollY - $('.site-header').offsetHeight - 10);
    history.pushState(null, '', hash);
    return true;
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (navigate(link.hash)) event.preventDefault();
  });

  // Command palette and native dialogs provide focus trapping and Escape support.
  const command = $('#command-dialog'), resume = $('#resume-dialog'), image = $('#image-dialog');
  const destinations = [
    ...scenes.map(s => [s.dataset.scene, '#' + s.id]),
    ['VibeTrace', '#vibetrace'], ['NeuroBridge', '#neurobridge'], ['AWS CI/CD Pipeline', '#aws-pipeline']
  ];
  function renderCommands() {
    const query = $('#command-search').value.toLowerCase().trim();
    const list = $('#command-list');
    list.replaceChildren();
    destinations.filter(([name]) => name.toLowerCase().includes(query)).forEach(([name, hash]) => {
      const a = document.createElement('a');
      a.href = hash; a.textContent = name;
      a.addEventListener('click', event => { event.preventDefault(); command.close(); navigate(hash); });
      list.append(a);
    });
    if (!list.children.length) list.textContent = 'No matching scenes or projects.';
  }
  function openCommand() {
    $('#command-search').value = '';
    renderCommands();
    command.showModal();
    $('#command-search').focus();
  }
  $('#command-open').addEventListener('click', openCommand);
  $('#command-search').addEventListener('input', renderCommands);
  $('#command-search').addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      const first = $('#command-list a');
      if (first) { event.preventDefault(); first.click(); }
    }
  });
  $('#resume-open').addEventListener('click', () => resume.showModal());
  $$('[data-close]').forEach(b => b.addEventListener('click', () => document.getElementById(b.dataset.close).close()));
  $$('dialog').forEach(dialog => {
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { if (lenis) lenis.start(); });
    dialog.addEventListener('toggle', () => { if (dialog.open && lenis) lenis.stop(); });
  });
  // Pause smooth scrolling while a modal is open.
  const originalShowModal = HTMLDialogElement.prototype.showModal;
  if (originalShowModal) {
    $$('dialog').forEach(dialog => {
      new MutationObserver(() => { if (dialog.open && lenis) lenis.stop(); }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
    });
  }
  $$('.case-visual[data-project-src]').forEach(visual => {
    if (!visual.dataset.projectSrc) return;
    const img = new Image();
    img.className = 'project-screenshot'; img.loading = 'lazy'; img.decoding = 'async';
    img.alt = visual.dataset.projectAlt || 'Project interface screenshot';
    img.src = visual.dataset.projectSrc;
    visual.querySelector('.app-ui').replaceWith(img);
    visual.querySelector('.app-caption span').textContent = 'Project screenshot';
  });
  $$('.dashboard-tile').forEach(tile => {
    // Set data-src and data-alt on a tile to enable its screenshot.
    if (!tile.dataset.src) { tile.hidden = true; return; }
    tile.closest('.uploaded-gallery').hidden = false;
    if (tile.dataset.src) {
      const img = new Image();
      img.loading = 'lazy'; img.decoding = 'async'; img.alt = tile.dataset.alt || 'Power BI dashboard';
      img.src = tile.dataset.src;
      $('.tile-art', tile).replaceChildren(img);
    }
    tile.addEventListener('click', () => {
      $('#image-title').textContent = $('.tile-caption b', tile).textContent;
      const content = $('#image-content');
      content.replaceChildren($('.tile-art', tile).cloneNode(true));
      if (!tile.dataset.src) {
        const note = document.createElement('p');
        note.className = 'muted small'; note.textContent = 'Illustrative placeholder. Add a Power BI screenshot to replace it.';
        content.append(note);
      }
      image.showModal();
    });
  });

  function closeHire() {
    $('#hire-card').hidden = true;
    $('#hire-toggle').setAttribute('aria-expanded', 'false');
  }
  $('#hire-toggle').addEventListener('click', () => {
    const open = $('#hire-card').hidden;
    $('#hire-card').hidden = !open;
    $('#hire-toggle').setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.quick-contact')) closeHire();
    if (!event.target.closest('.header-inner')) setMenu(false);
  });
  $('#copy-email').addEventListener('click', async () => {
    const email = 'dhanussrree@gmail.com';
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(email);
      toast('Email copied!');
    } catch (_) {
      const field = document.createElement('textarea');
      field.value = email; field.style.position = 'fixed'; field.style.opacity = '0';
      document.body.append(field); field.select();
      const copied = document.execCommand('copy'); field.remove();
      toast(copied ? 'Email copied!' : 'Email: ' + email);
    }
  });
  $('#contact-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const subject = 'Portfolio enquiry from ' + form.get('name');
    const body = form.get('message') + '\n\n' + form.get('name') + '\n' + form.get('email');
    location.href = 'mailto:dhanussrree@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    toast('Email draft requested');
    burst();
  });
  function burst() {
    if (motion.matches) return;
    const container = $('#burst');
    container.replaceChildren();
    for (let i = 0; i < 14; i++) {
      const bit = document.createElement('i');
      const angle = i / 14 * Math.PI * 2, distance = 70 + Math.random() * 90;
      container.append(bit);
      const animation = bit.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + Math.cos(angle) * distance + 'px,' + Math.sin(angle) * distance + 'px) scale(.2)', opacity: 0 }
      ], { duration: 650, easing: 'ease-out' });
      animation.onfinish = () => bit.remove();
    }
  }
  let typed = '';
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault(); if (!command.open) openCommand(); return;
    }
    if (event.key === 'Escape') { setMenu(false); closeHire(); }
    if (event.target.matches('input,textarea,[contenteditable]') || event.ctrlKey || event.metaKey || event.altKey || $('dialog[open]')) return;
    if (event.key.length === 1) {
      typed = (typed + event.key.toLowerCase()).slice(-4);
      if (typed === 'data') { burst(); typed = ''; }
    }
  });

  viewport.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      goToProject(activeProject + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  document.addEventListener('pointerdown', event => {
    const button = event.target.closest('.btn');
    if (!button || motion.matches) return;
    const rect = button.getBoundingClientRect(), ripple = document.createElement('i');
    ripple.className = 'ripple';
    ripple.style.left = event.clientX - rect.left + 'px';
    ripple.style.top = event.clientY - rect.top + 'px';
    button.append(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
  }, { passive: true });

  // Fine-pointer effects use transforms and are disabled on touch and reduced motion.
  const glow = $('.cursor-glow');
  let hoverCard = null, pointerFrame = 0, pointer = null;
  function paintPointer() {
    pointerFrame = 0;
    if (!pointer || motion.matches || !finePointer.matches) return;
    const { x, y, target } = pointer;
    glow.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)';
    glow.classList.add('visible');
    glow.classList.toggle('over', !!target.closest('a,button,input,textarea'));
    const card = target.closest('.glass');
    if (hoverCard && hoverCard !== card) hoverCard.classList.remove('tilt-active');
    hoverCard = card;
    if (card) {
      const r = card.getBoundingClientRect(), px = clamp((x - r.left) / r.width, 0, 1), py = clamp((y - r.top) / r.height, 0, 1);
      card.style.setProperty('--spot-x', px * 100 + '%');
      card.style.setProperty('--spot-y', py * 100 + '%');
      card.style.setProperty('--rx', (0.5 - py) * 4 + 'deg');
      card.style.setProperty('--ry', (px - .5) * 4 + 'deg');
      card.classList.add('tilt-active');
    }
    const magnetic = target.closest('.magnetic');
    $$('.magnetic').forEach(b => { if (b !== magnetic) { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); } });
    if (magnetic) {
      const r = magnetic.getBoundingClientRect();
      magnetic.style.setProperty('--mx', (x - r.left - r.width / 2) * .12 + 'px');
      magnetic.style.setProperty('--my', (y - r.top - r.height / 2) * .12 + 'px');
    }
    heroScene.style.setProperty('--aurora-x', (x / innerWidth - .5) * 16 + 'px');
    heroScene.style.setProperty('--aurora-y', (y / innerHeight - .5) * 12 + 'px');
  }
  document.addEventListener('pointermove', event => {
    if (!finePointer.matches || motion.matches) return;
    pointer = { x: event.clientX, y: event.clientY, target: event.target };
    if (!pointerFrame) pointerFrame = requestAnimationFrame(paintPointer);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    glow.classList.remove('visible');
    hoverCard?.classList.remove('tilt-active');
    $$('.magnetic').forEach(b => { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); });
  });

  // Load pinned CDN versions after first paint. Failure leaves the native experience intact.
  function loadScript(url, timeout = 4500) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      let done = false;
      const timer = setTimeout(() => { done = true; reject(new Error('CDN timeout')); }, timeout);
      script.src = url; script.async = true;
      script.onload = () => { if (!done) { clearTimeout(timer); resolve(); } };
      script.onerror = () => { if (!done) { clearTimeout(timer); reject(new Error('CDN unavailable')); } };
      document.head.append(script);
    });
  }
  let motionEnabled = false;
  const lenisTick = time => { if (lenis) lenis.raf(time * 1000); };
  function enableMotion() {
    if (!window.gsap || !window.ScrollTrigger || motion.matches || motionEnabled) return;
    motionEnabled = true;
    gsap.registerPlugin(ScrollTrigger);
    setupGallery();
    // Keep the portrait stable while the visitor uses video controls.
    // Word highlighting is a progressive enhancement of the story paragraph.
    const story = $('.story-text'), words = storyText.split(' ');
    story.replaceChildren();
    const accessible = document.createElement('span');
    accessible.className = 'sr-only';
    accessible.textContent = storyText;
    story.append(accessible);
    const wordSpans = words.map((word, i) => {
      const span = document.createElement('span'); span.textContent = word + (i < words.length - 1 ? ' ' : '');
      span.setAttribute('aria-hidden', 'true'); story.append(span);
      return span;
    });
    gsap.fromTo(wordSpans, { opacity: .65 }, {
      opacity: 1, stagger: .025, ease: 'none',
      scrollTrigger: { trigger: story, start: 'top 85%', end: 'bottom 45%', scrub: .4 }
    });
    gsap.utils.toArray('.wave-line, .diagram-lines').forEach(path => {
      const length = path.getTotalLength ? path.getTotalLength() : 600;
      gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, {
        strokeDashoffset: 0, duration: 1, scrollTrigger: { trigger: path.closest('.case'), start: 'top 85%', once: true }
      });
    });
    gsap.to('.pipeline-track i', { xPercent: 400, duration: 1.8, repeat: -1, ease: 'none' });
    if (window.Lenis && finePointer.matches) {
      lenis = new Lenis({ smoothWheel: true, duration: 1, anchors: false });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(lenisTick);
      gsap.ticker.lagSmoothing(0);
    }
    addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(setupGallery, 180); });
    ScrollTrigger.refresh();
  }
  let resizeTimer;
  async function loadMotion() {
    if (motion.matches || !finePointer.matches || innerWidth < 761) return;
    if (window.gsap && window.ScrollTrigger) { enableMotion(); return; }
    try {
      await loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js');
      await Promise.all([
        loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js'),
        loadScript('https://cdn.jsdelivr.net/npm/lenis@1.1.20/dist/lenis.min.js').catch(() => {})
      ]);
      enableMotion();
    } catch (_) { /* Native scroll and static scenes remain available. */ }
  }
  if ('requestIdleCallback' in window) requestIdleCallback(loadMotion, { timeout: 1200 });
  else setTimeout(loadMotion, 350);

  // Load Chart.js near either chart, and initialize each chart only when needed.
  let chartPromise;
  const chartInstances = {};
  function chartInk() { return getComputedStyle(root).getPropertyValue('--accent-text').trim(); }
  function refreshChartTheme() {
    const chart = chartInstances.journey;
    if (!chart) return;
    const ink = chartInk();
    chart.data.datasets[0].borderColor = ink;
    chart.options.scales.x.ticks.color = ink;
    chart.options.scales.y.ticks.color = ink;
    chart.update('none');
  }
  function loadChart(kind) {
    if (!chartPromise) {
      chartPromise = loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js')
        .then(() => window.Chart).catch(() => null);
    }
    chartPromise.then(ChartClass => {
      if (!ChartClass || chartInstances[kind]) return;
      const animation = motion.matches ? false : { duration: 700 };
      if (kind === 'skills') {
        chartInstances.skills = new ChartClass($('#skill-chart'), {
          type: 'doughnut',
          data: { labels: ['Data','Visualization','Cloud','Tools'], datasets: [{ data: [9,1,2,7], backgroundColor: ['#a3162f','#73132d','#b75a69','#e0ad9c'], borderWidth: 0 }] },
          options: { responsive: true, maintainAspectRatio: false, cutout: '62%', animation, plugins: { legend: { display: false }, tooltip: { enabled: false } } }
        });
        filterReport(reportCategory);
      } else {
        chartInstances.journey = new ChartClass($('#timeline-chart'), {
          type: 'line',
          data: { labels: ['2025','2026','2027*'], datasets: [{ label: 'Listed milestones', data: [2,2,1], borderColor: chartInk(), backgroundColor: 'rgba(163,22,47,.12)', fill: true, tension: .25, pointRadius: 4 }] },
          options: { responsive: true, maintainAspectRatio: false, animation, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max: 3, ticks: { stepSize: 1, color: chartInk() } }, x: { grid: { display: false }, ticks: { color: chartInk() } } } }
        });
        $('.timeline-chart-wrap').classList.add('chart-loaded');
      }
    });
  }
  if ('IntersectionObserver' in window) {
    const chartObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          loadChart(entry.target.id === 'dashboards' ? 'skills' : 'journey');
          chartObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '400px' });
    chartObserver.observe($('#dashboards'));
    chartObserver.observe($('#journey'));
  }
  motion.addEventListener('change', () => {
    if (motion.matches) {
      if (window.gsap) {
        gsap.ticker.remove(lenisTick);
        gsap.killTweensOf('.chart-bars rect, .chart-line, .chart-points circle, .hero-art, .pipeline-track i, .wave-line, .diagram-lines, .story-text span');
        gsap.set('.hero-art, .chart-bars rect, .chart-line, .chart-points circle, .pipeline-track i, .wave-line, .diagram-lines, .story-text span', { clearProps: 'all' });
      }
      motionEnabled = false;
      if (lenis) { lenis.destroy(); lenis = null; }
      if (window.ScrollTrigger) ScrollTrigger.getAll().forEach(t => t.kill());
      destroyGallery();
      finishIntro();
      heroScene.style.removeProperty('--aurora-x'); heroScene.style.removeProperty('--aurora-y');
    } else loadMotion();
  });
})();

