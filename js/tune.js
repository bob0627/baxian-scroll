(function (global) {
  'use strict';
  var CX = global.CX = global.CX || {};

  // ===== 调参默认值（唯一配置处）=====
  // 以后把磊记下的参数定为标准时，只需改这里（把记录的 JSON 合并进来）。
  // dots 的键 = 提示点 id（stop.id，页内的点写成 "stop.id@页序号"）。
  //   数值 = 相对浏览倍数（旧格式）；对象 {s, dx, dy} = 手动记下的取景：
  //   s = 画高 / 屏幕宽；dx, dy = 舞台中心相对该点的位置，单位为画高。
  // entryShift = 入场时画的竖直偏移（相对目录栏以下高度，正数向下）。
  var DEFAULTS = {
    entry: { portrait: 0.4933, landscape: 0.56, desktop: 0.5333 },  // v7.8: 原 0.74 / 0.84 / 0.8 的 2/3
    entryShift: { portrait: 0, landscape: 0, desktop: 0 },
    slowSpeed: 14,        // 慢速自动播放，像素/秒
    near: 1,              // 近景点整体倍数
    nearMin: 1.4,         // 近景点最小倍数
    nearMax: 2,           // 近景点最大倍数
    far: 0.85,            // 远景点倍数
    dots: {
      "myth-rear": { s: 0.9282, dx: -0.1593, dy: 0.3707 },
      "myth-fusang": { s: 1.3636, dx: -0.01, dy: 0.3621 },
      "myth-fusang@1": { s: 1.5, dx: 0.1707, dy: 0.2954 },
      "myth-nanji": { s: 1.8382, dx: -0.0332, dy: 0.2743 },
      "myth-nanji@1": { s: 1.8382, dx: -0.0332, dy: 0.2743 },
      "myth-canopy": { s: 1.2195, dx: -0.0292, dy: 0.5524 },
      "myth-canopy@1": { s: 1.8389, dx: 0.0697, dy: 0.3316 },
      "myth-music": { s: 2.1361, dx: 0.2027, dy: -0.0262 },
      "myth-music@1": { s: 1.1194, dx: -0.0902, dy: 0.1458 },
      "myth-music@2": { s: 0.903, dx: 0.0112, dy: 0.1439 },
      "myth-donghua": { s: 1.7525, dx: 0.0128, dy: 0.3138 },
      "myth-donghua@1": { s: 1.3636, dx: 4.9034, dy: 0.3954 },
      "myth-rite": { s: 1.6065, dx: -0.0109, dy: 0.3975 },
      "myth-rite@1": { s: 1.1858, dx: 0.17, dy: 0.4926 },
      "myth-van": { s: 1.4457, dx: 0.0802, dy: 0.2587 },
      "myth-names": { s: 0.7092, dx: 0.025, dy: 0.3537 },
      "life-buy": { s: 0.2459, dx: 1.6829, dy: 0.8958 },
      "life-steal": { s: 0.7428, dx: 0.17, dy: 0.3041 },
      "life-return": { s: 0.6294, dx: 0.1451, dy: 0.3842 },
      "life-mount": { s: 0.374, dx: -9.9597, dy: 0.5483 },
      "life-give": { s: 0.6567, dx: 0.0762, dy: 0.3498 },
      "look-comp": { s: 0.9282, dx: -0.0026, dy: 0.574 },
      "look-comp@1": { s: 1.3634, dx: -7.159, dy: 0.5414 },
      "look-comp@2": { s: 1.7832, dx: 0.0603, dy: 0.1507 },
      "look-comp@3": { s: 1.808, dx: 0.0212, dy: 0.2288 },
      "look-comp@4": { s: 1.3058, dx: -4.3517, dy: 0.5521 },
      "look-comp@5": { s: 1.3636, dx: -0.7733, dy: 0.4921 },
      "look-comp@6": { s: 1.8382, dx: -2.3699, dy: 0.3343 },
      "look-glance": { s: 2.1361, dx: -0.0133, dy: 0.1171 },
      "look-glance@1": { s: 1.2737, dx: -0.0353, dy: 0.3066 },
      "look-glance@2": { s: 1.1194, dx: -0.3062, dy: 0.2891 },
      "look-glance@3": { s: 1.6759, dx: -0.2709, dy: 0.1692 },
      "look-detail": { s: 1.7544, dx: -0.0157, dy: 0.2775 },
      "look-detail@1": { s: 4.6154, dx: 0.1777, dy: 0.1074 },
      "look-detail@2": { s: 1.7544, dx: -0.0157, dy: 0.2775 },
      "look-line": { s: 2.8965, dx: 0.0166, dy: -0.2519 },
      "look-line@1": { s: 1.3514, dx: -0.0233, dy: -0.0047 },
      "look-line@2": { s: 2.1646, dx: 0.0909, dy: -0.0506 },
      "look-line@3": { s: 1.7675, dx: -0.1959, dy: -0.0486 },
      "look-line@4": { s: 1.3514, dx: -0.0233, dy: -0.0047 },
      "look-line@5": { s: 2.1127, dx: 0.05, dy: 0.0228 },
      "look-line@6": { s: 2.1127, dx: 0.05, dy: 0.0228 },
      "look-line@7": { s: 2.1127, dx: 0.05, dy: 0.0228 },
      "look-line@8": { s: 2.1127, dx: 0.05, dy: 0.0228 },
      "date-ask": { s: 0.2425, dx: -0.305, dy: 1.0697 },
      "date-xu": { s: 1.4817, dx: 0.0467, dy: 0.36 },
      "date-late": { s: 2.1739, dx: 0, dy: 0.1385 },
      "date-song": { s: 1.215, dx: 0.0156, dy: 0.2227 },
      "date-early": { s: 1.2097, dx: 0, dy: 0.2645 },
      "date-wang": { s: 1.3514, dx: 0, dy: 0.2039 },
      "date-compare": { s: 1.215, dx: 0.02, dy: 0.2268 },
      "date-compare@1": { s: 2.0817, dx: -1.394, dy: 0.153 }
    }
  };
  // ==================================

  var KEY = 'cx87-tune-v1';
  var EDIT = /(?:^|[?&])edit=1(?:&|$)/.test(global.location.search);
  var IW = 21735, IH = 1500;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function num(v, lo, hi, d) { v = parseFloat(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }
  function r4(v) { return Math.round(v * 10000) / 10000; }
  function r3(v) { return Math.round(v * 1000) / 1000; }

  function frame(v) {
    if (!v || typeof v !== 'object') return null;
    var s = parseFloat(v.s), dx = parseFloat(v.dx), dy = parseFloat(v.dy);
    if (!(s > 0.02 && s < 20) || !isFinite(dx) || !isFinite(dy)) return null;
    return { s: r4(s), dx: r4(dx), dy: r4(dy) };
  }

  function merge(base, over) {
    var out = clone(base);
    out.entryShift = out.entryShift || { portrait: 0, landscape: 0, desktop: 0 };
    if (!over || typeof over !== 'object') return out;
    ['portrait', 'landscape', 'desktop'].forEach(function (k) {
      if (over.entry && over.entry[k] != null) out.entry[k] = num(over.entry[k], 0.1, 1.5, out.entry[k]);
      if (over.entryShift && over.entryShift[k] != null) out.entryShift[k] = num(over.entryShift[k], -0.6, 0.6, out.entryShift[k]);
    });
    if (over.slowSpeed != null) out.slowSpeed = num(over.slowSpeed, 2, 60, out.slowSpeed);
    if (over.near != null) out.near = num(over.near, 0.3, 3, out.near);
    if (over.nearMin != null) out.nearMin = num(over.nearMin, 0.3, 4, out.nearMin);
    if (over.nearMax != null) out.nearMax = num(over.nearMax, 0.3, 5, out.nearMax);
    if (over.far != null) out.far = num(over.far, 0.2, 2, out.far);
    if (over.dots && typeof over.dots === 'object') Object.keys(over.dots).forEach(function (id) {
      var f = frame(over.dots[id]);
      if (f) { out.dots[id] = f; return; }
      var v = parseFloat(over.dots[id]);
      if (isFinite(v) && v > 0.1 && v < 6) out.dots[id] = r3(v);
    });
    return out;
  }

  var baked = merge(DEFAULTS, global.CX_TUNE_BAKED);
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
  var cur = merge(baked, saved);
  // 编辑模式下手动调过、但还没按「记下」的入场偏移（仅本次会话）
  var liveShift = {};

  function dotKey(stopId, step) { return step ? stopId + '@' + step : stopId; }
  function kind(sw, sh) {
    if (sh >= sw) return 'portrait';
    if (sh < 520) return 'landscape';
    return 'desktop';
  }
  function entryFrac(sw, sh) { return cur.entry[kind(sw, sh)]; }
  function entryShift(sw, sh) {
    var t = kind(sw, sh);
    return liveShift[t] != null ? liveShift[t] : (cur.entryShift[t] || 0);
  }

  function dotFactor(pin, key, fitK) {
    var d = key ? cur.dots[key] : null;
    if (typeof d === 'number') return d;
    var z = (pin && pin.zoom) || 'keep';
    if (typeof z === 'number') return z;
    if (z === 'near') return CX.clamp(fitK, cur.nearMin, cur.nearMax) * cur.near;
    if (z === 'far') return cur.far;
    return 1;
  }
  function dotFrame(key) {
    var d = key ? cur.dots[key] : null;
    return d && typeof d === 'object' ? d : null;
  }
  function hasFrames() {
    return Object.keys(cur.dots).some(function (id) { return typeof cur.dots[id] === 'object'; });
  }

  // 只输出与默认值不同的部分（便于以后烘焙）
  function overrides() {
    var out = {};
    ['portrait', 'landscape', 'desktop'].forEach(function (k) {
      if (r4(cur.entry[k]) !== r4(baked.entry[k])) { out.entry = out.entry || {}; out.entry[k] = r4(cur.entry[k]); }
      if (r4(cur.entryShift[k] || 0) !== r4(baked.entryShift[k] || 0)) { out.entryShift = out.entryShift || {}; out.entryShift[k] = r4(cur.entryShift[k]); }
    });
    ['slowSpeed', 'near', 'nearMin', 'nearMax', 'far'].forEach(function (k) {
      if (r3(cur[k]) !== r3(baked[k])) out[k] = r3(cur[k]);
    });
    var d = {};
    Object.keys(cur.dots).forEach(function (id) { if (JSON.stringify(baked.dots[id]) !== JSON.stringify(cur.dots[id])) d[id] = cur.dots[id]; });
    if (Object.keys(d).length) out.dots = d;
    return out;
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {}
  }
  var REMOTE = 'https://shenxian-scroll.netlify.app/'; // Netlify Forms: baxian-tune（每次「记下」追加一条）
  var LOGKEY = 'cx87-tune-log-v1';

  function remoteLog(rec) {
    rec.ts = new Date().toISOString();
    rec.vw = global.innerWidth; rec.vh = global.innerHeight;
    rec.screen = kind(rec.vw, rec.vh);
    rec.ua = (navigator.userAgent || '').slice(0, 160);
    // 本机日志备份
    try {
      var log = JSON.parse(localStorage.getItem(LOGKEY) || '[]');
      log.push(rec); localStorage.setItem(LOGKEY, JSON.stringify(log.slice(-500)));
    } catch (e) {}
    try {
      var body = new URLSearchParams();
      body.set('form-name', 'baxian-tune');
      Object.keys(rec).forEach(function (k) { body.set(k, typeof rec[k] === 'object' ? JSON.stringify(rec[k]) : String(rec[k])); });
      body.set('json', JSON.stringify(rec));
      fetch(REMOTE, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(), keepalive: true, mode: 'no-cors' })
        .then(function () { netState = 'sent'; }, function () { netState = 'fail'; });
    } catch (e) { netState = 'fail'; }
  }
  var netState = '';

  CX.tune = {
    edit: EDIT,
    defaults: function () { return clone(baked); },
    get: function () { return cur; },
    kind: kind,
    entryFrac: entryFrac,
    entryShift: entryShift,
    setLiveShift: function (sw, sh, v) { if (EDIT) liveShift[kind(sw, sh)] = v; },
    dotKey: dotKey,
    dotFactor: dotFactor,
    dotFrame: dotFrame,
    hasFrames: hasFrames,
    overrides: overrides,
    IW: IW, IH: IH
  };

  if (!EDIT) return;

  // ---------------- 记下按钮（仅 ?edit=1）----------------
  var focus = null;   // { key, pin, title }
  var countEl, entryGroup, recBar, entryBtn, dotBtn, miniBtn, copyBtn, jsonBox, mark;

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }
  function toast(msg) { if (CX.emit) CX.emit('toast', msg); }

  function stageSize() {
    var st = CX.byId('stage');
    return { w: st.clientWidth || 1, h: st.clientHeight || 1 };
  }

  function recordEntry() {
    var sz = stageSize();
    var c = CX.scroll.snapshot();
    var top = CX.scroll.topInset();
    var avail = Math.max(40, sz.h - top);
    var frac = IH * c.k / avail;
    var shift = (c.ty + IH * c.k / 2 - (top + avail / 2)) / avail;
    var t = kind(sz.w, sz.h);
    cur.entry[t] = r4(CX.clamp(frac, 0.1, 1.5));
    cur.entryShift[t] = r4(CX.clamp(shift, -0.6, 0.6));
    liveShift[t] = cur.entryShift[t];
    persist();
    remoteLog({ kind: 'entry', key: 'entry:' + t, entry: cur.entry[t], shift: cur.entryShift[t] });
    var names = { portrait: '竖屏', landscape: '横屏', desktop: '电脑' };
    toast('已记下（' + names[t] + '入场：高 ' + Math.round(frac * 100) + '%）');
    refresh();
  }

  function recordDot() {
    if (!focus) return;
    var sz = stageSize();
    var c = CX.scroll.snapshot();
    var mid = sz.h / 2;   // 舞台中心（与解说卡高度无关）
    var cxw = (sz.w / 2 - c.tx) / c.k;      // 可见区域中心对应的画上 x（世界坐标）
    var cyw = (mid - c.ty) / c.k;
    var f = {
      s: r4(IH * c.k / sz.w),
      dx: r4((cxw - focus.pin.x * IW) / IH),
      dy: r4((cyw - focus.pin.y * IH) / IH)
    };
    cur.dots[focus.key] = f;
    persist();
    remoteLog({ kind: 'dot', key: focus.key, s: f.s, dx: f.dx, dy: f.dy });
    toast('已记下');
    refresh();
    focus.replay && focus.replay();
  }

  function build() {
    entryBtn = el('button', { type: 'button', id: 'rec-entry', 'class': 'rec-btn' }, '记下入场');
    entryBtn.onclick = recordEntry;
    entryGroup = el('div', { id: 'rec-entry-group' });
    entryGroup.appendChild(entryBtn);
    document.body.appendChild(entryGroup);

    var card = CX.byId('reader');
    var head = card.querySelector('.rd-head');
    dotBtn = el('button', { type: 'button', id: 'rec-dot', 'class': 'rec-btn rec-dot' }, '记下');
    dotBtn.onclick = recordDot;
    miniBtn = el('button', { type: 'button', id: 'rec-min', 'class': 'rec-btn rec-min' }, '缩小解说');
    miniBtn.onclick = function () {
      var m = card.classList.toggle('rec-collapsed');
      miniBtn.textContent = m ? '展开解说' : '缩小解说';
    };
    recBar = el('div', { id: 'rec-bar' });
    recBar.appendChild(miniBtn); recBar.appendChild(dotBtn);
    card.insertBefore(recBar, head);

    mark = el('span', { id: 'rec-mark', hidden: 'hidden' }, '● 已记下');
    recBar.appendChild(mark);

    countEl = el('div', { id: 'rec-count' }, '');
    document.body.appendChild(countEl);
    copyBtn = el('button', { type: 'button', id: 'rec-copy', 'class': 'rec-btn' }, '复制全部');
    copyBtn.onclick = function () {
      var txt = JSON.stringify(overrides());
      jsonBox.hidden = false; jsonBox.value = txt;
      var done = function () { toast('已复制'); };
      var fallback = function () {
        try { jsonBox.focus(); jsonBox.select(); if (document.execCommand('copy')) return done(); } catch (e) {}
        toast('请长按下面文字复制');
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback);
        else fallback();
      } catch (e) { fallback(); }
    };
    entryGroup.appendChild(copyBtn);
    jsonBox = el('textarea', { id: 'rec-json', readonly: 'readonly', rows: '3', hidden: 'hidden' });
    document.body.appendChild(jsonBox);

    document.body.classList.add('rec-edit');
    setInterval(refresh, 700);
    refresh();
  }

  function refresh() {
    if (!entryBtn) return;
    var viewer = CX.byId('screen-viewer');
    var card = CX.byId('reader');
    var inViewer = viewer && !viewer.hidden;
    var noteOpen = card && !card.hidden;
    entryBtn.hidden = !(inViewer && !noteOpen);
    var target = noteOpen ? recBar : entryGroup;
    if (copyBtn && copyBtn.parentNode !== target) target.appendChild(copyBtn);
    copyBtn.hidden = !inViewer;
    entryGroup.hidden = !(inViewer && !noteOpen);
    if (countEl) {
      var n = Object.keys(cur.dots).filter(function (id) { return typeof cur.dots[id] === 'object'; }).length;
      var en = ['portrait', 'landscape', 'desktop'].filter(function (t) { return r4(cur.entry[t]) !== r4(baked.entry[t]) || r4(cur.entryShift[t] || 0) !== r4(baked.entryShift[t] || 0); }).length;
      countEl.textContent = '已记 ' + n + ' 个点' + (en ? '，入场 ' + en + ' 种屏幕' : '');
      countEl.hidden = !inViewer;
    }
    var dotOpen = noteOpen && !!focus;
    dotBtn.hidden = !dotOpen;
    miniBtn.hidden = !noteOpen;
    recBar.hidden = !noteOpen;
    mark.hidden = !(dotOpen && dotFrame(focus.key));
    if (!noteOpen && card.classList.contains('rec-collapsed')) { card.classList.remove('rec-collapsed'); miniBtn.textContent = '缩小解说'; }
  }

  CX.tune.setFocus = function (f) { focus = f; refresh(); };
  CX.tune.clearFocus = function () { focus = null; refresh(); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})(window);
