(function (global) {
  'use strict';
  var CX = global.CX;
  var step = 0;
  var picked = [];
  var winner = null;
  var cardCanvas = null;

  function ui() {
    return (CX.content && CX.content.ui) || {};
  }

  function questions() {
    return (CX.content && CX.content.quiz && CX.content.quiz.questions) || [];
  }

  function figureById(id) {
    var list = (CX.content && CX.content.figures) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0] || null;
  }

  function renderQuestion() {
    var q = questions()[step];
    var box = CX.byId('quiz-body');
    var progress = CX.byId('quiz-progress');
    if (!q || !box) return;
    if (progress) progress.textContent = '第 ' + (step + 1) + ' / ' + questions().length + ' 问';
    box.innerHTML = '';
    var p = document.createElement('p');
    p.className = 'quiz-q';
    p.textContent = q.text;
    box.appendChild(p);
    for (var i = 0; i < q.options.length; i++) {
      var opt = q.options[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt';
      btn.setAttribute('data-action', 'quiz-pick');
      btn.setAttribute('data-id', opt.id);
      btn.textContent = opt.text;
      box.appendChild(btn);
    }
    var nav = document.createElement('div');
    nav.className = 'quiz-nav';
    if (step > 0) {
      var back = document.createElement('button');
      back.type = 'button';
      back.setAttribute('data-action', 'quiz-back');
      back.textContent = '上一题';
      nav.appendChild(back);
    }
    box.appendChild(nav);
  }

  function score() {
    var totals = {};
    var qs = questions();
    for (var i = 0; i < qs.length; i++) {
      var choice = picked[i];
      var opts = qs[i].options;
      for (var j = 0; j < opts.length; j++) {
        if (opts[j].id !== choice) continue;
        var scores = opts[j].scores || {};
        for (var key in scores) {
          if (!Object.prototype.hasOwnProperty.call(scores, key)) continue;
          totals[key] = (totals[key] || 0) + scores[key];
        }
      }
    }
    var order = (CX.content.quiz && CX.content.quiz.tieBreak) || [];
    var bestId = order[0];
    var best = -1;
    for (var t = 0; t < order.length; t++) {
      var id = order[t];
      var val = totals[id] || 0;
      if (val > best) {
        best = val;
        bestId = id;
      }
    }
    return figureById(bestId);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSeal(ctx, text, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.14);
    ctx.strokeStyle = '#c23b2e';
    ctx.lineWidth = 5;
    ctx.strokeRect(-58, -58, 116, 116);
    ctx.lineWidth = 2;
    ctx.strokeRect(-48, -48, 96, 96);
    ctx.fillStyle = '#c23b2e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var chars = String(text || '').split('');
    ctx.font = '30px "LXGW WenKai", "Kaiti SC", "STKaiti", serif';
    if (chars.length <= 2) {
      ctx.fillText(chars[0] || '', 0, chars.length > 1 ? -16 : 0);
      if (chars[1]) ctx.fillText(chars[1], 0, 18);
    } else {
      var right = chars.slice(0, 2);
      var left = chars.slice(2, 4);
      ctx.font = '26px "LXGW WenKai", "Kaiti SC", "STKaiti", serif';
      ctx.fillText(right[0] || '', 16, -16);
      ctx.fillText(right[1] || '', 16, 18);
      ctx.fillText(left[0] || '', -16, -16);
      if (left[1]) ctx.fillText(left[1], -16, 18);
    }
    ctx.restore();
  }

  function paintCard(img) {
    var canvas = CX.byId('card-canvas');
    if (!canvas || !winner) return;
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    var W = 750;
    var H = 1200;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#f4efe4';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#1c1915';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.strokeStyle = '#a33b32';
    ctx.lineWidth = 1;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    ctx.fillStyle = '#1c1915';
    ctx.textAlign = 'center';
    ctx.font = '28px "LXGW WenKai", "Kaiti SC", serif';
    ctx.fillText('八十七神仙卷', W / 2, 92);
    ctx.font = '18px "LXGW WenKai", "Kaiti SC", serif';
    ctx.fillStyle = '#6a5b48';
    ctx.fillText('排队预习', W / 2, 126);

    var frameX = 175;
    var frameY = 170;
    var frameW = 400;
    var frameH = 620;
    ctx.fillStyle = '#e7dcc8';
    ctx.fillRect(frameX, frameY, frameW, frameH);
    if (img) {
      var scale = Math.max(frameW / img.width, frameH / img.height);
      var dw = img.width * scale;
      var dh = img.height * scale;
      var dx = frameX + (frameW - dw) / 2;
      var dy = frameY + (frameH - dh) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(frameX, frameY, frameW, frameH);
      ctx.clip();
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }
    ctx.strokeStyle = '#1c1915';
    ctx.lineWidth = 1;
    ctx.strokeRect(frameX, frameY, frameW, frameH);

    ctx.fillStyle = '#1c1915';
    ctx.font = '54px "LXGW WenKai", "Kaiti SC", serif';
    ctx.fillText(winner.name, W / 2, 870);
    ctx.font = '26px "LXGW WenKai", "Kaiti SC", serif';
    wrapText(ctx, winner.line, W / 2, 930, 560, 40);

    drawSeal(ctx, winner.seal, 590, 1040);

    ctx.font = '22px "LXGW WenKai", "Kaiti SC", serif';
    ctx.fillStyle = '#6a5b48';
    ctx.fillText('中国美术馆 · 悲鸿生命', W / 2, 1124);
    cardCanvas = canvas;
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    var chars = String(text || '').split('');
    var line = '';
    var lines = [];
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = chars[i];
      } else line = test;
    }
    if (line) lines.push(line);
    for (var n = 0; n < lines.length; n++) ctx.fillText(lines[n], x, y + n * lineH);
  }

  function showCard() {
    winner = score();
    var name = CX.byId('card-name');
    if (name && winner) name.textContent = winner.name;
    CX.emit('screen', 'card');
    function draw(img) {
      var fonts = document.fonts;
      if (fonts && fonts.load) {
        fonts.load('54px "LXGW WenKai"').then(function () {
          paintCard(img);
        }).catch(function () {
          paintCard(img);
        });
      } else {
        paintCard(img);
      }
    }
    var img = new Image();
    img.onload = function () { draw(img); };
    img.onerror = function () { draw(null); };
    if (winner && winner.image) img.src = winner.image;
    else draw(null);
  }

  CX.quiz = {
    init: function () {},
    start: function () {
      if (!CX.seals.hasAll()) {
        CX.emit('toast', ui().sealProgress || '');
        return;
      }
      step = 0;
      picked = [];
      winner = null;
      var intro = CX.byId('quiz-intro');
      if (intro) intro.textContent = (CX.content.quiz && CX.content.quiz.intro) || '';
      renderQuestion();
      CX.emit('screen', 'quiz');
    },
    pick: function (id) {
      picked[step] = id;
      if (step < questions().length - 1) {
        step += 1;
        renderQuestion();
      } else {
        showCard();
      }
    },
    back: function () {
      if (step > 0) {
        step -= 1;
        renderQuestion();
      }
    },
    save: function () {
      if (!cardCanvas) cardCanvas = CX.byId('card-canvas');
      if (!cardCanvas || !winner) return;
      var safe = winner.name || '神仙';
      CX.saveCardPng(cardCanvas, '神仙卡-' + safe + '.png');
    }
  };
})(window);
