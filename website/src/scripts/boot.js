// Runs before the first paint: a plain script, for which every page waits. Whatever fails here leaves a still page.
(function () {
  var root = document.documentElement;
  var data = root.dataset;
  var saved = function (name) {
    try {
      return localStorage.getItem(name) || sessionStorage.getItem(name);
    } catch {
      // Some browsers do not let a page keep anything.
    }
  };
  var isFromHere = !document.referrer.indexOf(location.origin);
  try {
    var theme = saved('theme');
    if (theme) data.theme = theme;

    // A pause lasts while somebody walks through this site. Whoever opens the page anew sees the day play.
    var way = performance.getEntriesByType('navigation')[0] || {};
    if (saved('play') && (way.type === 'back_forward' || (way.type !== 'reload' && isFromHere))) data.play = 'paused';

    // Only the plain address chooses a language, never a click on this site.
    var language = saved('language') || navigator.language.slice(0, 2);
    if (location.pathname === '/' && /^(ar|fr)$/.test(language) && !isFromHere)
      location.replace('/' + language + '/' + location.search + location.hash);

    var line = navigator.connection || {};
    var style = getComputedStyle(root);
    var letters = parseFloat(style.fontSize);
    // Safari can enlarge nothing but the letters. Only lengths tell: media queries stay as they are for small ones.
    root.style.outlineOffset = '1rem';
    var alone = parseFloat(style.outlineOffset) > letters + 1;
    root.style.outlineOffset = '';
    var isFinger = matchMedia('(pointer: coarse)').matches;
    var calm =
      !CSS.supports('height', '1svh') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      line.saveData ||
      line.effectiveType === 'slow-2g' ||
      // The texts beside the picture have no room to grow.
      alone ||
      // Letters that the device enlarges need more room: above 130 % the words would leave none for the picture.
      (isFinger && letters > 21);
    // The films of our work: scripts/work.ts.
    data.films = calm || line.effectiveType === '2g' ? 'still' : 'play';
    var still =
      calm ||
      !window.WebGL2RenderingContext ||
      // Its pictures are prepared beside the page. Safari can do that since version 16.4.
      !window.OffscreenCanvas ||
      // The scene finds out itself whether a phone is quick enough. This is for those that would run out of memory.
      navigator.deviceMemory < 2 ||
      // On low phones the bars of the browser would switch the layout.
      (isFinger && innerHeight < 32 * letters);
    data.mode = still ? 'still' : 'live';
  } catch {
    // An old browser: the page stays as it is.
  }

  // Until now the browser has looked for the place in the address, or the one from before: see styles/base.css.
  addEventListener('load', function () {
    requestAnimationFrame(function () {
      data.arrived = '';
    });
  });
})();
