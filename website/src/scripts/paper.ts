// Safari prints no picture that has not been near the window yet. The other browsers load them all and wait for them,
// but only for those that are still lazy, so there nothing may be changed. The vendor is all that tells them apart.
if (/^Apple/.test(navigator.vendor))
  window.addEventListener('beforeprint', () => {
    for (const image of document.querySelectorAll('img')) image.loading = 'eager';
  });
