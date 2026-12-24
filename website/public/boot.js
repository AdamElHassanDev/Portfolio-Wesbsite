// Runs before the first paint. Whatever fails here leaves a complete, still page.
(function () {
  var root = document.documentElement;
  var saved = function (name) {
    try {
      return localStorage.getItem(name);
    } catch (e) {}
  };
  try {
    var theme = saved('theme');
    if (theme) root.dataset.theme = theme;

    // Only the plain address chooses a language, and never after a click on this site.
    var language = saved('language') || navigator.language.slice(0, 2);
    if (location.pathname === '/' && /^(ar|fr)$/.test(language) && document.referrer.indexOf(location.origin))
      location.replace('/' + language + '/' + location.search + location.hash);

    var line = navigator.connection || {};
    var still =
      !window.WebGL2RenderingContext ||
      !CSS.supports('height', '1svh') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      line.saveData ||
      /2g/.test(line.effectiveType) ||
      navigator.deviceMemory < 3 ||
      // On low phones the bars of the browser would switch the layout on and off.
      (matchMedia('(pointer: coarse)').matches && innerHeight < 560);
    root.dataset.mode = still ? 'still' : 'live';
  } catch (e) {}
})();
