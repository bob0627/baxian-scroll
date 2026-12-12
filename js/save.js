(function (global) {
  'use strict';
  var CX = global.CX = global.CX || {};

  /**
   * 保存神仙卡 PNG。
   * 小红书小工具接入相册时，只替换本函数（或先设置 CX.xhsSaveImage）。
   * 页面其余部分不要直接调用 toBlob / a.download。
   */
  CX.saveCardPng = function (canvas, filename) {
    filename = filename || '神仙卡.png';
    if (typeof CX.xhsSaveImage === 'function') {
      return CX.xhsSaveImage(canvas, filename);
    }
    var ui = (CX.content && CX.content.ui) || {};
    var ua = global.navigator && global.navigator.userAgent ? global.navigator.userAgent : '';
    var ios = /iphone|ipad|ipod/i.test(ua);
    var anchor = document.createElement('a');
    var canDownload = ('download' in anchor) && !ios;

    function showPreview(url, message) {
      var layer = CX.byId('save-layer');
      var img = CX.byId('save-preview');
      var note = CX.byId('save-note');
      if (!layer || !img) return;
      img.src = url;
      img.alt = filename;
      if (note) note.textContent = message || ui.saveLongPress || '';
      layer.hidden = false;
    }

    function finishDownload(url) {
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      CX.emit('toast', ui.saveOk || '');
      global.setTimeout(function () {
        try { URL.revokeObjectURL(url); } catch (err) { /* ignore */ }
      }, 2500);
    }

    if (canvas.toBlob && canDownload) {
      canvas.toBlob(function (blob) {
        if (!blob) {
          try {
            showPreview(canvas.toDataURL('image/png'), ui.saveFail);
          } catch (err) {
            CX.emit('toast', ui.saveFail || '');
          }
          return;
        }
        finishDownload(URL.createObjectURL(blob));
      }, 'image/png');
      return;
    }

    try {
      showPreview(canvas.toDataURL('image/png'), ui.saveLongPress || ui.saveFail);
    } catch (err) {
      CX.emit('toast', ui.saveFail || '');
    }
  };
})(window);
