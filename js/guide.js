(function (global) {
  'use strict';
  var CX = global.CX;
  var index = -1;
  var mode = 'off';
  var advancing = false;
  var playingId = '';
  var syncing = false;

  function isPortrait() {
    return global.innerHeight >= global.innerWidth;
  }

  function stopById(id) {
    var list = stops();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return { stop: list[i], index: i };
    }
    return null;
  }

  function ui() {
    return (CX.content && CX.content.ui) || {};
  }

  function stops() {
    return (CX.content && CX.content.stops) || [];
  }

  function setTask() {
    var viewer = CX.byId('screen-viewer');
    if (viewer) viewer.classList.toggle('is-guiding', mode === 'narrate');
  }

  function showIdle() {
    mode = 'off';
    playingId = '';
    CX.scroll.clearGuideVisual();
    setTask('');
    if (CX.popover) CX.popover.close(true);
  }

  function showStop(i) {
    var list = stops();
    if (i < 0 || i >= list.length) {
      showIdle();
      CX.emit('toast', '讲解到这里。');
      return;
    }
    index = i;
    mode = 'narrate';
    advancing = false;
    var stop = list[i];
    CX.scroll.setGuideVisual({
      dim: !!(stop.focusIds && stop.focusIds.length),
      focusIds: stop.focusIds || [],
      labels: false,
      segmentId: stop.segmentId
    });
    setTask('');
    if (CX.explain) CX.explain.reveal(stop.id);
    if (CX.popover) CX.popover.open(stop, true);
  }

  function onStopEnded() {
    if (advancing) return;
    var stop = stops()[index];
    if (!stop) return;
    showStop(index + 1);
  }

  CX.on('tap', function (info) {
    if (CX.popover && CX.popover.isOpen()) {
      var hit = info.target;
      if (hit && hit.closest && hit.closest('.popover, .marker')) return;
      CX.popover.close();
      return;
    }
  });

  CX.on('swipe', function () {
    if (mode !== 'narrate') return;
    showIdle();
    CX.emit('toast', ui().swipeAway || '');
  });

  CX.guide = {
    state: function () { return mode; },
    index: function () { return index; },
    go: function (i) { showStop(i); },
    highlightOnly: function (i) {
      if (mode === 'narrate') return;
      if (CX.route && CX.route.active && CX.route.active()) return;
      var list = stops();
      if (i < 0 || i >= list.length) return;
      var stop = list[i];
      CX.scroll.setGuideVisual({
        dim: false,
        focusIds: stop.focusIds || [],
        labels: false,
        segmentId: stop.segmentId
      });
    },
    preview: function (i) {
      if (mode === 'narrate' || syncing) return;
      var list = stops();
      if (i < 0 || i >= list.length) return;
      index = i;
      var stop = list[i];
      if (stop.zone === 'paint' && CX.scroll.frameStop) {
        CX.scroll.frameStop(stop, { topClear: 44, botClear: 44 });
      } else {
        var at = CX.scroll.stopNorm(stop);
        CX.scroll.panTo(at.x, true, stop.zoom || '');
      }
      CX.scroll.setGuideVisual({
        dim: false,
        focusIds: stop.focusIds || [],
        labels: false,
        segmentId: stop.segmentId
      });
      if (CX.explain) CX.explain.mark(stop.id);
    },
    play: function () {},
    beginSync: function () { syncing = true; },
    endSync: function () { syncing = false; },
    init: function () {
      // v7.8: the seal-hunt game is gone; drop its old saved progress.
      try { global.localStorage.removeItem('cx87-seals'); } catch (err) { /* ignore */ }
      showIdle();
    },
    start: function () {
      showStop(0);
    },
    startSegment: function (segmentId) {
      var list = stops();
      for (var i = 0; i < list.length; i++) {
        if (list[i].segmentId === segmentId) {
          showStop(i);
          return;
        }
      }
    },
    next: function () {
      if (index < 0) showStop(0);
      else showStop(index + 1);
    },
    prev: function () {
      if (index > 0) showStop(index - 1);
      else showStop(0);
    },
    exit: function () {
      showIdle();
    },
    resume: function () {
      if (index < 0) showStop(0);
      else showStop(index);
    }
  };

})(window);
