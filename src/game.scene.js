/* ============================================================
   SCENE — 2.5D 赛博朝圣风景 (painterly upgrade)
   ============================================================ */
const Scene = (() => {
  const cv = document.getElementById('scene');
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  let ridges = [], stars = [], milky = [], clouds = [];
  let rain = [], snow = [], dust = [], hail = [], windP = [], fireflies = [];
  let time = 0, visHour = 18.15, flash = 0, reveal = 0, lastRegion = '', walkPhase = 0;
  let shake = 0, grainPattern = null, vignette = null;
  const TAU = Math.PI * 2;

  const rr = (a, b) => a + Math.random() * (b - a);
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const clamp01 = v => clamp(v, 0, 1);

  const SKY = [
    [0.0, [2, 4, 12], [5, 8, 20], [12, 16, 34]],
    [4.7, [7, 9, 24], [18, 24, 48], [58, 52, 84]],
    [6.1, [24, 30, 68], [112, 78, 116], [255, 152, 112]],
    [7.6, [28, 62, 96], [74, 126, 158], [226, 210, 190]],
    [12.0, [26, 72, 118], [74, 146, 186], [190, 224, 234]],
    [16.4, [28, 44, 84], [104, 88, 120], [255, 168, 122]],
    [18.2, [14, 16, 40], [82, 44, 78], [255, 108, 94]],
    [19.3, [5, 7, 18], [24, 22, 50], [58, 42, 68]],
    [24.0, [2, 4, 12], [5, 8, 20], [12, 16, 34]],
  ];

  const TINT = {
    clear: null, cloud: [110, 120, 142, .20], rain: [58, 74, 94, .50], storm: [40, 50, 68, .62],
    snow: [180, 196, 216, .36], blizzard: [196, 208, 224, .56], sand: [176, 146, 104, .34],
    hail: [124, 144, 164, .30], fog: [146, 156, 172, .16], cold: [96, 116, 146, .22],
    heat: [190, 150, 110, .18], wind: [110, 132, 154, .14],
  };

  function buildNoise() {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const g = c.getContext('2d');
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 30 + Math.random() * 40;
    }
    g.putImageData(img, 0, 0);
    grainPattern = ctx.createPattern(c, 'repeat');
  }

  function buildStars() {
    stars = [];
    for (let i = 0; i < 280; i++) {
      const z = rr(0, 1);
      stars.push({
        x: Math.random(), y: Math.random() * 0.60,
        r: 0.35 + z * 1.5, p: rr(0, TAU), sp: rr(0.3, 1.3),
        a: 0.18 + z * 0.75, z,
      });
    }
    milky = [];
    for (let i = 0; i < 480; i++) {
      const t = Math.random();
      milky.push({
        x: t, y: 0.12 + t * 0.16 + Math.sin(t * 5.2 + 1.2) * 0.05 + rr(-0.055, 0.055),
        r: rr(0.25, 1.0), a: rr(0.02, 0.16), p: rr(0, TAU),
      });
    }
    clouds = [];
    for (let i = 0; i < 9; i++) {
      clouds.push({
        x: rr(0, 1), y: rr(0.12, 0.38), s: rr(0.5, 1.4),
        v: rr(0.6, 1.6), a: rr(0.10, 0.24), p: rr(0, TAU),
      });
    }
  }

  function buildRidges() {
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    const seedBase = S ? Math.round(S.start.lon * 3 + S.start.lat * 7) : 913;
    const amps = {
      plain: [.045, .062, .078, .095], hill: [.085, .115, .145, .185],
      mtn: [.125, .160, .195, .245], plateau: [.120, .150, .185, .225],
      snow: [.165, .200, .245, .295],
    };
    const bases = [.532, .558, .588, .622];
    const a = amps[region] || amps.mtn;
    ridges = [];
    for (let l = 0; l < 4; l++) {
      const n = 180;
      const rnd = mulberry32(seedBase + l * 79 + region.length * 17);
      const count = region === 'plain' ? 4 : (region === 'snow' ? 8 : 7);
      const peaks = [];
      for (let k = 0; k < count; k++) {
        peaks.push({
          x: -0.14 + (k + 0.1 + rnd() * 0.8) / count * 1.3,
          h: 0.35 + rnd() * 0.65,
          w: region === 'plain' ? 0.15 + rnd() * 0.12 : 0.030 + rnd() * 0.055,
        });
      }
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const x = -0.18 + (i / n) * 1.36;
        let h = 0.08 + 0.12 * Math.sin(x * 7.5 + seedBase * 0.25 + l * 2.1);
        for (const p of peaks) {
          const d = Math.abs((x - p.x) / p.w);
          h = Math.max(h, p.h * Math.exp(-Math.pow(d, 1.38)));
        }
        const rough = region === 'plain' ? .45 : 1;
        h += (0.030 * Math.sin(x * 16.7 + l * 3.1 + seedBase * .2) + 0.012 * Math.sin(x * 39.3 + l * 7.7)) * rough;
        h = clamp01(h);
        pts.push({ x, y: bases[l] - a[l] * h });
      }
      const tops = ['#3b4e74', '#293a5c', '#16243c', '#080f1c'];
      const bots = ['#1c2944', '#111c32', '#08101f', '#03060d'];
      ridges.push({
        pts, base: bases[l], amp: a[l], layer: l,
        fillTop: tops[l], fillBot: bots[l],
        alpha: [.52, .72, .90, 1][l],
        par: [.012, .028, .052, .082][l],
        snowLine: bases[l] - a[l] * (l === 0 ? 0.72 : 0.64),
      });
    }
  }

  function buildParticles() {
    rain = []; snow = []; dust = []; hail = []; windP = []; fireflies = [];
    for (let i = 0; i < 230; i++) rain.push({ x: rr(0, 1), y: rr(0, 1), z: rr(0.25, 1), l: rr(8, 24), s: rr(0.7, 1.5) });
    for (let i = 0; i < 220; i++) snow.push({ x: rr(0, 1), y: rr(0, 1), z: rr(0.2, 1), r: rr(0.7, 3.2), dx: rr(-.03, .03), s: rr(.03, .11), p: rr(0, TAU) });
    for (let i = 0; i < 90; i++) dust.push({ x: rr(0, 1), y: rr(.42, 1), r: rr(.5, 2.0), s: rr(.02, .07), p: rr(0, TAU), a: rr(.12, .34) });
    for (let i = 0; i < 80; i++) hail.push({ x: rr(0, 1), y: rr(0, 1), z: rr(.3, 1), l: rr(4, 11), s: rr(.8, 1.5) });
    for (let i = 0; i < 50; i++) windP.push({ x: rr(0, 1), y: rr(.2, .9), l: rr(30, 120), s: rr(.4, 1.1), a: rr(.04, .16) });
    for (let i = 0; i < 26; i++) fireflies.push({ x: rr(0, 1), y: rr(.52, .88), p: rr(0, TAU), s: rr(.4, 1), a: rr(.3, .8) });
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
    buildNoise();
    buildStars();
    buildRidges();
    buildParticles();
    vignette = ctx.createRadialGradient(W * .5, H * .46, Math.min(W, H) * .18, W * .5, H * .5, Math.max(W, H) * .78);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(.66, 'rgba(0,0,0,.05)');
    vignette.addColorStop(1, 'rgba(0,0,0,.44)');
  }

  function reset() {
    buildRidges();
    buildParticles();
    visHour = S ? S.hour : 18.15;
    lastRegion = '';
    walkPhase = 0;
    flash = 0;
    reveal = 0;
    shake = 0;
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

  function weatherTint() {
    return S ? TINT[S.weather] : null;
  }

  function drawSky(h) {
    const { top, mid, bot } = skyColors(h);
    const weather = S ? S.weather : 'clear';
    const night = h < 5.5 || h > 19.2;
    const g = ctx.createLinearGradient(0, 0, 0, H * .66);
    g.addColorStop(0, rgb(top));
    g.addColorStop(.30, rgb(mid));
    g.addColorStop(.53, rgb(bot));
    g.addColorStop(.63, rgb(mixc(bot, [8, 12, 22], .45)));
    g.addColorStop(1, '#04060c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * .66);

    // horizon afterglow
    const warm = ctx.createLinearGradient(0, H * .42, 0, H * .60);
    const warmA = night ? .08 : (h < 8 || h > 16 ? .34 : .16);
    warm.addColorStop(0, 'rgba(255,150,100,0)');
    warm.addColorStop(.55, `rgba(255,150,105,${warmA})`);
    warm.addColorStop(1, 'rgba(255,150,105,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, H * .42, W, H * .18);

    const tint = weatherTint();
    if (tint) { ctx.fillStyle = rgb(tint, tint[3]); ctx.fillRect(0, 0, W, H * .66); }

    // subtle vertical dithering
    if (grainPattern) {
      ctx.save();
      ctx.globalAlpha = .055;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, W, H * .64);
      ctx.restore();
    }

    // horizon haze
    const haze = ctx.createLinearGradient(0, H * .46, 0, H * .585);
    const coldHaze = weather === 'fog' || weather === 'snow' || weather === 'blizzard';
    haze.addColorStop(0, 'rgba(150,185,210,0)');
    haze.addColorStop(.55, `rgba(${coldHaze ? '180,205,225' : '190,175,185'},${coldHaze ? .20 : .10})`);
    haze.addColorStop(1, 'rgba(120,150,180,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * .46, W, H * .13);
  }

  function drawStars(h) {
    let a = 0;
    if (h < 5.6) a = clamp((5.6 - h) / 2.6, 0, 1);
    else if (h > 19.0) a = clamp((h - 19.0) / 2.6, 0, 1);
    if (a <= .01) return;
    if (S) a *= ({ snow: .18, blizzard: .04, rain: .20, storm: .08, cloud: .42, fog: .10 }[S.weather] || 1);
    if (a <= .01) return;

    ctx.save();
    // milky way
    ctx.translate(W * .5, H * .18);
    ctx.rotate(-.36);
    const mg = ctx.createLinearGradient(-W * .7, 0, W * .7, 0);
    mg.addColorStop(0, 'rgba(90,120,180,0)');
    mg.addColorStop(.35, `rgba(110,150,210,${.10 * a})`);
    mg.addColorStop(.6, `rgba(170,180,230,${.13 * a})`);
    mg.addColorStop(1, 'rgba(90,120,180,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(-W * .75, -H * .10, W * 1.5, H * .24);
    for (const s of milky) {
      const tw = .55 + .45 * Math.sin(time * .5 + s.p);
      ctx.fillStyle = `rgba(210,225,255,${s.a * a * tw})`;
      ctx.beginPath(); ctx.arc(s.x * W * 1.25 - W * .12, s.y * H, s.r, 0, TAU); ctx.fill();
    }
    ctx.restore();

    ctx.save();
    for (const s of stars) {
      const tw = .55 + .45 * Math.sin(time * s.sp + s.p);
      ctx.fillStyle = `rgba(${205 + Math.sin(s.p) * 20 | 0},232,255,${s.a * a * tw})`;
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r * (s.z > .8 ? 1.25 : 1), 0, TAU); ctx.fill();
      if (s.r > 1.35) {
        ctx.strokeStyle = `rgba(220,240,255,${.10 * a * tw})`;
        ctx.lineWidth = .7;
        ctx.beginPath(); ctx.moveTo(s.x * W - s.r * 3, s.y * H); ctx.lineTo(s.x * W + s.r * 3, s.y * H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s.x * W, s.y * H - s.r * 3); ctx.lineTo(s.x * W, s.y * H + s.r * 3); ctx.stroke();
      }
    }
    ctx.restore();

    // one slow shooting star
    const sp = (time * .055) % 1;
    if (sp > .02 && sp < .12) {
      const t = (sp - .02) / .10;
      const x = W * (.12 + t * .6), y = H * (.10 + t * .12);
      const grad = ctx.createLinearGradient(x, y, x + 48, y - 16);
      grad.addColorStop(0, `rgba(235,248,255,${(1 - t) * .8 * a})`);
      grad.addColorStop(1, 'rgba(235,248,255,0)');
      ctx.strokeStyle = grad; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 48, y - 16); ctx.stroke();
    }
  }

  function sunPos(h) {
    if (h > 5.4 && h < 18.5) {
      const f = (h - 5.4) / 13.1;
      return { x: W * (.12 + .76 * f), y: H * (.60 - Math.sin(f * Math.PI) * .46), f, day: true };
    }
    const f = ((h + 24 - 18.5) % 24) / 11.0;
    return { x: W * (.74 - .34 * f), y: H * (.46 - Math.sin(clamp(f, 0, 1) * Math.PI) * .29), f, day: false };
  }

  function drawSunMoon(h) {
    const p = sunPos(h);
    const dim = S ? ({ storm: .12, blizzard: .12, rain: .4, snow: .58, fog: .34, sand: .46, cloud: .82 }[S.weather] || 1) : 1;
    ctx.save();
    ctx.globalAlpha = dim;

    if (p.day) {
      // god rays
      const rayA = clamp((h - 6.2) / 2, 0, 1) * clamp((18.2 - h) / 2.8, 0, 1) * .12;
      if (rayA > .01) {
        ctx.translate(p.x, p.y);
        for (let i = 0; i < 7; i++) {
          const ang = -.38 + i * .125 + Math.sin(i * 2.7) * .022 + time * .003;
          const len = Math.max(W, H) * (.18 + (i % 3) * .07);
          const wd = .012 + (i % 2) * .008;
          const g = ctx.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
          g.addColorStop(0, `rgba(255,232,190,${rayA})`);
          g.addColorStop(.45, `rgba(255,196,140,${rayA * .28})`);
          g.addColorStop(1, 'rgba(255,170,110,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang - wd) * len, Math.sin(ang - wd) * len);
          ctx.lineTo(Math.cos(ang + wd) * len, Math.sin(ang + wd) * len);
          ctx.closePath(); ctx.fill();
        }
        // horizontal anamorphic flare
        const fg = ctx.createLinearGradient(-W * .28, 0, W * .28, 0);
        fg.addColorStop(0, 'rgba(255,210,160,0)');
        fg.addColorStop(.42, `rgba(255,230,195,${rayA * .55})`);
        fg.addColorStop(.58, `rgba(255,230,195,${rayA * .55})`);
        fg.addColorStop(1, 'rgba(255,210,160,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(-W * .28, -1.2, W * .56, 2.4);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      }
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(W, H) * .32);
      g.addColorStop(0, 'rgba(255,240,205,.52)');
      g.addColorStop(.12, 'rgba(255,196,140,.22)');
      g.addColorStop(.42, 'rgba(255,150,110,.06)');
      g.addColorStop(1, 'rgba(255,140,100,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(W, H) * .32, 0, TAU); ctx.fill();
      const disc = ctx.createRadialGradient(p.x - 3, p.y - 4, 0, p.x, p.y, 19);
      disc.addColorStop(0, 'rgba(255,252,235,1)');
      disc.addColorStop(.55, 'rgba(255,238,202,.95)');
      disc.addColorStop(1, 'rgba(255,210,160,.7)');
      ctx.fillStyle = disc;
      ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, TAU); ctx.fill();
      // subtle inner flare
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,220,180,.05)';
      ctx.beginPath(); ctx.arc(p.x + 18, p.y + 8, 5, 0, TAU); ctx.fill();
    } else {
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(W, H) * .22);
      halo.addColorStop(0, 'rgba(190,225,255,.16)');
      halo.addColorStop(.35, 'rgba(160,205,255,.05)');
      halo.addColorStop(1, 'rgba(160,200,255,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(W, H) * .22, 0, TAU); ctx.fill();
      const disc = ctx.createRadialGradient(p.x - 5, p.y - 6, 0, p.x, p.y, 18);
      disc.addColorStop(0, 'rgba(250,253,255,1)');
      disc.addColorStop(.7, 'rgba(208,226,246,.96)');
      disc.addColorStop(1, 'rgba(160,190,220,.86)');
      ctx.fillStyle = disc;
      ctx.beginPath(); ctx.arc(p.x, p.y, 17.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(145,175,205,.26)';
      for (const [dx, dy, r] of [[-5, 4, 4.4], [5, -3, 2.8], [1, 7, 1.8], [-7, -5, 2.0]]) {
        ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, r, 0, TAU); ctx.fill();
      }
      // moon reflection on the road
      const refl = ctx.createLinearGradient(p.x, H * .55, p.x, H);
      refl.addColorStop(0, `rgba(170,215,255,${.06 * dim})`);
      refl.addColorStop(1, 'rgba(170,215,255,0)');
      ctx.fillStyle = refl;
      ctx.fillRect(p.x - 30, H * .55, 60, H * .45);
    }
    ctx.restore();
  }

  function drawAurora(h) {
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    if (h > 6.2 && h < 18) return;
    if (region !== 'plateau' && region !== 'snow') return;
    const a = (h < 6.2 ? clamp((6.2 - h) / 3, 0, 1) : clamp((h - 18) / 4, 0, 1)) * .20;
    if (a <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) {
      const grd = ctx.createLinearGradient(0, H * .08, 0, H * .44);
      grd.addColorStop(0, `rgba(${70 + k * 28},255,235,0)`);
      grd.addColorStop(.45, `rgba(${86 + k * 22},255,214,${a / (k + 1)})`);
      grd.addColorStop(1, 'rgba(255,110,220,0)');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(0, H * .16);
      for (let x = 0; x <= W; x += 20) {
        const y = H * (.13 + k * .045) + Math.sin(x * .004 + time * .35 + k) * H * .04 + Math.sin(x * .012 - time * .6) * H * .012;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H * .02); ctx.lineTo(0, H * .02); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawClouds(h) {
    if (!clouds.length) return;
    const weather = S ? S.weather : 'clear';
    const night = h < 6 || h > 18.6;
    const baseA = night ? .12 : .22;
    ctx.save();
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const x = ((time * c.v + c.x * (W + 500)) % (W + 700)) - 350;
      const y = H * c.y + Math.sin(time * .2 + c.p) * 6;
      const warm = (!night && (h < 8 || h > 16.5)) ? '255,190,150' : (night ? '160,190,225' : '205,220,235');
      const rx = 150 * c.s, ry = 26 * c.s;
      const a = baseA * c.a * 3.2;
      for (let k = 0; k < 4; k++) {
        const g = ctx.createRadialGradient(x + k * rx * .26, y + k * 2, 0, x + k * rx * .26, y + k * 2, rx * (.55 + k * .18));
        g.addColorStop(0, `rgba(${warm},${a * (.5 - k * .07)})`);
        g.addColorStop(1, `rgba(${warm},0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x + (k - 1.5) * rx * .32, y + (k % 2 ? -3 : 3), rx * (.5 + k * .12), ry * (.7 + k * .2), 0, 0, TAU); ctx.fill();
      }
    }
    // long horizon cloud bands
    const horizCol = night ? '150,180,215' : (h < 8 || h > 16.5 ? '255,195,160' : '210,225,238');
    for (let i = 0; i < 5; i++) {
      const y = H * (.335 + i * .032) + Math.sin(time * .08 + i * 1.3) * 4;
      const x = ((time * (.22 + i * .04) + i * .31) % 1.4 - .2) * W;
      const w = W * (.20 + (i % 3) * .10), hh = 10 + i * 3;
      const cg = ctx.createLinearGradient(x, y, x + w, y);
      cg.addColorStop(0, `rgba(${horizCol},0)`);
      cg.addColorStop(.32, `rgba(${horizCol},${.16 * baseA})`);
      cg.addColorStop(.7, `rgba(${horizCol},${.10 * baseA})`);
      cg.addColorStop(1, `rgba(${horizCol},0)`);
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.ellipse(x + w * .5, y, w * .5, hh, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawLenticular(h) {
    if (!S) return;
    if (S.weather === 'rain' || S.weather === 'storm' || S.weather === 'blizzard') return;
    const night = h < 6.2 || h > 18.8;
    const sets = [
      { x: W * .66, y: H * .175, w: W * .15, a: .13 },
      { x: W * .74, y: H * .205, w: W * .105, a: .10 },
      { x: W * .24, y: H * .31, w: W * .11, a: .08 },
    ];
    ctx.save();
    for (const c of sets) {
      for (let k = 0; k < 3; k++) {
        const rx = c.w * (1 - k * .20), ry = (8 + k * 4) * (W / 1600 + .4);
        const y = c.y + k * ry * .75;
        const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
        g.addColorStop(0, night ? `rgba(190,215,240,${c.a * .85})` : `rgba(255,205,170,${c.a * .9})`);
        g.addColorStop(.5, night ? `rgba(130,160,195,${c.a * .55})` : `rgba(205,150,155,${c.a * .55})`);
        g.addColorStop(1, 'rgba(80,100,130,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(c.x + k * 6, y, rx, ry, -.02, 0, TAU); ctx.fill();
        ctx.strokeStyle = night ? 'rgba(210,230,250,.10)' : 'rgba(255,225,195,.14)';
        ctx.lineWidth = .8;
        ctx.beginPath(); ctx.ellipse(c.x + k * 6, y - ry * .45, rx * .82, ry * .34, -.02, Math.PI, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawBirds() {
    if (!S || S.weather === 'storm' || S.weather === 'blizzard' || S.weather === 'rain') return;
    const a = .16;
    ctx.save();
    ctx.strokeStyle = `rgba(20,30,45,${a})`;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const x = ((time * .04 + i * .23) % 1.2 - .1) * W;
      const y = H * (.30 + (i % 3) * .035) + Math.sin(time * .5 + i) * 4;
      const w = 6 + i * 2;
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * .4, y - w * .5, x, y); ctx.quadraticCurveTo(x + w * .4, y - w * .5, x + w, y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawFarWall(h) {
    if (!S) return;
    const region = regionOf(altAt(S.km));
    const a = region === 'plain' ? .15 : region === 'hill' ? .20 : region === 'mtn' ? .26 : .32;
    const base = H * .536;
    const peak = region === 'plain' ? H * .475 : region === 'hill' ? H * .452 : H * .425;
    const seed = Math.abs(Math.round(S.start.lon * 11 + S.start.lat * 17)) + 3;
    const z = mulberry32(seed);
    const pts = [];
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const x = -0.1 + (i / n) * 1.2;
      let y = base;
      const k = i % 8;
      const hh = k === 0 ? 0 : Math.sin((k / 8) * Math.PI);
      y = base - (base - peak) * (0.22 + 0.78 * hh) * (0.75 + z() * .45);
      pts.push({ x, y });
    }
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-W * .1, base);
    for (const p of pts) ctx.lineTo(p.x * W, p.y);
    ctx.lineTo(W * 1.1, base);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, peak, 0, base);
    g.addColorStop(0, `rgba(190,214,238,${a * 1.2})`);
    g.addColorStop(.45, `rgba(108,136,168,${a})`);
    g.addColorStop(1, `rgba(54,74,104,${a * .55})`);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = `rgba(225,242,255,${a * 1.9})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i === 0) ctx.moveTo(p.x * W, p.y); else ctx.lineTo(p.x * W, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawRidges(h) {
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    if (region !== lastRegion) { buildRidges(); lastRegion = region; }
    const km = S ? S.km : 0;
    const snowy = region === 'snow' || region === 'plateau' || (S ? altAt(S.km) > 3200 : false);
    const hazeCol = S && (S.weather === 'fog' || S.weather === 'snow') ? '176,198,220' : '130,165,195';

    for (let l = 0; l < ridges.length; l++) {
      const r = ridges[l];
      const off = (km * r.par) % (W * .20);
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(-W * .32, H);
        for (const p of r.pts) ctx.lineTo(p.x * W - off, p.y * H);
        ctx.lineTo(W * 1.32, H);
        ctx.closePath();
      };
      ctx.save();
      ctx.globalAlpha = r.alpha;
      path();
      const grad = ctx.createLinearGradient(0, r.base * H - r.amp * H, 0, H);
      grad.addColorStop(0, r.fillTop);
      grad.addColorStop(.55, r.fillBot);
      grad.addColorStop(1, '#02040a');
      ctx.fillStyle = grad;
      ctx.fill();

      // atmospheric haze on the ridge face
      const mist = ctx.createLinearGradient(0, r.base * H - r.amp * H * .5, 0, H);
      mist.addColorStop(0, `rgba(${hazeCol},${.08 * (1 - l / 4)})`);
      mist.addColorStop(.55, 'rgba(90,120,150,0)');
      mist.addColorStop(1, 'rgba(10,14,24,0)');
      ctx.fillStyle = mist;
      ctx.fill();

      // snow cap clipped to ridge silhouette
      if (snowy && l < 3) {
        ctx.save();
        path();
        ctx.clip();
        const snowY = r.snowLine * H;
        const snowA = l === 0 ? .72 : (l === 3 ? .56 : .88);
        const sg = ctx.createLinearGradient(0, snowY - r.amp * H * .55, 0, snowY + 8 * H / 1000);
        sg.addColorStop(0, `rgba(238,248,255,${snowA})`);
        sg.addColorStop(.6, `rgba(206,226,244,${snowA * .88})`);
        sg.addColorStop(1, 'rgba(160,190,215,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(-W * .3, -H * .2, W * 1.6, snowY + H * .2 + 12);
        // blue shadow facets
        ctx.globalAlpha = .22;
        ctx.fillStyle = 'rgba(90,130,170,.45)';
        for (let i = 1; i < r.pts.length; i += 3) {
          const p0 = r.pts[i - 1], p1 = r.pts[i];
          if (p0.y < r.snowLine && p1.y < r.snowLine) {
            ctx.beginPath();
            ctx.moveTo(p0.x * W - off, p0.y * H);
            ctx.lineTo(p1.x * W - off, p1.y * H);
            ctx.lineTo(p1.x * W - off + 7, p1.y * H + 14);
            ctx.closePath(); ctx.fill();
          }
        }
        ctx.restore();
      }

      // crest light
      ctx.beginPath();
      for (let i = 0; i < r.pts.length; i++) {
        const p = r.pts[i];
        if (i === 0) ctx.moveTo(p.x * W - off, p.y * H); else ctx.lineTo(p.x * W - off, p.y * H);
      }
      ctx.strokeStyle = `rgba(${snowy ? '205,235,255' : '130,190,225'},${.10 + l * .045})`;
      ctx.lineWidth = l === 3 ? 1.4 : 1;
      ctx.stroke();

      // rock gullies / snow texture
      ctx.save();
      path(); ctx.clip();
      ctx.globalAlpha = .10;
      for (let i = 0; i < 16; i++) {
        const p = r.pts[(i * 11 + l * 3) % r.pts.length];
        const x = p.x * W - off, y = p.y * H;
        ctx.strokeStyle = snowy ? 'rgba(210,232,250,.55)' : 'rgba(160,195,225,.40)';
        ctx.lineWidth = .8;
        ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.quadraticCurveTo(x + 5, y + 12, x + 2 + (i % 4) * 3, y + 20 + (i % 3) * 8); ctx.stroke();
      }
      ctx.restore();

      // trees on near layer
      if (l >= 2) {
        ctx.globalAlpha = .55;
        for (let i = 0; i < 18; i++) {
          const p = r.pts[Math.floor((i * 13 + 9) % r.pts.length)];
          const x = p.x * W - off, y = p.y * H + 2;
          const hh = 7 + (i % 4) * 4, ww = 3 + (i % 3) * 2;
          ctx.fillStyle = 'rgba(4,8,14,.75)';
          ctx.beginPath(); ctx.moveTo(x, y - hh); ctx.lineTo(x + ww, y); ctx.lineTo(x - ww, y); ctx.closePath(); ctx.fill();
          ctx.fillRect(x - .7, y, 1.4, hh * .3);
        }
      }
      ctx.restore();

      // valley haze after each layer
      const vg = ctx.createLinearGradient(0, r.base * H - 8, 0, Math.min(H * .62, r.base * H + H * .10));
      vg.addColorStop(0, `rgba(${hazeCol},0)`);
      vg.addColorStop(.45, `rgba(${hazeCol},${.10 - l * .015})`);
      vg.addColorStop(1, `rgba(${hazeCol},0)`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, r.base * H - 8, W, H * .11);
    }

    // horizon line glow
    const hg = ctx.createLinearGradient(0, H * .525, 0, H * .56);
    hg.addColorStop(0, 'rgba(160,190,215,0)');
    hg.addColorStop(.5, `rgba(170,195,215,${S && S.weather === 'fog' ? .22 : .08})`);
    hg.addColorStop(1, 'rgba(8,10,18,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, H * .525, W, H * .04);
  }

  function roadGeom() {
    const horizon = H * .545;
    return { horizon, cx: W * .5, topW: Math.max(10, W * .022), botW: W * .94 };
  }

  function drawFarCity() {
    if (!S) return;
    const region = regionOf(altAt(S.km));
    if (region !== 'plain' && region !== 'hill') return;
    const { horizon } = roadGeom();
    const clusters = [{ fx: .685, n: 7, sp: .0105 }];
    ctx.save();
    for (const cl of clusters) {
      const gx = W * cl.fx, gy = horizon - 6;
      const halo = ctx.createRadialGradient(gx, gy, 0, gx, gy, W * .13);
      halo.addColorStop(0, 'rgba(255,170,210,.07)');
      halo.addColorStop(.42, 'rgba(102,240,255,.05)');
      halo.addColorStop(1, 'rgba(102,240,255,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(gx, gy, W * .13, 0, TAU); ctx.fill();
      for (let i = 0; i < cl.n; i++) {
        const x = W * (cl.fx + (i - (cl.n - 1) / 2) * cl.sp);
        const hh = 5 + ((i * 17 + cl.n * 5) % 15);
        const ww = 4 + ((i * 11 + 3) % 5);
        const y = horizon + 1;
        const bg = ctx.createLinearGradient(0, y - hh, 0, y);
        bg.addColorStop(0, 'rgba(36,54,82,.62)');
        bg.addColorStop(.7, 'rgba(20,32,55,.48)');
        bg.addColorStop(1, 'rgba(16,26,46,.30)');
        ctx.fillStyle = bg;
        ctx.fillRect(x - ww / 2, y - hh, ww, hh);
        if (i % 3 === 0) { ctx.fillStyle = 'rgba(26,40,66,.7)'; ctx.fillRect(x - ww * .22, y - hh - 3, ww * .44, 3); }
        // antenna and aviation light
        if (i % 4 === 1) {
          ctx.strokeStyle = 'rgba(150,180,205,.26)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x, y - hh); ctx.lineTo(x, y - hh - 3); ctx.stroke();
          ctx.fillStyle = 'rgba(255,90,120,.42)'; ctx.beginPath(); ctx.arc(x, y - hh - 3, 1, 0, TAU); ctx.fill();
        }
        // scattered neon windows
        for (let k = 0; k < 3; k++) {
          const wx = x - ww * .28 + ((k * 7 + i * 5) % 5) * ww * .13;
          const wy = y - 4 - ((k * 5 + i * 3) % Math.max(3, hh - 4));
          ctx.fillStyle = (i + k) % 3 ? 'rgba(255,220,155,.38)' : 'rgba(102,240,255,.42)';
          ctx.fillRect(wx, wy, 1.3, 1.4);
        }
      }
    }
    // a thin lit road entering the town
    ctx.strokeStyle = 'rgba(255,196,107,.10)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W * .64, horizon);
    ctx.quadraticCurveTo(W * .69, horizon - 2, W * .73, horizon - 1);
    ctx.stroke();
    ctx.restore();
  }

  function drawGround() {
    const { horizon, cx } = roadGeom();
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    const g = ctx.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, '#17263a');
    g.addColorStop(.32, '#0e1827');
    g.addColorStop(.7, '#080e18');
    g.addColorStop(1, '#03050b');
    ctx.fillStyle = g;
    ctx.fillRect(0, horizon, W, H - horizon);

    // late-afternoon sunlight on the plain
    const sp = sunPos(visHour);
    if (sp.day) {
      const warm = ctx.createRadialGradient(sp.x, horizon + 10, 0, sp.x, horizon + 10, W * .62);
      warm.addColorStop(0, 'rgba(255,190,125,.16)');
      warm.addColorStop(.42, 'rgba(255,170,110,.07)');
      warm.addColorStop(1, 'rgba(255,160,100,0)');
      ctx.fillStyle = warm;
      ctx.fillRect(0, horizon, W, H - horizon);
    }

    // terrain contour bands
    const snowyEarly = region === 'snow' || region === 'plateau' || (S && (S.weather === 'snow' || S.weather === 'blizzard'));
    ctx.save();
    for (let i = 0; i < (snowyEarly ? 0 : 11); i++) {
      const t = i / 11;
      const y = horizon + Math.pow(t, 2.1) * (H - horizon);
      const a = .025 + t * .028;
      ctx.strokeStyle = `rgba(120,165,195,${a})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y + Math.sin(i * 2.1) * 5);
      ctx.bezierCurveTo(W * .3, y - 3 + Math.sin(i + time * .1) * 4, W * .7, y + 6, W, y - 2);
      ctx.stroke();
    }
    ctx.restore();

    // soft farmland patches — no hard horizontal bands
    if (region === 'plain' || region === 'hill') {
      ctx.save();
      for (let i = 0; i < 12; i++) {
        const t = .08 + (i % 6) * .13;
        const y = horizon + Math.pow(t, 1.7) * (H - horizon);
        const x = W * ((i * .173 + .04) % .96);
        const rx = W * (.07 + (i % 3) * .055);
        const ry = 7 + t * 22;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
        const col = i % 2 ? '48,72,52' : '82,68,44';
        g.addColorStop(0, `rgba(${col},.040)`);
        g.addColorStop(.6, `rgba(${col},.022)`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (region === 'snow' || region === 'plateau') {
      ctx.save();
      for (let i = 0; i < 9; i++) {
        const t = i / 9;
        const y = horizon + Math.pow(t, 1.7) * (H - horizon);
        ctx.fillStyle = `rgba(210,230,245,${.035 + t * .05})`;
        ctx.beginPath(); ctx.ellipse(W * (.1 + (i * .31) % .8), y, W * .18, 5 + t * 10, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // snow cover
    const snowy = region === 'snow' || region === 'plateau' || (S && (S.weather === 'snow' || S.weather === 'blizzard'));
    if (snowy) {
      const sg = ctx.createLinearGradient(0, horizon, 0, H);
      sg.addColorStop(0, 'rgba(226,240,252,0)');
      sg.addColorStop(.09, 'rgba(226,240,252,.34)');
      sg.addColorStop(.45, 'rgba(220,236,250,.24)');
      sg.addColorStop(1, 'rgba(214,232,248,.29)');
      ctx.fillStyle = sg; ctx.fillRect(0, horizon, W, H - horizon);
      // wind-carved snow shadows
      ctx.save();
      for (let i = 0; i < 8; i++) {
        const tt = .12 + i * .095;
        const yy = horizon + Math.pow(tt, 1.7) * (H - horizon);
        ctx.strokeStyle = `rgba(120,150,182,${.05 + tt * .05})`;
        ctx.lineWidth = 1 + tt * 2;
        ctx.beginPath();
        ctx.moveTo(0, yy + Math.sin(i * 2.5) * 8);
        ctx.bezierCurveTo(W * .32, yy - 6, W * .68, yy + 9, W, yy - 3);
        ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 7; i++) {
        const t = .35 + (i / 7) * .60;
        const y = horizon + Math.pow(t, 1.8) * (H - horizon);
        const x = W * (.06 + ((i * .31) % .90));
        const rx = W * (.10 + t * .10), ry = 4 + t * 13;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
        g.addColorStop(0, `rgba(232,244,255,${.07 + t * .06})`);
        g.addColorStop(.6, `rgba(228,242,255,${.035 + t * .035})`);
        g.addColorStop(1, 'rgba(228,242,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
      }
    }

    // soft meadow colour patches
    if (region !== 'snow') {
      for (let i = 0; i < 7; i++) {
        const x = W * (.04 + (i * .16) % .92);
        const y = horizon + H * (.18 + (i % 3) * .12);
        const r = W * (.10 + (i % 4) * .03);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${60 + (i % 3) * 12},${80 + (i % 4) * 10},${62 + (i % 2) * 8},.055)`);
        g.addColorStop(1, 'rgba(40,60,50,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y, r, r * .28, 0, 0, TAU); ctx.fill();
      }
    }

    // low horizon haze — depth separation
    if (region !== 'snow') {
      const hz = ctx.createLinearGradient(0, horizon - 8, 0, horizon + 108);
      hz.addColorStop(0, 'rgba(200,220,240,0)');
      hz.addColorStop(.28, 'rgba(190,212,235,.085)');
      hz.addColorStop(.72, 'rgba(180,205,230,.028)');
      hz.addColorStop(1, 'rgba(180,205,230,0)');
      ctx.fillStyle = hz;
      ctx.fillRect(0, horizon - 8, W, 116);
    }

    // ground noise
    if (grainPattern) {
      ctx.save();
      ctx.globalAlpha = .07;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, horizon, W, H - horizon);
      ctx.restore();
    }

    // vanishing point glow
    const vg = ctx.createRadialGradient(cx, horizon, 0, cx, horizon, W * .30);
    vg.addColorStop(0, 'rgba(255,178,115,.18)');
    vg.addColorStop(.4, 'rgba(255,150,90,.05)');
    vg.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(cx - W * .3, horizon - H * .08, W * .6, H * .18);
  }

  function drawMidHills() {
    if (!S) return;
    const region = regionOf(altAt(S.km));
    if (region === 'plain' || region === 'hill') return;
    const snowy = region === 'snow' || region === 'plateau' || S.weather === 'snow' || S.weather === 'blizzard';
    const lift = region === 'plain' ? .030 : region === 'hill' ? .045 : .058;
    const topL = H * (.585 - lift), topR = H * (.578 - lift);
    const endL = W * .43, endR = W * .57;
    const base = H * .72;
    const drawSide = (side) => {
      const dir = side ? 1 : -1;
      const sx = side ? W : 0;
      const ex = side ? endR : endL;
      const top = side ? topR : topL;
      const g = ctx.createLinearGradient(0, top - H * .04, 0, base);
      g.addColorStop(0, snowy ? 'rgba(130,154,178,.96)' : 'rgba(28,42,62,.96)');
      g.addColorStop(.45, snowy ? 'rgba(72,92,114,.98)' : 'rgba(12,20,33,.98)');
      g.addColorStop(1, snowy ? '#18222e' : '#04070d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx, base);
      ctx.bezierCurveTo(sx + dir * W * .10, top - H * .015, sx + dir * W * .26, top + H * .012, sx + dir * W * .36, H * .625);
      ctx.bezierCurveTo(sx + dir * W * .40, H * .655, sx + dir * W * .40, H * .685, ex, base + H * .015);
      ctx.lineTo(sx, base + H * .02);
      ctx.closePath(); ctx.fill();
      // crest rim
      ctx.strokeStyle = region === 'snow' ? 'rgba(210,235,255,.22)' : 'rgba(255,196,140,.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, base);
      ctx.bezierCurveTo(sx + dir * W * .10, top - H * .015, sx + dir * W * .26, top + H * .012, sx + dir * W * .36, H * .625);
      ctx.stroke();
      // terraces
      for (let k = 1; k <= 4; k++) {
        const y = H * .64 + k * H * .018;
        ctx.strokeStyle = `rgba(120,160,180,${.12 - k * .02})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.quadraticCurveTo(sx + dir * W * .22, y - H * .012, ex, y + H * .004);
        ctx.stroke();
      }
      // pines on the crest
      for (let i = 0; i < 9; i++) {
        const t = .12 + (i / 9) * .74;
        const x = lerp(sx, ex, t);
        const y = lerp(base, H * .625, 1 - t) - H * .004 + Math.sin(i * 2.4) * 3;
        const hh = 8 + (i % 4) * 5, ww = 3 + (i % 3) * 1.6;
        ctx.fillStyle = `rgba(3,6,11,${.76 + (i % 3) * .05})`;
        ctx.beginPath(); ctx.moveTo(x, y - hh); ctx.lineTo(x + ww, y); ctx.lineTo(x - ww, y); ctx.closePath(); ctx.fill();
        ctx.fillRect(x - .6, y, 1.2, hh * .25);
      }
      // one small warm window
      const wx = lerp(sx, ex, .22 + (side ? .0 : .03));
      const wy = H * .665;
      const gl = ctx.createRadialGradient(wx, wy, 0, wx, wy, 18);
      gl.addColorStop(0, 'rgba(255,200,125,.32)');
      gl.addColorStop(1, 'rgba(255,180,90,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(wx, wy, 18, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,.7)'; ctx.fillRect(wx - 1, wy - 1, 2, 2);
    };
    drawSide(false); drawSide(true);
  }

  function drawMeadow() {
    if (!S) return;
    const region = regionOf(altAt(S.km));
    const { horizon, cx, topW, botW } = roadGeom();
    const seed = Math.abs(Math.round(S.start.lon * 5 + S.start.lat * 9)) + 41;
    const z = mulberry32(seed);
    ctx.save();
    // low shrubs and foreground grass, perspective-scaled
    for (let i = 0; i < 38; i++) {
      const t = .56 + ((i * .0187 + (S.km / 420)) % 1) * .44;
      const y = horizon + Math.pow(t, 2.12) * (H - horizon);
      const half = lerp(topW * .55, botW * .52, t);
      const side = i % 2 ? 1 : -1;
      const x = cx + side * (half + (10 + (i * 13) % 90) * t + 4);
      if (y > H - 8 || x < 0 || x > W) continue;
      if (t < .78) {
        const rx = lerp(1.5, 6, t) * (.8 + (i % 3) * .22), ry = rx * (.35 + (i % 2) * .12);
        ctx.fillStyle = `rgba(${24 + (i % 4) * 8},${44 + (i % 5) * 7},${40 + (i % 3) * 6},${.22 + t * .18})`;
        ctx.beginPath(); ctx.ellipse(x, y - ry * .4, rx, ry, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(120,160,130,${.08 + t * .10})`; ctx.lineWidth = .8;
        ctx.beginPath(); ctx.moveTo(x - rx * .8, y - ry * .5); ctx.quadraticCurveTo(x, y - ry * 1.5, x + rx * .7, y - ry * .3); ctx.stroke();
      } else {
        const hh = lerp(5, 24, (t - .78) / .22) * (.6 + (i % 3) * .2);
        const sway = Math.sin(time * .8 + i * 1.4) * (3 + t * 9);
        ctx.strokeStyle = region === 'snow' || region === 'plateau'
          ? `rgba(${150 + (i % 5) * 8},${175 + (i % 4) * 8},${165 + (i % 3) * 10},${.22 + t * .18})`
          : `rgba(${54 + (i % 6) * 8},${86 + (i % 5) * 9},${72 + (i % 4) * 8},${.26 + t * .18})`;
        ctx.lineWidth = 1 + t * 1.2;
        for (let k = 0; k < 2; k++) {
          ctx.beginPath(); ctx.moveTo(x + k * 2, y);
          ctx.quadraticCurveTo(x + k * 2 + sway * .4, y - hh * .6, x + k * 2 + sway + (k ? 4 : -3), y - hh);
          ctx.stroke();
        }
      }
    }
    // scattered stones
    for (let i = 0; i < 8; i++) {
      const t = .58 + ((i * .073 + .12) % 1) * .42;
      const y = horizon + Math.pow(t, 2.0) * (H - horizon);
      const side = i % 2 ? 1 : -1;
      const x = cx + side * (lerp(topW * .6, botW * .5, t) + 20 + (i * 17) % 60);
      const sz = lerp(2, 9, t);
      ctx.fillStyle = 'rgba(8,13,21,.82)';
      ctx.beginPath(); ctx.moveTo(x - sz, y); ctx.lineTo(x - sz * .3, y - sz * .55); ctx.lineTo(x + sz, y); ctx.closePath(); ctx.fill();
    }
    // wildflowers
    for (let i = 0; i < 12; i++) {
      const t = .62 + ((i * .049 + .3) % 1) * .38;
      const y = horizon + Math.pow(t, 2.0) * (H - horizon);
      const x = cx + (i % 2 ? 1 : -1) * (lerp(topW * .7, botW * .5, t) + 10 + (i * 21) % 36);
      const a = .18 + t * .22;
      ctx.fillStyle = `rgba(${i % 3 ? '255,196,107' : '102,240,255'},${a})`;
      ctx.beginPath(); ctx.arc(x, y - 2, 1 + t * 1.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawScenery() {
    const { horizon, cx, topW, botW } = roadGeom();
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    // distant village
    ctx.save();
    const clusters = region === 'plain' || region === 'hill'
      ? [{ fx: .36, n: 3, sp: .013 }, { fx: .56, n: 2, sp: .016 }, { fx: .67, n: 2, sp: .011 }, { fx: .22, n: 1, sp: 0 }]
      : [{ fx: .58, n: 2, sp: .014 }, { fx: .31, n: 1, sp: 0 }];
    for (const cl of clusters) {
      for (let j = 0; j < cl.n; j++) {
        const fx = cl.fx + (j - (cl.n - 1) / 2) * cl.sp;
        const x = W * fx, y = horizon - 1;
        const w = 9 + (j * 5 + cl.n * 3) % 10, h = 6 + (j * 3 + 2) % 7;
        ctx.fillStyle = 'rgba(4,7,13,.92)';
        ctx.fillRect(x - w / 2, y - h, w, h);
        ctx.beginPath(); ctx.moveTo(x - w / 2 - 2, y - h); ctx.lineTo(x, y - h - 5); ctx.lineTo(x + w / 2 + 2, y - h); ctx.closePath(); ctx.fill();
        if (j % 2 === 0) {
          const gl = ctx.createRadialGradient(x, y - h * .5, 0, x, y - h * .5, 7);
          gl.addColorStop(0, 'rgba(255,205,130,.34)');
          gl.addColorStop(1, 'rgba(255,205,130,0)');
          ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - h * .5, 7, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,220,155,.65)'; ctx.fillRect(x - .8, y - h * .62, 1.6, 1.7);
        }
        // chimney smoke
        if (j === 0 && cl.n > 1) {
          ctx.strokeStyle = 'rgba(190,205,220,.10)'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + w * .25, y - h - 2);
          ctx.quadraticCurveTo(x + w * .3 + Math.sin(time * .4) * 5, y - h - 16, x + w * .18 + Math.sin(time * .5) * 9, y - h - 28);
          ctx.stroke();
        }
      }
    }
    // chortens
    for (const [fx, sc] of [[.79, 1], [.83, .7], [.06, .8]]) {
      const x = W * fx, y = horizon + 1, h = 26 * sc;
      ctx.fillStyle = 'rgba(4,7,13,.92)';
      ctx.beginPath();
      ctx.moveTo(x - 9 * sc, y); ctx.lineTo(x - 7 * sc, y - h * .55); ctx.lineTo(x - 2.5 * sc, y - h * .68);
      ctx.lineTo(x - 2.5 * sc, y - h * .86); ctx.lineTo(x + 2.5 * sc, y - h * .86); ctx.lineTo(x + 2.5 * sc, y - h * .68);
      ctx.lineTo(x + 7 * sc, y - h * .55); ctx.lineTo(x + 9 * sc, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,196,107,.45)'; ctx.fillRect(x - 1.2 * sc, y - h * .5, 2.4 * sc, 4 * sc);
    }
    // power poles on plain
    if (region === 'plain' || region === 'hill') {
      ctx.strokeStyle = 'rgba(120,150,175,.20)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const x = W * (.16 + i * .19), y = horizon;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 25); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 8, y - 22); ctx.lineTo(x + 8, y - 22); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(W * .10, horizon - 22);
      for (let i = 0; i < 3; i++) ctx.quadraticCurveTo(W * (.16 + i * .19 + .095), horizon - 13, W * (.16 + (i + 1) * .19), horizon - 22);
      ctx.strokeStyle = 'rgba(120,150,175,.16)'; ctx.stroke();
    }
    // perspective utility poles with sagging wires — rural edge on the plain
    if (region === 'plain' || region === 'hill') {
      const pts = [];
      for (let i = 0; i < 4; i++) {
        const t = .15 + i * .17;
        const y = horizon + Math.pow(t, 2.15) * (H - horizon);
        const x = cx + lerp(topW * .78, botW * .55, t);
        const hgt = lerp(16, 150, t);
        pts.push({ x, y, hgt, t });
      }
      ctx.save();
      ctx.strokeStyle = 'rgba(72,94,116,.42)';
      ctx.fillStyle = 'rgba(72,94,116,.42)';
      for (const pt of pts) {
        ctx.lineWidth = Math.max(1, pt.t * 2.4);
        ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x, pt.y - pt.hgt); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pt.x - pt.hgt * .075, pt.y - pt.hgt * .86); ctx.lineTo(pt.x + pt.hgt * .075, pt.y - pt.hgt * .86); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(pt.x - pt.hgt * .045, pt.y - pt.hgt * .94); ctx.lineTo(pt.x + pt.hgt * .045, pt.y - pt.hgt * .94); ctx.stroke();
        ctx.fillStyle = 'rgba(255,196,107,.14)';
        ctx.beginPath(); ctx.arc(pt.x - pt.hgt * .075, pt.y - pt.hgt * .86, 1 + pt.t, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(72,94,116,.42)';
      }
      // wires
      ctx.strokeStyle = 'rgba(100,125,145,.18)';
      ctx.lineWidth = 1;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const ay = a.y - a.hgt * .82, by = b.y - b.hgt * .82;
        ctx.beginPath();
        ctx.moveTo(a.x, ay);
        ctx.quadraticCurveTo((a.x + b.x) / 2, Math.max(ay, by) + (b.y - a.y) * .12, b.x, by);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawRoad() {
    const { horizon, cx, topW, botW } = roadGeom();
    const weather = S ? S.weather : 'clear';
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    // road bed
    const rg = ctx.createLinearGradient(0, horizon, 0, H);
    rg.addColorStop(0, '#2b3a4e');
    rg.addColorStop(.22, '#1d2939');
    rg.addColorStop(.65, '#111a28');
    rg.addColorStop(1, '#0a0f19');
    ctx.beginPath();
    ctx.moveTo(cx - topW / 2, horizon); ctx.lineTo(cx + topW / 2, horizon);
    ctx.lineTo(cx + botW / 2, H); ctx.lineTo(cx - botW / 2, H); ctx.closePath();
    ctx.fillStyle = rg; ctx.fill();

    // soft center light
    const cg = ctx.createRadialGradient(cx, H * .82, 0, cx, H * .82, W * .30);
    cg.addColorStop(0, `rgba(255,190,120,${weather === 'rain' || weather === 'storm' ? .14 : .08})`);
    cg.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(cx - topW / 2, horizon); ctx.lineTo(cx + topW / 2, horizon);
    ctx.lineTo(cx + botW / 2, H); ctx.lineTo(cx - botW / 2, H); ctx.closePath(); ctx.fill();

    // asphalt grain clipped to the road
    if (grainPattern) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - topW / 2, horizon); ctx.lineTo(cx + topW / 2, horizon);
      ctx.lineTo(cx + botW / 2, H); ctx.lineTo(cx - botW / 2, H); ctx.closePath();
      ctx.clip();
      ctx.globalAlpha = .055;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, horizon, W, H - horizon);
      ctx.restore();
    }

    // ruts
    ctx.save();
    for (let k = 0; k < 4; k++) {
      const off = (k - 1.5) * .10;
      ctx.strokeStyle = `rgba(130,160,190,${.045 + k * .008})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const y = horizon + Math.pow(t, 2.15) * (H - horizon);
        const x = cx + off * lerp(topW, botW, t) + Math.sin(t * 18 + k) * 1.2;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // hairline cracks and patch repairs in the foreground asphalt
    ctx.save();
    for (let k = 0; k < 7; k++) {
      const t0 = .34 + k * .085;
      const y0 = horizon + Math.pow(t0, 2.15) * (H - horizon);
      const x0 = cx + Math.sin(k * 4.1) * lerp(topW * .20, botW * .26, t0);
      ctx.strokeStyle = `rgba(190,210,230,${.035 + k * .004})`;
      ctx.lineWidth = .7 + k * .12;
      ctx.beginPath(); ctx.moveTo(x0, y0);
      for (let j = 1; j <= 6; j++) {
        const tt = t0 + j * .045;
        if (tt > 1) break;
        const yy = horizon + Math.pow(tt, 2.15) * (H - horizon);
        const xx = x0 + Math.sin(k * 7 + j * 2.3) * (3 + j * 2.2) + j * (k % 2 ? 4 : -3);
        ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // cool sky sheen on the wet-looking foreground
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - topW / 2, horizon); ctx.lineTo(cx + topW / 2, horizon);
    ctx.lineTo(cx + botW / 2, H); ctx.lineTo(cx - botW / 2, H); ctx.closePath();
    ctx.clip();
    const sheen = ctx.createLinearGradient(0, H * .52, 0, H);
    sheen.addColorStop(0, 'rgba(150,195,230,0)');
    sheen.addColorStop(.72, 'rgba(150,195,230,.045)');
    sheen.addColorStop(1, 'rgba(180,215,245,.075)');
    ctx.fillStyle = sheen; ctx.fillRect(0, H * .52, W, H * .48);
    ctx.restore();

    // wet reflections
    if (weather === 'rain' || weather === 'storm') {
      ctx.save();
      for (let i = 0; i < 8; i++) {
        const t = .18 + i * .095;
        const y = horizon + Math.pow(t, 2.15) * (H - horizon);
        const x = cx + Math.sin(i * 3.7) * W * .12;
        const rx = 4 + t * 34, ry = 1 + t * 5;
        const wg = ctx.createLinearGradient(0, y - ry, 0, y + ry);
        wg.addColorStop(0, 'rgba(160,210,240,.18)');
        wg.addColorStop(1, 'rgba(160,210,240,0)');
        ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    // snow banks
    if (weather === 'snow' || weather === 'blizzard' || region === 'snow') {
      ctx.save();
      const sg = ctx.createLinearGradient(0, horizon, 0, H);
      sg.addColorStop(0, 'rgba(220,238,250,0)');
      sg.addColorStop(.35, 'rgba(224,240,252,.26)');
      sg.addColorStop(1, 'rgba(224,240,252,.46)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(cx - botW / 2, H); ctx.lineTo(cx - topW / 2, horizon);
      ctx.lineTo(cx - topW / 2 - 8, horizon); ctx.lineTo(cx - botW / 2 - 28, H); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + botW / 2, H); ctx.lineTo(cx + topW / 2, horizon);
      ctx.lineTo(cx + topW / 2 + 8, horizon); ctx.lineTo(cx + botW / 2 + 28, H); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // edges
    ctx.save();
    ctx.strokeStyle = `rgba(102,240,255,${weather === 'storm' ? .18 : .38})`;
    ctx.lineWidth = 1.2;
    ctx.shadowColor = 'rgba(102,240,255,.55)'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(cx - topW / 2, horizon); ctx.lineTo(cx - botW / 2, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + topW / 2, horizon); ctx.lineTo(cx + botW / 2, H); ctx.stroke();
    ctx.restore();

    // center dashes
    const phase = (S ? S.km / 26 : 0) % 1;
    for (let i = 0; i < 16; i++) {
      const t = (phase + i / 16) % 1;
      const y = horizon + Math.pow(t, 2.25) * (H - horizon);
      const y2 = horizon + Math.pow(Math.min(1, t + .018), 2.25) * (H - horizon);
      const w = lerp(1.5, 13, t);
      ctx.fillStyle = `rgba(255,196,107,${.10 + t * .48})`;
      ctx.fillRect(cx - w / 2, y, w, Math.max(2, y2 - y));
    }

    // gravel + surface texture
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const t = ((i * .0137 + (S ? S.km / 260 : 0)) % 1);
      const y = horizon + Math.pow(t, 2.2) * (H - horizon);
      const half = lerp(topW * .36, botW * .42, t);
      const x = cx + (((i * 47) % 100) / 100 - .5) * 2 * half;
      const r = lerp(.5, 3.2, t) * (0.6 + (i % 4) * .18);
      ctx.fillStyle = `rgba(150,170,190,${.05 + t * .10})`;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * .42, 0, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < 7; i++) {
      const t = .18 + i * .105;
      const y = horizon + Math.pow(t, 2.2) * (H - horizon);
      const x = cx + Math.sin(i * 2.4) * botW * .18;
      const rx = 8 + t * 42;
      const g = ctx.createLinearGradient(0, y - 3, 0, y + 5);
      g.addColorStop(0, 'rgba(200,220,240,.10)');
      g.addColorStop(1, 'rgba(200,220,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(x, y, rx, 2 + t * 4, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // posts
    const postPhase = (S ? S.km / 10 : 0) % 1;
    for (let i = 0; i < 5; i++) {
      const t = (postPhase + i / 5) % 1;
      if (t < .035) continue;
      const y = horizon + Math.pow(t, 2.15) * (H - horizon);
      const xoff = lerp(topW * .72, botW * .46, t);
      const hgt = lerp(4, 40, t);
      for (const x of [cx - xoff, cx + xoff]) {
        ctx.fillStyle = 'rgba(150,175,198,.36)';
        ctx.fillRect(x, y - hgt, Math.max(1, hgt * .055), hgt);
        const gl = ctx.createRadialGradient(x, y - hgt, 0, x, y - hgt, hgt * .45);
        gl.addColorStop(0, 'rgba(102,240,255,.45)');
        gl.addColorStop(1, 'rgba(102,240,255,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - hgt, hgt * .30, 0, TAU); ctx.fill();
      }
    }

    // roadside grass + rocks
    ctx.save();
    for (let i = 0; i < 34; i++) {
      const t = ((i * .137 + (S ? S.km / 90 : 0)) % 1);
      const side = i % 2 ? 1 : -1;
      const y = horizon + Math.pow(t, 2.1) * (H - horizon);
      const x = cx + side * lerp(topW * .9, botW * .54, t) * (0.9 + .12 * Math.sin(i * 2.3));
      const hh = lerp(2, 26, t) * (0.6 + (i % 3) * .25);
      const sway = Math.sin(time * .9 + i) * (1 + t * 5);
      ctx.strokeStyle = `rgba(${48 + t * 20},${64 + t * 24},${60 + t * 10},${.25 + t * .25})`;
      ctx.lineWidth = 1 + t * .7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway * .4, y - hh * .55, x + sway, y - hh); ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const t = ((i * .19 + (S ? S.km / 130 : 0)) % 1);
      const y = horizon + Math.pow(t, 2.2) * (H - horizon);
      const x = cx + (i % 2 ? 1 : -1) * lerp(topW * .8, botW * .58, t) * (0.85 + .2 * Math.sin(i));
      const sz = lerp(2, 24, t);
      ctx.fillStyle = 'rgba(7,10,17,.92)';
      ctx.beginPath(); ctx.moveTo(x - sz, y); ctx.lineTo(x - sz * .35, y - sz * .72); ctx.lineTo(x + sz * .55, y - sz * .55); ctx.lineTo(x + sz, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(110,170,205,${.07 + t * .12})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - sz * .35, y - sz * .72); ctx.lineTo(x + sz * .55, y - sz * .55); ctx.stroke();
    }
    ctx.restore();
  }

  function drawGodbeams() {
    if (!S) return;
    const p = sunPos(visHour);
    if (!p.day) return;
    const dim = ({ storm: .1, rain: .4, snow: .55, fog: .35, cloud: .7 }[S.weather] || 1);
    const a = .030 * dim;
    if (a < .008) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x2 = W * (-.15 + i * .30);
      const x3 = x2 + W * .16;
      const g = ctx.createLinearGradient(p.x, p.y, x2, H);
      g.addColorStop(0, `rgba(255,220,170,${a})`);
      g.addColorStop(.55, `rgba(255,200,150,${a * .35})`);
      g.addColorStop(1, 'rgba(255,190,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(x2, H);
      ctx.lineTo(x3, H);
      ctx.closePath(); ctx.fill();
    }
    // floating motes in the light
    for (let i = 0; i < 26; i++) {
      const x = W * (.18 + ((i * .047 + time * .006) % .64));
      const y = H * (.32 + ((i * .113 + time * .009) % .52));
      const tw = .35 + .65 * Math.sin(time * 1.2 + i * 2.2);
      ctx.fillStyle = `rgba(255,225,170,${.08 * tw * dim})`;
      ctx.beginPath(); ctx.arc(x, y, .8 + (i % 3) * .6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawForeground() {
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    ctx.save();
    // corner bokeh
    for (let side = 0; side < 2; side++) {
      const sx = side ? W : 0, dir = side ? -1 : 1;
      const g = ctx.createRadialGradient(sx + dir * 20, H * .88, 0, sx + dir * 20, H * .88, W * .22);
      g.addColorStop(0, 'rgba(2,4,8,.88)');
      g.addColorStop(.55, 'rgba(2,4,8,.35)');
      g.addColorStop(1, 'rgba(2,4,8,0)');
      ctx.fillStyle = g; ctx.fillRect(side ? W - W * .28 : 0, H * .58, W * .28, H * .42);
    }
    // foreground boulder silhouettes — cinematic frame
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const x = W * (side > 0 ? 1.02 : -.02) + side * (i * 12);
      const y = H * (.97 + (i % 2) * .03);
      const sz = 70 + i * 26;
      ctx.fillStyle = `rgba(1,3,7,${.90 + (i % 3) * .03})`;
      ctx.beginPath(); ctx.moveTo(x - sz * 1.3, y); ctx.lineTo(x - sz * .62, y - sz * .58); ctx.lineTo(x + sz * .18, y - sz * .47); ctx.lineTo(x + sz * 1.1, y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,196,140,.11)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x - sz * .62, y - sz * .58); ctx.lineTo(x + sz * .18, y - sz * .47); ctx.stroke();
      ctx.strokeStyle = 'rgba(102,240,255,.05)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + sz * .18, y - sz * .47); ctx.lineTo(x + sz * 1.1, y); ctx.stroke();
    }
    // grass blades near edges
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1;
      const x = W * (.5 + side * (.40 + ((i * .137) % .10)));
      const y = H * (.88 + ((i * .211) % .12));
      const hh = 18 + ((i * 7) % 5) * 13;
      const sway = Math.sin(time * .85 + i * 1.7) * (3 + hh * .08);
      ctx.strokeStyle = `rgba(${28 + (i % 4) * 4},${42 + (i % 5) * 4},${56 + (i % 3) * 5},${.28 + (i % 3) * .10})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway * .4, y - hh * .6, x + sway, y - hh); ctx.stroke();
    }
    // large backlit grass at the very front
    for (let side = 0; side < 2; side++) {
      const dir = side ? -1 : 1;
      const bx = side ? W + 10 : -10;
      for (let i = 0; i < 12; i++) {
        const x = bx + dir * (i * 9 + (i % 3) * 6);
        const y = H + 4;
        const hh = 55 + (i % 5) * 24;
        const sway = Math.sin(time * .7 + i * 1.9) * (4 + hh * .10);
        ctx.strokeStyle = `rgba(${34 + (i % 4) * 6},${48 + (i % 4) * 9},${58 + (i % 3) * 8},${.38 + (i % 3) * .10})`;
        ctx.lineWidth = 2 + (i % 3) * .8;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + sway * .4, y - hh * .55, x + sway, y - hh);
        ctx.stroke();
        if (i % 4 === 0) {
          ctx.fillStyle = 'rgba(255,205,140,.28)';
          ctx.beginPath(); ctx.arc(x + sway, y - hh, 2.2, 0, TAU); ctx.fill();
        }
      }
    }
    // backlit wildflowers in the bottom corners
    for (let side = 0; side < 2; side++) {
      const edge = side ? W * .93 : W * .07;
      for (let i = 0; i < 9; i++) {
        const x = edge + (side ? 1 : -1) * ((i * 13) % 92) + Math.sin(i * 2.4) * 8;
        const y = H * (.90 + ((i * 7) % 8) * .012);
        const hh = 22 + (i % 4) * 11;
        const sway = Math.sin(time * .8 + i * 1.3) * 2.2;
        ctx.strokeStyle = 'rgba(58,86,66,.42)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway * .4, y - hh * .55, x + sway, y - hh); ctx.stroke();
        const fx = x + sway, fy = y - hh;
        const warm = i % 3 !== 0;
        ctx.fillStyle = warm ? 'rgba(255,206,128,.52)' : 'rgba(150,225,235,.38)';
        for (let p = 0; p < 4; p++) {
          const a = p * Math.PI / 2 + i;
          ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 2.1, fy + Math.sin(a) * 2.1, 1.5, .9, a, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,240,200,.6)'; ctx.beginPath(); ctx.arc(fx, fy, 1, 0, TAU); ctx.fill();
      }
    }

    // fireflies near ground
    if (S && (S.weather === 'clear' || S.weather === 'cloud') && (visHour < 6 || visHour > 18.6)) {
      for (const f of fireflies) {
        const x = (f.x + Math.sin(time * .3 + f.p) * .01) * W;
        const y = (f.y + Math.cos(time * .25 + f.p) * .012) * H;
        const a = (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 1.2 + f.p))) * f.a;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 7 * f.s);
        g.addColorStop(0, `rgba(255,214,130,${a})`);
        g.addColorStop(1, 'rgba(255,180,90,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 7 * f.s, 0, TAU); ctx.fill();
      }
    }
    // foreground chorten silhouette, right
    const cx = W * .92, cy = H * .78, sc = clamp(H / 900, .7, 1.2);
    ctx.fillStyle = 'rgba(2,4,9,.86)';
    ctx.beginPath();
    ctx.moveTo(cx - 20 * sc, cy); ctx.lineTo(cx - 15 * sc, cy - 44 * sc); ctx.lineTo(cx - 5 * sc, cy - 56 * sc);
    ctx.lineTo(cx - 5 * sc, cy - 70 * sc); ctx.lineTo(cx + 5 * sc, cy - 70 * sc); ctx.lineTo(cx + 5 * sc, cy - 56 * sc);
    ctx.lineTo(cx + 15 * sc, cy - 44 * sc); ctx.lineTo(cx + 20 * sc, cy); ctx.closePath(); ctx.fill();
    const cg = ctx.createRadialGradient(cx, cy - 34 * sc, 0, cx, cy - 34 * sc, 26 * sc);
    cg.addColorStop(0, 'rgba(255,196,107,.22)'); cg.addColorStop(1, 'rgba(255,196,107,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy - 34 * sc, 26 * sc, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,205,135,.6)'; ctx.fillRect(cx - 2 * sc, cy - 36 * sc, 4 * sc, 7 * sc);

    // left lantern post
    const lx = W * .045, ly = H * .78;
    ctx.strokeStyle = 'rgba(160,180,195,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 88); ctx.lineTo(lx + 28, ly - 88); ctx.stroke();
    const lamp = ctx.createRadialGradient(lx + 28, ly - 76, 0, lx + 28, ly - 76, 46);
    lamp.addColorStop(0, 'rgba(255,220,150,.95)'); lamp.addColorStop(.25, 'rgba(255,190,110,.4)'); lamp.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(lx + 28, ly - 76, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,236,190,.9)'; ctx.beginPath(); ctx.arc(lx + 28, ly - 76, 3.5, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawFlags() {
    const cols = ['#2fa9b8', '#b04a8a', '#c98a45', '#7fa86a', '#d7e6f2'];
    const drawPole = (x, top, base, cap = true) => {
      const pg = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
      pg.addColorStop(0, 'rgba(2,4,8,.96)');
      pg.addColorStop(.5, 'rgba(26,36,50,.92)');
      pg.addColorStop(1, 'rgba(130,160,185,.35)');
      ctx.fillStyle = pg;
      ctx.fillRect(x - 1.8, top, 3.6, base - top);
      if (cap) {
        ctx.fillStyle = 'rgba(4,7,12,.95)';
        ctx.beginPath(); ctx.moveTo(x - 7, top); ctx.lineTo(x, top - 13); ctx.lineTo(x + 7, top); ctx.closePath(); ctx.fill();
      }
      const lg = ctx.createRadialGradient(x, top + 9, 0, x, top + 9, 18);
      lg.addColorStop(0, 'rgba(255,210,140,.42)'); lg.addColorStop(1, 'rgba(255,180,100,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x, top + 9, 18, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,236,190,.9)'; ctx.beginPath(); ctx.arc(x, top + 9, 2.2, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(4,7,13,.9)';
      ctx.beginPath(); ctx.ellipse(x, base, 14, 4, 0, 0, TAU); ctx.fill();
    };
    const drawFlag = (x, y, w, h, col, i, dir) => {
      const wave = Math.sin(time * 2.0 + i * .7) * .18;
      ctx.save();
      ctx.translate(x, y); ctx.rotate((dir || 1) * .04 + wave);
      const fg = ctx.createLinearGradient(0, 0, 0, h);
      fg.addColorStop(0, col);
      fg.addColorStop(1, 'rgba(238,247,255,.6)');
      ctx.fillStyle = fg; ctx.globalAlpha = .66;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w * .86, h); ctx.lineTo(w * .1, h * .92); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .20; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, 1);
      ctx.globalAlpha = .26; ctx.fillStyle = '#000'; ctx.fillRect(w * .86, 0, 1.4, h);
      ctx.restore();
    };
    ctx.save();
    // left pass: a short, low string of prayer flags
    const p1 = W * .022, p2 = W * .175, t1 = H * .500, t2 = H * .530, base = H * .80;
    drawPole(p1, t1, base); drawPole(p2, t2, base, false);
    ctx.strokeStyle = 'rgba(215,232,245,.18)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const x = lerp(p1, p2, t);
      const y = lerp(t1, t2, t) + Math.sin(t * Math.PI) * H * .020;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const t = .05 + (i / 10) * .90;
      const x = lerp(p1, p2, t);
      const y = lerp(t1, t2, t) + Math.sin(t * Math.PI) * H * .020;
      drawFlag(x, y, 13 + 4 * Math.sin(i * 2.3), 9 + 3 * Math.sin(i * 1.5), cols[i % cols.length], i, 1);
    }
    // right pass: one tall pole with vertical banner flags
    const p3 = W * .965, t3 = H * .455;
    drawPole(p3, t3, base);
    ctx.strokeStyle = 'rgba(210,230,245,.16)'; ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const y = t3 + 12 + i * 17;
      ctx.beginPath(); ctx.moveTo(p3 - 3, y); ctx.lineTo(p3 + 16, y); ctx.stroke();
      drawFlag(p3 + 4, y + 2, 12, 8, cols[i % cols.length], i + 10, -1);
    }
    // wind streamer
    ctx.strokeStyle = 'rgba(210,230,245,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p3, t3 + 3); ctx.quadraticCurveTo(p3 + 34 + Math.sin(time * 2) * 8, t3 + 16, p3 + 52, t3 + 8); ctx.stroke();
    // tiny distant flags along the horizon
    ctx.globalAlpha = .30;
    for (let i = 0; i < 10; i++) {
      const x = W * (.16 + i * .072);
      const y = H * .518 + Math.sin(i * 1.7) * 2;
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(x, y, 6, 4);
    }
    ctx.restore();
  }

  /* ---------- actors ---------- */
  function vehShadow(x, y, s, w) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, w);
    g.addColorStop(0, 'rgba(0,0,0,.55)');
    g.addColorStop(.65, 'rgba(0,0,0,.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, w, 7 * s, 0, 0, TAU); ctx.fill();
  }

  function drawPerson(x, y, s, ph, coat = '#090d17') {
    const sw = Math.sin(ph) * 11 * s;
    const bob = Math.abs(Math.sin(ph)) * 2.4 * s;
    const yy = y - bob;
    const night = visHour < 6.4 || visHour > 18.4;
    const warm = !night;

    // long shadow
    ctx.save();
    ctx.globalAlpha = .55;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath();
    ctx.moveTo(x - 15 * s, y + 2 * s);
    ctx.quadraticCurveTo(x - 45 * s, y - 12 * s, x - 70 * s, y - 5 * s);
    ctx.lineTo(x - 44 * s, y + 4 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // legs
    ctx.strokeStyle = coat; ctx.lineCap = 'round'; ctx.lineWidth = 7 * s;
    ctx.beginPath(); ctx.moveTo(x - 4 * s, yy - 38 * s); ctx.lineTo(x - 4 * s + sw * .62, y - 3 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 4 * s, yy - 38 * s); ctx.lineTo(x + 4 * s - sw * .62, y - 3 * s); ctx.stroke();
    // boots
    ctx.fillStyle = '#05070c';
    ctx.beginPath(); ctx.ellipse(x - 4 * s + sw * .62, y - 1.5 * s, 5.5 * s, 2.6 * s, -.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 4 * s - sw * .62, y - 1.5 * s, 5.5 * s, 2.6 * s, .1, 0, TAU); ctx.fill();

    // coat / robe
    const cg = ctx.createLinearGradient(x - 18 * s, yy - 80 * s, x + 18 * s, yy - 20 * s);
    cg.addColorStop(0, '#1b2736');
    cg.addColorStop(.45, coat);
    cg.addColorStop(1, '#03050a');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(x - 13 * s, yy - 82 * s);
    ctx.quadraticCurveTo(x - 19 * s, yy - 56 * s, x - 17 * s, yy - 32 * s);
    ctx.lineTo(x - 14 * s, yy - 28 * s);
    ctx.lineTo(x + 15 * s, yy - 30 * s);
    ctx.quadraticCurveTo(x + 18 * s, yy - 58 * s, x + 13 * s, yy - 82 * s);
    ctx.closePath(); ctx.fill();

    // cloak edge
    ctx.strokeStyle = 'rgba(120,190,215,.16)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(x + 13 * s, yy - 82 * s); ctx.quadraticCurveTo(x + 19 * s, yy - 55 * s, x + 15 * s, yy - 30 * s); ctx.stroke();

    // belt
    ctx.fillStyle = 'rgba(255,196,107,.35)';
    ctx.fillRect(x - 16 * s, yy - 46 * s, 32 * s, 2.2 * s);
    ctx.fillStyle = 'rgba(255,196,107,.7)';
    ctx.fillRect(x - 3 * s, yy - 47 * s, 6 * s, 4 * s);

    // scarf
    const scarf = ctx.createLinearGradient(x, yy - 80 * s, x - 30 * s, yy - 70 * s);
    scarf.addColorStop(0, 'rgba(255,99,214,.8)');
    scarf.addColorStop(1, 'rgba(255,99,214,.12)');
    ctx.fillStyle = scarf;
    ctx.beginPath();
    ctx.moveTo(x - 9 * s, yy - 80 * s);
    ctx.quadraticCurveTo(x - 30 * s - Math.sin(time * 1.6) * 8 * s, yy - 74 * s, x - 38 * s - Math.sin(time * 1.4) * 5 * s, yy - 56 * s);
    ctx.quadraticCurveTo(x - 26 * s, yy - 70 * s, x - 7 * s, yy - 76 * s);
    ctx.closePath(); ctx.fill();

    // backpack + bedroll
    ctx.fillStyle = '#111a28';
    ctx.beginPath(); ctx.roundRect(x - 27 * s, yy - 74 * s, 14 * s, 34 * s, 3 * s); ctx.fill();
    ctx.fillStyle = 'rgba(255,196,107,.22)';
    ctx.beginPath(); ctx.roundRect(x - 30 * s, yy - 84 * s, 12 * s, 8 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,.55)'; ctx.lineWidth = 1.1 * s;
    ctx.beginPath(); ctx.moveTo(x - 26 * s, yy - 69 * s); ctx.lineTo(x - 14 * s, yy - 65 * s); ctx.stroke();

    // arms
    ctx.strokeStyle = coat; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(x - 12 * s, yy - 74 * s); ctx.lineTo(x - 17 * s - sw * .2, yy - 50 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 12 * s, yy - 74 * s); ctx.lineTo(x + 18 * s + sw * .15, yy - 56 * s); ctx.stroke();

    // head / hood
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(x, yy - 88 * s, 10.5 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(3,5,10,.9)';
    ctx.beginPath(); ctx.arc(x - 1 * s, yy - 87 * s, 5.4 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(102,240,255,.55)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.arc(x, yy - 88 * s, 10.5 * s, -1.1, .55); ctx.stroke();

    // staff + orb
    const handX = x + 18 * s, handY = yy - 56 * s;
    const topX = x + 24 * s, topY = yy - 118 * s;
    ctx.strokeStyle = 'rgba(190,210,225,.72)'; ctx.lineWidth = 1.9 * s;
    ctx.beginPath(); ctx.moveTo(handX, handY); ctx.lineTo(topX, topY); ctx.stroke();
    const orb = ctx.createRadialGradient(topX, topY, 0, topX, topY, 16 * s);
    orb.addColorStop(0, 'rgba(255,248,218,.98)');
    orb.addColorStop(.28, 'rgba(255,196,120,.72)');
    orb.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(topX, topY, 16 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,215,.98)'; ctx.beginPath(); ctx.arc(topX, topY, 3.2 * s, 0, TAU); ctx.fill();

    // headlamp cone at night
    if (night) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lampX = x + 2 * s, lampY = yy - 87 * s;
      const cone = ctx.createLinearGradient(lampX, lampY, lampX - 90 * s, lampY + 44 * s);
      cone.addColorStop(0, 'rgba(255,238,190,.30)');
      cone.addColorStop(1, 'rgba(255,238,190,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lampX, lampY);
      ctx.lineTo(lampX - 100 * s, lampY + 8 * s);
      ctx.lineTo(lampX - 80 * s, lampY + 60 * s);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // rim light
    ctx.strokeStyle = warm ? 'rgba(255,196,107,.75)' : 'rgba(102,240,255,.75)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.moveTo(x + 13 * s, yy - 82 * s); ctx.quadraticCurveTo(x + 19 * s, yy - 52 * s, x + 15 * s, yy - 30 * s); ctx.stroke();
    ctx.strokeStyle = warm ? 'rgba(255,196,107,.35)' : 'rgba(102,240,255,.35)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, yy - 88 * s, 10.5 * s, -.95, .25); ctx.stroke();

    // cold breath
    if (S && (S.weather === 'cold' || S.weather === 'snow' || S.weather === 'blizzard')) {
      ctx.fillStyle = `rgba(220,238,250,${.10 + .06 * Math.sin(time * 2)})`;
      for (let k = 1; k <= 3; k++) {
        ctx.beginPath(); ctx.arc(x - 12 * s - k * 5 * s, yy - 82 * s - k * 3 * s, (2.5 + k) * s, 0, TAU); ctx.fill();
      }
    }
  }

  function drawBike(x, y, s, ph) {
    vehShadow(x, y, s, 60 * s);
    const rot = ph * 2.4;
    for (const wx of [-26 * s, 26 * s]) {
      const cy = y - 20 * s, r = 19 * s;
      ctx.strokeStyle = 'rgba(160,200,225,.55)'; ctx.lineWidth = 1.3 * s;
      ctx.beginPath(); ctx.arc(x + wx, cy, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,170,205,.30)'; ctx.lineWidth = 1;
      for (let k = 0; k < 8; k++) {
        const a = rot + k * TAU / 8;
        ctx.beginPath(); ctx.moveTo(x + wx, cy); ctx.lineTo(x + wx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      }
      const gl = ctx.createRadialGradient(x + wx, cy, 0, x + wx, cy, r * 1.4);
      gl.addColorStop(0, 'rgba(102,240,255,.12)'); gl.addColorStop(1, 'rgba(102,240,255,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x + wx, cy, r * 1.4, 0, TAU); ctx.fill();
    }
    // frame
    ctx.strokeStyle = '#0a101a'; ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(x - 26 * s, y - 20 * s); ctx.lineTo(x - 2 * s, y - 46 * s); ctx.lineTo(x + 18 * s, y - 46 * s); ctx.lineTo(x + 26 * s, y - 20 * s);
    ctx.moveTo(x - 2 * s, y - 46 * s); ctx.lineTo(x + 8 * s, y - 20 * s); ctx.lineTo(x + 26 * s, y - 20 * s); ctx.stroke();
    // panniers
    ctx.fillStyle = '#101827';
    ctx.beginPath(); ctx.roundRect(x - 18 * s, y - 44 * s, 12 * s, 15 * s, 2 * s); ctx.fill();
    ctx.fillStyle = 'rgba(255,196,107,.32)'; ctx.fillRect(x - 17 * s, y - 38 * s, 10 * s, 2 * s);
    // rider
    ctx.fillStyle = '#070b12';
    ctx.beginPath(); ctx.arc(x - 8 * s, y - 74 * s, 7 * s, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 15 * s, y - 64 * s); ctx.lineTo(x + 3 * s, y - 64 * s); ctx.lineTo(x + 12 * s, y - 45 * s); ctx.lineTo(x - 13 * s, y - 48 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(102,240,255,.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 3 * s, y - 64 * s); ctx.lineTo(x + 12 * s, y - 45 * s); ctx.stroke();
    // headlight
    const hg = ctx.createRadialGradient(x + 26 * s, y - 34 * s, 0, x + 26 * s, y - 34 * s, 28 * s);
    hg.addColorStop(0, 'rgba(255,238,190,.55)'); hg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x + 26 * s, y - 34 * s, 28 * s, 0, TAU); ctx.fill();
  }

  function drawHorse(x, y, s, ph) {
    vehShadow(x, y, s, 62 * s);
    const sw = Math.sin(ph) * 5.5 * s;
    const far = 'rgba(4,7,12,.55)';
    // far pair of legs
    ctx.strokeStyle = far; ctx.lineCap = 'round'; ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.moveTo(x - 18 * s, y - 44 * s); ctx.quadraticCurveTo(x - 26 * s - sw * .3, y - 22 * s, x - 26 * s - sw * .7, y - 2 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 17 * s, y - 46 * s); ctx.quadraticCurveTo(x + 24 * s + sw * .3, y - 23 * s, x + 27 * s + sw * .7, y - 2 * s); ctx.stroke();

    // body: rump, back, chest
    const body = ctx.createLinearGradient(x - 30 * s, y - 72 * s, x + 28 * s, y - 38 * s);
    body.addColorStop(0, '#1c2738');
    body.addColorStop(.5, '#0b111c');
    body.addColorStop(1, '#03060c');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(x - 31 * s, y - 58 * s);
    ctx.bezierCurveTo(x - 29 * s, y - 42 * s, x - 12 * s, y - 38 * s, x + 8 * s, y - 40 * s);
    ctx.bezierCurveTo(x + 20 * s, y - 41 * s, x + 28 * s, y - 48 * s, x + 30 * s, y - 58 * s);
    ctx.bezierCurveTo(x + 31 * s, y - 68 * s, x + 18 * s, y - 71 * s, x + 4 * s, y - 70 * s);
    ctx.bezierCurveTo(x - 12 * s, y - 69 * s, x - 28 * s, y - 68 * s, x - 31 * s, y - 58 * s);
    ctx.closePath(); ctx.fill();
    // rim light along the back
    ctx.strokeStyle = 'rgba(150,190,220,.20)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(x - 24 * s, y - 67 * s); ctx.bezierCurveTo(x - 8 * s, y - 72 * s, x + 13 * s, y - 70 * s, x + 27 * s, y - 61 * s); ctx.stroke();

    // neck: long, sloping forward
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(x + 18 * s, y - 66 * s);
    ctx.bezierCurveTo(x + 24 * s, y - 78 * s, x + 30 * s, y - 91 * s, x + 39 * s, y - 95 * s);
    ctx.lineTo(x + 46 * s, y - 91 * s);
    ctx.bezierCurveTo(x + 40 * s, y - 80 * s, x + 35 * s, y - 68 * s, x + 30 * s, y - 58 * s);
    ctx.closePath(); ctx.fill();

    // head + muzzle
    ctx.fillStyle = '#070b13';
    ctx.beginPath(); ctx.ellipse(x + 45 * s, y - 91 * s, 8.5 * s, 4.2 * s, -.42, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 53 * s, y - 87 * s, 5.2 * s, 2.7 * s, -.30, 0, TAU); ctx.fill();
    // ears
    ctx.fillStyle = '#111a28';
    ctx.beginPath(); ctx.moveTo(x + 42 * s, y - 95 * s); ctx.lineTo(x + 43 * s, y - 102 * s); ctx.lineTo(x + 46 * s, y - 96 * s); ctx.closePath(); ctx.fill();
    // eye + bridle
    ctx.fillStyle = 'rgba(255,214,140,.85)'; ctx.beginPath(); ctx.arc(x + 48 * s, y - 92 * s, 1.1 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,.32)'; ctx.lineWidth = 1.1 * s;
    ctx.beginPath(); ctx.moveTo(x + 50 * s, y - 91 * s); ctx.lineTo(x + 56 * s, y - 85 * s); ctx.stroke();

    // mane
    ctx.strokeStyle = 'rgba(135,170,200,.34)'; ctx.lineWidth = 1.8 * s;
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      const mx = x + (20 + 18 * t) * s, my = y - (68 + 23 * t) * s;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.quadraticCurveTo(mx - 5 * s, my - 4 * s, mx - 7 * s + Math.sin(time * 1.3 + i) * s, my + 1 * s); ctx.stroke();
    }

    // near legs with joints
    ctx.strokeStyle = '#05080f'; ctx.lineCap = 'round'; ctx.lineWidth = 3.4 * s;
    const leg = (hx, hy, kx, ky, fx, fy) => {
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(kx, ky, fx, fy); ctx.stroke();
      ctx.fillStyle = '#05080f'; ctx.beginPath(); ctx.arc(kx, ky, 1.4 * s, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(fx, fy, 3.2 * s, 1.5 * s, 0, 0, TAU); ctx.fill();
    };
    leg(x - 21 * s, y - 46 * s, x - 25 * s - sw * .35, y - 22 * s, x - 27 * s - sw, y - 2 * s);
    leg(x + 20 * s, y - 47 * s, x + 24 * s + sw * .35, y - 24 * s, x + 26 * s + sw, y - 2 * s);

    // tail
    ctx.strokeStyle = 'rgba(120,150,180,.5)'; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.moveTo(x - 31 * s, y - 62 * s); ctx.quadraticCurveTo(x - 42 * s, y - 48 * s, x - 40 * s, y - 26 * s); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,120,150,.3)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(x - 31 * s, y - 62 * s); ctx.quadraticCurveTo(x - 37 * s, y - 45 * s, x - 35 * s, y - 30 * s); ctx.stroke();

    // saddle, blanket, rider
    ctx.fillStyle = 'rgba(255,99,214,.10)';
    ctx.beginPath(); ctx.roundRect(x - 14 * s, y - 73 * s, 26 * s, 10 * s, 3 * s); ctx.fill();
    ctx.fillStyle = '#080d16';
    ctx.beginPath(); ctx.roundRect(x - 9 * s, y - 75 * s, 17 * s, 5 * s, 2 * s); ctx.fill();
    // rider torso leaning forward
    ctx.fillStyle = '#070b12';
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, y - 76 * s); ctx.quadraticCurveTo(x - 5 * s, y - 94 * s, x + 3 * s, y - 98 * s);
    ctx.quadraticCurveTo(x + 10 * s, y - 92 * s, x + 7 * s, y - 76 * s); ctx.closePath(); ctx.fill();
    // rider legs
    ctx.strokeStyle = '#05080f'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(x - 2 * s, y - 77 * s); ctx.lineTo(x + 4 * s, y - 76 * s); ctx.lineTo(x + 7 * s, y - 64 * s); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 7 * s, y - 63 * s, 2.4 * s, 1.2 * s, .2, 0, TAU); ctx.fill();
    // head + hat
    ctx.fillStyle = '#0a0f18'; ctx.beginPath(); ctx.arc(x + 1 * s, y - 103 * s, 5.4 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#04070c'; ctx.beginPath(); ctx.ellipse(x + 1 * s, y - 106 * s, 7.6 * s, 2.3 * s, -.06, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,206,140,.5)'; ctx.fillRect(x - 2 * s, y - 100 * s, 6 * s, 1.4 * s);
    // staff
    ctx.strokeStyle = 'rgba(190,210,225,.62)'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.moveTo(x + 12 * s, y - 72 * s); ctx.lineTo(x + 16 * s, y - 112 * s); ctx.stroke();
    ctx.fillStyle = 'rgba(255,230,180,.85)'; ctx.beginPath(); ctx.arc(x + 16 * s, y - 113 * s, 2.3 * s, 0, TAU); ctx.fill();
    // saddle bag
    ctx.fillStyle = '#111a28';
    ctx.beginPath(); ctx.roundRect(x - 16 * s, y - 68 * s, 8 * s, 13 * s, 2 * s); ctx.fill();
    ctx.fillStyle = 'rgba(255,196,107,.35)'; ctx.fillRect(x - 16 * s, y - 62 * s, 8 * s, 1.4 * s);
  }

  function drawOx(x, y, s, ph) {
    vehShadow(x, y, s, 78 * s);
    const sw = Math.sin(ph * .6) * 4 * s;
    ctx.fillStyle = '#080d15';
    ctx.beginPath(); ctx.ellipse(x - 4 * s, y - 54 * s, 37 * s, 20 * s, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 34 * s, y - 64 * s, 14 * s, 10 * s, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(150,190,220,.20)'; ctx.lineWidth = 1.3 * s;
    ctx.beginPath(); ctx.moveTo(x - 34 * s, y - 68 * s); ctx.bezierCurveTo(x - 12 * s, y - 76 * s, x + 20 * s, y - 75 * s, x + 38 * s, y - 57 * s); ctx.stroke();
    // horns
    ctx.strokeStyle = 'rgba(215,230,240,.65)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x + 30 * s, y - 73 * s); ctx.quadraticCurveTo(x + 22 * s, y - 88 * s, x + 34 * s, y - 92 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 40 * s, y - 73 * s); ctx.quadraticCurveTo(x + 52 * s, y - 88 * s, x + 44 * s, y - 92 * s); ctx.stroke();
    // legs
    ctx.strokeStyle = '#05080f'; ctx.lineWidth = 4 * s;
    for (let i = 0; i < 4; i++) {
      const lx = x - 24 * s + (i % 2) * 46 * s;
      const off = (i < 2 ? sw : -sw);
      ctx.beginPath(); ctx.moveTo(lx, y - 44 * s); ctx.lineTo(lx + off, y - 2 * s); ctx.stroke();
    }
    // cart
    const cg = ctx.createLinearGradient(x - 82 * s, y - 80 * s, x - 30 * s, y - 40 * s);
    cg.addColorStop(0, '#1b2433'); cg.addColorStop(1, '#080c14');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.roundRect(x - 84 * s, y - 74 * s, 48 * s, 34 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,.30)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 84 * s, y - 74 * s, 48 * s, 34 * s);
    ctx.strokeStyle = 'rgba(255,196,107,.10)'; ctx.lineWidth = .9;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x + (-84 + i * 9.6) * s, y - 73 * s); ctx.lineTo(x + (-84 + i * 9.6) * s, y - 41 * s); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(180,210,235,.14)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x - 80 * s, y - 74 * s); ctx.quadraticCurveTo(x - 64 * s, y - 91 * s, x - 44 * s, y - 74 * s); ctx.stroke();
    // tarp
    ctx.fillStyle = 'rgba(255,196,107,.10)';
    ctx.beginPath(); ctx.moveTo(x - 80 * s, y - 74 * s); ctx.quadraticCurveTo(x - 64 * s, y - 92 * s, x - 44 * s, y - 74 * s); ctx.closePath(); ctx.fill();
    // wheels
    for (const wx of [-72 * s, -46 * s]) {
      ctx.strokeStyle = 'rgba(150,190,215,.55)'; ctx.lineWidth = 1.5 * s;
      ctx.beginPath(); ctx.arc(x + wx, y - 16 * s, 14 * s, 0, TAU); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = ph + k * TAU / 6;
        ctx.beginPath(); ctx.moveTo(x + wx, y - 16 * s); ctx.lineTo(x + wx + Math.cos(a) * 13 * s, y - 16 * s + Math.sin(a) * 13 * s); ctx.stroke();
      }
    }
    // driver
    ctx.fillStyle = '#060a11';
    ctx.beginPath(); ctx.arc(x - 60 * s, y - 86 * s, 6.5 * s, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 67 * s, y - 78 * s); ctx.lineTo(x - 53 * s, y - 78 * s); ctx.lineTo(x - 50 * s, y - 58 * s); ctx.lineTo(x - 69 * s, y - 58 * s); ctx.closePath(); ctx.fill();
    // lantern
    const lg = ctx.createRadialGradient(x - 44 * s, y - 66 * s, 0, x - 44 * s, y - 66 * s, 15 * s);
    lg.addColorStop(0, 'rgba(255,220,150,.9)'); lg.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x - 44 * s, y - 66 * s, 15 * s, 0, TAU); ctx.fill();
  }

  function drawTrike(x, y, s, ph) {
    vehShadow(x, y, s, 62 * s);
    for (const wx of [-32 * s, 34 * s]) {
      ctx.strokeStyle = 'rgba(150,190,215,.5)'; ctx.lineWidth = 1.4 * s;
      ctx.beginPath(); ctx.arc(x + wx, y - 18 * s, 14 * s, 0, TAU); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = ph + k * TAU / 6;
        ctx.beginPath(); ctx.moveTo(x + wx, y - 18 * s); ctx.lineTo(x + wx + Math.cos(a) * 13 * s, y - 18 * s + Math.sin(a) * 13 * s); ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(150,190,215,.5)'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.arc(x + 2 * s, y - 12 * s, 8 * s, 0, TAU); ctx.stroke();
    // canopy
    const cg = ctx.createLinearGradient(x - 34 * s, y - 76 * s, x + 34 * s, y - 40 * s);
    cg.addColorStop(0, '#1b2635'); cg.addColorStop(1, '#070b12');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.roundRect(x - 32 * s, y - 74 * s, 64 * s, 36 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(255,99,214,.32)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 32 * s, y - 74 * s, 64 * s, 36 * s);
    ctx.fillStyle = 'rgba(102,240,255,.10)';
    ctx.beginPath(); ctx.moveTo(x - 30 * s, y - 74 * s); ctx.lineTo(x + 30 * s, y - 74 * s); ctx.lineTo(x + 22 * s, y - 84 * s); ctx.lineTo(x - 22 * s, y - 84 * s); ctx.closePath(); ctx.fill();
    // cargo
    ctx.fillStyle = 'rgba(255,196,107,.16)';
    ctx.beginPath(); ctx.roundRect(x - 28 * s, y - 66 * s, 18 * s, 12 * s, 2 * s); ctx.fill();
    // rider
    ctx.fillStyle = '#060a11';
    ctx.beginPath(); ctx.arc(x - 6 * s, y - 88 * s, 7 * s, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 13 * s, y - 80 * s); ctx.lineTo(x + 4 * s, y - 80 * s); ctx.lineTo(x + 8 * s, y - 62 * s); ctx.lineTo(x - 11 * s, y - 62 * s); ctx.closePath(); ctx.fill();
    // headlight
    const hg = ctx.createRadialGradient(x + 34 * s, y - 36 * s, 0, x + 34 * s, y - 36 * s, 24 * s);
    hg.addColorStop(0, 'rgba(255,238,190,.55)'); hg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x + 34 * s, y - 36 * s, 24 * s, 0, TAU); ctx.fill();
  }

  function drawTractor(x, y, s, ph) {
    vehShadow(x, y, s, 68 * s);
    // big rear wheel
    ctx.strokeStyle = '#05080e'; ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.arc(x - 26 * s, y - 24 * s, 24 * s, 0, TAU); ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = ph + k * TAU / 8;
      ctx.strokeStyle = 'rgba(150,190,215,.32)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 26 * s, y - 24 * s); ctx.lineTo(x - 26 * s + Math.cos(a) * 22 * s, y - 24 * s + Math.sin(a) * 22 * s); ctx.stroke();
    }
    // small front wheel
    ctx.strokeStyle = '#05080e'; ctx.lineWidth = 3.2 * s;
    ctx.beginPath(); ctx.arc(x + 34 * s, y - 14 * s, 12 * s, 0, TAU); ctx.stroke();
    // body
    const bg = ctx.createLinearGradient(x - 32 * s, y - 70 * s, x + 34 * s, y - 30 * s);
    bg.addColorStop(0, '#1d2838'); bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(x - 32 * s, y - 68 * s, 62 * s, 34 * s, 3 * s); ctx.fill();
    // cab
    ctx.fillStyle = '#0a111c';
    ctx.beginPath(); ctx.roundRect(x - 4 * s, y - 96 * s, 28 * s, 32 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,.28)'; ctx.lineWidth = 1;
    ctx.strokeRect(x - 4 * s, y - 96 * s, 28 * s, 32 * s);
    // driver
    ctx.fillStyle = '#05080e';
    ctx.beginPath(); ctx.arc(x + 10 * s, y - 84 * s, 6 * s, 0, TAU); ctx.fill();
    // exhaust + smoke
    ctx.strokeStyle = 'rgba(180,200,215,.30)'; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(x + 24 * s, y - 92 * s); ctx.lineTo(x + 24 * s, y - 112 * s); ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const t = (time * .8 + k * .25) % 1;
      ctx.fillStyle = `rgba(190,205,215,${(1 - t) * .12})`;
      ctx.beginPath(); ctx.arc(x + 24 * s + Math.sin(t * 5 + k) * 4 * s, y - 112 * s - t * 26 * s, (3 + t * 6) * s, 0, TAU); ctx.fill();
    }
    // headlight + road beam
    const hx = x + 33 * s, hy = y - 56 * s;
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 13 * s);
    hg.addColorStop(0, 'rgba(255,244,205,.62)'); hg.addColorStop(1, 'rgba(255,210,140,0)');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(hx, hy, 13 * s, 0, TAU); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(hx, hy, hx + 90 * s, hy + 26 * s);
    beam.addColorStop(0, 'rgba(255,238,190,.10)'); beam.addColorStop(1, 'rgba(255,238,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(hx, hy - 2); ctx.lineTo(hx + 96 * s, hy + 14 * s); ctx.lineTo(hx + 82 * s, hy + 34 * s); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawPilgrim() {
    if (!S) return;
    const s = clamp(Math.min(H / 590, W / 700), 1.0, 1.78);
    const x = W * 0.5, y = Math.min(H * 0.79, H - 180);
    const mode = S.mode;
    const ph = walkPhase;
    ctx.save();
    const pool = ctx.createRadialGradient(x, y - 30 * s, 0, x, y - 30 * s, 165 * s);
    pool.addColorStop(0, 'rgba(255,176,110,.12)');
    pool.addColorStop(.55, 'rgba(255,150,90,.045)');
    pool.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.ellipse(x, y - 30 * s, 150 * s, 94 * s, 0, 0, TAU); ctx.fill();
    if (mode === 'walk') drawPerson(x, y, s, ph);
    else if (mode === 'bike') drawBike(x, y, s, ph);
    else if (mode === 'horse') drawHorse(x, y, s, ph);
    else if (mode === 'ox') drawOx(x, y, s, ph);
    else if (mode === 'trike') drawTrike(x, y, s, ph);
    else if (mode === 'tractor') drawTractor(x, y, s, ph);
    ctx.restore();
  }

  function drawNpc() {
    if (!S || !S.npc) return;
    const npc = S.npc;
    const s = clamp(H / 780, .68, 1.25);
    const x = W * .745, y = H * .805;
    const bob = Math.sin(time * 1.25) * 2 * s;
    const aura = ctx.createRadialGradient(x, y - 40 * s, 0, x, y - 40 * s, 58 * s);
    aura.addColorStop(0, 'rgba(255,196,107,.20)');
    aura.addColorStop(1, 'rgba(255,196,107,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(x, y - 40 * s, 58 * s, 0, TAU); ctx.fill();
    // robe
    const rg = ctx.createLinearGradient(x - 14 * s, y - 74 * s, x + 14 * s, y);
    rg.addColorStop(0, '#2b2530'); rg.addColorStop(1, '#07070d');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y - 74 * s + bob); ctx.lineTo(x + 11 * s, y - 74 * s + bob);
    ctx.quadraticCurveTo(x + 18 * s, y - 36 * s, x + 15 * s, y + bob);
    ctx.lineTo(x - 17 * s, y + bob);
    ctx.quadraticCurveTo(x - 18 * s, y - 38 * s, x - 12 * s, y - 74 * s + bob);
    ctx.closePath(); ctx.fill();
    // head
    ctx.fillStyle = '#07070d'; ctx.beginPath(); ctx.arc(x, y - 82 * s + bob, 9 * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,107,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y - 82 * s + bob, 9 * s, -1, .5); ctx.stroke();
    // lantern
    const lx = x + 16 * s, ly = y - 48 * s + bob;
    const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 16 * s);
    lg.addColorStop(0, 'rgba(255,232,175,.95)'); lg.addColorStop(.3, 'rgba(255,190,100,.4)'); lg.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 16 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,242,205,.95)'; ctx.beginPath(); ctx.arc(lx, ly, 2.6 * s, 0, TAU); ctx.fill();
    // seal / label
    ctx.font = `${Math.max(9, 11 * s)}px "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,220,160,.9)';
    ctx.fillText('布施', x, y - 110 * s + bob);
  }

  /* ---------- weather ---------- */
  function drawRain(dt) {
    const storm = S.weather === 'storm';
    const n = storm ? 230 : 150;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const d = rain[i];
      d.y += d.s * dt * (storm ? 2.3 : 1.4);
      d.x -= dt * (storm ? .055 : .025);
      if (d.y > 1.05) { d.y = -.05; d.x = Math.random(); }
      if (d.x < -.05) d.x = 1.05;
      const x = d.x * W, y = d.y * H;
      const len = d.l * (storm ? 1.7 : 1.1);
      ctx.strokeStyle = `rgba(160,215,255,${(storm ? .40 : .26) * d.z})`;
      ctx.lineWidth = .7 + d.z * .8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * .18, y - len); ctx.stroke();
    }
    // splashes near ground
    ctx.strokeStyle = 'rgba(170,220,255,.22)'; ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const x = (i * .173 + time * .07) % 1 * W;
      const y = H * (.74 + (i % 5) * .045);
      const r = 2 + (i % 3) * 2;
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * .45, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawSnow(dt) {
    const blizzard = S.weather === 'blizzard';
    const n = blizzard ? 220 : 160;
    ctx.save();
    for (let i = 0; i < n; i++) {
      const d = snow[i];
      d.y += d.s * dt * (blizzard ? 2.6 : 1.2);
      d.x += Math.sin(time * .6 + d.p) * .0008 + (blizzard ? dt * .07 : 0);
      if (d.y > 1.05) { d.y = -.05; d.x = Math.random(); }
      if (d.x > 1.05) d.x = -.05;
      const r = d.r * (blizzard ? 1.4 : 1.12);
      ctx.fillStyle = `rgba(240,248,255,${.55 + d.z * .35})`;
      ctx.beginPath(); ctx.arc(d.x * W, d.y * H, r, 0, TAU); ctx.fill();
      if (d.z > .8) {
        ctx.fillStyle = 'rgba(210,235,255,.18)';
        ctx.beginPath(); ctx.arc(d.x * W - r, d.y * H + r * .7, r * 1.8, 0, TAU); ctx.fill();
      }
    }
    // ground accumulation
    const sg = ctx.createLinearGradient(0, H * .82, 0, H);
    sg.addColorStop(0, 'rgba(220,238,250,0)');
    sg.addColorStop(1, `rgba(220,238,250,${blizzard ? .16 : .10})`);
    ctx.fillStyle = sg; ctx.fillRect(0, H * .82, W, H * .18);
    ctx.restore();
  }

  function drawDust(dt) {
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const d = dust[i];
      d.y -= d.s * dt; d.x += dt * .07;
      if (d.y < .32) d.y = 1; if (d.x > 1) d.x = 0;
      ctx.fillStyle = `rgba(200,160,110,${d.a})`;
      ctx.beginPath(); ctx.arc(d.x * W, d.y * H, d.r, 0, TAU); ctx.fill();
    }
    // wind streaks
    for (let i = 0; i < 26; i++) {
      const y = H * (.40 + (i * .021) % .55);
      const x = (time * .12 + i * .07) % 1 * W;
      ctx.strokeStyle = 'rgba(210,180,140,.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 + i * 3, y + 3); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHail(dt) {
    ctx.save();
    ctx.strokeStyle = 'rgba(235,248,255,.62)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 80; i++) {
      const d = hail[i];
      d.y += d.s * dt * 2.8; d.x -= dt * .04;
      if (d.y > 1.02) { d.y = -.02; d.x = Math.random(); }
      const x = d.x * W, y = d.y * H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y - d.l); ctx.stroke();
    }
    ctx.restore();
  }

  function drawWind(dt) {
    ctx.save();
    for (let i = 0; i < 50; i++) {
      const d = windP[i];
      d.x -= d.s * dt * .6;
      if (d.x < -.1) { d.x = 1.1; d.y = rr(.2, .9); }
      ctx.strokeStyle = `rgba(200,225,245,${d.a})`;
      ctx.lineWidth = .8;
      ctx.beginPath();
      ctx.moveTo(d.x * W, d.y * H);
      ctx.quadraticCurveTo(d.x * W + d.l * .5, d.y * H - 4, d.x * W + d.l, d.y * H + 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFog() {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const y = H * (.40 + i * .075) + Math.sin(time * .4 + i) * 9;
      const g = ctx.createLinearGradient(0, y - 50, 0, y + 50);
      g.addColorStop(0, 'rgba(200,212,228,0)');
      g.addColorStop(.5, `rgba(200,212,228,${.10 + i * .012})`);
      g.addColorStop(1, 'rgba(200,212,228,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 50, W, 100);
    }
    ctx.restore();
  }

  function drawHeat() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const y = H * (.55 + i * .09) + Math.sin(time * .6 + i) * 5;
      const g = ctx.createLinearGradient(0, y - 20, 0, y + 20);
      g.addColorStop(0, 'rgba(255,190,120,0)');
      g.addColorStop(.5, 'rgba(255,190,120,.05)');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g; ctx.fillRect(0, y - 20, W, 40);
    }
    ctx.restore();
  }

  function drawSnowFog() {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const y = H * (.46 + i * .085) + Math.sin(time * .3 + i) * 8;
      const g = ctx.createLinearGradient(0, y - 60, 0, y + 60);
      g.addColorStop(0, 'rgba(225,238,250,0)');
      g.addColorStop(.5, `rgba(225,238,250,${.08 + i * .012})`);
      g.addColorStop(1, 'rgba(225,238,250,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 60, W, 120);
    }
    ctx.restore();
  }

  function drawWeather(dt) {
    if (!S) return;
    const w = S.weather;
    if (w === 'rain' || w === 'storm') drawRain(dt);
    if (w === 'snow' || w === 'blizzard') drawSnow(dt);
    if (w === 'sand') drawDust(dt);
    if (w === 'hail') drawHail(dt);
    if (w === 'wind' || w === 'blizzard' || w === 'storm') drawWind(dt);
    if (w === 'fog') drawFog();
    if (w === 'snow' || w === 'blizzard') drawSnowFog();
    if (w === 'heat') drawHeat();
  }

  function drawReveal() {
    if (reveal <= 0) return;
    const a = clamp(reveal, 0, 1) * .9;
    const horizon = H * .545;
    const cx = W * .5;
    const peakY = H * .24;
    const g = ctx.createRadialGradient(cx, peakY, 0, cx, peakY, W * .5);
    g.addColorStop(0, `rgba(255,236,200,${a * .55})`);
    g.addColorStop(.35, `rgba(255,200,140,${a * .18})`);
    g.addColorStop(1, 'rgba(255,160,100,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, peakY, W * .5, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(8,12,20,${a * .96})`;
    ctx.beginPath();
    ctx.moveTo(cx - W * .17, horizon + 10);
    ctx.lineTo(cx - W * .05, peakY + H * .12);
    ctx.lineTo(cx - W * .012, peakY + H * .03);
    ctx.lineTo(cx, peakY);
    ctx.lineTo(cx + W * .018, peakY + H * .045);
    ctx.lineTo(cx + W * .06, peakY + H * .105);
    ctx.lineTo(cx + W * .18, horizon + 10);
    ctx.closePath(); ctx.fill();
    // snow face
    ctx.beginPath();
    ctx.moveTo(cx - W * .05, peakY + H * .12);
    ctx.lineTo(cx - W * .012, peakY + H * .03);
    ctx.lineTo(cx, peakY);
    ctx.lineTo(cx + W * .018, peakY + H * .045);
    ctx.lineTo(cx + W * .06, peakY + H * .105);
    ctx.lineTo(cx + W * .02, peakY + H * .16);
    ctx.closePath();
    ctx.fillStyle = `rgba(225,242,255,${a * .72})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,220,170,${a * .8})`; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - W * .05, peakY + H * .12);
    ctx.lineTo(cx, peakY);
    ctx.lineTo(cx + W * .06, peakY + H * .105);
    ctx.stroke();
    ctx.font = `${Math.max(12, W * .014)}px "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,235,205,${a * .8})`;
    ctx.fillText('冈仁波齐', cx, peakY - H * .035);
  }

  function drawPost() {
    ctx.save();
    // vignette
    if (vignette) { ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H); }
    // color grade
    // split-tone grade: cool shadows, warm highlights
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const grade = ctx.createLinearGradient(0, 0, 0, H);
    grade.addColorStop(0, 'rgba(70,120,255,.10)');
    grade.addColorStop(.55, 'rgba(110,140,190,.04)');
    grade.addColorStop(1, 'rgba(255,150,90,.12)');
    ctx.fillStyle = grade; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // gentle lift
    ctx.fillStyle = 'rgba(6,14,28,.035)'; ctx.fillRect(0, 0, W, H);
    // grain
    if (grainPattern) {
      ctx.globalAlpha = .045;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = .03;
      ctx.fillRect(-40 + (time * 7) % 80, -40 + (time * 5) % 80, W + 80, H + 80);
    }
    // bottom fade for UI
    const bg = ctx.createLinearGradient(0, H * .78, 0, H);
    bg.addColorStop(0, 'rgba(2,4,8,0)');
    bg.addColorStop(1, 'rgba(2,4,8,.55)');
    ctx.fillStyle = bg; ctx.fillRect(0, H * .78, W, H * .22);
    ctx.restore();
  }

  function render(dt) {
    time += dt;
    const targetHour = S ? S.hour : 18.15;
    let dh = ((targetHour - visHour + 36) % 24) - 12;
    visHour = (visHour + dh * Math.min(1, dt * 1.6) + 24) % 24;
    walkPhase += dt * (S && S.traveling && !S.modal ? 4.6 * (S.settings.speed > 1 ? 1.35 : 1) : .9);

    const h = visHour;
    const region = S ? regionOf(altAt(S.km)) : 'mtn';
    shake = Math.max(0, shake - dt * 1.8);
    const sh = shake * Math.sin(time * 32);
    const shx = sh * 4, shy = Math.cos(time * 27) * shake * 3;

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(shx, shy);
    drawSky(h);
    drawStars(h);
    drawSunMoon(h);
    drawAurora(h);
    drawClouds(h);
    drawLenticular(h);
    drawBirds();
    drawFarWall(h);
    drawRidges(h);
    drawFarCity();
    drawGround();
    drawMidHills();
    drawMeadow();
    drawRoad();
    drawScenery();
    drawGodbeams();
    drawForeground();
    drawFlags();
    drawReveal();
    drawPilgrim();
    drawNpc();
    drawWeather(dt);
    ctx.restore();
    drawPost();

    if (flash > .01) {
      ctx.fillStyle = `rgba(210,245,255,${flash * .30})`;
      ctx.fillRect(0, 0, W, H);
      flash *= Math.pow(.12, dt);
    }
    if (reveal > 0) reveal = Math.max(0, reveal - dt * .16);
    if (S && (S.weather === 'storm' || S.weather === 'blizzard') && Math.random() < .012) shake = Math.max(shake, .55);
  }

  return {
    init() { resize(); window.addEventListener('resize', resize); buildNoise(); buildStars(); buildRidges(); buildParticles(); },
    reset, render,
    flash(n) { flash = Math.max(flash, n); if (n >= .9) reveal = 1; },
    resize,
  };
})();
