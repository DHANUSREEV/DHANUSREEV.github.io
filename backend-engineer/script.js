(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sections = [...document.querySelectorAll('main section[id]')];
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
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

