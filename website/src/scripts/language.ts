// Remembers the language somebody chose, and opens the other page at the same chapter.
for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-language]'))
  link.addEventListener('click', () => {
    try {
      localStorage.setItem('language', link.dataset.language ?? '');
    } catch {
      // Without storage public/boot.js still sees that the visitor comes from this site.
    }
    const [first, ...others] = document.querySelectorAll('[data-chapter]');
    const here = [first, ...others].filter((chapter) => chapter?.getBoundingClientRect().top < innerHeight / 2).pop();
    link.hash = here && here !== first ? here.id : '';
  });
