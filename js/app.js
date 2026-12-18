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

  function updateCardButtons() {
    var buttons = document.querySelectorAll('[data-action="open-quiz"]');
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].disabled = false;
      buttons[b].textContent = ui().cardReady || '领取神仙卡';
    }
  }

  function closeMenu() {
    var panel = CX.byId('menu-panel');
    if (panel) panel.hidden = true;
    if (CX.scroll && CX.scroll.holdAuto) CX.scroll.holdAuto('menu', false);
  }

  // menu-panel-outside-close: tap anywhere outside menu to auto-hide.
  // This gesture must not also close the explanation card.
  CX.menuDismissGesture = false;
  document.addEventListener('pointerdown', function (e) {
    var panel = CX.byId('menu-panel');
    if (!panel || panel.hidden) return;
    if (panel.contains(e.target)) return;
    if (e.target.closest && e.target.closest('[data-action="toggle-menu"]')) return;
    CX.menuDismissGesture = true;
    closeMenu();
  }, true);
  document.addEventListener('pointerup', function () {
    if (!CX.menuDismissGesture) return;
    setTimeout(function () { CX.menuDismissGesture = false; }, 0);
  }, true);
  document.addEventListener('pointercancel', function () {
    CX.menuDismissGesture = false;
  }, true);

  function syncChrome() {
    if (!CX.scroll || !CX.scroll.autoOn) return;
    var autoBtn = CX.byId('btn-auto');
    var speedBtn = CX.byId('btn-speed');
    var dotsBtn = CX.byId('btn-dots');
    if (autoBtn) {
      var on = CX.scroll.autoOn();
      autoBtn.textContent = on ? '停止' : '自动';
      autoBtn.classList.toggle('is-on', on);
    }
    if (speedBtn) speedBtn.textContent = CX.scroll.speedLabel()+'速';
    if (dotsBtn) {
      var dots = CX.scroll.dotsOn();
      dotsBtn.textContent = dots ? '隐藏提示点' : '显示提示点';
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
    if (tourAimPt && stop && (!tourAimPt.stopId || tourAimPt.stopId === stop.id)) {
      var world = CX.scroll;
      // painting-normalized x/y -> stage via marker-like conversion
      if (world && world.stagePoint && CX.manifest) {
        // use temporary markerNorm-like: need colophon; fall through markerPoint override
      }
      if (CX.scroll.tourAim) {
        var ta = CX.scroll.tourAim();
        if (ta && CX.scroll.markerPoint) {
          var fake = { zone: 'paint', dot: { x: ta.x, y: ta.y } };
          var mp2 = CX.scroll.markerPoint(fake);
          if (mp2) return mp2;
        }
      }
    }
    if (CX.scroll.tourAim) {
      var ta2 = CX.scroll.tourAim();
      if (ta2 && stop && stop.tour && CX.scroll.markerPoint) {
        var mp3 = CX.scroll.markerPoint({ zone: 'paint', dot: { x: ta2.x, y: ta2.y } });
        if (mp3) return mp3;
      }
    }
    if (CX.scroll.markerPoint) {
      var mp = CX.scroll.markerPoint(stop);
      if (mp) return mp;
    }
    var norm = CX.scroll.stopNorm(stop);
    return CX.scroll.stagePoint(norm.x, norm.y);
  }

  function dotNormY(stop) {
    var dot = document.querySelector('.marker[data-id="' + stop.id + '"]');
    var y = dot ? parseFloat(dot.getAttribute('data-y')) : NaN;
    if (isNaN(y)) {
      var norm = CX.scroll.stopNorm(stop);
      y = norm.y;
    }
    return y;
  }

  function popLayout(stage, stop) {
    var sw = stage.clientWidth || 1;
    var sh = stage.clientHeight || 1;
    var portrait = sh >= sw;
    var margin = 8;
    var topClear = 44;
    var route = CX.byId('route-bar');
    if (route && !route.hidden) topClear = 78;
    var botClear = 44;
    var room = sh - topClear - botClear - margin * 2;
    var popW;
    var maxH;
    var cardMode = stop && stop.card ? stop.card : '';
    if (portrait) {
      popW = Math.min(420, sw - margin * 2);
      if (cardMode === 'bottom3') maxH = Math.round(Math.min(sh * 0.22, 120));
      else maxH = Math.round(sh * 0.30);
    } else {
      popW = Math.min(340, Math.max(220, Math.round(sw * 0.4)));
      maxH = Math.round(sh * 0.66);
      if (cardMode === 'bottom3') maxH = Math.round(Math.min(sh * 0.55, 160));
    }
    if (maxH > room) maxH = room;
    if (cardMode === 'bottom3') {
      if (maxH < 96) maxH = Math.min(96, Math.max(72, room));
    } else if (maxH < 120) {
      maxH = Math.min(120, Math.max(80, room));
    }
    return { sw: sw, sh: sh, portrait: portrait, margin: margin, topClear: topClear,
      botClear: botClear, popW: popW, maxH: maxH, cardMode: cardMode };
  }

  function placePopover(stop) {
    var el = CX.byId('popover');
    var stage = CX.byId('stage');
    if (!el || !stop || !stage || !CX.scroll.stagePoint) return;
    var L = popLayout(stage, stop);
    var pt = dotPoint(stop, stage);
    if (!popSide) {
      if (L.portrait && (L.cardMode === 'bottom3' || L.cardMode === 'bottom')) {
        popSide = { portrait: true, below: true, left: pt.x >= L.sw * 0.5 };
      } else if (L.portrait) {
        popSide = { portrait: true, below: dotNormY(stop) < 0.5, left: pt.x >= L.sw * 0.5 };
      } else {
        popSide = { portrait: false, below: false, left: pt.x >= L.sw * 0.5 };
        if (stop.landCard === 'right') popSide.left = false;
        if (stop.landCard === 'left') popSide.left = true;
      }
    }
    if (L.portrait && (L.cardMode === 'bottom3' || L.cardMode === 'bottom')) {
      popSide.below = true;
      popSide.portrait = true;
    }
    el.style.width = L.popW + 'px';
    el.style.maxHeight = L.maxH + 'px';
    el.style.setProperty('--pop-w', L.popW + 'px');
    el.classList.toggle('is-compact', L.cardMode === 'bottom3');
    var cardH = el.offsetHeight || L.maxH;
    if (cardH > L.maxH) cardH = L.maxH;
    if (cardH < 72) cardH = Math.min(L.maxH, 120);
    var top;
    var left;
    if (popSide.portrait) {
      top = popSide.below ? (L.sh - L.botClear - L.margin - cardH) : (L.topClear + L.margin);
      left = Math.round((L.sw - L.popW) / 2);
    } else {
      left = popSide.left ? L.margin : (L.sw - L.popW - L.margin);
      top = Math.round(pt.y - cardH / 2);
      var minTop = L.topClear + L.margin;
      var maxTop = L.sh - L.botClear - L.margin - cardH;
      if (top > maxTop) top = maxTop;
      if (top < minTop) top = minTop;
    }
    if (top + cardH > L.sh - L.margin) top = Math.max(L.topClear, L.sh - L.margin - cardH);
    left = Math.max(L.margin, Math.min(left, L.sw - L.popW - L.margin));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    drawLeader(pt, { l: left, t: top, r: left + L.popW, b: top + cardH }, L);
  }

  function popAim(stop) {
    var stage = CX.byId('stage');
    var el = CX.byId('popover');
    if (!stage || !el || !popSide) return null;
    var L = popLayout(stage, stop);
    var top = parseFloat(el.style.top) || 0;
    var left = parseFloat(el.style.left) || 0;
    var h = el.offsetHeight || L.maxH;
    if (popSide.portrait) {
      var y0 = popSide.below ? L.topClear : top + h;
      var y1 = popSide.below ? top : L.sh - L.botClear;
      return { x: L.sw * 0.5, y: (y0 + y1) / 2 };
    }
    var x0 = popSide.left ? left + L.popW : 0;
    var x1 = popSide.left ? L.sw : left;
    var pt = dotPoint(stop, stage);
    return { x: (x0 + x1) / 2, y: pt.y };
  }

  function hideLeader() {
    var svg = CX.byId('leader');
    if (svg) svg.classList.remove('is-on');
  }

  function drawLeader(pt, card, L) {
    var svg = CX.byId('leader');
    if (!svg) return;
    var line = CX.byId('leader-line');
    var halo = CX.byId('leader-halo');
    var ring = CX.byId('leader-ring');
    var el = CX.byId('popover');
    var visible = el && !el.hidden && !closing && pt &&
      pt.x > 6 && pt.x < L.sw - 6 && pt.y > 6 && pt.y < L.sh - 6;
    var pad = 6;
    var inside = pt && pt.x > card.l - pad && pt.x < card.r + pad && pt.y > card.t - pad && pt.y < card.b + pad;
    if (!visible || inside) {
      svg.classList.remove('is-on');
      return;
    }
    var ax;
    var ay;
    if (popSide && popSide.portrait) {
      ax = Math.max(card.l + 18, Math.min(pt.x, card.r - 18));
      ay = popSide.below ? card.t : card.b;
    } else {
      ax = popSide && popSide.left ? card.r : card.l;
      ay = Math.max(card.t + 18, Math.min(pt.y, card.b - 18));
    }
    var dx = pt.x - ax;
    var dy = pt.y - ay;
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var stopShort = 13;
    var ex = len > stopShort ? pt.x - dx / len * stopShort : ax;
    var ey = len > stopShort ? pt.y - dy / len * stopShort : ay;
    var nodes = [line, halo];
    for (var i = 0; i < nodes.length; i++) {
      if (!nodes[i]) continue;
      nodes[i].setAttribute('x1', ax.toFixed(1));
      nodes[i].setAttribute('y1', ay.toFixed(1));
      nodes[i].setAttribute('x2', ex.toFixed(1));
      nodes[i].setAttribute('y2', ey.toFixed(1));
    }
    if (ring) {
      ring.setAttribute('cx', pt.x.toFixed(1));
      ring.setAttribute('cy', pt.y.toFixed(1));
    }
    svg.classList.add('is-on');
  }

  function markActiveDot(id) {
    var dots = document.querySelectorAll('.markers .marker');
    for (var i = 0; i < dots.length; i++) {
      if (id && dots[i].getAttribute('data-id') === id) dots[i].classList.add('is-active');
      else dots[i].classList.remove('is-active');
    }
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

  function fillCardText(raw, stop, quick) {
    var host = CX.byId('popover-text');
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    var n = 0;
    var reduce = CX.reducedMotion() || !!quick;
    if (stop && stop.callout) {
      var call = document.createElement('p');
      call.className = 'popover-p popover-callout';
      call.style.webkitAnimationDelay = reduce ? '0ms' : '520ms';
      call.style.animationDelay = reduce ? '0ms' : '520ms';
      call.appendChild(document.createTextNode(stop.callout));
      host.appendChild(call);
      n += 1;
    }
    var chunks = String(raw || '').split(/\n\n+/);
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
      el.classList.remove('is-compact');
    }
    if (bloom) bloom.classList.remove('is-on');
    hideLeader();
    markActiveDot('');
    if (CX.scroll.spotlight) CX.scroll.spotlight(null);
    if (CX.scroll.stopTour) CX.scroll.stopTour();
    if (CX.scroll.holdAuto) CX.scroll.holdAuto('card', false);
    if (!silent && CX.guide && CX.guide.state() === 'off' && CX.scroll.clearGuideVisual) {
      CX.scroll.clearGuideVisual();
    }
  }


  var tourAimPt = null;
  CX.on('tour-aim', function (aim) {
    tourAimPt = aim;
    if (!popStop || !CX.popover || !CX.popover.isOpen()) return;
    if (aim && aim.stopId === popStop.id && stepText(popStop, aim.index) != null) {
      // v7.1: manual steps swap the card text to this step and relabel the button.
      fillCardText(stepText(popStop, aim.index), popStop, true);
      fitCardHeight();
      // A step may ask for the portrait card above or below so it never covers that step's detail.
      var tgt = popStop.tour[aim.index];
      var stg = CX.byId('stage');
      if (tgt && tgt.cardSide && popSide && popSide.portrait && stg && stg.clientHeight >= stg.clientWidth) {
        popSide.below = tgt.cardSide === 'below';
      }
    }
    syncStepButton();
    placePopover(popStop);
  });

  // v7.1: step text for a stop whose tour targets carry text; null when the stop is not stepped.
  function stepText(stop, i) {
    if (!stop || !stop.tour || !stop.tour.length) return null;
    var t = stop.tour[i || 0];
    if (!t || typeof t.text !== 'string' || !t.text) return null;
    return t.text;
  }

  function stepCount(stop) {
    return stepText(stop, 0) != null ? stop.tour.length : 0;
  }

  function syncStepButton() {
    var btn = document.querySelector('#popover [data-action="close-popover"]');
    if (!btn) return;
    var label = '关闭';
    var stepping = popStop && CX.scroll.tourManual && CX.scroll.tourManual() &&
      CX.scroll.tourStopId && CX.scroll.tourStopId() === popStop.id;
    if (stepping && CX.scroll.tourIndex() < CX.scroll.tourCount() - 1) label = '下一个';
    btn.textContent = label;
    btn.setAttribute('data-step', stepping ? String(CX.scroll.tourIndex() + 1) : '');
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
      hideLeader();
      if (CX.scroll.spotlight) CX.scroll.spotlight(null);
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
      if (!same) fillCardText(stepText(stop, 0) != null ? stepText(stop, 0) : (stop.narration || ''), stop);
      if (!same) {
        var sbtn = document.querySelector('#popover [data-action="close-popover"]');
        if (sbtn) sbtn.textContent = stepCount(stop) > 1 ? '下一个' : '关闭';
      }
      if (CX.scroll.holdAuto) CX.scroll.holdAuto('card', true);
      el.hidden = false;
      el.classList.remove('is-closing');
      el.classList.remove('is-opening');
      placePopover(stop);
      var from = (popSide && popSide.left) ? 'right' : 'left';
      el.setAttribute('data-from', from);
      fitCardHeight();
      placePopover(stop);
      markActiveDot(stop.id);
      if (!same && CX.scroll.spotlight) CX.scroll.spotlight(stop);
      bindCardScroll();
      void el.offsetWidth;
      el.classList.add('is-opening');
      if (!same) bloomAt(stop);
      if (!same && CX.scroll.nudgeBeside && stageReady()) {
        var stage = CX.byId('stage');
        var aim = popAim(stop);
        var sw = stage.clientWidth || 1;
        var sh = stage.clientHeight || 1;
        if (!aim) aim = { x: sw * 0.5, y: sh * 0.5 };
        var elCard = CX.byId('popover');
        var L2 = popLayout(stage, stop);
        var layout = {
          topClear: L2.topClear,
          botClear: L2.botClear,
          cardBelow: !!(popSide && popSide.below),
          cardAbove: !!(popSide && !popSide.below && L2.portrait),
          land: !L2.portrait,
          cardSideLeft: !L2.portrait && !!(popSide && popSide.left),
          cardSideRight: !L2.portrait && !(popSide && popSide.left),
          cardLeft: elCard ? (parseFloat(elCard.style.left) || 0) : null,
          cardRight: elCard ? ((parseFloat(elCard.style.left) || 0) + (elCard.offsetWidth || L2.popW)) : null,
          cardTop: elCard ? (parseFloat(elCard.style.top) || 0) : null,
          cardBottom: elCard ? ((parseFloat(elCard.style.top) || 0) + (elCard.offsetHeight || L2.maxH)) : null
        };
        CX.scroll.nudgeBeside(stop, aim.x, aim.y, layout);
      }
      syncStepButton();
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

  CX.route = {
    id: function () { return routeId; },
    active: function () { return !!routeId; },
    set: function (id, start, fromDot) {
      if (CX.guide.state() !== 'off') CX.guide.exit();
      CX.scroll.clearGuideVisual();
      CX.popover.close(true);
      routeId = id || '';
      if (routeId) CX.reader.open(routeId, start, fromDot);
      else CX.reader.close();
      paintRouteButtons();syncChrome();
    },
    step: function (delta) { if (routeId) CX.reader.step(delta); }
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
      li.tabIndex = 0; li.setAttribute('role', 'button');
      li.dataset.start = item.start;
      li.dataset.offset = item.offset;
      li.onclick = function () {
        var stop = stopById(this.dataset.start);
        enterViewer(false);
        CX.route.set(stop.route, stop.id);
        if (+this.dataset.offset) CX.reader.step(+this.dataset.offset);
      };
      li.onkeydown = function(e){ if(e.key==='Enter'||e.key===' '){e.preventDefault();this.click();} };
      var img = document.createElement('img');
      img.src = item.id==='qv-hair' ? CX.manifest.levels[2].tiles[3].src : item.image;
      if(item.id==='qv-hair') img.style.objectPosition='center 14%';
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
      if (fromOpen && !routeId && CX.scroll.showRightEdge) {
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
      // v7.8: 漫赏 starts the slow auto-unroll right away.
      CX.scroll.slowSpeed();
      CX.scroll.setAuto(true);
      CX.scroll.showDots(true);syncChrome();
      return;
    }
    if (action === 'enter-free') {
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
      CX.route.set(id, btn.dataset.start);
      return;
    }
    if (action === 'route-clear') {
      closeMenu();
      CX.route.set('');
      return;
    }
    if (action === 'toggle-reader') {
      // t226: 收起 shrinks the note to a bottom bar; 展开 brings the same lecture back.
      if (CX.reader && CX.reader.toggleCollapse) CX.reader.toggleCollapse();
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
      if(routeId) CX.route.set('');closeMenu();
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
      CX.scroll.showDots(!CX.scroll.dotsOn()); closeMenu();
      syncChrome();
      return;
    }
    if (action === 'open-marker') {
      var marked = stopById(id);
      if (marked) CX.route.set(marked.route, marked.id, {step:+btn.dataset.step});
      return;
    }
    if (action === 'close-popover') {
      // v7.1: on a stepped card the button reads 下一个 until the last step, then 关闭.
      if (CX.scroll.tourManual && CX.scroll.tourManual() &&
          CX.scroll.tourIndex() < CX.scroll.tourCount() - 1) {
        CX.scroll.tourNext();
        return;
      }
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
    if (routeId && action.indexOf('zoom-') === 0) {
      closeMenu();
      CX.reader.zoom(action === 'zoom-in' ? 1.3 : action === 'zoom-out' ? 1/1.3 : 0);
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
      closeMenu();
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
      if (note && CX.content.meta) {
        var text = (CX.content.meta.exhibition || '').replace(/\s*·\s*/,' · ');
        note.textContent = text.split(' · ')[0];
        if(text.includes(' · ')){note.appendChild(document.createElement('br'));note.appendChild(document.createTextNode(text.split(' · ')[1]));}
      }
      var lead = CX.byId('quick-lead');
      if (lead && CX.content.ui && CX.content.ui.quickLead) lead.textContent = CX.content.ui.quickLead;
      var draft = CX.byId('draft-note');
      if (draft && CX.content.meta) draft.textContent = CX.content.meta.draftNotice || '';
      buildRoutes();
      CX.reader.init();
      buildExplain();
      buildQuick();
      CX.scroll.init();
      CX.guide.init();
      CX.quiz.init();
      syncChrome();
      updateCardButtons();
      booted = true;
      startUnroll();
      var key=location.hash.slice(1), initial=stopById(key);
      if (initial){enterViewer(true);CX.route.set(initial.route,initial.id);}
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
