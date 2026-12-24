// The keyboard of a phone hides the windows in which the name appears. "Done" takes it away, and there is the name.
const form = document.querySelector('[data-naming]');
form?.addEventListener('submit', () => {
  if (matchMedia('(pointer: coarse)').matches) form.querySelector('input')?.blur();
});
