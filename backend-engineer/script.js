(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sections = [...document.querySelectorAll('main section[id]')];
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const meter = document.querySelector('.scroll-meter span');
  const art = document.querySelector('.hero-art');
  let queued = false;
  const paintScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (meter) meter.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    if (!reduceMotion && art && window.innerWidth > 850) {
      const amount = Math.min(1, window.scrollY / 650);
      art.style.transform = `translate3d(0, ${amount * 20}px, 0) scale(${1 + amount * .045})`;
    }
    queued = false;
  };
  window.addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(paintScroll); }
  }, { passive: true });
  window.addEventListener('resize', paintScroll, { passive: true });
  if (!reduceMotion && window.matchMedia('(pointer:fine)').matches) {
    window.addEventListener('pointermove', event => {
      document.documentElement.style.setProperty('--spot-x', `${event.clientX}px`);
      document.documentElement.style.setProperty('--spot-y', `${event.clientY}px`);
    }, { passive: true });
  }
  paintScroll();
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in-view');
        const id = entry.target.id;
        links.forEach(link => link.toggleAttribute('aria-current', link.getAttribute('href') === `#${id}`));
      });
    }, { rootMargin: '-18% 0px -65% 0px' });
    sections.forEach(section => observer.observe(section));
  }
})();

