(function (global) {
  'use strict';
  var CX = global.CX = global.CX || {};
  CX._ev = {};

  CX.clamp = function (v, a, b) {
    return Math.max(a, Math.min(b, v));
  };

  CX.ease = function (p) {
    return p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p;
  };

  CX.byId = function (id) {
    return document.getElementById(id);
  };

  CX.now = function () {
    return (global.performance && global.performance.now) ? global.performance.now() : Date.now();
  };

  CX.on = function (name, fn) {
    if (!CX._ev[name]) CX._ev[name] = [];
    CX._ev[name].push(fn);
  };

  CX.emit = function (name, payload) {
    var list = CX._ev[name] || [];
    for (var i = 0; i < list.length; i++) list[i](payload);
  };

  CX.reducedMotion = function () {
    return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  CX.noOrphan = function (text) {
    var s = String(text || '');
    s = s.replace(/([\u4e00-\u9fff])([\u4e00-\u9fff])(?=[。！？；，、：])/g, '$1\u2060$2');
    s = s.replace(/([\u4e00-\u9fff])([\u4e00-\u9fff])$/g, '$1\u2060$2');
    return s;
  };

  CX.loadJson = function (url) {
    var key = '';
    if (url.indexOf('content') >= 0) key = 'content';
    else if (url.indexOf('hotspots') >= 0) key = 'hotspots';
    else if (url.indexOf('manifest') >= 0) key = 'manifest';
    function fromGlobal() {
      var bag = global.CX_DATA;
      if (key && bag && bag[key]) return Promise.resolve(bag[key]);
      return Promise.reject(new Error(url));
    }
    if (global.location && global.location.protocol === 'file:') return fromGlobal();
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error(url);
      return res.json();
    }).catch(function () {
      return fromGlobal();
    });
  };

  CX.segmentById = function (id) {
    var list = (CX.content && CX.content.segments) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  };

  CX.hotspotById = function (id) {
    var list = (CX.hotspots && CX.hotspots.hotspots) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  };

  CX.pointInHotspot = function (h, x, y, pad) {
    var p = pad || 1;
    if (!h) return false;
    if (h.shape === 'ellipse') {
      var dx = (x - h.cx) / (h.rx * p);
      var dy = (y - h.cy) / (h.ry * p);
      return dx * dx + dy * dy <= 1;
    }
    if (h.shape === 'polygon' && h.points && h.points.length > 2) {
      var pts = h.points;
      if (p !== 1) {
        var sx = 0;
        var sy = 0;
        for (var i = 0; i < pts.length; i++) {
          sx += pts[i][0];
          sy += pts[i][1];
        }
        sx /= pts.length;
        sy /= pts.length;
        pts = [];
        for (var j = 0; j < h.points.length; j++) {
          pts.push([
            sx + (h.points[j][0] - sx) * p,
            sy + (h.points[j][1] - sy) * p
          ]);
        }
      }
      var inside = false;
      for (var a = 0, b = pts.length - 1; a < pts.length; b = a++) {
        var xi = pts[a][0];
        var yi = pts[a][1];
        var xj = pts[b][0];
        var yj = pts[b][1];
        var intersect = ((yi > y) !== (yj > y)) &&
          (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    }
    return false;
  };

  CX.hotspotArea = function (h) {
    if (!h) return 1;
    if (h.shape === 'ellipse') return Math.PI * h.rx * h.ry;
    if (!h.points) return 1;
    var sum = 0;
    for (var i = 0, j = h.points.length - 1; i < h.points.length; j = i++) {
      sum += (h.points[j][0] + h.points[i][0]) * (h.points[j][1] - h.points[i][1]);
    }
    return Math.abs(sum / 2);
  };

  CX.hotspotAnchor = function (h) {
    if (!h) return { x: 0.5, y: 0.5 };
    if (h.shape === 'ellipse') return { x: h.cx, y: h.cy - h.ry * 0.72 };
    var sx = 0;
    var sy = 0;
    var n = h.points.length;
    var minY = 1;
    for (var i = 0; i < n; i++) {
      sx += h.points[i][0];
      sy += h.points[i][1];
      if (h.points[i][1] < minY) minY = h.points[i][1];
    }
    return { x: sx / n, y: minY };
  };

  CX.hotspotCenter = function (h) {
    if (!h) return { x: 0.5, y: 0.5 };
    if (h.shape === 'ellipse') return { x: h.cx, y: h.cy };
    var sx = 0;
    var sy = 0;
    for (var i = 0; i < h.points.length; i++) {
      sx += h.points[i][0];
      sy += h.points[i][1];
    }
    return { x: sx / h.points.length, y: sy / h.points.length };
  };
})(window);
