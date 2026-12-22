/* ==================================================================
   AUTO-REFRESH: an open page updates itself after a new release
   ==================================================================

   THE PROBLEM
   A web page does not change once it is open. If we release a new
   version of the site while somebody has the page open, they keep
   seeing the old one until they press refresh.

   WHAT THIS DOES
   Every 5 minutes it asks the website one tiny question:
   "when was this page last changed?"

     - Same time as the copy on screen?  Do nothing.
     - A newer time?                     Refresh, at a polite moment.

   It asks again whenever somebody comes back to the tab, so a page
   left open overnight catches up as soon as it is looked at.

   THERE IS NOTHING TO UPDATE BY HAND
   There is no version number to remember. The web server already
   sends a "Last-Modified" time with every page, and that time moves
   forward by itself on each release.

   Every page loads this file with one line in its <head>. If you edit
   this file, change the ?v= on that line too (first 8 letters of this
   file's md5), so browsers fetch the new copy. Same as css/site.css.
   ================================================================== */

(function () {

  // ---- Settings you can change -------------------------------------
  // Times in JavaScript are in milliseconds, so 60 * 1000 is one minute.
  var CHECK_EVERY = 5 * 60 * 1000;   // how often to ask: 5 minutes
  var QUIET_TIME  = 1 * 60 * 1000;   // "not busy" = no clicks, scrolls
                                     // or key presses for 1 minute

  // ---- Things we remember ------------------------------------------
  // When the copy ON SCREEN was last changed. The browser tells us this.
  var myVersion = Date.parse(document.lastModified);

  // When the person last did something. 0 means "nothing yet", which
  // counts as not busy.
  var lastTouch = 0;


  // ---- Step 1: notice when somebody is using the page --------------
  // Each of these events simply writes down the time it happened.
  // "passive" promises the browser that we will not slow scrolling down.
  ['mousedown', 'wheel', 'touchstart', 'keydown'].forEach(function (name) {
    window.addEventListener(name, function () {
      lastTouch = Date.now();
    }, { passive: true });
  });


  // ---- Step 2: ask the website if there is a newer page ------------
  function check() {
    // Nobody is looking at this tab, so don't bother the website.
    // We check as soon as they come back (see step 4).
    if (document.hidden) return;

    // 'HEAD' asks for the page's details only, not the whole page.
    // 'no-store' means "really ask the website": without it the browser
    // could answer from its own saved copy, which may be the old one.
    fetch(location.href, { method: 'HEAD', cache: 'no-store' })
      .then(function (answer) {
        if (!answer.ok) return;      // an error page: ignore it

        var liveVersion = Date.parse(answer.headers.get('Last-Modified'));

        // If either time is missing, this test is false and we do nothing.
        if (liveVersion > myVersion) refreshPolitely(liveVersion);
      })
      .catch(function () {
        // No internet just now. That is fine: we ask again next time.
      });
  }


  // ---- Step 3: refresh, but never while somebody is busy -----------
  function refreshPolitely(liveVersion) {
    // Busy in the last minute? Leave them alone. The next check tries again.
    if (Date.now() - lastTouch < QUIET_TIME) return;

    // SAFETY CATCH: refresh only ONCE for each new version.
    // If a refresh somehow brought back the old page, we would otherwise
    // refresh again and again for ever. So we leave ourselves a note,
    // which survives the refresh and is forgotten when the tab is closed.
    try {
      var note = 'refreshed-for ' + location.pathname;
      if (sessionStorage.getItem(note) === String(liveVersion)) return;
      sessionStorage.setItem(note, String(liveVersion));
    } catch (e) {
      return;   // the browser won't keep notes, so play safe: no refresh
    }

    // Same as pressing the refresh button. The browser puts the person
    // back at the same place on the page.
    location.reload();
  }


  // ---- Step 4: decide when to check --------------------------------
  // Somebody has just arrived, so they are not in the middle of anything.
  function arrived() {
    lastTouch = 0;
    check();
  }

  // They came back to this tab from another one.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) arrived();
  });

  // They pressed the Back button and the browser showed its saved copy.
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) arrived();
  });

  check();                           // once now, in case this copy is old
  setInterval(check, CHECK_EVERY);   // and then every 5 minutes

})();
