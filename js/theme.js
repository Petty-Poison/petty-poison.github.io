(function () {
  var root = document.documentElement;
  var query = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

  function readSaved() {
    try { return localStorage.getItem('theme'); } catch (error) { return null; }
  }

  function systemTheme() {
    return query && query.matches ? 'light' : 'dark';
  }

  var saved = readSaved();
  var linked = new URLSearchParams(location.search).get('theme');
  if (linked === 'light' || linked === 'dark') saved = linked;
  root.dataset.theme = saved === 'light' || saved === 'dark' ? saved : systemTheme();

  window.siteTheme = {
    current: function () { return root.dataset.theme; },
    toggle: function () {
      var next = root.dataset.theme === 'light' ? 'dark' : 'light';
      root.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (error) {}
      return next;
    },
    onSystemChange: function (callback) {
      if (!query || !query.addEventListener) return;
      query.addEventListener('change', function () {
        var current = readSaved();
        if (current === 'light' || current === 'dark') return;
        root.dataset.theme = systemTheme();
        callback();
      });
    }
  };
})();
