(function (global) {
  'use strict';
  var CX = global.CX;

  var stage, world, tilesEl, overlay, labelsEl, minimap, vpEl, bandsEl;
  var worldW = 1000;
  var worldH = 100;
  var imageW = 1000;
  var colophonW = 0;
  var frontW = 0;
  var sourceW = 37992;
  var sourceH = 2622;
  var camera = { k: 1, tx: 0, ty: 0 };
  var pointers = {};
  var drag = null;
  var pinch = null;
  var animToken = 0;
  var moved = 0;
  var guideVisual = { dim: false, focusIds: [], labels: false, segmentId: null };
  var labelNodes = {};
  var built = false;
  var autoMode = true;
  var autoRate = 14;
  var autoHold = 0;
  var autoLast = 0;
  var autoStarted = false;
  var animating = false;
  var inertia = null;
  var scrubbing = false;
  var dotsVisible = true;
  var vel = { x: 0, y: 0, t: 0 };

  function limits() {
    var sh = stage.clientHeight || 1;
    var sw = stage.clientWidth || 1;
    var fitH = sh / worldH;
    var fitW = sw / worldW;
    return {
      min: Math.min(fitH, fitW) * 0.96,
      max: Math.max(fitH * 7, 1.2),
      fitH: fitH
    };
  }

  function clampTarget(t) {
    var lim = limits();
    var k = CX.clamp(t.k, lim.min, lim.max);
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var ww = worldW * k;
    var hh = worldH * k;
    var tx = t.tx;
    var ty = t.ty;
    var slack = 28;
    if (ww <= sw) tx = (sw - ww) / 2;
    else tx = CX.clamp(tx, sw - ww - slack, slack);
    if (hh <= sh) ty = (sh - hh) / 2;
    else ty = CX.clamp(ty, sh - hh - slack, slack);
    return { k: k, tx: tx, ty: ty };
  }

  function apply() {
    layoutFreeSpace();
    var fitted = clampTarget(camera);
    camera.k = fitted.k;
    camera.tx = fitted.tx;
    camera.ty = fitted.ty;
    world.style.transform = 'translate(' + camera.tx + 'px,' + camera.ty + 'px) scale(' + camera.k + ')';
    updateViewport();
    updateLabels();
    updateMarkers();
    chooseLevel();
    CX.emit('camera', cameraSnapshot());
  }

  function cameraSnapshot() {
    var sw = stage.clientWidth || 1;
    var sh = stage.clientHeight || 1;
    var x0 = (0 - camera.tx) / camera.k / worldW;
    var x1 = (sw - camera.tx) / camera.k / worldW;
    var cx = ((sw / 2) - camera.tx) / camera.k / worldW;
    return {
      k: camera.k,
      tx: camera.tx,
      ty: camera.ty,
      x0: x0,
      x1: x1,
      cx: cx,
      fitH: limits().fitH
    };
  }

  function cancelAnim() {
    animToken += 1;
    animating = false;
  }

  function animateTo(target, ms) {
    cancelAnim();
    var token = animToken;
    animating = true;
    var start = { k: camera.k, tx: camera.tx, ty: camera.ty };
    var goal = clampTarget(target);
    var dur = CX.reducedMotion() ? 1 : (ms || 780);
    var t0 = CX.now();
    function frame(now) {
      if (token !== animToken) return;
      var p = Math.min(1, (now - t0) / dur);
      var e = CX.ease(p);
      camera.k = start.k + (goal.k - start.k) * e;
      camera.tx = start.tx + (goal.tx - start.tx) * e;
      camera.ty = start.ty + (goal.ty - start.ty) * e;
      apply();
      if (p < 1) global.requestAnimationFrame(frame);
      else animating = false;
    }
    global.requestAnimationFrame(frame);
  }

  function frameNorm(rect, animate) {
    if (!rect) return;
    var pad = 1.06;
    var ww = Math.max(0.01, rect.w) * worldW;
    var hh = Math.max(0.01, rect.h) * worldH;
    var sw = stage.clientWidth || 1;
    var sh = stage.clientHeight || 1;
    var k = Math.min(sw / (ww * pad), sh / (hh * pad));
    var cx = rect.cx * worldW;
    var cy = rect.cy * worldH;
    var target = clampTarget({
      k: k,
      tx: sw / 2 - cx * k,
      ty: sh / 2 - cy * k
    });
    if (animate) animateTo(target, 820);
    else {
      cancelAnim();
      camera.k = target.k;
      camera.tx = target.tx;
      camera.ty = target.ty;
      apply();
    }
  }

  function zoomAt(clientX, clientY, factor) {
    var rect = stage.getBoundingClientRect();
    var sx = clientX - rect.left;
    var sy = clientY - rect.top;
    var wx = (sx - camera.tx) / camera.k;
    var wy = (sy - camera.ty) / camera.k;
    var next = camera.k * factor;
    var t = clampTarget({
      k: next,
      tx: sx - wx * next,
      ty: sy - wy * next
    });
    cancelAnim();
    camera.k = t.k;
    camera.tx = t.tx;
    camera.ty = t.ty;
    apply();
  }

  function paintingEdgeX() {
    return (colophonW + imageW * 0.672) / worldW;
  }

  function fitHeight(keepCenter) {
    var snap = cameraSnapshot();
    var lim = limits();
    var cx = keepCenter ? snap.cx : paintingEdgeX();
    var k = lim.fitH;
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var tx = sw / 2 - cx * worldW * k;
    if (!keepCenter) tx = sw - paintingEdgeX() * worldW * k;
    var ty = (sh - worldH * k) / 2;
    animateTo({ k: k, tx: tx, ty: ty }, 640);
  }

  function showRightEdge() {
    var lim = limits();
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var k = lim.fitH;
    camera.k = k;
    camera.tx = sw - paintingEdgeX() * worldW * k;
    camera.ty = (sh - worldH * k) / 2;
    camera = clampTarget(camera);
    apply();
  }

  function normFromClient(clientX, clientY) {
    var rect = stage.getBoundingClientRect();
    var sx = clientX - rect.left;
    var sy = clientY - rect.top;
    return {
      x: (sx - camera.tx) / camera.k / worldW,
      y: (sy - camera.ty) / camera.k / worldH
    };
  }

  function stagePoint(nx, ny) {
    return {
      x: nx * worldW * camera.k + camera.tx,
      y: ny * worldH * camera.k + camera.ty
    };
  }

  function hitTest(nx, ny) {
    var ix = (nx * worldW - colophonW) / (imageW || 1);
    if (ix < -0.02 || ix > 1.02) return null;
    var list = (CX.hotspots && CX.hotspots.hotspots) || [];
    var found = [];
    for (var i = 0; i < list.length; i++) {
      if (CX.pointInHotspot(list[i], ix, ny, 1.18)) found.push(list[i]);
    }
    if (!found.length) return null;
    found.sort(function (a, b) { return CX.hotspotArea(a) - CX.hotspotArea(b); });
    return found[0];
  }

  function stopsIn(zone) {
    var list = [];
    var stops = (CX.content && CX.content.stops) || [];
    for (var i = 0; i < stops.length; i++) {
      if (stops[i].zone === zone) list.push(stops[i]);
    }
    return list;
  }

  function zoneName(zone) {
    if (zone === 'front') return '引首';
    if (zone === 'tail') return '拖尾';
    return '画心';
  }

  function makeTitlePlate(text, beat) {
    var box = document.createElement('div');
    box.className = 'mount-title';
    box.style.flex = '0 0 ' + beat + 'px';
    box.style.width = beat + 'px';
    box.style.padding = Math.round(worldH * 0.16) + 'px ' + Math.round(beat * 0.06) + 'px';
    var p = document.createElement('p');
    p.textContent = text;
    p.style.fontSize = Math.round(worldH * 0.072) + 'px';
    box.appendChild(p);
    return box;
  }

  function makeBeat(stop, beat) {
    var art = document.createElement('article');
    art.className = 'beat';
    art.style.flex = '0 0 ' + beat + 'px';
    art.style.width = beat + 'px';
    art.style.padding = Math.round(worldH * 0.16) + 'px ' + Math.round(beat * 0.07) + 'px ' + Math.round(worldH * 0.12) + 'px';
    var kicker = document.createElement('p');
    kicker.className = 'beat-kicker';
    kicker.style.fontSize = Math.round(worldH * 0.038) + 'px';
    kicker.textContent = zoneName(stop.zone);
    var heading = document.createElement('h3');
    heading.style.fontSize = Math.round(worldH * 0.058) + 'px';
    heading.textContent = stop.title || '';
    var body = document.createElement('p');
    body.className = 'beat-body';
    body.style.fontSize = Math.round(worldH * 0.044) + 'px';
    body.textContent = CX.noOrphan ? CX.noOrphan(stop.narration || '') : (stop.narration || '');
    art.appendChild(kicker);
    art.appendChild(heading);
    art.appendChild(body);
    return art;
  }

  function fillMount(el, list, beat, title) {
    el.innerHTML = '';
    var panelW = (list.length + 1) * beat;
    var panelLeft = el.id === 'colophon' ? 0 : (colophonW + imageW);
    for (var i = list.length - 1; i >= 0; i--) {
      el.appendChild(makeBeat(list[i], beat));
      var local = panelW - (i + 1.5) * beat;
      list[i].wx = (panelLeft + local) / worldW;
      list[i].wy = 0.1;
      list[i].wb = beat / worldW;
    }
    el.appendChild(makeTitlePlate(title, beat));
  }

  function mountBeat() {
    var shortSide = Math.min(global.innerWidth || 390, global.innerHeight || 800);
    var longSide = Math.max(global.innerWidth || 390, global.innerHeight || 800);
    var stageH = longSide * 0.93;
    var fit = stageH / (worldH || 1);
    var cap = (shortSide * 0.9) / Math.max(fit, 0.01);
    var beat = Math.round(Math.min(worldH * 0.88, cap));
    if (beat < 240) beat = 240;
    return beat;
  }

  function layoutMounts() {
    var beat = mountBeat();
    var fronts = stopsIn('front');
    var tails = stopsIn('tail');
    frontW = (fronts.length + 1) * beat;
    colophonW = (tails.length + 1) * beat;
    worldW = colophonW + imageW + frontW;
    var painting = CX.byId('painting');
    var colophon = CX.byId('colophon');
    var frontis = CX.byId('frontis');
    if (painting) {
      painting.style.left = colophonW + 'px';
      painting.style.width = imageW + 'px';
    }
    if (colophon) {
      colophon.style.left = '0px';
      colophon.style.width = colophonW + 'px';
      fillMount(colophon, tails, beat, '拖尾 · 年代');
    }
    if (frontis) {
      frontis.style.left = (colophonW + imageW) + 'px';
      frontis.style.width = frontW + 'px';
      fillMount(frontis, fronts, beat, '引首 · 身世');
    }
    var preview = CX.byId('minimap-img');
    if (preview) {
      preview.style.position = 'absolute';
      preview.style.top = '0';
      preview.style.height = '100%';
      preview.style.left = (colophonW / worldW * 100) + '%';
      preview.style.width = (imageW / worldW * 100) + '%';
    }
  }

  function stopNorm(stop) {
    if (!stop) return { x: 1, y: 0.5 };
    if (typeof stop.wx === 'number') return { x: stop.wx, y: stop.wy || 0.8 };
    var ix = stop.focus ? stop.focus.cx : 0.5;
    var iy = stop.focus ? stop.focus.cy : 0.5;
    if (stop.focusIds && stop.focusIds.length) {
      var hot = CX.hotspotById(stop.focusIds[0]);
      if (hot) {
        var c = CX.hotspotCenter(hot);
        ix = c.x;
        iy = c.y;
      }
    }
    return { x: (colophonW + ix * imageW) / worldW, y: iy };
  }

  function buildTiles() {
    var manifest = CX.manifest;
    sourceW = manifest.sourceWidth;
    sourceH = manifest.sourceHeight;
    var levels = manifest.levels;
    var top = levels[levels.length - 1];
    worldH = top.height;
    imageW = top.width;
    layoutMounts();
    world.style.width = worldW + 'px';
    world.style.height = worldH + 'px';
    tilesEl.innerHTML = '';
    for (var i = 0; i < levels.length; i++) {
      var level = levels[i];
      var layer = document.createElement('div');
      layer.className = 'level level-' + level.id;
      layer.setAttribute('data-level', String(level.id));
      for (var t = 0; t < level.tiles.length; t++) {
        var tile = level.tiles[t];
        var img = document.createElement('img');
        img.className = 'tile';
        img.alt = '';
        img.setAttribute('draggable', 'false');
        img.style.left = (tile.x / level.width * 100) + '%';
        img.style.width = (tile.w / level.width * 100) + '%';
        img.setAttribute('data-src', tile.src);
        img.addEventListener('load', function (ev) {
          ev.target.classList.add('is-on');
        });
        layer.appendChild(img);
        tile._img = img;
        tile._level = level;
      }
      tilesEl.appendChild(layer);
    }
    var preview = CX.byId('minimap-img');
    if (preview) preview.src = manifest.preview;
    var unroll = CX.byId('unroll-img');
    if (unroll && !unroll.getAttribute('src')) unroll.src = manifest.preview;
  }

  function tileInView(tile, level) {
    var snap = cameraSnapshot();
    var ix0 = tile.x / level.width;
    var ix1 = (tile.x + tile.w) / level.width;
    var x0 = (colophonW + ix0 * imageW) / worldW;
    var x1 = (colophonW + ix1 * imageW) / worldW;
    var margin = 0.04;
    return x1 >= snap.x0 - margin && x0 <= snap.x1 + margin;
  }

  function screenPerLevelPixel(level) {
    return camera.k * (imageW / level.width);
  }

  function chooseLevel() {
    var levels = CX.manifest.levels;
    var active = 0;
    for (var i = 0; i < levels.length; i++) {
      if (screenPerLevelPixel(levels[i]) >= 0.72) active = i;
    }
    for (var j = 0; j < levels.length; j++) {
      var level = levels[j];
      for (var t = 0; t < level.tiles.length; t++) {
        var tile = level.tiles[t];
        var want = j === 0 || (j <= active && tileInView(tile, level));
        if (want) {
          if (tile._img.getAttribute('src') !== tile.src) tile._img.src = tile.src;
        } else if (tile._img.getAttribute('src')) {
          tile._img.removeAttribute('src');
          tile._img.classList.remove('is-on');
        }
      }
    }
  }

  function svgEl(name) {
    return document.createElementNS('http://www.w3.org/2000/svg', name);
  }

  function hotspotPath(h) {
    if (h.shape === 'ellipse') {
      var el = svgEl('ellipse');
      el.setAttribute('cx', String(h.cx * sourceW));
      el.setAttribute('cy', String(h.cy * sourceH));
      el.setAttribute('rx', String(h.rx * sourceW));
      el.setAttribute('ry', String(h.ry * sourceH));
      return el;
    }
    var poly = svgEl('polygon');
    var parts = [];
    for (var i = 0; i < h.points.length; i++) {
      parts.push((h.points[i][0] * sourceW) + ',' + (h.points[i][1] * sourceH));
    }
    poly.setAttribute('points', parts.join(' '));
    return poly;
  }

  var spotTimer = 0;
  var spotOn = false;

  function spotShapes(stop) {
    var out = [];
    if (!stop || stop.zone !== 'paint' || stop.zoom === 'whole') return out;
    var ids = stop.focusIds || [];
    for (var i = 0; i < ids.length; i++) {
      var h = CX.hotspotById(ids[i]);
      if (!h) continue;
      if (h.shape === 'ellipse') {
        var top = Math.max(0.03, h.cy - h.ry * 1.3);
        var bot = Math.min(0.94, h.cy + h.ry * 1.45);
        out.push({ e: true, cx: h.cx, cy: (top + bot) / 2, rx: h.rx * 1.45, ry: (bot - top) / 2 });
      } else if (h.points) {
        var c = CX.hotspotCenter(h);
        var pts = [];
        for (var p = 0; p < h.points.length; p++) {
          pts.push([c.x + (h.points[p][0] - c.x) * 1.3, c.y + (h.points[p][1] - c.y) * 1.3]);
        }
        out.push({ e: false, pts: pts });
      }
    }
    if (stop.dot && typeof stop.dot.x === 'number') {
      out.push({ e: true, cx: stop.dot.x, cy: 0.48, rx: 0.016, ry: 0.44 });
    }
    return out;
  }

  function spotlight(stop) {
    var svg = CX.byId('spot');
    if (!svg) return;
    global.clearTimeout(spotTimer);
    var shapes = spotShapes(stop);
    if (!shapes.length) {
      svg.classList.remove('is-on');
      if (spotOn) {
        spotOn = false;
        renderOverlay();
      }
      spotTimer = global.setTimeout(function () {
        if (!svg.classList.contains('is-on')) while (svg.firstChild) svg.removeChild(svg.firstChild);
      }, 360);
      return;
    }
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + sourceW + ' ' + sourceH);
    svg.setAttribute('preserveAspectRatio', 'none');
    var defs = svgEl('defs');
    var filter = svgEl('filter');
    filter.setAttribute('id', 'spot-feather');
    filter.setAttribute('filterUnits', 'userSpaceOnUse');
    filter.setAttribute('x', String(-sourceW * 0.05));
    filter.setAttribute('y', String(-sourceH * 0.5));
    filter.setAttribute('width', String(sourceW * 1.1));
    filter.setAttribute('height', String(sourceH * 2));
    var blur = svgEl('feGaussianBlur');
    blur.setAttribute('stdDeviation', String(Math.round(sourceH * 0.035)));
    filter.appendChild(blur);
    defs.appendChild(filter);
    var mask = svgEl('mask');
    mask.setAttribute('id', 'spot-mask');
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    mask.setAttribute('x', '0');
    mask.setAttribute('y', '0');
    mask.setAttribute('width', String(sourceW));
    mask.setAttribute('height', String(sourceH));
    var base = svgEl('rect');
    base.setAttribute('x', '0');
    base.setAttribute('y', '0');
    base.setAttribute('width', String(sourceW));
    base.setAttribute('height', String(sourceH));
    base.setAttribute('fill', '#fff');
    mask.appendChild(base);
    var holes = svgEl('g');
    holes.setAttribute('filter', 'url(#spot-feather)');
    for (var i = 0; i < shapes.length; i++) {
      var s = shapes[i];
      var node;
      if (s.e) {
        node = svgEl('ellipse');
        node.setAttribute('cx', String(s.cx * sourceW));
        node.setAttribute('cy', String(s.cy * sourceH));
        node.setAttribute('rx', String(s.rx * sourceW));
        node.setAttribute('ry', String(s.ry * sourceH));
      } else {
        node = svgEl('polygon');
        var list = [];
        for (var p = 0; p < s.pts.length; p++) list.push((s.pts[p][0] * sourceW).toFixed(1) + ',' + (s.pts[p][1] * sourceH).toFixed(1));
        node.setAttribute('points', list.join(' '));
      }
      node.setAttribute('fill', '#000');
      holes.appendChild(node);
    }
    mask.appendChild(holes);
    defs.appendChild(mask);
    svg.appendChild(defs);
    var shade = svgEl('rect');
    shade.setAttribute('x', '0');
    shade.setAttribute('y', '0');
    shade.setAttribute('width', String(sourceW));
    shade.setAttribute('height', String(sourceH));
    shade.setAttribute('fill', 'rgb(28, 18, 8)');
    shade.setAttribute('fill-opacity', '0.28');
    shade.setAttribute('mask', 'url(#spot-mask)');
    svg.appendChild(shade);
    void svg.getBoundingClientRect();
    svg.classList.add('is-on');
    spotOn = true;
    renderOverlay();
  }

  function renderOverlay() {
    while (overlay.firstChild) overlay.removeChild(overlay.firstChild);
    overlay.setAttribute('viewBox', '0 0 ' + sourceW + ' ' + sourceH);
    overlay.setAttribute('preserveAspectRatio', 'none');
    var focus = {};
    var ids = guideVisual.focusIds || [];
    for (var i = 0; i < ids.length; i++) focus[ids[i]] = true;
    if (guideVisual.dim && ids.length && !spotOn) {
      var defs = svgEl('defs');
      var mask = svgEl('mask');
      mask.setAttribute('id', 'dim-mask');
      mask.setAttribute('maskUnits', 'userSpaceOnUse');
      mask.setAttribute('x', '0');
      mask.setAttribute('y', '0');
      mask.setAttribute('width', String(sourceW));
      mask.setAttribute('height', String(sourceH));
      var base = svgEl('rect');
      base.setAttribute('x', '0');
      base.setAttribute('y', '0');
      base.setAttribute('width', String(sourceW));
      base.setAttribute('height', String(sourceH));
      base.setAttribute('fill', '#fff');
      mask.appendChild(base);
      for (var f = 0; f < ids.length; f++) {
        var hs = CX.hotspotById(ids[f]);
        if (!hs) continue;
        var hole = hotspotPath(hs);
        hole.setAttribute('fill', '#000');
        mask.appendChild(hole);
      }
      defs.appendChild(mask);
      overlay.appendChild(defs);
      var dim = svgEl('rect');
      dim.setAttribute('x', '0');
      dim.setAttribute('y', '0');
      dim.setAttribute('width', String(sourceW));
      dim.setAttribute('height', String(sourceH));
      dim.setAttribute('fill', 'rgba(48,36,24,0.58)');
      dim.setAttribute('mask', 'url(#dim-mask)');
      overlay.appendChild(dim);
    }
    for (var n = 0; n < ids.length && !spotOn; n++) {
      var hot = CX.hotspotById(ids[n]);
      if (!hot) continue;
      var stroke = hotspotPath(hot);
      stroke.setAttribute('fill', 'none');
      stroke.setAttribute('stroke', '#a6843d');
      stroke.setAttribute('stroke-width', '2');
      stroke.setAttribute('vector-effect', 'non-scaling-stroke');
      overlay.appendChild(stroke);
    }
    updateLabels();
  }

  function ensureLabels() {
    var list = (CX.hotspots && CX.hotspots.hotspots) || [];
    for (var i = 0; i < list.length; i++) {
      var h = list[i];
      if (labelNodes[h.id]) continue;
      var el = document.createElement('span');
      el.className = 'fig-label';
      el.textContent = h.label || '';
      el.hidden = true;
      labelsEl.appendChild(el);
      labelNodes[h.id] = el;
    }
  }

  function updateLabels() {
    var list = (CX.hotspots && CX.hotspots.hotspots) || [];
    var focus = {};
    var ids = guideVisual.focusIds || [];
    for (var i = 0; i < ids.length; i++) focus[ids[i]] = true;
    var snap = cameraSnapshot();
    for (var n = 0; n < list.length; n++) {
      var h = list[n];
      var el = labelNodes[h.id];
      if (!el) continue;
      var show = guideVisual.labels && !focus[h.id] && h.label &&
        (!guideVisual.segmentId || h.segmentId === guideVisual.segmentId);
      if (!show) {
        el.hidden = true;
        continue;
      }
      var anchor = CX.hotspotAnchor(h);
      var wx = (colophonW + anchor.x * imageW) / worldW;
      if (wx < snap.x0 - 0.02 || wx > snap.x1 + 0.02) {
        el.hidden = true;
        continue;
      }
      var pt = stagePoint(wx, anchor.y);
      el.hidden = false;
      el.style.left = pt.x + 'px';
      el.style.top = pt.y + 'px';
    }
  }

  function updateViewport() {
    if (!vpEl) return;
    var snap = cameraSnapshot();
    var left = CX.clamp(snap.x0, 0, 1);
    var right = CX.clamp(snap.x1, 0, 1);
    vpEl.style.left = (left * 100) + '%';
    vpEl.style.width = Math.max(0.6, (right - left) * 100) + '%';
    var bands = bandsEl ? bandsEl.children : [];
    var cx = snap.cx;
    var current = segmentAt(cx);
    for (var i = 0; i < bands.length; i++) {
      var id = bands[i].getAttribute('data-id');
      if (current && id === current.id) bands[i].classList.add('is-current');
      else bands[i].classList.remove('is-current');
    }
    var buttons = document.querySelectorAll('.seg-buttons button');
    for (var b = 0; b < buttons.length; b++) {
      var bid = buttons[b].getAttribute('data-id');
      if (current && bid === current.id) buttons[b].classList.add('is-current');
      else buttons[b].classList.remove('is-current');
    }
  }

  function segmentAt(x) {
    var list = (CX.content && CX.content.segments) || [];
    if (!list.length || !imageW) return null;
    x = (x * worldW - colophonW) / imageW;
    if (x < 0 || x > 1) return null;
    if (x >= 0.70) return list[0];
    for (var i = 0; i < list.length; i++) {
      if (x >= list[i].x0 && x < list[i].x1) return list[i];
    }
    var best = list[0];
    var bestD = 99;
    for (var j = 0; j < list.length; j++) {
      var mid = (list[j].x0 + list[j].x1) / 2;
      var d = Math.abs(mid - x);
      if (d < bestD) {
        bestD = d;
        best = list[j];
      }
    }
    return best;
  }

  function buildMinimap() {
    if (!bandsEl) return;
    bandsEl.innerHTML = '';
    var list = CX.content.segments;
    for (var i = 0; i < list.length; i++) {
      var seg = list[i];
      var band = document.createElement('div');
      band.className = 'seg-band';
      band.setAttribute('data-id', seg.id);
      band.style.left = ((colophonW + seg.x0 * imageW) / worldW * 100) + '%';
      band.style.width = (((seg.x1 - seg.x0) * imageW) / worldW * 100) + '%';
      bandsEl.appendChild(band);
    }
  }

  function pointerCount() {
    var n = 0;
    for (var k in pointers) {
      if (Object.prototype.hasOwnProperty.call(pointers, k)) n += 1;
    }
    return n;
  }

  function pointerSpan() {
    var pts = [];
    for (var k in pointers) {
      if (Object.prototype.hasOwnProperty.call(pointers, k)) pts.push(pointers[k]);
    }
    if (pts.length < 2) return 0;
    var dx = pts[0].x - pts[1].x;
    var dy = pts[0].y - pts[1].y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function onPointerDown(e) {
    if (e.target && e.target.closest && e.target.closest('button, a, input, .popover, .task-float, .route-bar, .menu-panel, .scrub, .viewer-top')) return;
    if (stage.setPointerCapture) {
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    cancelAnim();
    inertia = null;
    holdAuto('drag', true);
    moved = 0;
    vel.x = 0;
    vel.y = 0;
    vel.t = CX.now();
    if (pointerCount() === 2) {
      pinch = { dist: pointerSpan(), k: camera.k };
      drag = null;
    } else {
      drag = { x: e.clientX, y: e.clientY, tx: camera.tx, ty: camera.ty, moved: 0 };
      pinch = null;
    }
  }

  function onPointerMove(e) {
    if (!pointers[e.pointerId]) return;
    var prev = pointers[e.pointerId];
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pointerCount() >= 2 && pinch) {
      var dist = pointerSpan();
      if (pinch.dist > 0 && dist > 0) {
        var rect = stage.getBoundingClientRect();
        var pts = [];
        for (var k in pointers) {
          if (Object.prototype.hasOwnProperty.call(pointers, k)) pts.push(pointers[k]);
        }
        var mx = (pts[0].x + pts[1].x) / 2;
        var my = (pts[0].y + pts[1].y) / 2;
        var factor = dist / pinch.dist;
        var nextK = pinch.k * factor;
        var sx = mx - rect.left;
        var sy = my - rect.top;
        var wx = (sx - camera.tx) / camera.k;
        var wy = (sy - camera.ty) / camera.k;
        var t = clampTarget({ k: nextK, tx: sx - wx * nextK, ty: sy - wy * nextK });
        camera.k = t.k;
        camera.tx = t.tx;
        camera.ty = t.ty;
        pinch.k = camera.k;
        pinch.dist = dist;
        moved += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y);
        apply();
      }
      return;
    }
    if (!drag) return;
    var now = CX.now();
    var dtv = now - vel.t;
    if (dtv > 0 && dtv < 80) {
      vel.x = (e.clientX - prev.x) / dtv;
      vel.y = (e.clientY - prev.y) / dtv;
    }
    vel.t = now;
    var dx = e.clientX - drag.x;
    var dy = e.clientY - drag.y;
    drag.moved = Math.abs(dx) + Math.abs(dy);
    moved = drag.moved;
    var t2 = clampTarget({ k: camera.k, tx: drag.tx + dx, ty: drag.ty + dy });
    camera.tx = t2.tx;
    camera.ty = t2.ty;
    apply();
    if (drag.moved > 64) CX.emit('swipe', { distance: drag.moved });
  }

  function onPointerUp(e) {
    if (!Object.prototype.hasOwnProperty.call(pointers, e.pointerId)) return;
    var wasDrag = drag && drag.moved > 10;
    var wasPinch = !!pinch && moved > 10;
    delete pointers[e.pointerId];
    if (pointerCount() < 2) pinch = null;
    if (pointerCount() === 0) {
      drag = null;
      holdAuto('drag', false);
      if (wasDrag && !wasPinch) {
        inertia = { x: vel.x, y: vel.y };
      }
    }
    if (!wasDrag && !wasPinch && pointerCount() === 0) {
      var nrm = normFromClient(e.clientX, e.clientY);
      CX.emit('tap', {
        x: nrm.x,
        y: nrm.y,
        clientX: e.clientX,
        clientY: e.clientY,
        hotspot: hitTest(nrm.x, nrm.y),
        target: e.target
      });
    }
  }

  function onWheel(e) {
    e.preventDefault();
    var factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomAt(e.clientX, e.clientY, factor);
  }

  function scrubAt(clientX) {
    if (!minimap || !stage) return;
    var rect = minimap.getBoundingClientRect();
    var nx = CX.clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    var sw = stage.clientWidth || 1;
    var k = camera.k;
    cancelAnim();
    inertia = null;
    var t = clampTarget({ k: k, tx: sw / 2 - nx * worldW * k, ty: camera.ty });
    camera.k = t.k;
    camera.tx = t.tx;
    camera.ty = t.ty;
    apply();
  }

  function onMinimapDown(e) {
    if (e.button && e.button !== 0) return;
    scrubbing = true;
    if (minimap.setPointerCapture) {
      try { minimap.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    scrubAt(e.clientX);
    e.preventDefault();
    e.stopPropagation();
  }

  function onMinimapMove(e) {
    if (!scrubbing) return;
    scrubAt(e.clientX);
    e.preventDefault();
  }

  function onMinimapUp(e) {
    if (!scrubbing) return;
    scrubbing = false;
    scrubAt(e.clientX);
  }

  function layoutFreeSpace() {
    var viewer = CX.byId('screen-viewer');
    if (!viewer) return;
    var portrait = global.innerHeight >= global.innerWidth;
    viewer.classList.toggle('is-portrait', portrait);
    viewer.classList.toggle('is-landscape', !portrait);
  }

  function buildMarkers() {
    var host = CX.byId('markers');
    if (!host || !CX.content) return;
    host.innerHTML = '';
    var list = CX.content.stops || [];
    for (var i = 0; i < list.length; i++) {
      var stop = list[i];
      if (!stop.narration) continue;
      var at = markerNorm(stop);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'marker route-' + (stop.route || 'life');
      btn.setAttribute('data-action', 'open-marker');
      btn.setAttribute('data-id', stop.id);
      btn.setAttribute('data-route', stop.route || '');
      btn.setAttribute('data-x', String(at.x));
      btn.setAttribute('data-y', String(at.y));
      btn.setAttribute('aria-label', stop.title || '讲解');
      btn.style.setProperty('--tw', ((i * 0.37) % 2.6).toFixed(2) + 's');
      host.appendChild(btn);
    }
  }

  function updateMarkers() {
    var host = CX.byId('markers');
    if (!host) return;
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var buttons = host.children;
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      var routeOn = (CX.route && CX.route.id) ? CX.route.id() : '';
      var allow = !routeOn || btn.getAttribute('data-route') === routeOn;
      if (allow) btn.classList.remove('is-off');
      else btn.classList.add('is-off');
      var nx = parseFloat(btn.getAttribute('data-x'));
      var ny = parseFloat(btn.getAttribute('data-y'));
      var pt = stagePoint(nx, ny);
      if (pt.y < 64) pt.y = 64;
      if (pt.y > sh - 58) pt.y = sh - 58;
      btn.style.left = pt.x + 'px';
      btn.style.top = pt.y + 'px';
      var inside = pt.x > 16 && pt.x < sw - 16 && pt.y > 16 && pt.y < sh - 16;
      if (inside) btn.classList.add('is-inview');
      else btn.classList.remove('is-inview');
    }
  }

  function markerNorm(stop) {
    var at = stopNorm(stop);
    if (stop && stop.zone !== 'paint' && typeof stop.wx === 'number') {
      return { x: stop.wx + (stop.wb || 0) * 0.36, y: 0.1 };
    }
    if (!stop || stop.zone !== 'paint') return at;
    if (stop.dot && typeof stop.dot.x === 'number') {
      return {
        x: (colophonW + stop.dot.x * imageW) / worldW,
        y: typeof stop.dot.y === 'number' ? stop.dot.y : 0.4
      };
    }
    var hot = null;
    if (stop.focusIds && stop.focusIds.length) hot = CX.hotspotById(stop.focusIds[0]);
    if (!hot) return { x: at.x, y: Math.max(0.08, at.y - 0.2) };
    var anchor = CX.hotspotAnchor(hot);
    return {
      x: (colophonW + anchor.x * imageW) / worldW,
      y: Math.max(0.05, anchor.y - 0.08)
    };
  }

  function panTo(nx, animate, zoom) {
    var lim = limits();
    var k = lim.fitH;
    var x = nx;
    if (zoom === 'whole') x = (colophonW + imageW * 0.66) / worldW;
    var sw = stage.clientWidth || 1;
    var sh = stage.clientHeight || 1;
    var target = clampTarget({
      k: k,
      tx: sw / 2 - x * worldW * k,
      ty: (sh - worldH * k) / 2
    });
    if (animate) animateTo(target, 680);
    else {
      cancelAnim();
      camera.k = target.k;
      camera.tx = target.tx;
      camera.ty = target.ty;
      apply();
    }
  }

  function fitNow(keepCenter) {
    var snap = cameraSnapshot();
    var lim = limits();
    var k = lim.fitH;
    var cx = keepCenter ? snap.cx : paintingEdgeX();
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var tx = keepCenter ? (sw / 2 - cx * worldW * k) : (sw - paintingEdgeX() * worldW * k);
    var ty = (sh - worldH * k) / 2;
    cancelAnim();
    var t = clampTarget({ k: k, tx: tx, ty: ty });
    camera.k = t.k;
    camera.tx = t.tx;
    camera.ty = t.ty;
    apply();
  }

  var seenStage = false;

  function holdAuto(name, on) {
    var bit = 8;
    if (name === 'card') bit = 1;
    else if (name === 'drag') bit = 2;
    else if (name === 'menu') bit = 4;
    if (on) autoHold = autoHold | bit;
    else autoHold = autoHold & ~bit;
  }

  function markerPoint(stop) {
    if (!stop || !stage) return null;
    var at = markerNorm(stop);
    var pt = stagePoint(at.x, at.y);
    var sh = stage.clientHeight || 1;
    if (pt.y < 64) pt.y = 64;
    if (pt.y > sh - 58) pt.y = sh - 58;
    return pt;
  }

  function nudgeBeside(stop, aimX, aimY) {
    if (!stop || !stage) return;
    var norm = markerNorm(stop);
    var lim = limits();
    var k = Math.min(lim.max, lim.fitH * 1.12);
    if (stop.zone !== 'paint' && typeof stop.wx === 'number') {
      k = lim.fitH;
      var sw0 = stage.clientWidth || 1;
      var portrait0 = (stage.clientHeight || 1) >= sw0;
      if (portrait0) aimX = sw0 / 2 + (norm.x - stop.wx) * worldW * k;
    }
    animateTo({
      k: k,
      tx: aimX - norm.x * worldW * k,
      ty: aimY - norm.y * worldH * k
    }, 620);
  }

  function startAuto() {
    if (autoStarted) return;
    autoStarted = true;
    autoLast = CX.now();
    function frame(now) {
      var dt = Math.min(48, Math.max(0, now - autoLast));
      autoLast = now;
      var viewer = CX.byId('screen-viewer');
      var visible = viewer && !viewer.hidden && stage && stage.clientWidth > 40;
      if (inertia && visible) {
        inertia.x *= Math.pow(0.9, dt / 16);
        inertia.y *= Math.pow(0.9, dt / 16);
        var coast = clampTarget({
          k: camera.k,
          tx: camera.tx + inertia.x * dt,
          ty: camera.ty + inertia.y * dt
        });
        camera.k = coast.k;
        camera.tx = coast.tx;
        camera.ty = coast.ty;
        apply();
        if (Math.abs(inertia.x) < 0.012 && Math.abs(inertia.y) < 0.012) inertia = null;
      } else if (visible && autoMode && !autoHold && !drag && !pinch && !animating && !scrubbing) {
        var px = autoRate * dt / 1000;
        var next = clampTarget({ k: camera.k, tx: camera.tx + px, ty: camera.ty });
        if (Math.abs(next.tx - camera.tx) > 0.04) {
          camera.tx = next.tx;
          camera.ty = next.ty;
          apply();
        }
      }
      global.requestAnimationFrame(frame);
    }
    global.requestAnimationFrame(frame);
  }

  function resize() {
    if (!built) return;
    layoutFreeSpace();
    if (stage.clientHeight < 40) return;
    if (!seenStage) {
      seenStage = true;
      showRightEdge();
      return;
    }
    fitNow(true);
  }

  CX.scroll = {
    init: function () {
      stage = CX.byId('stage');
      world = CX.byId('world');
      tilesEl = CX.byId('tiles');
      overlay = CX.byId('overlay');
      labelsEl = CX.byId('labels');
      minimap = CX.byId('minimap');
      vpEl = CX.byId('minimap-vp');
      bandsEl = CX.byId('minimap-bands');
      buildTiles();
      buildMinimap();
      buildMarkers();
      ensureLabels();
      renderOverlay();
      stage.addEventListener('pointerdown', onPointerDown);
      stage.addEventListener('pointermove', onPointerMove);
      stage.addEventListener('pointerup', onPointerUp);
      stage.addEventListener('pointercancel', onPointerUp);
      stage.addEventListener('wheel', onWheel, { passive: false });
      stage.addEventListener('touchmove', function (e) {
        if (e.target && e.target.closest && e.target.closest('.popover, .menu-panel, .beat')) return;
        e.preventDefault();
      }, { passive: false });
      if (minimap) {
        minimap.addEventListener('pointerdown', onMinimapDown);
        minimap.addEventListener('pointermove', onMinimapMove);
        minimap.addEventListener('pointerup', onMinimapUp);
        minimap.addEventListener('pointercancel', onMinimapUp);
      }
      built = true;
      if (CX.reducedMotion()) autoMode = false;
      showRightEdge();
      layoutFreeSpace();
      startAuto();
    },
    resize: resize,
    frameNorm: frameNorm,
    fitHeight: fitHeight,
    showRightEdge: showRightEdge,
    zoomBy: function (factor) {
      var rect = stage.getBoundingClientRect();
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
    },
    setGuideVisual: function (state) {
      guideVisual = {
        dim: !!state.dim,
        focusIds: state.focusIds || [],
        labels: !!state.labels,
        segmentId: state.segmentId || null
      };
      renderOverlay();
    },
    clearGuideVisual: function () {
      guideVisual = { dim: false, focusIds: [], labels: false, segmentId: null };
      renderOverlay();
    },
    stagePoint: function (nx, ny) { return stagePoint(nx, ny); },
    panTo: function (nx, animate, zoom) { panTo(nx, animate, zoom); },
    stopNorm: function (stop) { return stopNorm(stop); },
    holdAuto: holdAuto,
    nudgeBeside: nudgeBeside,
    markerPoint: markerPoint,
    spotlight: spotlight,
    isAnimating: function () { return animating; },
    autoOn: function () { return autoMode; },
    setAuto: function (on) {
      autoMode = !!on;
      if (CX.reducedMotion()) autoMode = false;
      return autoMode;
    },
    cycleSpeed: function () {
      autoRate = autoRate > 20 ? 14 : 36;
      return autoRate > 20 ? '中' : '慢';
    },
    speedLabel: function () { return autoRate > 20 ? '中' : '慢'; },
    dotsOn: function () { return dotsVisible; },
    showDots: function (on) {
      dotsVisible = !!on;
      var host = CX.byId('markers');
      if (host) host.classList.toggle('is-hidden', !dotsVisible);
      return dotsVisible;
    },
    cameraX: function () { return camera.tx; },
    imageWidth: function () { return imageW; },
    placeSeal: function (hotspot, text, animate) {
      var host = CX.byId('seals');
      if (!host || !hotspot) return;
      var existing = host.querySelector('[data-seal="' + hotspot.id + '"]');
      if (existing) return;
      var c = CX.hotspotCenter(hotspot);
      var el = document.createElement('div');
      el.className = 'seal' + (animate ? ' stamp' : '');
      el.setAttribute('data-seal', hotspot.id);
      el.textContent = text || '印';
      el.style.left = (c.x * 100) + '%';
      el.style.top = (c.y * 100) + '%';
      var size = worldH * 0.085;
      el.style.width = size + 'px';
      el.style.height = size + 'px';
      el.style.marginLeft = (-size / 2) + 'px';
      el.style.marginTop = (-size / 2) + 'px';
      el.style.fontSize = (worldH * 0.038) + 'px';
      el.style.borderWidth = Math.max(3, worldH * 0.006) + 'px';
      host.appendChild(el);
    },
    segmentAt: segmentAt,
    snapshot: cameraSnapshot
  };
})(window);
