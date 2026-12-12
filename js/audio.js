(function (global) {
  'use strict';
  var CX = global.CX = global.CX || {};
  var audio = new Audio();
  audio.preload = 'auto';
  var playing = false;
  var onEnded = null;
  var token = 0;

  audio.addEventListener('ended', function () {
    playing = false;
    CX.emit('audio', { playing: false });
    if (onEnded) onEnded();
  });

  audio.addEventListener('error', function () {
    playing = false;
    CX.emit('audio', { playing: false, error: true });
  });

  audio.addEventListener('timeupdate', function () {
    var d = audio.duration;
    if (!d || !isFinite(d) || d <= 0) return;
    CX.emit('audio-progress', { ratio: audio.currentTime / d });
  });

  function fallbackMs(ms) {
    var n = ms || 12000;
    return Math.max(8000, n);
  }

  CX.audio = {
    play: function (url, ms, ended) {
      token += 1;
      var my = token;
      onEnded = ended || null;
      playing = false;
      try {
        audio.pause();
      } catch (err) { /* ignore */ }
      audio.src = url;
      var promise;
      try {
        promise = audio.play();
      } catch (err) {
        promise = null;
      }
      if (promise && promise.then) {
        promise.then(function () {
          if (my !== token) return;
          playing = true;
          CX.emit('audio', { playing: true });
        }).catch(function () {
          if (my !== token) return;
          playing = false;
          CX.emit('audio', { playing: false, blocked: true });
          global.setTimeout(function () {
            if (my !== token) return;
            if (onEnded) onEnded();
          }, fallbackMs(ms));
        });
      } else {
        global.setTimeout(function () {
          if (my !== token) return;
          if (onEnded) onEnded();
        }, fallbackMs(ms));
      }
    },
    pause: function () {
      token += 1;
      try { audio.pause(); } catch (err) { /* ignore */ }
      playing = false;
      CX.emit('audio', { playing: false });
    },
    stop: function () {
      token += 1;
      onEnded = null;
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch (err) { /* ignore */ }
      playing = false;
      CX.emit('audio', { playing: false });
      CX.emit('audio-progress', { ratio: 0 });
    },
    toggle: function () {
      if (!audio.currentSrc) {
        CX.emit('audio', { playing: false, blocked: true });
        return false;
      }
      if (playing) {
        try { audio.pause(); } catch (err) { /* ignore */ }
        playing = false;
        CX.emit('audio', { playing: false });
        return false;
      }
      var promise;
      try { promise = audio.play(); } catch (err) { promise = null; }
      if (promise && promise.then) {
        promise.then(function () {
          playing = true;
          CX.emit('audio', { playing: true });
        }).catch(function () {
          playing = false;
          CX.emit('audio', { playing: false, blocked: true });
        });
      }
      return true;
    },
    isPlaying: function () {
      return playing;
    },
    estimateMs: function (text) {
      var n = text ? String(text).length : 40;
      return Math.max(10000, Math.min(26000, Math.round(n / 3.4 * 1000)));
    }
  };
})(window);
