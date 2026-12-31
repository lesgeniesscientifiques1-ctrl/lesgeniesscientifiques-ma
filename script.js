(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- En-tête : état au défilement ---------------------------------- */
  var header = document.querySelector('.site-header');
  var hero = document.querySelector('.hero');

  function onScroll() {
    if (!header) return;
    var limit = hero ? hero.offsetHeight - 90 : 60;
    if (window.scrollY > limit) header.classList.add('is-scrolled');
    else header.classList.remove('is-scrolled');
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---- Révélations au défilement ------------------------------------- */
  var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  if (!('IntersectionObserver' in window) || reduceMotion.matches) {
    items.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var siblings = el.parentElement ? Array.prototype.slice.call(el.parentElement.children) : [];
        var index = siblings.indexOf(el);
        var delay = Math.min(Math.max(index, 0), 4) * 70;
        window.setTimeout(function () { el.classList.add('is-in'); }, delay);
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    items.forEach(function (el) { io.observe(el); });
  }

  /* ---- Vidéo du héros : chargement différé, respect des préférences --- */
  var video = document.getElementById('heroVideo');
  if (!video) return;

  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var slow = !!(conn && (conn.saveData || /(^|-)2g$|(^|-)3g$/.test(conn.effectiveType || '')));

  if (reduceMotion.matches || slow) {
    video.removeAttribute('autoplay');
    return;
  }

  var narrow = window.matchMedia('(max-width: 760px)').matches;
  var base = narrow ? 'assets/media/hero-720' : 'assets/media/hero-1280';
  var sources = [
    { src: base + '.webm', type: 'video/webm; codecs="vp9"' },
    { src: base + '.mp4', type: 'video/mp4; codecs="avc1.640028"' }
  ];

  sources.forEach(function (s) {
    if (video.canPlayType(s.type) === '') return;
    var el = document.createElement('source');
    el.src = s.src;
    el.type = s.type;
    video.appendChild(el);
  });

  video.muted = true;
  video.setAttribute('muted', '');
  video.playsInline = true;

  var wanted = false;

  function play() {
    var p = video.play();
    if (p && typeof p.catch === 'function') p.catch(function () { /* autoplay refusé : l'affiche reste */ });
  }

  if ('IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          if (!wanted) { wanted = true; video.load(); }
          play();
        } else if (!video.paused) {
          video.pause();
        }
      });
    }, { threshold: 0.15 });
    vio.observe(video);
  } else {
    wanted = true;
    video.load();
    play();
  }

  video.addEventListener('error', function () { video.style.display = 'none'; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) video.pause();
    else if (wanted) play();
  });
})();

/* ---- Vidéos des cartes d'activités : chargement à l'approche ------------- */
(function () {
  var videos = document.querySelectorAll('video[data-src-mp4]');
  if (!videos.length) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var slow = !!(conn && (conn.saveData || /(^|-)2g$|(^|-)3g$/.test(conn.effectiveType || '')));
  if (reduce.matches || slow) return; /* l'affiche reste, rien ne se télécharge */

  Array.prototype.forEach.call(videos, function (video) {
    var wanted = false;

    function play() {
      var p = video.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    }

    function load() {
      if (wanted) return;
      wanted = true;
      var list = [
        { src: video.getAttribute('data-src-webm'), type: 'video/webm; codecs="vp9"' },
        { src: video.getAttribute('data-src-mp4'), type: 'video/mp4; codecs="avc1.4d401f"' }
      ];
      list.forEach(function (s) {
        if (!s.src || video.canPlayType(s.type) === '') return;
        var el = document.createElement('source');
        el.src = s.src;
        el.type = s.type;
        video.appendChild(el);
      });
      video.load();
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { load(); play(); }
          else if (!video.paused) { video.pause(); }
        });
      }, { rootMargin: '250px 0px', threshold: 0.01 });
      io.observe(video);
    } else {
      load();
      play();
    }

    video.addEventListener('error', function () { video.style.opacity = '0'; });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) video.pause();
      else if (wanted) play();
    });
  });
})();

/* ---- Logo de l'en-tête : repli si le fichier manque --------------------- */
(function () {
  var logo = document.querySelector('.brand-icon');
  if (!logo) return;
  var brand = logo.closest('.brand');
  function fallback() { if (brand) brand.classList.add('no-logo'); }
  logo.addEventListener('error', fallback);
  if (logo.complete && logo.naturalWidth === 0) fallback();
})();

/* ---- Vidéos de la cérémonie : teaser muet, puis vidéo complète avec son -- */
(function () {
  var hosts = Array.prototype.slice.call(document.querySelectorAll('.ceremonie-media'));
  if (!hosts.length) return;

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var saveData = !!(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '')));
  var quiet = reduce.matches || saveData;

  /* Remplace le teaser par la vidéo complète, avec son et contrôles. */
  function openFull(host) {
    var teaser = host.querySelector('video');
    var button = host.querySelector('.ceremonie-play');
    var full = host.getAttribute('data-full');
    if (!teaser || !full) return;

    var video = document.createElement('video');
    video.className = 'ceremonie-video';
    video.controls = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('preload', 'metadata');
    video.width = 432;
    video.height = 768;
    if (teaser.getAttribute('poster')) video.setAttribute('poster', teaser.getAttribute('poster'));
    if (teaser.getAttribute('aria-label')) video.setAttribute('aria-label', teaser.getAttribute('aria-label'));
    video.src = full;

    host.replaceChild(video, teaser);
    if (button) button.remove();

    var p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch(function () { /* lecture refusée : les contrôles restent disponibles */ });
    }
    video.focus({ preventScroll: true });
  }

  hosts.forEach(function (host) {
    var teaser = host.querySelector('video');
    var button = host.querySelector('.ceremonie-play');
    if (!teaser) return;

    if (button) {
      button.addEventListener('click', function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        openFull(host);
      });
    }

    /* Mouvement réduit ou connexion économe : l'affiche et le bouton suffisent. */
    if (quiet) return;

    var wanted = false;

    function play() {
      var p = teaser.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    }

    function load() {
      if (wanted) return;
      var src = host.getAttribute('data-teaser');
      if (!src) return;
      wanted = true;
      teaser.muted = true;
      teaser.src = src;
      teaser.load();
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { load(); play(); }
          else if (!teaser.paused) { teaser.pause(); }
        });
      }, { rootMargin: '200px 0px', threshold: 0.01 });
      io.observe(teaser);
    } else {
      load();
      play();
    }

    teaser.addEventListener('error', function () {
      teaser.removeAttribute('src');
      teaser.load();
    });

    document.addEventListener('visibilitychange', function () {
      if (!teaser.parentNode) return;
      if (document.hidden) teaser.pause();
      else if (wanted) play();
    });
  });
})();
