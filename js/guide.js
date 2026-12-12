(function (global) {
  'use strict';
  var CX = global.CX;
  var KEY = 'cx87-seals';
  var index = -1;
  var mode = 'off';
  var task = null;
  var taskReturn = 'free';
  var seals = {};
  var advancing = false;
  var playingId = '';
  var syncing = false;
  var skipped = {};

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

  function tasks() {
    return (CX.content && CX.content.tasks) || [];
  }

  function taskById(id) {
    var list = tasks();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function persist() {
    try {
      global.localStorage.setItem(KEY, JSON.stringify(Object.keys(seals)));
    } catch (err) { /* ignore */ }
    CX.emit('seals');
  }

  function loadSeals() {
    seals = {};
    try {
      var raw = global.localStorage.getItem(KEY);
      var ids = raw ? JSON.parse(raw) : [];
      if (ids && ids.length) {
        for (var i = 0; i < ids.length; i++) seals[ids[i]] = true;
      }
    } catch (err) { seals = {}; }
    var list = tasks();
    for (var t = 0; t < list.length; t++) {
      if (!seals[list[t].id]) continue;
      var hot = CX.hotspotById(list[t].targetId);
      if (hot) CX.scroll.placeSeal(hot, list[t].seal, false);
    }
    CX.emit('seals');
  }

  function count() {
    var n = 0;
    for (var k in seals) {
      if (Object.prototype.hasOwnProperty.call(seals, k) && seals[k]) n += 1;
    }
    return n;
  }

  function paintAudioButtons() {
    var playing = CX.audio.isPlaying();
    var buttons = document.querySelectorAll('[data-action="play-stop"]');
    for (var i = 0; i < buttons.length; i++) {
      var id = buttons[i].getAttribute('data-id');
      var on = playing && id === playingId;
      buttons[i].textContent = on ? (ui().pause || '暂停') : (ui().play || '播放');
    }
  }

  function setTask(prompt) {
    var box = CX.byId('task-float');
    var text = CX.byId('task-prompt');
    var viewer = CX.byId('screen-viewer');
    if (text) text.textContent = prompt || '';
    if (box) box.hidden = !prompt;
    if (viewer) {
      viewer.classList.toggle('is-guiding', mode === 'narrate');
      viewer.classList.toggle('is-finding', mode === 'find');
    }
  }

  function showIdle() {
    mode = 'off';
    task = null;
    playingId = '';
    CX.audio.stop();
    CX.scroll.clearGuideVisual();
    setTask('');
    if (CX.popover) CX.popover.close(true);
    paintAudioButtons();
    CX.emit('audio-progress', { ratio: 0 });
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
    task = null;
    advancing = false;
    var stop = list[i];
    var seg = CX.segmentById(stop.segmentId);
    var at = CX.scroll.stopNorm(stop);
    CX.scroll.panTo(at.x, true, stop.zoom || '');
    CX.scroll.setGuideVisual({
      dim: !!(stop.focusIds && stop.focusIds.length),
      focusIds: stop.focusIds || [],
      labels: isPortrait(),
      segmentId: stop.segmentId
    });
    setTask('');
    if (CX.explain) CX.explain.reveal(stop.id);
    if (!isPortrait() && CX.popover) CX.popover.open(stop, true);
    if (isPortrait() && CX.popover) CX.popover.close(true);
    playingId = stop.id;
    var ms = CX.audio.estimateMs(stop.narration);
    CX.audio.play(stop.audio, ms, function () {
      if (mode !== 'narrate' || index !== i) return;
      global.setTimeout(function () {
        if (mode === 'narrate' && index === i) onStopEnded();
      }, 500);
    });
  }

  function onStopEnded() {
    if (advancing) return;
    var stop = stops()[index];
    if (!stop) return;
    if (stop.taskAfter && !seals[stop.taskAfter]) {
      openTask(taskById(stop.taskAfter), 'guide');
      return;
    }
    showStop(index + 1);
  }

  function openTask(item, ret) {
    if (!item) {
      if (ret === 'guide') showStop(index + 1);
      return;
    }
    task = item;
    taskReturn = ret;
    mode = 'find';
    CX.audio.stop();
    var seg = CX.segmentById(item.segmentId);
    if (seg) CX.scroll.panTo(CX.scroll.stopNorm({ focus: seg.focus }).x, true);
    CX.scroll.clearGuideVisual();
    if (CX.popover) CX.popover.close(true);
    setTask(item.prompt);
  }

  function nextOpen() {
    var list = tasks();
    for (var i = 0; i < list.length; i++) {
      if (!seals[list[i].id] && !skipped[list[i].id]) return list[i];
    }
    return null;
  }

  function succeed() {
    if (!task) return;
    seals[task.id] = true;
    var hot = CX.hotspotById(task.targetId);
    if (hot) CX.scroll.placeSeal(hot, task.seal, true);
    persist();
    var done = task;
    var ret = taskReturn;
    task = null;
    setTask((ui().found || '找到了') + ' · ' + done.prompt);
    global.setTimeout(function () {
      if (ret === 'guide') showStop(index + 1);
      else showIdle();
    }, 900);
  }

  function miss() {
    var note = CX.byId('tap-note');
    if (!note) return;
    note.hidden = false;
    note.textContent = ui().miss || '再看看';
    global.setTimeout(function () { note.hidden = true; }, 800);
  }

  CX.on('tap', function (info) {
    if (mode === 'find' && task) {
      if (info.hotspot && info.hotspot.id === task.targetId) succeed();
      else miss();
      return;
    }
    if (mode !== 'find' && CX.popover && CX.popover.isOpen()) {
      var hit = info.target;
      if (hit && hit.closest && hit.closest('.popover, .marker')) return;
      CX.popover.close();
      return;
    }
    if (mode === 'off' && info.hotspot && info.hotspot.label && isPortrait()) {
      var note = CX.byId('tap-note');
      if (!note) return;
      note.hidden = false;
      note.textContent = info.hotspot.label;
      note.style.left = '50%';
      note.style.top = '18%';
      global.setTimeout(function () { note.hidden = true; }, 900);
      return;
    }
  });

  CX.on('swipe', function () {
    if (mode !== 'narrate') return;
    showIdle();
    CX.emit('toast', ui().swipeAway || '');
  });

  CX.on('audio', function () {
    paintAudioButtons();
  });

  CX.guide = {
    state: function () { return mode; },
    index: function () { return index; },
    go: function (i) { showStop(i); },
    highlightOnly: function (i) {
      if (mode === 'narrate' || mode === 'find') return;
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
      if (mode === 'narrate' || mode === 'find' || syncing) return;
      var list = stops();
      if (i < 0 || i >= list.length) return;
      index = i;
      var stop = list[i];
      var at = CX.scroll.stopNorm(stop);
      CX.scroll.panTo(at.x, true, stop.zoom || '');
      CX.scroll.setGuideVisual({
        dim: false,
        focusIds: stop.focusIds || [],
        labels: false,
        segmentId: stop.segmentId
      });
      if (CX.explain) CX.explain.mark(stop.id);
    },
    play: function (id) {
      var found = stopById(id);
      if (!found) return;
      if (playingId === id && CX.audio.isPlaying()) {
        CX.audio.pause();
        playingId = '';
        paintAudioButtons();
        return;
      }
      playingId = id;
      var ms = CX.audio.estimateMs(found.stop.narration);
      CX.audio.play(found.stop.audio, ms, function () {
        if (playingId === id && mode !== 'narrate') playingId = '';
        paintAudioButtons();
      });
      paintAudioButtons();
    },
    beginSync: function () { syncing = true; },
    endSync: function () { syncing = false; },
    init: function () {
      loadSeals();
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
      if (mode === 'find') return;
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
    },
    skipTask: function () {
      if (task) skipped[task.id] = true;
      var ret = taskReturn;
      task = null;
      if (ret === 'guide') {
        showStop(index + 1);
        return;
      }
      var nxt = nextOpen();
      if (nxt) openTask(nxt, 'free');
      else showIdle();
    },
    openNextTask: function () {
      var item = nextOpen();
      if (!item) {
        skipped = {};
        item = nextOpen();
      }
      if (!item) return false;
      openTask(item, 'free');
      return true;
    }
  };

  CX.seals = {
    count: count,
    total: function () { return tasks().length; },
    hasAll: function () { return count() >= tasks().length && tasks().length > 0; },
    map: function () { return seals; }
  };
})(window);
