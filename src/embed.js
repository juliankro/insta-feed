/*!
 * insta-feed embed – zeigt einen per GitHub Action erzeugten Instagram-Feed.
 *
 *   <div data-insta-feed="nurmitliebe" data-count="8"></div>
 *   <script src="https://<user>.github.io/insta-feed/embed.js" defer></script>
 *
 * Attribute: data-insta-feed (Account-Slug, Pflicht), data-count (Anzahl, Standard 8),
 * data-columns (Spalten ab Tablet, Standard 4), data-base (anderer Feed-Ordner).
 */
(function () {
  'use strict';

  var script = document.currentScript;
  var BASE = script ? script.src.replace(/[^/]*$/, '') : './';

  // Stylesheet automatisch laden, damit auf der Seite ein <script> reicht
  if (!document.querySelector('link[data-igf]')) {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = BASE + 'embed.css';
    link.setAttribute('data-igf', '');
    document.head.appendChild(link);
  }

  var ICONS = {
    VIDEO: '<path d="M8 5.5v13l11-6.5z"/>',
    CAROUSEL_ALBUM: '<path d="M7 3h11a3 3 0 0 1 3 3v11h-2V6a1 1 0 0 0-1-1H7z"/><rect x="3" y="7" width="14" height="14" rx="2.5"/>'
  };

  var dateFmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

  function el(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  // Erste Zeile der Caption ohne angehängten Hashtag-Block, gekürzt
  function excerpt(caption, max) {
    var text = (caption || '').split(/\n/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s && !/^([#@.•·]\S*\s*)+$/.test(s); })[0] || '';
    text = text.replace(/(\s+#\S+)+\s*$/, '');
    return text.length > max ? text.slice(0, max).replace(/\s+\S*$/, '') + ' …' : text;
  }

  function tile(post, base, cols) {
    var a = el('a', 'igf-tile');
    a.href = post.permalink;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';

    var date = post.timestamp ? dateFmt.format(new Date(post.timestamp)) : '';
    var text = excerpt(post.caption, 90);
    a.setAttribute('aria-label', 'Instagram-Post' + (date ? ' vom ' + date : '') + (text ? ': ' + text : ''));

    var img = el('img', 'igf-img');
    img.src = base + post.img;
    img.srcset = base + post.img + ' 640w, ' + base + post.img2x + ' 1080w';
    img.sizes = '(max-width: 600px) 50vw, ' + Math.ceil(100 / cols) + 'vw';
    img.alt = text || 'Instagram-Post';
    img.loading = 'lazy';
    img.decoding = 'async';
    if (post.width && post.height) { img.width = post.width; img.height = post.height; }
    img.addEventListener('load', function () { a.classList.add('is-loaded'); });
    if (img.complete) a.classList.add('is-loaded');
    a.appendChild(img);

    if (ICONS[post.type]) {
      var badge = el('span', 'igf-badge');
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">' + ICONS[post.type] + '</svg>';
      a.appendChild(badge);
    }

    var overlay = el('span', 'igf-overlay');
    overlay.setAttribute('aria-hidden', 'true');
    if (date) { var d = el('span', 'igf-date'); d.textContent = date; overlay.appendChild(d); }
    if (text) { var c = el('span', 'igf-caption'); c.textContent = text; overlay.appendChild(c); }
    a.appendChild(overlay);

    return a;
  }

  function render(root) {
    if (root.getAttribute('data-igf-ready')) return;
    root.setAttribute('data-igf-ready', '1');

    var slug = root.getAttribute('data-insta-feed');
    var count = parseInt(root.getAttribute('data-count'), 10) || 8;
    var cols = parseInt(root.getAttribute('data-columns'), 10) || 4;
    var base = (root.getAttribute('data-base') || BASE).replace(/\/?$/, '/') + slug + '/';

    root.classList.add('igf');
    root.style.setProperty('--igf-cols', cols);
    root.setAttribute('aria-busy', 'true');

    // Platzhalter, damit das Layout beim Laden nicht springt
    root.innerHTML = '';
    for (var i = 0; i < count; i++) root.appendChild(el('span', 'igf-tile igf-skeleton'));

    fetch(base + 'feed.json')
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (feed) {
        root.innerHTML = '';
        feed.posts.slice(0, count).forEach(function (post) { root.appendChild(tile(post, base, cols)); });
        root.removeAttribute('aria-busy');
      })
      .catch(function () {
        // Feed nicht erreichbar: Bereich unauffällig ausblenden
        root.innerHTML = '';
        root.hidden = true;
      });
  }

  function init() {
    var nodes = document.querySelectorAll('[data-insta-feed]');
    for (var i = 0; i < nodes.length; i++) render(nodes[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
