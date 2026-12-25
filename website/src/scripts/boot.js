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
  // The browser of Samsung phones repaints every page when the phone is dark, and no style and no script is told. Only a
  // drawing betrays it: its white comes out grey. Then the page wears our own dark colours: see styles/repainted.css.
  if (/SamsungBrowser/.test(navigator.userAgent)) {
    if (saved('repainted')) data.repainted = '';
    var white = new Image();
    white.onload = function () {
      var brush = document.createElement('canvas').getContext('2d');
      brush.drawImage(white, 0, 0);
      var isGrey = brush.getImageData(0, 0, 1, 1).data[0] < 240;
      root.toggleAttribute('data-repainted', isGrey);
      // The next page knows it before its first paint.
      try {
        if (isGrey) sessionStorage.setItem('repainted', 'yes');
        else sessionStorage.removeItem('repainted');
      } catch {
        // Then it asks again.
      }
    };
    white.src = '/white.svg';
  }
  var isFromHere = !document.referrer.indexOf(location.origin);
  var isHome = /^\/((ar|fr)\/)?$/.test(location.pathname);
  // styles/change.css allows the browser to turn one page into the next. Chrome wants to know it before the first style
  // sheet has arrived, or it often refuses.
  if ('onpagereveal' in window) {
    var early = new CSSStyleSheet();
    early.replaceSync('@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto } }');
    document.adoptedStyleSheets = [early];
    // The next page is shown when all of it is there, down to its last part: the bar with WhatsApp. But on a line that
    // stands still, half a page is better than none.
    if (isFromHere) {
      var end = document.createElement('link');
      end.rel = 'expect';
      end.href = '#bar';
      end.setAttribute('blocking', 'render');
      document.head.append(end);
      setTimeout(function () {
        end.remove();
      }, 1500);
    }
  }
  try {
    var theme = saved('theme');
    if (theme) data.theme = theme;

    // A pause lasts while somebody walks through this site. Whoever opens the page anew sees the day play.
    var way = performance.getEntriesByType('navigation')[0] || {};
    if (saved('play') && (way.type === 'back_forward' || (way.type !== 'reload' && isFromHere))) data.play = 'paused';

    // Whoever loads the home page again sees the day from its beginning. The control of the day writes the chapter into
    // the address, and only another address keeps the browser from going there.
    if (isHome && way.type === 'reload' && location.hash) {
      sessionStorage.removeItem('play');
      // Safari would lead the new page to the old place.
      history.scrollRestoration = 'manual';
      location.replace(location.pathname + location.search);
    }

    // Only the plain address chooses a language, never a click on this site.
    var language = saved('language') || navigator.language.slice(0, 2);
    if (location.pathname === '/' && /^(ar|fr)$/.test(language) && !isFromHere)
      location.replace('/' + language + '/' + location.search + location.hash);

    // On a slow line our letters arrive after the words. With those of the device a line can end at another word, and
    // everything below it would move. So whoever comes from elsewhere sees the words in our letters, or in the others after
    // two seconds. On the home page every text has its place.
    if (!isHome && !isFromHere)
      requestAnimationFrame(function (now) {
        if (now > 2000) return;
        var show = function () {
          delete data.waits;
        };
        data.waits = '';
        setTimeout(show, 2000 - now);
        var ours = [400, 600].map(function (weight) {
          return document.fonts.load(weight + ' 1em "EH Sans' + (root.lang === 'ar' ? ' Arabic"' : '"'));
        });
        Promise.all(ours).then(show, show);
      });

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

  // The show of our work brings its pictures to light. When the script that starts it gets lost, they stay a list, and the
  // small shop to try stays a picture.
  addEventListener(
    'error',
    function (event) {
      var lost = event.target;
      if (lost.localName !== 'script') return;
      if (lost.closest('[data-work]')) data.films = 'still';
      var shop = lost.closest('[data-shop]');
      if (shop) shop.dataset.still = '';
    },
    true,
  );

  // Until somebody touches the page only the browser can have moved it: see scripts/stage/quote.ts.
  var touch = function () {
    data.touched = '';
  };
  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function (name) {
    addEventListener(name, touch, { capture: true, once: true, passive: true });
  });

  // Until now the browser has looked for the place in the address, or the one from before: see styles/base.css.
  addEventListener('load', function () {
    requestAnimationFrame(function () {
      data.arrived = '';
    });
  });

  // Loading the home page again leads to its beginning, but whoever leaves it by a link and comes back finds their place.
  // The browser asks for this when the page is loaded again, so it has to know it before.
  if (isHome) {
    var stay = function () {
      requestAnimationFrame(function () {
        history.scrollRestoration = 'manual';
      });
    };
    addEventListener('pageshow', stay);
    // In Safari every chapter in the address begins anew with the habit of the browser.
    addEventListener('hashchange', stay);
    document.addEventListener('visibilitychange', stay);
    // A page that comes out of the memory of the browser knows its place itself. Safari forgets it after Back, Forward and
    // Back, and otherwise shows the opening for a moment first.
    var place = 0;
    addEventListener('pagehide', function () {
      place = scrollY;
    });
    addEventListener('pageshow', function (event) {
      if (event.persisted) scrollTo({ top: place, behavior: 'instant' });
    });
    addEventListener(
      'click',
      function (event) {
        var link = event.target.closest('a');
        if (link && link.href.split('#')[0] !== location.href.split('#')[0]) history.scrollRestoration = 'auto';
      },
      true,
    );
  }

  // While this page turns into another one, or the other way round: see styles/change.css.
  var present;
  // The browser shows nothing but pictures of the two pages meanwhile, and nobody can press a picture. WhatsApp has to
  // answer at every moment, and in the bars it stands still.
  var press = function (event) {
    present.skipTransition();
    var there = document.elementFromPoint(event.clientX, event.clientY);
    var ask = there && there.closest('body > :is(header, .bar) a[href^="https://wa.me/"]');
    if (ask) ask.click();
  };
  var change = function (event) {
    var turn = event.viewTransition;
    var leave = function () {
      // A page can come back from the memory of the browser. Safari only then ends the change with which it was left,
      // in the middle of the one that brings it back.
      if (turn !== present) return;
      delete data.change;
      removeEventListener('click', press);
    };
    present = turn;
    leave();
    if (!turn) return;
    data.change = '';
    addEventListener('click', press);
    turn.ready.then(
      function () {
        // The column has a text on both pages, and on the same side. Only then there may be paper behind the two.
        var columns = document.getAnimations().flatMap(function (one) {
          var part = one.effect.pseudoElement;
          var name = /(?:old|new)\((column[^)]*)/.exec(part);
          // Safari also moves parts that are not there. They have no size.
          return name && parseFloat(getComputedStyle(root, part).width) > 0 ? name[1] : [];
        });
        if (columns.length > 1 && columns[0] === columns[1]) data.change = 'text';
      },
      // A reader who is faster skips it, and that is no mistake.
      function () {},
    );
    turn.finished.then(leave, leave);
  };
  // The browser goes to the chapter in the address when it likes, in Safari always a little too late: then the change
  // would lead to the opening first. Whoever goes back comes to the place that the browser has kept.
  var arrive = function () {
    var way = performance.getEntriesByType('navigation')[0] || {};
    var place = location.hash && document.getElementById(location.hash.slice(1));
    if (!place || way.type !== 'navigate' || 'arrived' in data) return;
    place.scrollIntoView();
    // Later scripts/stage/chapters.ts marks what is in the window.
    document.querySelectorAll('[data-chapter]').forEach(function (chapter) {
      chapter.toggleAttribute('data-present', chapter === place);
    });
  };
  addEventListener('pageswap', change);
  addEventListener('pagereveal', function (event) {
    if (event.viewTransition) arrive();
    change(event);
  });
})();
