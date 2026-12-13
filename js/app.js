(function (global) {
  'use strict';
  var CX = global.CX;
  var wakeSentinel = null;
  var toastTimer = 0;
  var booted = false;

  function ui() {
    return (CX.content && CX.content.ui) || {};
  }

  function setVH() {
    document.documentElement.style.setProperty('--vh', (global.innerHeight * 0.01) + 'px');
  }

  function showScreen(name) {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) {
      var on = screens[i].getAttribute('data-screen') === name;
      screens[i].hidden = !on;
    }
    if (name !== 'quick') releaseWake();
    if (name === 'viewer') {
      global.setTimeout(function () {
        if (CX.scroll && CX.scroll.resize) CX.scroll.resize();
      }, 40);
    }
  }

  function toast(message) {
    var el = CX.byId('toast');
    if (!el || !message) return;
    el.hidden = false;
    el.textContent = message;
    global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(function () { el.hidden = true; }, 2200);
  }

  function requestWake() {
    var status = CX.byId('wake-status');
    if (!navigator.wakeLock || !navigator.wakeLock.request) {
      if (status) status.textContent = ui().wakeOff || '';
      return;
    }
    navigator.wakeLock.request('screen').then(function (sentinel) {
      wakeSentinel = sentinel;
      if (status) status.textContent = ui().wakeOn || '';
      if (sentinel.addEventListener) {
        sentinel.addEventListener('release', function () {
          if (status && !CX.byId('screen-quick').hidden) status.textContent = ui().wakeOff || '';
        });
      }
    }).catch(function () {
      if (status) status.textContent = ui().wakeOff || '';
    });
  }

  function releaseWake() {
    if (wakeSentinel && wakeSentinel.release) {
      wakeSentinel.release().catch(function () {});
    }
    wakeSentinel = null;
  }

  function updateSeals() {
    var dots = CX.byId('seal-dots');
    var total = CX.seals.total();
    var got = CX.seals.count();
    if (dots) {
      dots.innerHTML = '';
      var tasks = CX.content.tasks || [];
      for (var i = 0; i < tasks.length; i++) {
        var dot = document.createElement('span');
        dot.className = 'seal-dot' + (CX.seals.map()[tasks[i].id] ? ' is-on' : '');
        dot.textContent = tasks[i].seal;
        dots.appendChild(dot);
      }
    }
    var ready = CX.seals.hasAll();
    var buttons = document.querySelectorAll('[data-action="open-quiz"]');
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].disabled = !ready;
      buttons[b].textContent = ready ? (ui().cardReady || '领取神仙卡') : (ui().cardLocked || '神仙卡');
    }
    var seek = CX.byId('btn-seek');
    if (seek) seek.hidden = ready || got >= total;
    var progress = CX.byId('seal-progress');
    if (progress) progress.textContent = got + ' / ' + total + ' · ' + (ui().sealProgress || '');
  }

  function closeMenu() {
    var panel = CX.byId('menu-panel');
    if (panel) panel.hidden = true;
    if (CX.scroll && CX.scroll.holdAuto) CX.scroll.holdAuto('menu', false);
  }

  function syncChrome() {
    if (!CX.scroll || !CX.scroll.autoOn) return;
    var autoBtn = CX.byId('btn-auto');
    var speedBtn = CX.byId('btn-speed');
    var dotsBtn = CX.byId('btn-dots');
    if (autoBtn) {
      var on = CX.scroll.autoOn();
      autoBtn.textContent = on ? '自动' : '手动';
      autoBtn.classList.toggle('is-on', on);
    }
    if (speedBtn) speedBtn.textContent = CX.scroll.speedLabel();
    if (dotsBtn) {
      var dots = CX.scroll.dotsOn();
      dotsBtn.textContent = dots ? '点' : '点隐';
      dotsBtn.classList.toggle('is-on', dots);
    }
  }

  function isPortrait() {
    return global.innerHeight >= global.innerWidth;
  }

  var explainSync = false;
  var explainActive = '';
  var explainBound = false;
  var routeId = '';
  var routeIndex = 0;

  function zoneTitle(zone) {
    if (zone === 'front') return '引首';
    if (zone === 'tail') return '拖尾';
    return '画心';
  }

  function buildExplain() {
    var host = CX.byId('explain-list');
    var box = CX.byId('explain');
    if (!host || !box) return;
    host.innerHTML = '';
    var list = CX.content.stops || [];
    var zone = '';
    for (var i = 0; i < list.length; i++) {
      var stop = list[i];
      if (routeId && stop.route !== routeId) continue;
      if (stop.zone !== zone) {
        zone = stop.zone;
        var head = document.createElement('h3');
        head.className = 'explain-zone';
        head.textContent = zoneTitle(zone);
        host.appendChild(head);
      }
      var card = document.createElement('article');
      card.className = 'explain-card';
      card.setAttribute('data-id', stop.id);
      var title = document.createElement('h3');
      title.textContent = stop.title || '';
      var body = document.createElement('p');
      body.textContent = CX.noOrphan(stop.narration || '');
      card.appendChild(title);
      card.appendChild(body);
      host.appendChild(card);
    }
    if (!explainBound) {
      box.addEventListener('scroll', onExplainScroll);
      explainBound = true;
    }
  }

  function onExplainScroll() {
    if (explainSync || !isPortrait()) return;
    var box = CX.byId('explain');
    var cards = box.querySelectorAll('.explain-card');
    var edge = box.getBoundingClientRect().top + 12;
    var best = null;
    var bestDist = 1e9;
    for (var i = 0; i < cards.length; i++) {
      var top = cards[i].getBoundingClientRect().top;
      var dist = Math.abs(top - edge);
      if (dist < bestDist) {
        bestDist = dist;
        best = cards[i];
      }
    }
    if (!best) return;
    var id = best.getAttribute('data-id');
    if (id === explainActive) return;
    explainActive = id;
    markExplain(id);
    var found = stopIndex(id);
    if (found < 0) return;
    CX.guide.highlightOnly(found);
  }

  function markExplain(id) {
    var cards = document.querySelectorAll('.explain-card');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute('data-id') === id) cards[i].classList.add('is-current');
      else cards[i].classList.remove('is-current');
    }
  }

  function stopIndex(id) {
    var list = CX.content.stops || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return i;
    }
    return -1;
  }

  function stopById(id) {
    var i = stopIndex(id);
    if (i < 0) return null;
    return CX.content.stops[i];
  }

  CX.explain = {
    mark: function (id) {
      explainActive = id;
      markExplain(id);
    },
    reveal: function (id) {
      explainActive = id;
      markExplain(id);
      var box = CX.byId('explain');
      if (!box || !isPortrait()) return;
      var card = box.querySelector('[data-id="' + id + '"]');
      if (!card) return;
      explainSync = true;
      CX.guide.beginSync();
      var delta = card.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.scrollTop += delta;
      global.setTimeout(function () {
        explainSync = false;
        CX.guide.endSync();
      }, 120);
    }
  };

  var popStop = null;
  var popSide = null;
  var closeTimer = 0;
  var closing = false;
  var fadeBound = false;

  function dotPoint(stop, stage) {
    var dot = document.querySelector('.marker[data-id="' + stop.id + '"]');
    if (dot) {
      var r = dot.getBoundingClientRect();
      var s = stage.getBoundingClientRect();
      return { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top };
    }
    var norm = CX.scroll.stopNorm(stop);
    return CX.scroll.stagePoint(norm.x, norm.y);
  }

  function placePopover(stop) {
    var el = CX.byId('popover');
    var stage = CX.byId('stage');
    if (!el || !stop || !stage || !CX.scroll.stagePoint) return;
    var sw = stage.clientWidth || 1;
    var sh = stage.clientHeight || 1;
    var pt = dotPoint(stop, stage);
    if (!popSide) {
      popSide = { below: pt.y < sh * 0.5, left: pt.x >= sw * 0.5 };
    }
    var margin = 8;
    var popW = Math.min(300, Math.max(168, sw - margin * 2));
    if (sw >= 700) popW = Math.min(340, Math.round(sw * 0.4));
    el.style.width = popW + 'px';
    var topClear = 44;
    var route = CX.byId('route-bar');
    if (route && !route.hidden) topClear = 78;
    var botClear = 44;
    var maxH = Math.round(sh * 0.5);
    if (maxH > Math.round(sh * 0.55)) maxH = Math.round(sh * 0.55);
    if (maxH < Math.round(sh * 0.45)) maxH = Math.round(sh * 0.45);
    var room = sh - topClear - botClear - margin * 2;
    if (maxH > room) maxH = Math.max(120, room);
    el.style.maxHeight = maxH + 'px';
    el.style.setProperty('--pop-w', popW + 'px');
    var cardH = el.offsetHeight || maxH;
    if (cardH > maxH) cardH = maxH;
    if (cardH < 80) cardH = Math.min(maxH, 160);
    var top = popSide.below ? (sh - botClear - margin - cardH) : topClear;
    var left = popSide.left ? margin : (sw - popW - margin);
    if (top < topClear) top = topClear;
    if (top + cardH > sh - margin) top = Math.max(topClear, sh - margin - cardH);
    left = Math.max(margin, Math.min(left, sw - popW - margin));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  }

  function bindCardScroll() {
    if (fadeBound) return;
    var body = CX.byId('popover-text');
    if (!body) return;
    body.addEventListener('scroll', function () { markCardFade(body); });
    fadeBound = true;
  }

  function markCardFade(body) {
    var fade = CX.byId('popover-fade');
    if (!fade || !body) return;
    var more = body.scrollHeight > body.clientHeight + 8 &&
      body.scrollTop + body.clientHeight < body.scrollHeight - 8;
    if (more) fade.classList.add('is-on');
    else fade.classList.remove('is-on');
  }

  function fillCardText(raw) {
    var host = CX.byId('popover-text');
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    var chunks = String(raw || '').split(/\n\n+/);
    var n = 0;
    var reduce = CX.reducedMotion();
    for (var i = 0; i < chunks.length; i++) {
      var piece = chunks[i].replace(/^\s+|\s+$/g, '');
      if (!piece) continue;
      var p = document.createElement('p');
      p.className = 'popover-p';
      var delay = reduce ? 0 : 680 + n * 60;
      p.style.webkitAnimationDelay = delay + 'ms';
      p.style.animationDelay = delay + 'ms';
      var lines = piece.split('\n');
      for (var j = 0; j < lines.length; j++) {
        if (j) p.appendChild(document.createElement('br'));
        p.appendChild(document.createTextNode(CX.noOrphan(lines[j])));
      }
      host.appendChild(p);
      n += 1;
    }
    host.scrollTop = 0;
  }

  function fitCardHeight() {
    var el = CX.byId('popover');
    var body = CX.byId('popover-text');
    if (!el || !body) return;
    var head = el.querySelector('.popover-head');
    var maxH = parseInt(el.style.maxHeight, 10) || 240;
    var headH = head ? head.offsetHeight : 36;
    body.style.maxHeight = Math.max(72, maxH - headH - 22) + 'px';
    el.style.height = 'auto';
    markCardFade(body);
  }

  function bloomAt(stop) {
    var bloom = CX.byId('ink-bloom');
    var stage = CX.byId('stage');
    if (!bloom || !stage || !stop || CX.reducedMotion()) return;
    var pt = dotPoint(stop, stage);
    bloom.hidden = false;
    bloom.style.left = pt.x + 'px';
    bloom.style.top = pt.y + 'px';
    bloom.classList.remove('is-on');
    void bloom.offsetWidth;
    bloom.classList.add('is-on');
  }

  function finishClose(silent) {
    var el = CX.byId('popover');
    var bloom = CX.byId('ink-bloom');
    closing = false;
    popStop = null;
    popSide = null;
    if (el) {
      el.hidden = true;
      el.classList.remove('is-opening');
      el.classList.remove('is-closing');
    }
    if (bloom) bloom.classList.remove('is-on');
    if (CX.scroll.holdAuto) CX.scroll.holdAuto('card', false);
    if (!silent && CX.guide && CX.guide.state() === 'off' && CX.scroll.clearGuideVisual) {
      CX.scroll.clearGuideVisual();
    }
  }

  CX.popover = {
    isOpen: function () {
      var el = CX.byId('popover');
      return !!(el && !el.hidden);
    },
    close: function (silent) {
      var el = CX.byId('popover');
      global.clearTimeout(closeTimer);
      if (!el || el.hidden || silent) {
        finishClose(!!silent);
        return;
      }
      if (closing) return;
      closing = true;
      el.classList.remove('is-opening');
      el.classList.add('is-closing');
      var ms = CX.reducedMotion() ? 180 : 400;
      closeTimer = global.setTimeout(function () { finishClose(false); }, ms);
    },
    open: function (stop, fromTour) {
      var el = CX.byId('popover');
      var title = CX.byId('popover-title');
      if (!el || !stop) return;
      global.clearTimeout(closeTimer);
      closing = false;
      var same = popStop && popStop.id === stop.id && !el.hidden && !el.classList.contains('is-closing');
      popStop = stop;
      if (!same) popSide = null;
      if (title) title.textContent = stop.title || '';
      fillCardText(stop.narration || '');
      if (CX.scroll.holdAuto) CX.scroll.holdAuto('card', true);
      el.hidden = false;
      el.classList.remove('is-closing');
      el.classList.remove('is-opening');
      placePopover(stop);
      var from = (popSide && popSide.left) ? 'right' : 'left';
      el.setAttribute('data-from', from);
      fitCardHeight();
      placePopover(stop);
      bindCardScroll();
      void el.offsetWidth;
      el.classList.add('is-opening');
      if (!same) bloomAt(stop);
      if (!same && CX.scroll.nudgeBeside && stageReady()) {
        var stage = CX.byId('stage');
        var sw = stage.clientWidth || 1;
        var sh = stage.clientHeight || 1;
        var aimX = popSide && popSide.left ? sw * 0.68 : sw * 0.32;
        var aimY = popSide && popSide.below ? sh * 0.32 : sh * 0.62;
        CX.scroll.nudgeBeside(stop, aimX, aimY);
      }
      if (!fromTour && CX.guide.state() === 'off' && !CX.route.active()) {
        CX.scroll.setGuideVisual({
          dim: false,
          focusIds: stop.focusIds || [],
          labels: false,
          segmentId: stop.segmentId
        });
      }
    }
  };

  function stageReady() {
    var stage = CX.byId('stage');
    return !!(stage && stage.clientWidth > 40 && stage.clientHeight > 40);
  }

  function routeMeta(id) {
    var list = (CX.content && CX.content.routes) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function stopsOnRoute(id) {
    var list = CX.content.stops || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].route === id) out.push(list[i]);
    }
    return out;
  }

  function paintRouteButtons() {
    var buttons = document.querySelectorAll('#route-buttons button');
    for (var i = 0; i < buttons.length; i++) {
      var id = buttons[i].getAttribute('data-id');
      var meta = routeMeta(id);
      var on = id === routeId;
      buttons[i].classList.toggle('is-on', on);
      if (meta) buttons[i].style.borderColor = meta.color;
      buttons[i].style.background = on && meta ? meta.color : 'transparent';
    }
  }

  function showRouteBar() {
    var bar = CX.byId('route-bar');
    var label = CX.byId('route-label');
    var viewer = CX.byId('screen-viewer');
    if (bar) bar.hidden = !routeId;
    if (viewer) viewer.classList.toggle('has-route', !!routeId);
    if (!routeId || !label) {
      paintRouteButtons();
      return;
    }
    var list = stopsOnRoute(routeId);
    var meta = routeMeta(routeId);
    var stop = list[routeIndex];
    var short = meta && meta.label ? meta.label.replace('路线', '') : '';
    label.textContent = short + ' ' + (routeIndex + 1) + '/' + list.length + (stop ? '\n' + stop.title : '');
    paintRouteButtons();
  }

  function focusRoute(index, animate) {
    var list = stopsOnRoute(routeId);
    if (!list.length) return;
    if (index < 0) index = 0;
    if (index >= list.length) index = list.length - 1;
    routeIndex = index;
    var stop = list[index];
    CX.scroll.setGuideVisual({
      dim: false,
      focusIds: stop.focusIds || [],
      labels: false,
      segmentId: ''
    });
    if (CX.explain) CX.explain.reveal(stop.id);
    CX.popover.open(stop, true);
    showRouteBar();
  }

  CX.route = {
    id: function () { return routeId; },
    active: function () { return !!routeId; },
    set: function (id) {
      routeId = id || '';
      routeIndex = 0;
      if (CX.guide && CX.guide.state() !== 'off') CX.guide.exit();
      buildExplain();
      if (!routeId) {
        CX.scroll.clearGuideVisual();
        CX.popover.close(true);
        showRouteBar();
        return;
      }
      focusRoute(0, true);
    },
    step: function (delta) {
      if (!routeId) return;
      focusRoute(routeIndex + delta, true);
    }
  };

  function buildRoutes() {
    var host = CX.byId('route-buttons');
    if (!host) return;
    host.innerHTML = '';
    var list = CX.content.routes || [];
    for (var i = 0; i < list.length; i++) {
      var route = list[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-action', 'set-route');
      btn.setAttribute('data-id', route.id);
      btn.textContent = route.label;
      btn.style.borderColor = route.color;
      host.appendChild(btn);
    }
  }

  function buildQuick() {
    var host = CX.byId('quick-list');
    if (!host) return;
    host.innerHTML = '';
    var list = CX.content.quickView || [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var li = document.createElement('li');
      li.className = 'quick-item';
      var img = document.createElement('img');
      img.src = item.image;
      img.alt = '';
      var text = document.createElement('div');
      text.className = 'quick-copy';
      var title = document.createElement('p');
      title.className = 'quick-title';
      title.textContent = (i + 1) + '. ' + item.title;
      var line = document.createElement('p');
      line.className = 'quick-line';
      line.textContent = item.line;
      text.appendChild(title);
      text.appendChild(line);
      li.appendChild(img);
      li.appendChild(text);
      host.appendChild(li);
    }
  }

  function sizeUnroll() {
    var unroll = CX.byId('unroll');
    var img = CX.byId('unroll-img');
    var main = CX.byId('open-main');
    if (!unroll || !img || !main) return;
    var aspect = 37992 / 2622;
    var avail = Math.max(80, main.clientWidth - 8);
    var naturalH = avail / aspect;
    var portrait = global.innerHeight >= global.innerWidth;
    var maxH = global.innerHeight * (portrait ? 0.26 : 0.46);
    var h = Math.min(Math.max(naturalH, portrait ? 78 : 56), maxH);
    unroll.style.height = Math.round(h) + 'px';
    img.style.height = Math.round(h) + 'px';
    img.style.width = Math.round(h * aspect) + 'px';
  }

  function startUnroll() {
    var root = CX.byId('screen-open');
    sizeUnroll();
    if (!root) return;
    root.classList.remove('is-opening');
    root.classList.remove('is-open');
    if (CX.reducedMotion()) {
      root.classList.add('is-open');
      return;
    }
    global.requestAnimationFrame(function () {
      root.classList.add('is-opening');
    });
  }

  function enterViewer(fromOpen) {
    if (fromOpen && CX.route && CX.route.active()) CX.route.set('');
    showScreen('viewer');
    if (!booted) return;
    global.setTimeout(function () {
      CX.scroll.resize();
      if (fromOpen && CX.scroll.showRightEdge) {
        var box = CX.byId('explain');
        if (box) box.scrollTop = 0;
        CX.scroll.showRightEdge();
      }
    }, 60);
  }

  function onAction(e) {
    var btn = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!btn || btn.disabled) return;
    var action = btn.getAttribute('data-action');
    var id = btn.getAttribute('data-id');
    if (action === 'enter-slow') {
      enterViewer(true);
      return;
    }
    if (action === 'enter-quick') {
      closeMenu();
      showScreen('quick');
      requestWake();
      return;
    }
    if (action === 'set-route') {
      closeMenu();
      CX.route.set(id);
      return;
    }
    if (action === 'route-clear') {
      closeMenu();
      CX.route.set('');
      return;
    }
    if (action === 'route-next') {
      CX.route.step(1);
      return;
    }
    if (action === 'route-prev') {
      CX.route.step(-1);
      return;
    }
    if (action === 'toggle-menu') {
      var panel = CX.byId('menu-panel');
      if (panel) {
        panel.hidden = !panel.hidden;
        if (CX.scroll.holdAuto) CX.scroll.holdAuto('menu', !panel.hidden);
      }
      return;
    }
    if (action === 'toggle-auto') {
      CX.scroll.setAuto(!CX.scroll.autoOn());
      syncChrome();
      return;
    }
    if (action === 'cycle-speed') {
      CX.scroll.cycleSpeed();
      syncChrome();
      return;
    }
    if (action === 'toggle-dots') {
      CX.scroll.showDots(!CX.scroll.dotsOn());
      syncChrome();
      return;
    }
    if (action === 'open-marker') {
      var marked = stopById(id);
      if (marked && CX.popover) CX.popover.open(marked, false);
      return;
    }
    if (action === 'close-popover') {
      if (CX.popover) CX.popover.close();
      return;
    }
    if (action === 'back') {
      closeMenu();
      if (CX.route) CX.route.set('');
      CX.guide.exit();
      showScreen('open');
      startUnroll();
      return;
    }
    if (action === 'back-viewer') {
      enterViewer();
      return;
    }
    if (action === 'skip-task') {
      CX.guide.skipTask();
      return;
    }
    if (action === 'seek-task') {
      closeMenu();
      CX.guide.openNextTask();
      return;
    }
    if (action === 'goto-segment') {
      closeMenu();
      var stops = CX.content.stops || [];
      for (var s = 0; s < stops.length; s++) {
        if (stops[s].segmentId === id) {
          CX.guide.preview(s);
          if (CX.explain) CX.explain.reveal(stops[s].id);
          break;
        }
      }
      return;
    }
    if (action === 'zoom-in') {
      CX.scroll.zoomBy(1.25);
      return;
    }
    if (action === 'zoom-out') {
      CX.scroll.zoomBy(1 / 1.25);
      return;
    }
    if (action === 'zoom-fit') {
      CX.scroll.fitHeight(true);
      return;
    }
    if (action === 'open-quiz') {
      closeMenu();
      CX.quiz.start();
      return;
    }
    if (action === 'quiz-pick') {
      CX.quiz.pick(id);
      return;
    }
    if (action === 'quiz-back') {
      CX.quiz.back();
      return;
    }
    if (action === 'save-card') {
      CX.quiz.save();
      return;
    }
    if (action === 'retry-quiz') {
      CX.quiz.start();
      return;
    }
    if (action === 'close-save') {
      var layer = CX.byId('save-layer');
      if (layer) layer.hidden = true;
      return;
    }
  }

  function onResize() {
    setVH();
    sizeUnroll();
    if (CX.scroll && CX.scroll.resize && !CX.byId('screen-viewer').hidden) CX.scroll.resize();
  }

  function boot() {
    setVH();
    global.addEventListener('resize', onResize);
    global.addEventListener('orientationchange', onResize);
    document.addEventListener('click', onAction);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && CX.byId('screen-quick') && !CX.byId('screen-quick').hidden) {
        requestWake();
      }
    });
    CX.on('toast', toast);
    CX.on('seals', updateSeals);
    CX.on('screen', showScreen);
    CX.on('camera', function () {
      if (popStop && CX.popover && CX.popover.isOpen()) placePopover(popStop);
    });
    Promise.all([
      CX.loadJson('data/content.json'),
      CX.loadJson('data/hotspots.json'),
      CX.loadJson('data/manifest.json')
    ]).then(function (all) {
      CX.content = all[0];
      CX.hotspots = all[1];
      CX.manifest = all[2];
      var note = CX.byId('open-note');
      if (note && CX.content.meta) note.textContent = CX.content.meta.exhibition || '';
      var lead = CX.byId('quick-lead');
      if (lead && CX.content.ui && CX.content.ui.quickLead) lead.textContent = CX.content.ui.quickLead;
      var draft = CX.byId('draft-note');
      if (draft && CX.content.meta) draft.textContent = CX.content.meta.draftNotice || '';
      buildRoutes();
      buildExplain();
      buildQuick();
      CX.scroll.init();
      CX.guide.init();
      CX.quiz.init();
      syncChrome();
      updateSeals();
      booted = true;
      startUnroll();
    }).catch(function () {
      var fail = CX.byId('load-fail');
      if (fail) {
        fail.hidden = false;
        fail.textContent = (ui().loadFail) || '卷轴没有载入。请确认 data、js 与 images 和这个页面在同一目录。';
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
