// 점으로 그리는 그림: AI 상대(숨쉬기·깜박임·시선·땀)와 권투 장갑, 화면 잡티
(function () {
  const INK = '#E9E7E1';
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 같은 씨앗이면 늘 같은 점 배치가 나오도록
  function rng(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }

  // ---------- AI 상대의 모양 (440 x 420 칸 기준) ----------
  function inFigure(x, y) {
    if (Math.pow(Math.abs((x - 220) / 78), 2.6) + Math.pow(Math.abs((y - 150) / 92), 2.6) <= 1) return true;
    if (x >= 190 && x <= 250 && y >= 220 && y <= 270) return true;
    if (y >= 262) {
      const t = Math.min(1, (y - 262) / 120);
      if (Math.abs(x - 220) <= 40 + 175 * Math.sin((t * Math.PI) / 2)) return true;
    }
    return false;
  }
  const EYES = [[186, 150], [254, 150]];
  const nearEye = (x, y) => EYES.some(([ex, ey]) => Math.abs(x - ex) < 27 && Math.abs(y - ey) < 13);

  function buildFigureDots(S) {
    const r = rng(7), body = [], tw = [];
    for (let gy = 0; gy < 420; gy += S) {
      for (let gx = 0; gx < 440; gx += S) {
        const x = gx + ((gy / S) % 2 ? S / 2 : 0), y = gy;
        if (!inFigure(x, y) || nearEye(x, y)) continue;
        const light = Math.max(0, 1 - Math.hypot((x - 150) / 360, (y - 60) / 360));
        const rad = Math.max(0.5, 0.5 + 1.9 * light + (r() - 0.5) * 0.35) * (S / 6);
        const d = { x, y, r: rad };
        if (r() < 0.14) { d.p = r() * Math.PI * 2; d.s = 1.4 + r() * 1.2; tw.push(d); } else body.push(d);
      }
    }
    return { body, tw };
  }

  // 한 장의 캔버스에 AI 상대를 그린다. level 0~5 = 흔들림(땀)
  function Figure(canvas, opts = {}) {
    const S = opts.spacing || 5;
    const dots = buildFigureDots(S);
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0, raf = 0, last = 0;
    let level = opts.level || 0;
    let look = { x: 0, y: 0 }, target = { x: 0, y: 0 }, lastPointer = 0, wander = { x: 0, y: 0, next: 0 };
    let nextBlink = 2000, blinkUntil = 0;
    let gaze = { x: 0, y: 0 }, gazeUntil = 0;
    const drops = [];
    let bodyLayer = null;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = Math.max(1, rect.width); H = Math.max(1, rect.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const fit = opts.fit || 'bottom';
      const v = opts.view || { x: 0, y: 0, w: 440, h: 420 }; // 그림의 어느 부분을 보여 줄지
      scale = Math.min(W / v.w, H / v.h);
      if (opts.maxScale) scale = Math.min(scale, opts.maxScale);
      ox = (W - v.w * scale) / 2 - v.x * scale;
      oy = (fit === 'center' ? (H - v.h * scale) / 2 : H - v.h * scale) - v.y * scale;
      // 움직이지 않는 점은 한 번만 그려 둔다
      bodyLayer = document.createElement('canvas');
      bodyLayer.width = canvas.width; bodyLayer.height = canvas.height + Math.ceil(12 * scale * dpr);
      const b = bodyLayer.getContext('2d');
      b.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
      b.fillStyle = INK;
      b.beginPath();
      for (const d of dots.body) { b.moveTo(d.x + d.r, d.y); b.arc(d.x, d.y, d.r, 0, 6.283); }
      b.fill();
    }

    function onPointer(e) {
      const p = e.touches ? e.touches[0] : e;
      if (!p) return;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + ox + 220 * scale, cy = rect.top + oy + 150 * scale;
      target.x = Math.max(-1, Math.min(1, (p.clientX - cx) / (window.innerWidth * 0.45)));
      target.y = Math.max(-1, Math.min(1, (p.clientY - cy) / (window.innerHeight * 0.5)));
      lastPointer = performance.now();
    }
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    window.addEventListener('touchstart', onPointer, { passive: true });

    function drop(t) {
      // 땀방울: 이마 언저리에서 생겨 아래로 흐른다
      // 관자놀이 쪽에서 생겨 볼을 따라 흐르게 해서 눈을 가리지 않는다
      const left = Math.random() < 0.5;
      const x = left ? 146 + Math.random() * 14 : 280 + Math.random() * 14, y = 96 + Math.random() * 30;
      drops.push({ x, y, v: 0.12 + Math.random() * 0.2, s: 3.6 + level * 0.5 + Math.random() * 1.2, born: t });
    }

    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 33) return; // 초당 30장이면 충분하다
      last = t;
      const L = level;
      const breath = reduce ? 0 : Math.sin((t / 4200) * Math.PI * 2 * (1 + L * 0.12)) * (4 + L * 0.8);
      const shake = !reduce && L >= 5 ? [(Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2] : [0, 0];

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bodyLayer, shake[0] * scale * dpr, (breath + shake[1]) * scale * dpr);

      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (ox + shake[0] * scale), dpr * (oy + (breath + shake[1]) * scale));
      // 반짝이는 점
      ctx.fillStyle = INK;
      for (const d of dots.tw) {
        ctx.globalAlpha = reduce ? 1 : 0.55 + 0.45 * Math.sin(t / 1000 * d.s + d.p);
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 눈: 손가락(마우스)을 따라보고, 가만두면 두리번거린다
      if (t < gazeUntil) { target.x = gaze.x; target.y = gaze.y; }
      else if (t - lastPointer > 2500) {
        if (t > wander.next) { wander = { x: (Math.random() - 0.5) * 1.2, y: (Math.random() - 0.5) * 0.6, next: t + 1800 + Math.random() * 2600 }; }
        target.x = wander.x; target.y = wander.y;
      }
      if (L >= 4 && !reduce) { target.x += (Math.random() - 0.5) * 0.5; }
      look.x += (target.x - look.x) * 0.15; look.y += (target.y - look.y) * 0.15;
      if (!reduce && t > nextBlink) { blinkUntil = t + 130; nextBlink = t + 2600 + Math.random() * 3200 - L * 300; }
      const blinking = t < blinkUntil;
      for (const [ex, ey] of EYES) {
        if (L >= 2) {
          // 당황할수록 안쪽이 들리는 점 눈썹
          const side = ex < 220 ? -1 : 1;
          for (let x = -20; x <= 20; x += 5) {
            ctx.beginPath();
            ctx.arc(ex + x, ey - 23 + side * x * L * .075, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (blinking) { ctx.fillRect(ex - 24, ey - 1.2, 48, 2.4); continue; }
        const eh = L >= 4 ? 12.5 : 11;
        for (let dx = -24; dx <= 24; dx += 3.5) {
          const h = eh * Math.sqrt(Math.max(0, 1 - (dx / 25) ** 2));
          for (let dy = -Math.floor(h); dy <= h; dy += 3.5) { ctx.beginPath(); ctx.arc(ex + dx, ey + dy, 1.35, 0, 6.283); ctx.fill(); }
        }
        ctx.fillStyle = '#0E0E0E';
        ctx.beginPath(); ctx.arc(ex + look.x * 11, ey + look.y * 5, L >= 4 ? 5.2 : 6.5, 0, 6.283); ctx.fill();
        ctx.fillStyle = INK;
      }

      // 땀
      if (L >= 1) {
        ctx.fillStyle = '#F4F3EF';
        const beads = [[200, 92], [238, 96], [214, 80], [150, 118], [292, 122]].slice(0, Math.min(5, L + 1));
        for (const [x, y] of beads) tear(ctx, x, y, 4.2);
        if (!reduce && L >= 2 && Math.random() < [0, 0, 0.03, 0.06, 0.09, 0.13][L]) drop(t);
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.v += 0.05; d.y += d.v;
          if (d.y > 250) { drops.splice(i, 1); continue; }
          ctx.globalAlpha = Math.max(0, Math.min(1, (250 - d.y) / 60));
          tear(ctx, d.x, d.y, d.s);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = INK;
      } else drops.length = 0;
    }

    function tear(c, x, y, s) {
      c.beginPath();
      c.moveTo(x, y - s * 1.7);
      c.quadraticCurveTo(x + s, y, x, y + s);
      c.quadraticCurveTo(x - s, y, x, y - s * 1.7);
      c.fill();
    }

    const ro = 'ResizeObserver' in window ? new ResizeObserver(() => resize()) : null;
    if (ro) ro.observe(canvas); else window.addEventListener('resize', resize);
    resize();
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    });
    return {
      setLevel(n) { level = Math.max(0, Math.min(5, n | 0)); },
      // 잠깐 한쪽을 보게 한다: 'left' | 'right' | 'down' | 'center'
      look(dir, ms = 1600) {
        gaze = { left: { x: -1, y: 0.1 }, right: { x: 1, y: 0.1 }, down: { x: 0, y: 0.9 }, center: { x: 0, y: 0 } }[dir] || { x: 0, y: 0 };
        gazeUntil = performance.now() + ms;
      },
      get level() { return level; },
    };
  }

  // ---------- 권투 장갑 (262 x 200 칸, 오른쪽을 향함) ----------
  function inGlove(x, y) {
    const mitt = ((x - 168) / 88) ** 2 + ((y - 92) / 78) ** 2 <= 1;
    const thumb = ((x - 176) / 66) ** 2 + ((y - 152) / 24) ** 2 <= 1;
    const tg = ((x - 176) / 72) ** 2 + ((y - 150) / 31) ** 2;
    const thumbGap = tg > 0.85 && tg < 1.15 && y < 160 && !thumb;
    const cuff = x >= 26 && x <= 98 && y >= 66 && y <= 150;
    const band = x >= 56 && x <= 64 && cuff;
    const seam = x > 98 && x < 104 && y >= 66 && y <= 150 && !mitt;
    const shave = x > 238 || (x - 188) * 62 - (y - 8) * 50 > 0; // 손끝을 깎는다
    return (mitt || thumb || cuff) && !thumbGap && !band && !seam && !shave;
  }
  // 손바닥 쪽은 위로 감긴 엄지, 접힌 손가락과 손목 끈이 보인다.
  function palmLight(x, y) {
    const dx = x - 168, dy = y - 108;
    const cuff = x >= 26 && x <= 101 && y >= 50 && y <= 134;
    const thumb = ((x - 165) / 64) ** 2 + ((y - 51 - .16 * dx) / 26) ** 2;
    const mitt = (dx / 88) ** 2 + (dy / 78) ** 2;
    if (x > 238 || (x - 188) * 62 - (192 - y) * 50 > 0) return 0;
    if (thumb <= 1) return .44 + .52 * Math.sqrt(1 - thumb);
    if (thumb < 1.55 && x > 102) return 0;
    if (cuff && x < 91) {
      if (x > 54 && x < 63) return 0;
      if (x < 54) return .63;
      return Math.abs(y-92) < 9 ? .2 : .76;
    }
    if (mitt > 1 && !cuff) return 0;
    const crease = 165 - .004 * (y-116)**2;
    if (x > crease + 6) {
      const fold = Math.abs(y - 103 - .18 * (x-172));
      if (fold < 4 && x < 212) return 0;
      return .4 + .55 * Math.sqrt(Math.max(0, 1 - mitt));
    }
    if (x > crease - 4 || (x >= 91 && x < 99)) return 0;
    if (x < 150 && Math.abs(y - 104) < 16) {
      const phase = Math.abs(((x - 98) % 22) - 11);
      return Math.abs(Math.abs(y - 104) - phase) < 4 ? 1 : 0;
    }
    return .15 + .48 * Math.min(1, Math.abs(y - 105) / 64);
  }
  function gloveSVG(S = 6, palm = false) {
    const r = rng(3);
    let out = '';
    for (let gy = 0; gy < 200; gy += S) {
      for (let gx = 0; gx < 262; gx += S) {
        const x = gx + ((gy / S) % 2 ? S / 2 : 0), y = gy;
        if (!palm && !inGlove(x, y)) continue;
        const light = palm ? palmLight(x, y) : Math.max(0, 1 - Math.hypot((x - 150) / 210, (y - 20) / 210));
        if (palm && !light) continue;
        const rad = Math.max(0.8, 0.8 + 2.4 * light + (r() - 0.5) * 0.4) * (S / 6);
        out += `<circle cx="${x}" cy="${y}" r="${rad.toFixed(1)}"/>`;
      }
    }
    return `<svg viewBox="0 0 262 200" aria-hidden="true">${out}</svg>`;
  }

  // ---------- 화면 잡티와 주사선 ----------
  function effects() {
    if (document.querySelector('.fx-grain')) return;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'), im = g.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = Math.random() < 0.5 ? 0 : 255;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
      im.data[i + 3] = (Math.random() * 70) | 0;
    }
    g.putImageData(im, 0, 0);
    const grain = document.createElement('div');
    grain.className = 'fx-grain';
    grain.style.backgroundImage = `url(${c.toDataURL()})`;
    const scan = document.createElement('div');
    scan.className = 'fx-scan';
    document.body.append(grain, scan);
  }

  window.DOTS = { Figure, gloveSVG, effects };
  document.addEventListener('DOMContentLoaded', effects);
})();
