/* ============================================================
   SCENE — 2.5D 赛博朝圣风景
   ============================================================ */
const Scene = (() => {
  const cv = document.getElementById('scene');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  let ridges = [];
  let stars = [], rain = [], snow = [], dust = [], hail = [], windP = [];
  let time = 0, visHour = 18.15, flash = 0, reveal = 0, lastRegion = '';
  let walkPhase = 0;

  function rand(seed) { return mulberry32(seed); }
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  const SKY = [
    [0.0, [3, 5, 15], [7, 10, 22], [14, 18, 36]],
    [4.6, [7, 9, 24], [18, 22, 44], [52, 44, 76]],
    [6.2, [22, 26, 58], [86, 68, 110], [232, 132, 96]],
    [7.6, [22, 50, 82], [66, 108, 140], [172, 196, 204]],
    [12.0, [22, 60, 102], [62, 120, 158], [146, 188, 206]],
    [16.6, [24, 36, 72], [82, 74, 106], [220, 146, 112]],
    [18.2, [14, 14, 36], [64, 34, 68], [232, 104, 96]],
    [19.4, [6, 7, 18], [24, 22, 48], [52, 38, 66]],
    [24.0, [3, 5, 15], [7, 10, 22], [14, 18, 36]],
  ];

  const TINT = {
    clear: null, cloud: [110, 120, 140, .18], rain: [70, 88, 108, .34], storm: [52, 62, 82, .48],
    snow: [180, 196, 216, .26], blizzard: [196, 208, 224, .46], sand: [176, 146, 104, .34],
    hail: [124, 144, 164, .32], fog: [146, 156, 172, .48], cold: [96, 116, 146, .24],
    heat: [190, 150, 110, .2], wind: [110, 132, 154, .16],
  };

  function buildStars() {
    stars = [];
    for (let i = 0; i < 170; i++) {
      stars.push({ x: Math.random(), y: Math.random() * 0.62, r: rnd(0.4, 1.6), p: rnd(0, 6.28), sp: rnd(0.4, 1.4) });
    }
  }

  function buildRidges() {
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    const seedBase = S ? Math.round(S.start.lon * 3 + S.start.lat * 7) : 913;
    const amps = { plain: [.055, .075, .10], hill: [.10, .13, .19], mtn: [.155, .19, .26], plateau: [.135, .17, .24], snow: [.20, .235, .30] };
    const bases = { plain: [.556, .606, .72], hill: [.552, .602, .71], mtn: [.545, .596, .705], plateau: [.542, .593, .70], snow: [.538, .590, .695] };
    const a = amps[region] || amps.mtn, b = bases[region] || bases.mtn;
    ridges = [];
    for (let l = 0; l < 3; l++) {
      const n = 120;
      const rnd = rand(seedBase + l * 77 + region.length * 13);
      const count = region === 'plain' ? 3 : (region === 'snow' ? 4 : 5);
      const peaks = [];
      for (let k = 0; k < count; k++) {
        peaks.push({
          x: -0.10 + (k + 0.15 + rnd() * 0.7) / count * 1.2,
          h: 0.52 + rnd() * 0.48,
          w: region === 'plain' ? 0.16 + rnd() * 0.1 : 0.05 + rnd() * 0.09,
        });
      }
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const x = -0.16 + (i / n) * 1.32;
        let h = 0.10 + 0.10 * Math.sin(x * 8.5 + seedBase * 0.3 + l * 1.8);
        for (const p of peaks) {
          const d = (x - p.x) / p.w;
          h = Math.max(h, p.h * Math.exp(-d * d));
        }
        h += 0.012 * Math.sin(x * 61 + l * 3.1);
        h = clamp(h, 0, 1);
        if (region === 'snow' || region === 'plateau') h = 1 - Math.pow(1 - h, 1.25);
        pts.push({ x, y: b[l] - a[l] * h });
      }
      ridges.push({
        pts, peaks, base: b[l], amp: a[l],
        fill: ['#2a3856', '#101a30', '#05070e'][l],
        alpha: [.58, .82, 1][l],
        par: [0.014, 0.032, 0.06][l],
        glow: [0.26, 0.30, 0.36][l],
      });
    }
  }

  function buildParticles() {
    rain = []; snow = []; dust = []; hail = []; windP = [];
    for (let i = 0; i < 190; i++) rain.push({ x: rnd(0, 1), y: rnd(0, 1), l: rnd(10, 26), s: rnd(0.55, 1.15), a: rnd(.2, .55) });
    for (let i = 0; i < 150; i++) snow.push({ x: rnd(0, 1), y: rnd(0, 1), r: rnd(1, 3.2), dx: rnd(-.03, .03), s: rnd(.03, .1), p: rnd(0, 6.28) });
    for (let i = 0; i < 80; i++) dust.push({ x: rnd(0, 1), y: rnd(.45, 1), r: rnd(.6, 2.2), s: rnd(.02, .08), p: rnd(0, 6.28), a: rnd(.15, .4) });
    for (let i = 0; i < 70; i++) hail.push({ x: rnd(0, 1), y: rnd(0, 1), l: rnd(4, 10), s: rnd(.8, 1.3), a: rnd(.2, .5) });
    for (let i = 0; i < 42; i++) windP.push({ x: rnd(0, 1), y: rnd(.2, .9), l: rnd(30, 110), s: rnd(.4, 1), a: rnd(.05, .18) });
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildStars();
    buildRidges();
    buildParticles();
  }

  function reset() {
    buildRidges();
    buildParticles();
    visHour = S ? S.hour : 18.15;
    lastRegion = '';
    walkPhase = 0;
    flash = 0;
    reveal = 0;
  }

  function skyColors(h) {
    for (let i = 0; i < SKY.length - 1; i++) {
      const a = SKY[i], b = SKY[i + 1];
      if (h >= a[0] && h <= b[0]) {
        const t = (h - a[0]) / (b[0] - a[0] || 1);
        return { top: mixc(a[1], b[1], t), mid: mixc(a[2], b[2], t), bot: mixc(a[3], b[3], t) };
      }
    }
    return { top: SKY[0][1], mid: SKY[0][2], bot: SKY[0][3] };
  }

  function drawSky(h) {
    const { top, mid, bot } = skyColors(h);
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, rgb(top));
    g.addColorStop(0.42, rgb(mid));
    g.addColorStop(0.58, rgb(bot));
    g.addColorStop(1, rgb(mixc(bot, [8, 10, 18], 0.55)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.62);
    ctx.fillStyle = '#04050a';
    ctx.fillRect(0, H * 0.62, W, H * 0.38);

    const weather = S ? S.weather : 'clear';
    const tint = TINT[weather];
    if (tint) { ctx.fillStyle = rgb(tint, tint[3]); ctx.fillRect(0, 0, W, H * 0.62); }

    // 地平线暖光
    const warm = ctx.createLinearGradient(0, H * 0.44, 0, H * 0.56);
    warm.addColorStop(0, 'rgba(255,140,100,0)');
    warm.addColorStop(0.55, `rgba(255,150,110,${h > 5 && h < 19 ? .18 : .04})`);
    warm.addColorStop(1, 'rgba(255,140,100,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, H * 0.44, W, H * 0.12);
  }

  function drawStars(h) {
    let a = 0;
    if (h < 5.4) a = clamp((5.4 - h) / 2.4, 0, 1);
    else if (h > 19.4) a = clamp((h - 19.4) / 2.2, 0, 1);
    if (a <= 0.01) return;
    if (S) a *= ({ snow: .22, blizzard: .06, rain: .25, storm: .12, cloud: .5, fog: .18 }[S.weather] || 1);
    if (a <= 0.01) return;
    ctx.save();
    for (const st of stars) {
      const tw = 0.55 + 0.45 * Math.sin(time * st.sp + st.p);
      ctx.fillStyle = `rgba(${210 + Math.sin(st.p) * 30 | 0},235,255,${a * tw * 0.9})`;
      ctx.beginPath();
      ctx.arc(st.x * W, st.y * H, st.r, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSunMoon(h) {
    const dim = S ? ({ storm: .1, blizzard: .12, rain: .42, snow: .6, fog: .38, sand: .5, cloud: .86 }[S.weather] || 1) : 1;
    ctx.save();
    ctx.globalAlpha = dim;
    if (h > 5.4 && h < 18.5) {
      const f = (h - 5.4) / 13.1;
      const x = W * (0.14 + 0.72 * f);
      const y = H * (0.60 - Math.sin(f * Math.PI) * 0.46);
      const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * 0.30);
      g.addColorStop(0, 'rgba(255,238,208,.55)');
      g.addColorStop(0.10, 'rgba(255,190,140,.22)');
      g.addColorStop(1, 'rgba(255,150,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, Math.max(W, H) * 0.30, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,246,226,.92)';
      ctx.beginPath(); ctx.arc(x, y, 16, 0, 7); ctx.fill();
    } else {
      const f = ((h + 24 - 18.5) % 24) / 11.0;
      const x = W * (0.70 - 0.30 * f);
      const y = H * (0.46 - Math.sin(clamp(f, 0, 1) * Math.PI) * 0.30);
      const halo = ctx.createRadialGradient(x, y, 0, x, y, Math.max(W, H) * 0.18);
      halo.addColorStop(0, 'rgba(190,225,255,.18)');
      halo.addColorStop(0.35, 'rgba(160,205,255,.06)');
      halo.addColorStop(1, 'rgba(160,200,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(x, y, Math.max(W, H) * 0.18, 0, 7); ctx.fill();
      const disc = ctx.createRadialGradient(x - 4, y - 4, 0, x, y, 17);
      disc.addColorStop(0, 'rgba(248,252,255,.98)');
      disc.addColorStop(0.7, 'rgba(210,228,246,.9)');
      disc.addColorStop(1, 'rgba(168,196,224,.75)');
      ctx.fillStyle = disc;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(150,180,210,.22)';
      ctx.beginPath(); ctx.arc(x - 5, y + 4, 4.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 6, y - 3, 3, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function drawAurora(h) {
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    if (h > 6 && h < 18) return;
    if (region !== 'plateau' && region !== 'snow') return;
    const a = (h < 6 ? clamp((6 - h) / 3, 0, 1) : clamp((h - 18) / 4, 0, 1)) * 0.22;
    if (a <= 0) return;
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const grd = ctx.createLinearGradient(0, H * 0.1, 0, H * 0.42);
      grd.addColorStop(0, `rgba(${80 + k * 40},255,235,0)`);
      grd.addColorStop(0.5, `rgba(${90 + k * 30},255,220,${a})`);
      grd.addColorStop(1, 'rgba(255,120,220,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.18);
      for (let x = 0; x <= W; x += 18) {
        const y = H * (0.16 + k * 0.045) + Math.sin(x * 0.004 + time * 0.4 + k) * H * 0.035 + Math.sin(x * 0.011 - time * 0.7) * H * 0.012;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H * 0.04); ctx.lineTo(0, H * 0.04);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawClouds(h) {
    const a = h > 6 && h < 18 ? 0.20 : 0.10;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const cx = ((time * (2 + i * 0.4) + i * 380) % (W + 500)) - 250;
      const cy = H * (0.18 + i * 0.045);
      const rx = 180 + i * 35, ry = 22 + i * 4;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      g.addColorStop(0, `rgba(190,205,225,${a})`);
      g.addColorStop(1, 'rgba(190,205,225,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry * 2, 0, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function drawRidges(h) {
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    if (region !== lastRegion) { buildRidges(); lastRegion = region; }
    const km = S ? S.km : 0;
    const horizon = H * 0.535;
    for (let l = 0; l < ridges.length; l++) {
      const r = ridges[l];
      const off = (km * r.par) % (W * 0.17);
      ctx.save();
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(-W * 0.2, H);
      for (const p of r.pts) {
        const x = p.x * W - off;
        ctx.lineTo(x, p.y * H);
      }
      ctx.lineTo(W * 1.2, H);
      ctx.closePath();
      ctx.fillStyle = r.fill;
      ctx.fill();
      // ridge light
      ctx.beginPath();
      for (let i = 0; i < r.pts.length; i++) {
        const p = r.pts[i];
        const x = p.x * W - off, y = p.y * H;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(120,190,235,${r.glow})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      // snow crest
      const snowy = region === 'snow' || region === 'plateau' || (S ? altAt(S.km) > 3200 : false);
      if (snowy) {
        const top = r.base - r.amp * 0.74;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(180,230,255,.35)';
        ctx.shadowBlur = 5;
        for (let i = 1; i < r.pts.length; i++) {
          const p0 = r.pts[i - 1], p1 = r.pts[i];
          if (p0.y < top && p1.y < top) {
            const t = clamp((top - Math.min(p0.y, p1.y)) / (r.amp * 0.26), 0, 1);
            ctx.strokeStyle = `rgba(236,248,255,${(0.20 + 0.22 * t) * (l === 0 ? 0.65 : 1)})`;
            ctx.lineWidth = (l === 0 ? 2 : 3) + (region === 'snow' ? 1 : 0);
            ctx.beginPath();
            ctx.moveTo(p0.x * W - off, p0.y * H);
            ctx.lineTo(p1.x * W - off, p1.y * H);
            ctx.stroke();
          }
        }
        ctx.shadowBlur = 0;
        ctx.restore();
      }
      ctx.restore();
    }
    // horizon fog
    const g = ctx.createLinearGradient(0, horizon - H * 0.06, 0, horizon + H * 0.10);
    g.addColorStop(0, 'rgba(120,160,190,0)');
    g.addColorStop(0.45, `rgba(120,160,190,${S && (S.weather === 'fog' || S.weather === 'cloud') ? .20 : .10})`);
    g.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon - H * 0.06, W, H * 0.16);
  }

  function roadGeom() {
    const horizon = H * 0.535;
    return { horizon, cx: W * 0.5, topW: Math.max(12, W * 0.032), botW: W * 0.96 };
  }

  function drawRoad() {
    const { horizon, cx, topW, botW } = roadGeom();
    // ground
    const g = ctx.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, '#101624');
    g.addColorStop(0.35, '#0a0e18');
    g.addColorStop(1, '#030409');
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon, W, H - horizon);

    // ground glow at vanishing point
    const hg = ctx.createRadialGradient(cx, horizon, 0, cx, horizon, W * 0.28);
    hg.addColorStop(0, 'rgba(255,170,110,.14)');
    hg.addColorStop(1, 'rgba(255,170,110,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, horizon - H * 0.05, W, H * 0.2);

    // contour rings
    ctx.save();
    ctx.strokeStyle = 'rgba(120,170,200,.07)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 9; i++) {
      const y = horizon + Math.pow(i / 9, 2.1) * (H - horizon);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();

    // distant village lights + chorten silhouette
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const x = W * ((i < 3 ? 0.05 + i * 0.055 : 0.80 + (i - 3) * 0.045)) + Math.sin(i * 4.1) * 6;
      const y = horizon - 1.5 - (i % 3) * 1.6;
      const a = 0.22 + 0.16 * (1 + Math.sin(time * 0.7 + i * 2.2));
      const gl = ctx.createRadialGradient(x, y, 0, x, y, 9);
      gl.addColorStop(0, `rgba(255,196,120,${a})`);
      gl.addColorStop(1, 'rgba(255,196,120,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
      ctx.fillStyle = `rgba(255,214,150,${a + .12})`;
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    const sx = W * 0.755;
    ctx.fillStyle = 'rgba(5,7,13,.92)';
    ctx.beginPath();
    ctx.moveTo(sx - 10, horizon); ctx.lineTo(sx - 8, horizon - 17); ctx.lineTo(sx - 2.5, horizon - 20);
    ctx.lineTo(sx - 2.5, horizon - 27); ctx.lineTo(sx + 2.5, horizon - 27); ctx.lineTo(sx + 2.5, horizon - 20);
    ctx.lineTo(sx + 8, horizon - 17); ctx.lineTo(sx + 10, horizon); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,196,107,.5)';
    ctx.fillRect(sx - 1.6, horizon - 15, 3.2, 5);
    ctx.restore();

    // distant trees on the plain
    ctx.save();
    const trees = [[.16, 1.7], [.22, 1.15], [.28, 2.0], [.34, 1.35], [.66, 1.5], [.71, 2.15], [.77, 1.25], [.88, 1.8], [.94, 1.3]];
    for (const [fx, sc] of trees) {
      const x = W * fx, y = horizon + 1, h = 13 * sc;
      ctx.fillStyle = 'rgba(7,10,18,.85)';
      ctx.beginPath();
      ctx.moveTo(x - 3, y); ctx.lineTo(x - 3, y - h * 0.45); ctx.lineTo(x + 3, y - h * 0.45); ctx.lineTo(x + 3, y);
      ctx.fill();
      for (let k = 0; k < 3; k++) {
        const cy = y - h * (0.32 + k * 0.27), w = (6.5 - k * 1.5) * sc;
        ctx.beginPath();
        ctx.moveTo(x, cy - h * 0.42); ctx.lineTo(x + w, cy); ctx.lineTo(x - w, cy);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    // low scrub along the horizon
    ctx.save();
    for (let i = 0; i < 18; i++) {
      const fx = (0.03 + i * 0.056 + ((i * 0.37) % 0.02)) % 1;
      if (fx > 0.45 && fx < 0.55) continue;
      const x = W * fx, y = horizon + 1;
      const w = 6 + ((i * 5) % 10), hh = 3 + ((i * 3) % 5);
      ctx.fillStyle = 'rgba(6,9,16,.82)';
      ctx.beginPath();
      ctx.ellipse(x, y, w, hh, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // road
    const rg = ctx.createLinearGradient(0, horizon, 0, H);
    rg.addColorStop(0, '#1c2434');
    rg.addColorStop(0.25, '#141b29');
    rg.addColorStop(0.7, '#0c101b');
    rg.addColorStop(1, '#06080f');
    ctx.beginPath();
    ctx.moveTo(cx - topW / 2, horizon);
    ctx.lineTo(cx + topW / 2, horizon);
    ctx.lineTo(cx + botW / 2, H);
    ctx.lineTo(cx - botW / 2, H);
    ctx.closePath();
    ctx.fillStyle = rg;
    ctx.fill();

    // center soft light
    const cg = ctx.createRadialGradient(cx, H * 0.82, 0, cx, H * 0.82, W * 0.22);
    cg.addColorStop(0, 'rgba(255,190,120,.08)');
    cg.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(cx - topW / 2, horizon); ctx.lineTo(cx + topW / 2, horizon);
    ctx.lineTo(cx + botW / 2, H); ctx.lineTo(cx - botW / 2, H); ctx.closePath();
    ctx.fill();

    // edges
    ctx.save();
    ctx.strokeStyle = 'rgba(102,240,255,.34)';
    ctx.lineWidth = 1.1;
    ctx.shadowColor = 'rgba(102,240,255,.45)';
    ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.moveTo(cx - topW / 2, horizon); ctx.lineTo(cx - botW / 2, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + topW / 2, horizon); ctx.lineTo(cx + botW / 2, H); ctx.stroke();
    ctx.restore();

    // center dashes
    const phase = (S ? S.km / 26 : 0) % 1;
    for (let i = 0; i < 15; i++) {
      const t = (phase + i / 15) % 1;
      const y = horizon + Math.pow(t, 2.25) * (H - horizon);
      const y2 = horizon + Math.pow(Math.min(1, t + 0.022), 2.25) * (H - horizon);
      const w = lerp(1.6, 15, t);
      ctx.fillStyle = `rgba(255,196,107,${0.10 + t * 0.5})`;
      ctx.fillRect(cx - w / 2, y, w, Math.max(2, y2 - y));
    }

    // kilometer posts
    const postPhase = (S ? S.km / 10 : 0) % 1;
    for (let i = 0; i < 6; i++) {
      const t = (postPhase + i / 6) % 1;
      if (t < 0.04) continue;
      const y = horizon + Math.pow(t, 2.15) * (H - horizon);
      const xoff = lerp(topW * 0.62, botW * 0.40, t);
      const hgt = lerp(4, 34, t);
      const lx = cx - xoff, rx = cx + xoff;
      ctx.fillStyle = 'rgba(140,170,195,.35)';
      ctx.fillRect(lx, y - hgt, Math.max(1, hgt * 0.06), hgt);
      ctx.fillRect(rx, y - hgt, Math.max(1, hgt * 0.06), hgt);
      const glow = ctx.createRadialGradient(lx, y - hgt, 0, lx, y - hgt, hgt * 0.4);
      glow.addColorStop(0, 'rgba(102,240,255,.65)');
      glow.addColorStop(1, 'rgba(102,240,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, y - hgt, hgt * 0.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(rx, y - hgt, hgt * 0.4, 0, 7); ctx.fill();
      if (t > 0.35) {
        const num = Math.round((S ? S.km : 0) + (i * 10 + (1 - t) * 10));
        ctx.font = `${Math.max(7, hgt * 0.22)}px ui-monospace, monospace`;
        ctx.fillStyle = 'rgba(150,175,198,.34)';
        ctx.textAlign = 'left';
        ctx.fillText(num + '', lx + 5, y - hgt * 0.55);
      }
    }

    // roadside rocks
    for (let i = 0; i < 7; i++) {
      const t = ((i * 0.17 + (S ? S.km / 120 : 0)) % 1);
      const y = horizon + Math.pow(t, 2.2) * (H - horizon);
      const x = cx + (i % 2 === 0 ? -1 : 1) * lerp(topW * 0.75, botW * 0.55, t) * (0.85 + 0.2 * Math.sin(i));
      const sz = lerp(2, 22, t);
      ctx.fillStyle = 'rgba(9,12,20,.92)';
      ctx.beginPath();
      ctx.moveTo(x - sz, y);
      ctx.lineTo(x - sz * 0.35, y - sz * 0.72);
      ctx.lineTo(x + sz * 0.55, y - sz * 0.55);
      ctx.lineTo(x + sz, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(110,170,205,${0.06 + t * 0.10})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - sz * 0.35, y - sz * 0.72);
      ctx.lineTo(x + sz * 0.55, y - sz * 0.55);
      ctx.stroke();
    }
  }

  function drawForeground() {
    ctx.save();
    // foreground boulders
    for (let i = 0; i < 4; i++) {
      const x = W * (i % 2 ? 0.985 : 0.015) + (i % 2 ? -1 : 1) * (i * 9);
      const y = H * (0.94 + (i % 2) * 0.05);
      const sz = 34 + i * 9;
      ctx.fillStyle = 'rgba(4,7,12,.95)';
      ctx.beginPath();
      ctx.moveTo(x - sz, y); ctx.lineTo(x - sz * 0.55, y - sz * 0.5);
      ctx.lineTo(x + sz * 0.2, y - sz * 0.42); ctx.lineTo(x + sz, y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,150,185,.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - sz * 0.55, y - sz * 0.5);
      ctx.lineTo(x + sz * 0.2, y - sz * 0.42);
      ctx.stroke();
    }
    // grass blades
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const x = W * (0.5 + side * (0.34 + ((i * 0.137) % 0.16)));
      const y = H * (0.86 + ((i * 0.211) % 0.15));
      const h = 22 + ((i * 7) % 5) * 10;
      const sway = Math.sin(time * 0.85 + i * 1.7) * 4;
      ctx.strokeStyle = `rgba(34,50,66,${0.34 + (i % 3) * 0.09})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + sway * 0.5, y - h * 0.55, x + sway, y - h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFlags() {
    const y0 = H * 0.295, y1 = H * 0.322, sag = H * 0.028;
    const sx = -W * 0.02, ex = W * 1.02;
    ctx.save();
    ctx.strokeStyle = 'rgba(210,230,245,.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const x = lerp(sx, ex, t);
      const y = lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const cols = ['#66f0ff', '#ff63d6', '#ffc46b', '#a8ff8f', '#eaf4ff'];
    const n = 30;
    for (let i = 0; i < n; i++) {
      const t = 0.03 + (i / n) * 0.94;
      const x = lerp(sx, ex, t);
      const y = lerp(y0, y1, t) + Math.sin(t * Math.PI) * sag;
      const w = 17 + 6 * Math.sin(i * 2.1), h = 12 + 5 * Math.sin(i * 1.3);
      const wave = Math.sin(time * 2.2 + i * 0.7) * 0.18;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.06 + wave);
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w * 0.82, h);
      ctx.lineTo(w * 0.1, h * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, 1.2);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPerson(x, y, s, ph, coat = '#090d17') {
    const swing = Math.sin(ph) * 10 * s;
    const bob = Math.abs(Math.sin(ph)) * 2.6 * s;
    const yy = y - bob;
    // shadow
    const sg = ctx.createRadialGradient(x, y, 0, x, y, 30 * s);
    sg.addColorStop(0, 'rgba(0,0,0,.6)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(x, y, 30 * s, 8 * s, 0, 0, 7); ctx.fill();

    ctx.strokeStyle = coat;
    ctx.lineWidth = 6 * s;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 4 * s, yy - 38 * s); ctx.lineTo(x - 4 * s + swing * 0.55, y - 2 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 4 * s, yy - 38 * s); ctx.lineTo(x + 4 * s - swing * 0.55, y - 2 * s); ctx.stroke();

    // cloak
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.moveTo(x - 14 * s, yy - 82 * s);
    ctx.lineTo(x + 13 * s, yy - 82 * s);
    ctx.lineTo(x + 18 * s, yy - 34 * s);
    ctx.lineTo(x - 16 * s, yy - 34 * s);
    ctx.closePath();
    ctx.fill();
    // hood
    ctx.beginPath();
    ctx.arc(x, yy - 88 * s, 10 * s, 0, 7);
    ctx.fill();
    // backpack
    ctx.fillStyle = '#121a28';
    ctx.beginPath();
    ctx.roundRect(x - 27 * s, yy - 76 * s, 15 * s, 32 * s, 3 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,.5)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - 26 * s, yy - 70 * s); ctx.lineTo(x - 13 * s, yy - 66 * s);
    ctx.stroke();
    // rim light
    ctx.strokeStyle = 'rgba(102,240,255,.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 13 * s, yy - 82 * s);
    ctx.lineTo(x + 18 * s, yy - 34 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(102,240,255,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, yy - 88 * s, 10 * s, -0.9, 0.7);
    ctx.stroke();
    // staff
    const handX = x + 15 * s, handY = yy - 58 * s;
    const topX = x + 21 * s, topY = yy - 116 * s;
    ctx.strokeStyle = 'rgba(190,210,225,.7)';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(topX, topY); ctx.stroke();
    const orb = ctx.createRadialGradient(topX, topY, 0, topX, topY, 14 * s);
    orb.addColorStop(0, 'rgba(255,246,214,.98)');
    orb.addColorStop(0.3, 'rgba(255,196,120,.6)');
    orb.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(topX, topY, 14 * s, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,244,214,.95)';
    ctx.beginPath(); ctx.arc(topX, topY, 3.2 * s, 0, 7); ctx.fill();
  }

  function drawPilgrim() {
    if (!S) return;
    const s = clamp(H / 760, 0.8, 1.45);
    const x = W * 0.5, y = Math.min(H * 0.775, H - 205);
    const mode = S.mode;
    const ph = walkPhase;
    ctx.save();
    // warm pool of light under the walker
    const pool = ctx.createRadialGradient(x, y - 20 * s, 0, x, y - 20 * s, 150 * s);
    pool.addColorStop(0, 'rgba(255,176,110,.13)');
    pool.addColorStop(0.55, 'rgba(255,150,90,.05)');
    pool.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.ellipse(x, y - 30 * s, 140 * s, 90 * s, 0, 0, 7); ctx.fill();
    if (mode === 'walk') {
      drawPerson(x, y, s, ph);
    } else if (mode === 'bike') {
      drawBike(x, y, s, ph);
    } else if (mode === 'horse') {
      drawHorse(x, y, s, ph);
    } else if (mode === 'ox') {
      drawOx(x, y, s, ph);
    } else if (mode === 'trike') {
      drawTrike(x, y, s, ph);
    } else if (mode === 'tractor') {
      drawTractor(x, y, s, ph);
    }
    ctx.restore();
  }

  function drawBike(x, y, s, ph) {
    const w = 19 * s;
    ctx.strokeStyle = 'rgba(150,190,215,.55)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.arc(x - 26 * s, y - 20 * s, w, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 26 * s, y - 20 * s, w, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(x - 26 * s, y - 20 * s); ctx.lineTo(x - 2 * s, y - 44 * s); ctx.lineTo(x + 18 * s, y - 44 * s); ctx.lineTo(x + 26 * s, y - 20 * s);
    ctx.moveTo(x - 2 * s, y - 44 * s); ctx.lineTo(x + 8 * s, y - 20 * s); ctx.lineTo(x + 26 * s, y - 20 * s);
    ctx.stroke();
    // rider
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(x - 2 * s, y - 44 * s); ctx.lineTo(x - 10 * s, y - 66 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 10 * s, y - 66 * s); ctx.lineTo(x + 13 * s, y - 52 * s); ctx.stroke();
    ctx.fillStyle = '#070a12';
    ctx.beginPath(); ctx.arc(x - 12 * s, y - 72 * s, 7 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x - 18 * s, y - 76 * s, 10 * s, 18 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(102,240,255,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - 18 * s, y - 74 * s); ctx.lineTo(x - 12 * s, y - 58 * s); ctx.stroke();
    // wheel glow
    const g = ctx.createRadialGradient(x - 26 * s, y - 20 * s, 0, x - 26 * s, y - 20 * s, 26 * s);
    g.addColorStop(0, 'rgba(102,240,255,.12)'); g.addColorStop(1, 'rgba(102,240,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x - 26 * s, y - 20 * s, 26 * s, 0, 7); ctx.fill();
  }

  function drawHorse(x, y, s, ph) {
    const sw = Math.sin(ph) * 7 * s;
    ctx.fillStyle = '#06080f';
    // body
    ctx.beginPath(); ctx.ellipse(x, y - 52 * s, 34 * s, 16 * s, 0, 0, 7); ctx.fill();
    // neck/head
    ctx.beginPath();
    ctx.moveTo(x + 22 * s, y - 60 * s);
    ctx.lineTo(x + 38 * s, y - 84 * s);
    ctx.lineTo(x + 47 * s, y - 80 * s);
    ctx.lineTo(x + 37 * s, y - 52 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 45 * s, y - 84 * s, 8 * s, 4 * s, -0.5, 0, 7); ctx.fill();
    // legs
    ctx.strokeStyle = '#06080f'; ctx.lineWidth = 3.4 * s;
    for (let i = 0; i < 4; i++) {
      const lx = x - 22 * s + (i % 2) * 44 * s;
      const off = (i < 2 ? sw : -sw);
      ctx.beginPath(); ctx.moveTo(lx, y - 44 * s); ctx.lineTo(lx + off, y - 2 * s); ctx.stroke();
    }
    // tail
    ctx.strokeStyle = 'rgba(120,150,180,.4)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x - 34 * s, y - 58 * s); ctx.quadraticCurveTo(x - 44 * s, y - 38 * s, x - 42 * s, y - 16 * s); ctx.stroke();
    // rider
    ctx.fillStyle = '#070a12';
    ctx.beginPath(); ctx.arc(x, y - 96 * s, 7 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y - 86 * s); ctx.lineTo(x + 8 * s, y - 86 * s); ctx.lineTo(x + 5 * s, y - 66 * s); ctx.lineTo(x - 6 * s, y - 66 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(102,240,255,.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 8 * s, y - 86 * s); ctx.lineTo(x + 5 * s, y - 66 * s); ctx.stroke();
    // eye glow
    ctx.fillStyle = 'rgba(255,196,107,.8)';
    ctx.beginPath(); ctx.arc(x + 47 * s, y - 86 * s, 1.6 * s, 0, 7); ctx.fill();
  }

  function drawOx(x, y, s, ph) {
    const sw = Math.sin(ph * 0.6) * 4 * s;
    ctx.fillStyle = '#06080f';
    ctx.beginPath(); ctx.ellipse(x - 2 * s, y - 54 * s, 36 * s, 19 * s, 0, 0, 7); ctx.fill();
    // head
    ctx.beginPath(); ctx.ellipse(x + 36 * s, y - 62 * s, 14 * s, 10 * s, 0, 0, 7); ctx.fill();
    // horns
    ctx.strokeStyle = 'rgba(210,225,240,.6)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x + 32 * s, y - 70 * s); ctx.quadraticCurveTo(x + 24 * s, y - 84 * s, x + 34 * s, y - 88 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 40 * s, y - 70 * s); ctx.quadraticCurveTo(x + 50 * s, y - 84 * s, x + 42 * s, y - 88 * s); ctx.stroke();
    // legs
    ctx.strokeStyle = '#06080f'; ctx.lineWidth = 4 * s;
    for (let i = 0; i < 4; i++) {
      const lx = x - 24 * s + (i % 2) * 46 * s;
      const off = (i < 2 ? sw : -sw);
      ctx.beginPath(); ctx.moveTo(lx, y - 44 * s); ctx.lineTo(lx + off, y - 2 * s); ctx.stroke();
    }
    // cart
    ctx.fillStyle = '#0a0e18';
    ctx.fillRect(x - 74 * s, y - 70 * s, 44 * s, 34 * s);
    ctx.strokeStyle = 'rgba(255,196,107,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 74 * s, y - 70 * s, 44 * s, 34 * s);
    // wheels
    ctx.strokeStyle = 'rgba(150,190,215,.5)';
    ctx.beginPath(); ctx.arc(x - 66 * s, y - 16 * s, 15 * s, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - 44 * s, y - 16 * s, 11 * s, 0, 7); ctx.stroke();
    // driver
    ctx.fillStyle = '#070a12';
    ctx.beginPath(); ctx.arc(x - 58 * s, y - 84 * s, 6 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 64 * s, y - 76 * s); ctx.lineTo(x - 52 * s, y - 76 * s); ctx.lineTo(x - 50 * s, y - 58 * s); ctx.lineTo(x - 66 * s, y - 58 * s); ctx.closePath(); ctx.fill();
  }

  function drawTrike(x, y, s, ph) {
    ctx.strokeStyle = 'rgba(150,190,215,.5)'; ctx.lineWidth = 1.3 * s;
    ctx.beginPath(); ctx.arc(x - 32 * s, y - 18 * s, 15 * s, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 34 * s, y - 18 * s, 15 * s, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 2 * s, y - 12 * s, 9 * s, 0, 7); ctx.stroke();
    ctx.fillStyle = '#0a0e18';
    ctx.beginPath(); ctx.roundRect(x - 30 * s, y - 74 * s, 60 * s, 34 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(255,99,214,.28)'; ctx.lineWidth = 1; ctx.strokeRect(x - 30 * s, y - 74 * s, 60 * s, 34 * s);
    // rider
    ctx.fillStyle = '#070a12';
    ctx.beginPath(); ctx.arc(x - 8 * s, y - 88 * s, 7 * s, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 15 * s, y - 80 * s); ctx.lineTo(x + 2 * s, y - 80 * s); ctx.lineTo(x + 4 * s, y - 62 * s); ctx.lineTo(x - 13 * s, y - 62 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(102,240,255,.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 2 * s, y - 80 * s); ctx.lineTo(x + 4 * s, y - 62 * s); ctx.stroke();
  }

  function drawTractor(x, y, s, ph) {
    ctx.strokeStyle = '#070a12';
    ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.arc(x - 26 * s, y - 22 * s, 22 * s, 0, 7); ctx.stroke();
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath(); ctx.arc(x + 32 * s, y - 14 * s, 12 * s, 0, 7); ctx.stroke();
    ctx.fillStyle = '#0a0e18';
    ctx.beginPath(); ctx.roundRect(x - 30 * s, y - 66 * s, 58 * s, 32 * s, 2 * s); ctx.fill();
    ctx.beginPath(); ctx.roundRect(x - 4 * s, y - 92 * s, 26 * s, 30 * s, 2 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,.3)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 4 * s, y - 92 * s, 26 * s, 30 * s);
    // driver
    ctx.fillStyle = '#070a12';
    ctx.beginPath(); ctx.arc(x + 8 * s, y - 80 * s, 6 * s, 0, 7); ctx.fill();
    // exhaust
    ctx.strokeStyle = 'rgba(180,200,215,.3)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x + 26 * s, y - 88 * s); ctx.lineTo(x + 26 * s, y - 110 * s); ctx.stroke();
    // light
    ctx.fillStyle = 'rgba(255,240,200,.8)';
    ctx.beginPath(); ctx.arc(x + 36 * s, y - 60 * s, 2.4 * s, 0, 7); ctx.fill();
  }

  function drawNpc() {
    if (!S || !S.npc) return;
    const npc = S.npc;
    const s = clamp(H / 900, 0.62, 1.2);
    const x = W * 0.735, y = H * 0.815;
    const bob = Math.sin(time * 1.4) * 2 * s;
    // aura
    const g = ctx.createRadialGradient(x, y - 44 * s, 0, x, y - 44 * s, 54 * s);
    g.addColorStop(0, 'rgba(255,196,107,.22)');
    g.addColorStop(1, 'rgba(255,196,107,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y - 44 * s, 54 * s, 0, 7); ctx.fill();
    // body
    ctx.fillStyle = '#06080f';
    ctx.beginPath();
    ctx.moveTo(x - 11 * s, y - 72 * s + bob);
    ctx.lineTo(x + 10 * s, y - 72 * s + bob);
    ctx.lineTo(x + 15 * s, y + bob);
    ctx.lineTo(x - 15 * s, y + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 80 * s + bob, 8 * s, 0, 7); ctx.fill();
    // lantern
    const lx = x + 14 * s, ly = y - 50 * s + bob;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 12 * s);
    lg.addColorStop(0, 'rgba(255,230,170,.95)');
    lg.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, 12 * s, 0, 7); ctx.fill();
    // label
    ctx.font = `${Math.max(9, 11 * s)}px "Noto Serif SC", serif`;
    ctx.fillStyle = 'rgba(255,220,160,.9)';
    ctx.textAlign = 'center';
    ctx.fillText('布施', x, y - 105 * s + bob);
  }

  function drawWeather(dt) {
    if (!S) return;
    const w = S.weather;
    const rainOn = w === 'rain' || w === 'storm';
    const snowOn = w === 'snow' || w === 'blizzard';
    const sandOn = w === 'sand';
    const hailOn = w === 'hail';
    const windOn = w === 'wind' || w === 'blizzard' || w === 'storm';
    if (rainOn) {
      const n = w === 'storm' ? 190 : 110;
      ctx.strokeStyle = `rgba(150,215,255,${w === 'storm' ? .5 : .3})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) {
        const d = rain[i];
        d.y += d.s * dt * (w === 'storm' ? 1.9 : 1.2);
        if (d.y > 1) { d.y = -0.05; d.x = Math.random(); }
        const x = d.x * W, y = d.y * H;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2.5, y - d.l); ctx.stroke();
      }
    }
    if (snowOn) {
      const n = w === 'blizzard' ? 190 : 132;
      for (let i = 0; i < n; i++) {
        const d = snow[i];
        d.y += d.s * dt * (w === 'blizzard' ? 2.6 : 1.1);
        d.x += Math.sin(time * 0.6 + d.p) * 0.0007 + (w === 'blizzard' ? dt * 0.06 : 0);
        if (d.y > 1) { d.y = -0.05; d.x = Math.random(); }
        if (d.x > 1.05) d.x = -0.05;
        ctx.fillStyle = `rgba(238,248,255,${0.62 + d.r * 0.06})`;
        ctx.beginPath(); ctx.arc(d.x * W, d.y * H, d.r * (w === 'blizzard' ? 1.35 : 1.1), 0, 7); ctx.fill();
      }
    }
    if (sandOn) {
      for (let i = 0; i < 80; i++) {
        const d = dust[i];
        d.y -= d.s * dt; d.x += dt * 0.06;
        if (d.y < 0.35) d.y = 1; if (d.x > 1) d.x = 0;
        ctx.fillStyle = `rgba(200,160,110,${d.a})`;
        ctx.beginPath(); ctx.arc(d.x * W, d.y * H, d.r, 0, 7); ctx.fill();
      }
    }
    if (hailOn) {
      ctx.strokeStyle = 'rgba(235,248,255,.55)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 60; i++) {
        const d = hail[i];
        d.y += d.s * dt * 2.6;
        if (d.y > 1) { d.y = 0; d.x = Math.random(); }
        const x = d.x * W, y = d.y * H;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y - d.l); ctx.stroke();
      }
    }
    if (windOn) {
      for (let i = 0; i < 42; i++) {
        const d = windP[i];
        d.x -= d.s * dt * 0.5;
        if (d.x < -0.1) { d.x = 1.1; d.y = rnd(0.2, 0.9); }
        ctx.strokeStyle = `rgba(200,225,245,${d.a})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(d.x * W, d.y * H); ctx.lineTo(d.x * W + d.l, d.y * H); ctx.stroke();
      }
    }
    if (w === 'fog') {
      for (let i = 0; i < 4; i++) {
        const y = H * (0.42 + i * 0.1) + Math.sin(time * 0.4 + i) * 8;
        const g = ctx.createLinearGradient(0, y - 40, 0, y + 40);
        g.addColorStop(0, 'rgba(200,212,228,0)');
        g.addColorStop(0.5, 'rgba(200,212,228,.16)');
        g.addColorStop(1, 'rgba(200,212,228,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, y - 40, W, 80);
      }
    }
  }

  function drawReveal() {
    if (reveal <= 0) return;
    const a = clamp(reveal, 0, 1) * 0.9;
    const horizon = H * 0.535;
    const cx = W * 0.5;
    const peakY = H * 0.25;
    const g = ctx.createRadialGradient(cx, peakY, 0, cx, peakY, W * 0.5);
    g.addColorStop(0, `rgba(255,236,200,${a * 0.55})`);
    g.addColorStop(0.35, `rgba(255,200,140,${a * 0.18})`);
    g.addColorStop(1, 'rgba(255,160,100,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, peakY, W * 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(10,14,24,${a * 0.95})`;
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.16, horizon + 10);
    ctx.lineTo(cx - W * 0.04, peakY + H * 0.12);
    ctx.lineTo(cx, peakY);
    ctx.lineTo(cx + W * 0.05, peakY + H * 0.10);
    ctx.lineTo(cx + W * 0.17, horizon + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(255,220,170,${a * 0.8})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.04, peakY + H * 0.12);
    ctx.lineTo(cx, peakY);
    ctx.lineTo(cx + W * 0.05, peakY + H * 0.10);
    ctx.stroke();
    ctx.font = `${Math.max(12, W * 0.014)}px "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,235,205,${a * 0.75})`;
    ctx.fillText('冈仁波齐', cx, peakY - H * 0.035);
  }

  function render(dt) {
    time += dt;
    const targetHour = S ? S.hour : 18.15;
    let dh = ((targetHour - visHour + 36) % 24) - 12;
    visHour = (visHour + dh * Math.min(1, dt * 1.6) + 24) % 24;
    walkPhase += dt * (S && S.traveling && !S.modal ? 4.4 * (S.settings.speed > 1 ? 1.3 : 1) : 0.9);

    const h = visHour;
    ctx.clearRect(0, 0, W, H);
    drawSky(h);
    drawStars(h);
    drawSunMoon(h);
    drawAurora(h);
    drawClouds(h);
    drawRidges(h);
    drawRoad();
    drawForeground();
    drawFlags();
    drawReveal();
    drawPilgrim();
    drawNpc();
    drawWeather(dt);

    if (flash > 0.01) {
      ctx.fillStyle = `rgba(210,245,255,${flash * 0.28})`;
      ctx.fillRect(0, 0, W, H);
      flash *= Math.pow(0.12, dt);
    }
    if (reveal > 0) reveal = Math.max(0, reveal - dt * 0.16);
  }

  return {
    init() { resize(); window.addEventListener('resize', resize); buildStars(); buildRidges(); buildParticles(); },
    reset, render,
    flash(n) { flash = Math.max(flash, n); if (n >= 0.9) reveal = 1; },
    resize,
  };
})();

function flashScene(n) { Scene.flash(n); }
