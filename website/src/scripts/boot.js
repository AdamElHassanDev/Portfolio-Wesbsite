// Runs before the first paint: a plain script, for which every page waits. Whatever fails here leaves a still page.
(function () {
  var data = document.documentElement.dataset;
  var saved = function (name) {
    try {
      return localStorage.getItem(name) || sessionStorage.getItem(name);
    } catch {
      // Some browsers do not let a page keep anything.
    }
  };
  try {
    var theme = saved('theme');
    if (theme) data.theme = theme;
    if (saved('play')) data.play = 'paused';

    // Only the plain address chooses a language, never a click on this site.
    var language = saved('language') || navigator.language.slice(0, 2);
    if (location.pathname === '/' && /^(ar|fr)$/.test(language) && document.referrer.indexOf(location.origin))
      location.replace('/' + language + '/' + location.search + location.hash);

    var line = navigator.connection || {};
    var letters = parseFloat(getComputedStyle(document.documentElement).fontSize);
    var still =
      !window.WebGL2RenderingContext ||
      !CSS.supports('height', '1svh') ||
      // Its pictures are prepared beside the page. Safari can do that since version 16.4.
      !window.OffscreenCanvas ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      line.saveData ||
      line.effectiveType === 'slow-2g' ||
      // The scene finds out itself whether a phone is quick enough. This is for those that would run out of memory.
      navigator.deviceMemory < 2 ||
      // On low phones the bars of the browser would switch the layout. Letters that the device enlarges need more room:
      // above 130 % the words would leave none for the picture.
      (matchMedia('(pointer: coarse)').matches && (innerHeight < 32 * letters || letters > 21));
    data.mode = still ? 'still' : 'live';
  } catch {
    // An old browser: the page stays as it is.
  }
})();
