(function(){
  'use strict';
  var doc = document.documentElement;
  doc.classList.add('js');
  var AB = window.AB = window.AB || {};
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // loader: CSS fades it out by itself (~1.15s); a click or key skips it
  var loader = document.querySelector('[data-loader]');
  if (loader) {
    var skip = function(){ loader.classList.add('is-done'); };
    loader.addEventListener('click', skip);
    window.addEventListener('keydown', skip, {once:true});
    loader.addEventListener('animationend', function(e){ if (e.animationName === 'loaderOut' && loader.parentNode) loader.parentNode.removeChild(loader); });
  }

  // page transitions: a sunset shutter rises before internal navigation
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || reduce || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
    if (url.pathname === location.pathname) return;
    e.preventDefault();
    try { sessionStorage.setItem('ab-nav', '1'); } catch (err) {}
    var s = document.createElement('div'); s.className = 'shutter'; document.body.appendChild(s);
    setTimeout(function(){ location.href = url.href; }, 360);
  });
  window.addEventListener('pageshow', function(e){
    if (e.persisted) document.querySelectorAll('.shutter').forEach(function(s){ s.remove(); });
  });

  // mobile menu
  var btn = document.querySelector('[data-menu-toggle]');
  var menu = document.querySelector('[data-menu]');
  if (btn && menu) {
    var setMenu = function(open){
      btn.setAttribute('aria-expanded', String(open));
      menu.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
    };
    btn.addEventListener('click', function(){ setMenu(btn.getAttribute('aria-expanded') !== 'true'); });
    menu.querySelectorAll('a').forEach(function(a){ a.addEventListener('click', function(){ setMenu(false); }); });
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { setMenu(false); btn.focus(); }
    });
  }
  // header state on scroll
  var header = document.querySelector('[data-header]');
  function onScroll(){ if (header) header.classList.toggle('is-scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, {passive:true}); onScroll();
  // year
  document.querySelectorAll('[data-year]').forEach(function(el){ el.textContent = new Date().getFullYear(); });

  // ---------- home: scroll story (0 = intro, 1..5 = construction stages) ----------
  var FLOORS = 40;
  AB.levels = function(s){
    function pw(k){ if (s <= 0) return k[0]; if (s >= 5) return k[5]; var i = Math.floor(s), f = s - i; return k[i] + (k[i + 1] - k[i]) * f; }
    return {frame: pw([12, 12, 24, 32, 38, 40]), glass: pw([6, 6, 16, 26, 36, 40])};
  };
  AB.storyS = 0;
  var track = document.querySelector('[data-build-track]');
  if (track) {
    var steps = [].slice.call(track.querySelectorAll('[data-step]'));
    var floorOut = track.querySelector('[data-floor]');
    var chapters = track.querySelectorAll('[data-chapter]');
    var active = -1, lastFloor = -1, ticking = false;
    var story = function(){
      ticking = false;
      var mid = window.innerHeight / 2;
      var ys = steps.map(function(st){ var r = st.getBoundingClientRect(); return Math.min(r.top + r.height / 2, r.top + window.innerHeight / 2) - mid; });
      var s = 0, n = ys.length;
      if (ys[n - 1] <= 0) s = n - 1;
      else for (var i = 0; i < n - 1; i++) { if (ys[i] <= 0 && ys[i + 1] > 0) { s = i + (-ys[i]) / (ys[i + 1] - ys[i]); break; } }
      AB.storyS = s;
      var built = Math.round(AB.levels(s).frame);
      if (floorOut && built !== lastFloor) { lastFloor = built; floorOut.textContent = built >= FLOORS ? 'Topped out' : 'Floor ' + Math.max(built, 1) + ' of ' + FLOORS; }
      var p = s / (n - 1);
      chapters.forEach(function(c){ c.classList.toggle('is-on', p >= parseFloat(c.getAttribute('data-chapter'))); });
      var k = Math.round(s);
      if (k !== active) { active = k; steps.forEach(function(st, j){ st.classList.toggle('is-active', j === k); }); }
    };
    window.addEventListener('scroll', function(){ if (!ticking) { ticking = true; requestAnimationFrame(story); } }, {passive:true});
    window.addEventListener('resize', story);
    story();
    // "pull out a floor" button (keyboard alternative to clicking the tower)
    var pullBtn = track.querySelector('[data-pull]');
    if (pullBtn) {
      pullBtn.addEventListener('click', function(){ if (AB.pullFloor) AB.pullFloor(); });
      document.addEventListener('ab:pull', function(e){ pullBtn.setAttribute('aria-pressed', String(!!e.detail.on)); pullBtn.lastChild.textContent = e.detail.on ? 'Slide it back' : 'Pull out a floor'; });
    }
    var hint = track.querySelector('[data-hint]');
    if (hint && window.matchMedia && matchMedia('(pointer: coarse)').matches) hint.textContent = 'Swipe sideways to turn · tap a floor';
  }
  // without WebGL the tower tools have nothing to act on
  if (doc.classList.contains('no-webgl')) document.querySelectorAll('.hud-tools').forEach(function(h){ h.hidden = true; });
  if (window.MutationObserver) new MutationObserver(function(){ if (doc.classList.contains('no-webgl')) document.querySelectorAll('.hud-tools').forEach(function(h){ h.hidden = true; }); }).observe(doc, {attributes: true, attributeFilter: ['class']});

  // ---------- reveal on scroll (sections, drawings, programme bars) ----------
  var revealables = document.querySelectorAll('.rv, [data-draw], [data-prog]');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, {threshold:.15, rootMargin:'0px 0px -6% 0px'});
    revealables.forEach(function(el){ io.observe(el); });
  } else {
    revealables.forEach(function(el){ el.classList.add('is-in'); });
  }

  // ---------- projects: plates that build floor by floor + stage slider ----------
  document.querySelectorAll('[data-plate]').forEach(function(pl){
    var n = parseInt(pl.getAttribute('data-n'), 10), unit = pl.getAttribute('data-unit') || 'Stage';
    var range = pl.querySelector('input[type=range]'), out = pl.querySelector('output');
    var fls = [].slice.call(pl.querySelectorAll('.fl')).sort(function(a, b){ return a.getAttribute('data-i') - b.getAttribute('data-i'); });
    var crane = pl.querySelector('.crane');
    var fullTop = fls[n - 1] && fls[n - 1].getAttribute('data-top');
    var timer = null;
    function set(level){
      fls.forEach(function(f){ f.classList.toggle('off', +f.getAttribute('data-i') >= level); });
      range.value = level;
      range.style.setProperty('--fill', (level / n * 100) + '%');
      var txt = level >= n ? 'Complete' : level === 0 ? 'Site cleared' : unit + ' ' + level + ' of ' + n;
      out.textContent = txt; range.setAttribute('aria-valuetext', txt);
      if (crane && fullTop != null) {
        var t = level ? +fls[level - 1].getAttribute('data-top') : 405;
        crane.style.transform = 'translateY(' + Math.max(0, t - fullTop) + 'px)';
      }
    }
    range.addEventListener('input', function(){ if (timer) { clearInterval(timer); timer = null; } set(+range.value); });
    function play(){
      var lv = 0; set(0);
      timer = setInterval(function(){ lv++; set(lv); if (lv >= n) { clearInterval(timer); timer = null; } }, Math.max(60, 1100 / n));
    }
    pl.play = play;
    if ('IntersectionObserver' in window && !reduce) {
      set(0);
      var pio = new IntersectionObserver(function(en){ if (en[0].isIntersecting) { pio.disconnect(); play(); } }, {threshold:.35});
      pio.observe(pl);
    } else set(n);
  });

  // project filters
  var gallery = document.querySelector('[data-gallery]');
  if (gallery) {
    var fbtns = document.querySelectorAll('[data-filter]');
    var plates = [].slice.call(gallery.querySelectorAll('[data-plate]'));
    var wideDefault = plates.map(function(p){ return p.classList.contains('wide'); });
    fbtns.forEach(function(f){
      f.addEventListener('click', function(){
        var cat = f.getAttribute('data-filter');
        fbtns.forEach(function(o){ o.setAttribute('aria-pressed', String(o === f)); });
        plates.forEach(function(pl, i){
          var show = cat === 'all' || pl.getAttribute('data-cat') === cat;
          pl.hidden = !show;
          pl.classList.toggle('wide', cat === 'all' ? wideDefault[i] : true);
          if (show) pl.classList.add('is-in');
        });
      });
    });
  }

  // services sub-nav: highlight the section in view
  var snav = document.querySelectorAll('.subnav a');
  if (snav.length && 'IntersectionObserver' in window) {
    var sio = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if (en.isIntersecting) snav.forEach(function(a){ a.classList.toggle('is-on', a.getAttribute('href') === '#' + en.target.id); });
      });
    }, {rootMargin:'-45% 0px -50% 0px'});
    document.querySelectorAll('.svc[id]').forEach(function(s){ sio.observe(s); });
  }

  // contact form
  var form = document.querySelector('[data-contact-form]');
  if (form) {
    var status = form.querySelector('[data-form-status]');
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var name = form.elements['name'].value.trim();
      var phone = form.elements['phone'].value.trim();
      var msg = form.elements['message'].value.trim();
      var type = form.elements['project'] ? form.elements['project'].value : '';
      var missing = [];
      if (!name) missing.push('your name');
      if (!/^[+0-9 ()-]{7,}$/.test(phone)) missing.push('a phone number we can call');
      if (!msg) missing.push('a short description of the job');
      if (missing.length) {
        status.textContent = 'Please add ' + missing.join(', ') + '.';
        status.className = 'form-status is-error';
        return;
      }
      var text = 'Hello, I am ' + name + ' (' + phone + ').' + (type ? ' Project: ' + type + '.' : '') + ' ' + msg;
      var wa = form.getAttribute('data-whatsapp');
      if (wa) {
        window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
        status.textContent = 'WhatsApp is opening with your message. Press send there to reach us.';
      } else {
        status.textContent = 'Thank you, ' + name + '. We will call you on ' + phone + ' within one working day.';
      }
      status.className = 'form-status is-ok';
      form.reset();
    });
  }
})();
