/**
 * The shell's mobile menu: one hamburger that opens the header's navigation and its Admin action.
 *
 * The header (css/shell.css .sh-header) shows the whole bar - the mark, the navigation and the Admin
 * action - while there is room for it. Below 760px those items step into a drop-down panel (.sh-menu)
 * that hangs under the bar, and what stays in the row is the mark and this button (`.sh-burger`). The
 * panel's own markup is the page's: this file only flips it open and shut, and it is what keeps the button,
 * the panel and the keyboard honest about that state.
 *
 * Deliberately a PLAIN (non-module) script, like js/local-server-check.js: the header is page furniture
 * that must work however the page is served, and a classic script still runs where a module would not.
 * Every lookup degrades quietly, so a page without the two elements is simply left with no menu and no
 * error - the same rule the rest of the shell follows.
 *
 * The state lives in three places that always agree, because they are set together:
 *   - aria-expanded on the button, the state a screen reader hears;
 *   - aria-label on the button ("Open menu" / "Close menu"), its accessible name;
 *   - .is-open on the panel, the only thing css/shell.css reads to show it.
 */
(function () {
  var toggle = document.getElementById('menuToggle');
  var menu = document.getElementById('siteMenu');
  if (!toggle || !menu) return;

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.classList.toggle('is-open', open);
  }

  toggle.addEventListener('click', function () {
    setOpen(!menu.classList.contains('is-open'));
  });

  /* A click anywhere outside the panel (or the button) closes it, so it behaves like a menu rather than a
     drawer that has to be put away by hand. */
  document.addEventListener('click', function (event) {
    if (!menu.classList.contains('is-open')) return;
    if (menu.contains(event.target) || toggle.contains(event.target)) return;
    setOpen(false);
  });

  /* Escape closes and gives the focus back to the button, the move a keyboard user expects from a menu. */
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && menu.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  /* Choosing a destination closes the menu, so the page that opens is not left with a panel lying open. */
  menu.addEventListener('click', function (event) {
    if (event.target.closest && event.target.closest('a')) setOpen(false);
  });

  /* If the window grows back past the phone breakpoint the panel is hidden by the stylesheet; close it too,
     so the button's aria-expanded does not outlive the panel it describes. */
  var mq = window.matchMedia('(min-width: 761px)');
  function onMq(mql) { if (mql.matches) setOpen(false); }
  if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMq);
  else if (typeof mq.addListener === 'function') mq.addListener(onMq);
})();