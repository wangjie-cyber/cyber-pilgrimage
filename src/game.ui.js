/* ============================================================
   UI — HUD / 面板 / 弹窗 / 明信片 / 音景
   ============================================================ */

const Sound = (() => {
  let ctx = null, master = null, windGain = null, windFilter = null, droneGain = null, enabled = false, started = false;
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    // wind
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < ch.length; i++) { const w = Math.random() * 2 - 1; last = last * 0.96 + w * 0.04; ch[i] = last * 3.2; }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 520;
    windGain = ctx.createGain();
    windGain.gain.value = 0.16;
    src.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    src.start();
    // lfo
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain); lfoGain.connect(windGain.gain);
    lfo.start();
    // drone
    const d1 = ctx.createOscillator(); d1.type = 'sine'; d1.frequency.value = 110;
    const d2 = ctx.createOscillator(); d2.type = 'sine'; d2.frequency.value = 164.8;
    droneGain = ctx.createGain(); droneGain.gain.value = 0.05;
    d1.connect(droneGain); d2.connect(droneGain); droneGain.connect(master);
    d1.start(); d2.start();
    started = true;
  }
  function setEnabled(on) {
    enabled = on;
    init();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, 0.3);
  }
  function bell(freq = 660) {
    if (!ctx || !enabled) return;
    const t0 = ctx.currentTime;
    [1, 2.01, 3.02, 4.7].forEach((mult, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.11 / (i + 1), t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8 + i * 0.2);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + 2.6);
    });
  }
  function setWeather(id) {
    if (!ctx || !windFilter) return;
    const levels = { clear: 460, cloud: 500, rain: 620, storm: 900, wind: 1200, snow: 540, blizzard: 1100, sand: 800, hail: 760, fog: 420, cold: 500, heat: 440 };
    const f = levels[id] || 520;
    windFilter.frequency.setTargetAtTime(f, ctx.currentTime, 0.8);
    windGain.gain.setTargetAtTime(id === 'storm' || id === 'blizzard' || id === 'wind' ? 0.30 : 0.16, ctx.currentTime, 0.8);
    if (droneGain) droneGain.gain.setTargetAtTime(id === 'clear' ? 0.055 : 0.03, ctx.currentTime, 0.8);
  }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  return { setEnabled, bell, setWeather, resume, get ctx() { return ctx; } };
})();

const UI = {
  soundOn: true,
  drawer: null,
  drawerTab: 'items',
  codexTab: 'npc',
  helpOpen: false,
  startMode: 'walk',
  hudAcc: 0,
  railAcc: 0,

  /* ---------- base ---------- */
  init() {
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    bind('btnTravel', () => { if (S) { Sound.resume(); toggleTravel(); } });
    bind('btnMode', () => this.openDrawer('mount'));
    bind('btnVow', () => this.openVow());
    bind('vowCard', () => this.openVow());
    bind('btnBag', () => this.openDrawer('bag'));
    bind('btnCodex', () => this.openDrawer('codex'));
    bind('btnShare', () => this.openDrawer('share'));
    bind('btnHelp', () => this.showHelp());
    bind('btnSound', () => {
      this.soundOn = !this.soundOn;
      if (S) S.settings.sound = this.soundOn;
      document.getElementById('btnSound').classList.toggle('off', !this.soundOn);
      Sound.setEnabled(this.soundOn);
      if (this.soundOn) Sound.bell(520);
      this.saveSoon();
    });
    bind('btnAlms', () => {
      if (!S) return;
      if (S.modal && S.modal.kind === 'npc') return;
      if (S.modal) return;
      this.toast('布施', `你有 ${Math.floor(S.alms)} 布施值 · 路上遇见人时，会停下来问你`, 'mag');
    });
    $$('#speedSeg button').forEach(b => {
      b.onclick = () => { if (S) { setSpeed(parseInt(b.dataset.speed, 10)); Sound.resume(); } };
    });
    const rail = document.getElementById('rail');
    if (rail) { rail.title = '路书 · 朝圣日记'; rail.onclick = () => this.openDrawer('journal'); }
    document.addEventListener('keydown', e => {
      if (e.code === 'Space') { e.preventDefault(); if (S && !this.helpOpen) { Sound.resume(); toggleTravel(); } }
      if (e.key === 'Escape') {
        if (this.drawer) { this.closeDrawer(); return; }
        if (this.helpOpen) { this.closeHelp(); return; }
        if (S && S.modal && S.modal.kind === 'result') finishModal();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!S) return;
      if (document.hidden) {
        if (S.traveling) { S.autoPaused = true; S.traveling = false; save(); this.updateTravelButton(); }
      } else {
        if (S.autoPaused) {
          S.autoPaused = false;
          this.toast('行脚暂停', `你停在 ${fmt0(S.km)} 公里处 · ${regionName()}，风也停了`, 'amber');
        }
      }
    });
    window.addEventListener('beforeunload', () => { if (S) save(); });
    setInterval(() => { if (S && !window.__DEMO) save(); }, 15000);
  },

  saveSoon() { if (S) save(); },

  tick(dt) {
    if (!S) return;
    this.hudAcc += dt; this.railAcc += dt;
    if (this.hudAcc > 0.12) { this.hudAcc = 0; this.renderHUD(); }
    if (this.railAcc > 0.3) { this.railAcc = 0; this.renderRail(); }
  },

  renderAll() {
    this.renderHUD();
    this.renderLog();
    this.renderRail();
    this.updateTravelButton();
    this.updateSpeed();
    this.renderModal();
  },

  renderHUD() {
    if (!S) {
      $('#odoKm').textContent = '0.0';
      $('#odoSub').textContent = '尚未启程';
      return;
    }
    $('#odoKm').textContent = fmt1(S.km);
    const hh = Math.floor(((S.hour % 24) + 24) % 24);
    const mm = Math.floor((((S.hour % 1) + 1) % 1) * 60);
    const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const compact = window.innerWidth < 920;
    $('#odoSub').textContent = compact
      ? `${fmt0(Math.max(0, S.totalKm - S.km))} km · ${clock} · ${regionName()}`
      : `${remainingText()} · ${clock} · ${regionName()}`;
    $('#almsVal').textContent = fmt0(S.alms);
    $('#blessVal').textContent = fmt0(S.blessing);
    const wx = WEATHERS[S.weather];
    $('#wxName').textContent = wx.name;
    $('#wxMeta').textContent = `${fmt0(altAt(S.km))}m · ${regionName()}`;
    $('#modeName').textContent = MODES[S.mode].name;
    $('#modeMeta').textContent = `${fmt1(currentDailyKm())} km/日 · 换乘`;
    const vow = S.vow && S.vow.day === S.day ? VOWS[S.vow.id] : null;
    $('#vowName').textContent = vow ? vow.name : '未立愿';
    $('#vowMeta').textContent = vow ? vow.short : '点按立愿';
    const vc = document.getElementById('vowCard');
    if (vc) vc.classList.toggle('on', !!vow);
    const vb = document.getElementById('btnVow');
    if (vb) { vb.classList.toggle('on', !!vow); const lab = vb.querySelector('i'); if (lab) lab.textContent = vow ? vow.one : '立愿'; }
    document.title = `朝圣者之路 · ${fmt1(S.km)} km`;
  },

  renderLog() {
    const el = $('#logFeed');
    if (!el || !S) return;
    const items = S.log.slice(-4).reverse();
    el.innerHTML = items.map(l => `<div class="log-item"><em>D${l.t}</em><span>${l.text}</span></div>`).join('');
  },

  renderRail() {
    if (!S || !R) return;
    const pct = clamp(S.km / S.totalKm, 0, 1) * 100;
    $('#railPct').textContent = pct.toFixed(1) + '%';
    $('#railFill').style.height = pct + '%';
    $('#railNow').style.top = pct + '%';
    const next = R.waypoints.find(w => w.km > S.km + 1) || R.waypoints[R.waypoints.length - 1];
    const left = Math.max(0, next.km - S.km);
    $('#railNext').innerHTML = `<b>${next.name}</b>${fmt0(left)} km · ${fmt0(next.alt)} m`;
    const dots = R.waypoints.map((w, i) => {
      const p = clamp(w.km / S.totalKm, 0, 1) * 100;
      const done = S.km >= w.km;
      const showLabel = w.type === 'dest' || w.type === 'start';
      return `<div class="rail-dot ${done ? 'done' : ''}" style="top:${p}%">${showLabel ? `<span>${w.name}</span>` : ''}</div>`;
    }).join('');
    $('#railDots').innerHTML = dots;
  },

  updateTravelButton() {
    const btn = $('#btnTravel');
    if (!btn) return;
    const label = $('#travelLabel'), hint = $('#travelHint');
    if (!S) { label.textContent = '开始行走'; hint.textContent = 'SPACE · 空格'; btn.classList.remove('walking'); btn.disabled = true; return; }
    btn.disabled = !!S.modal;
    if (S.finished) { label.textContent = '已抵达 · 冈仁波齐'; hint.textContent = '你到了'; btn.classList.remove('walking'); return; }
    if (S.traveling) { label.textContent = '行脚中'; hint.textContent = '点按暂停 · SPACE'; btn.classList.add('walking'); }
    else { label.textContent = S.km > 0 ? '继续行走' : '开始行走'; hint.textContent = 'SPACE · 空格'; btn.classList.remove('walking'); }
  },

  updateSpeed() {
    if (!S) return;
    $$('#speedSeg button').forEach(b => b.classList.toggle('on', parseInt(b.dataset.speed, 10) === S.settings.speed));
  },

  toast(title, body, tone = '') {
    const root = $('#toastRoot');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + tone;
    el.innerHTML = `<em>${title}</em><span>${body}</span>`;
    root.appendChild(el);
    while (root.children.length > 3) root.removeChild(root.firstChild);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }, 3600);
    if (tone === 'mag' || tone === 'amber') Sound.bell(tone === 'amber' ? 720 : 620);
  },

  /* ---------- intro ---------- */
  showIntro() {
    const intro = $('#intro');
    document.body.classList.add('intro-open');
    intro.classList.remove('hide');
    intro.style.visibility = 'visible';
    intro.style.display = 'flex';
    if (S && !S.finished) this.renderResume();
    else this.showIntroWelcome();
  },

  setIntro(html) {
    const intro = $('#intro');
    document.body.classList.add('intro-open');
    intro.classList.remove('hide');
    intro.style.display = 'flex';
    intro.style.visibility = 'visible';
    $('#intro').innerHTML = `<div class="intro-inner">${html}</div>`;
  },

  showIntroWelcome() {
    this.setIntro(`
      <div class="intro-kicker">2026 · 数字朝圣元年</div>
      <h1 class="title">朝圣者之路</h1>
      <div class="title-en">C Y B E R &nbsp; P I L G R I M A G E</div>
      <p class="lede">从你此刻所在的城市出发，徒步，或换一匹马、一辆牛车、一辆自行车、一辆三轮车、一台拖拉机，走过 <strong>几千公里的沉默</strong>，去世界的中心，看一眼那座从未被登顶的山。</p>
      <div class="intro-quote">「神山不动，众生往之。」</div>
      <div class="intro-actions">
        <button class="btn-primary" id="introStart">开始朝圣</button>
        <button class="btn-ghost" id="introRules">先看看规则</button>
      </div>
      <div class="intro-foot">一分钟 = 一天路 · 退出即暂停 · 永远不会失败</div>
    `);
    $('#introStart').onclick = () => this.showStartFlow();
    $('#introRules').onclick = () => this.showHelp();
  },

  renderResume() {
    const left = Math.max(0, S.totalKm - S.km);
    this.setIntro(`
      <div class="intro-kicker">行脚未断 · PAUSED ON THE ROAD</div>
      <h1 class="title" style="font-size:clamp(30px,5.4vw,56px)">路还停在那里</h1>
      <div class="title-en">${S.start.name} → ${CFG.DEST.name}</div>
      <p class="lede">你从 <strong>${S.start.prov ? S.start.prov + ' · ' : ''}${S.start.name}</strong> 出发，已经走了 <strong>${fmt1(S.km)} 公里</strong>，第 ${S.day} 天。你退出的时候，风也停了；你回来，它才继续吹。</p>
      <div class="route-card">
        <div class="route-row"><span>当前位置</span><b>${fmt1(S.km)} km <em>${regionName()} · 海拔 ${fmt0(altAt(S.km))} m</em></b></div>
        <div class="route-row"><span>距 ${CFG.DEST.name}</span><b class="hl">${fmt0(left)} km</b></div>
        <div class="route-row"><span>布施 / 福报</span><b>${fmt0(S.alms)} <em>布施值</em> · ${fmt0(S.blessing)} <em>福报</em></b></div>
        <div class="route-row"><span>行进方式</span><b>${MODES[S.mode].name} <em>${fmt1(currentDailyKm())} km/日</em></b></div>
      </div>
      <div class="intro-actions">
        <button class="btn-primary" id="introResume">继续行脚</button>
        <button class="btn-ghost" id="introNew">放弃这次，重新出发</button>
      </div>
      <div class="intro-foot">你的行囊、图鉴与布施都还在</div>
    `);
    $('#introResume').onclick = () => { Sound.setEnabled(this.soundOn); resumeGame(); };
    $('#introNew').onclick = () => this.showResetConfirm();
  },

  showResetConfirm() {
    this.setIntro(`
      <div class="intro-kicker">重新出发 · NEW JOURNEY</div>
      <h1 class="title" style="font-size:clamp(28px,5vw,48px)">把这一程留在山上？</h1>
      <p class="lede">重新出发会清空这一次的行脚记录、行囊与图鉴。你已经走的 ${fmt0(S.km)} 公里，会变成一段没有存档的路。</p>
      <div class="intro-actions">
        <button class="btn-primary" id="introBack">不，回去继续走</button>
        <button class="btn-ghost" id="introReally">我想好了，重新开始</button>
      </div>
    `);
    $('#introBack').onclick = () => this.renderResume();
    $('#introReally').onclick = () => { clearSave(); S = null; R = null; this.showStartFlow(); };
  },

  showStartFlow() {
    this.setIntro(`
      <div class="intro-kicker">定位 · LOCATING</div>
      <div class="locating">
        <div class="spinner"></div>
        <p>正在读取你所在的位置…</p>
        <p style="color:var(--dim2);font-size:9px">如果浏览器询问定位权限，请允许。也可以手动选择起点。</p>
        <button class="btn-ghost" id="introManual">手动选择起点</button>
      </div>
    `);
    $('#introManual').onclick = () => this.showCityPicker('手动选择你的起点');
    let done = false;
    const fallback = (msg) => { if (done) return; done = true; this.showCityPicker(msg); };
    if (!navigator.geolocation) { fallback('这台设备不支持定位，请手动选择起点'); return; }
    const timer = setTimeout(() => fallback('定位超时，请手动选择起点'), 9000);
    navigator.geolocation.getCurrentPosition(pos => {
      if (done) return; done = true; clearTimeout(timer);
      const lat = pos.coords.latitude, lon = pos.coords.longitude;
      let place;
      if (!insideChina(lat, lon)) {
        const gw = nearestGateway(lat, lon);
        place = { ...gw, overseas: true, realLat: lat, realLon: lon };
      } else {
        const c = nearestCity(lat, lon);
        place = { name: c.name, prov: c.prov, lon: c.lon, lat: c.lat, alt: c.alt, overseas: false, realDist: c.d };
      }
      this.confirmStart(place, { lat, lon });
    }, err => {
      fallback('无法获取定位，请手动选择起点');
    }, { timeout: 8000, maximumAge: 300000, enableHighAccuracy: false });
  },

  confirmStart(place, real) {
    const km = hav(place.lat, place.lon, CFG.DEST.lat, CFG.DEST.lon);
    const selected = MODES[this.startMode] ? this.startMode : 'walk';
    const sel = MODES[selected];
    const selDays = Math.ceil(km / sel.kmDay);
    const realKm = real ? hav(real.lat, real.lon, place.lat, place.lon) : 0;
    const note = place.overseas
      ? `你的位置不在国境内，赛博朝圣将从最近的国门「${place.name}」开始。距离按大圆航线计算，实际公路里程会更长。`
      : (place.realDist && place.realDist > 80 ? `你的位置已就近对齐到「${place.name}」，相距约 ${fmt0(place.realDist)} 公里。` : '距离按两点间大圆距离计算；真实公路里程会更长一些。');
    this.setIntro(`
      <div class="start-panel">
        <div class="intro-kicker" style="margin-bottom:16px">起点确认 · YOUR ORIGIN</div>
        <h2>从这里，走向冈仁波齐</h2>
        <p class="sub">${place.prov ? place.prov + ' · ' : ''}${place.name}${place.overseas ? ' · 最近国门' : ''}${realKm ? ` · 你与此地相距 ${fmt0(realKm)} km` : ''}</p>
        <div class="mode-pick">
          <div class="mode-pick-top"><span>选择走法 · HOW YOU MOVE</span><b id="pickModeName">${sel.name} · ${sel.kmDay} km/日</b></div>
          <div class="mode-grid">
            ${Object.values(MODES).map(m => `<button class="mode-chip ${m.id === selected ? 'on' : ''}" data-startmode="${m.id}">
              <i>${m.sigil}</i><b>${m.name}</b><span>${m.kmDay} km/日 · 布施 ${(m.alms * 100).toFixed(0)}%</span>
            </button>`).join('')}
          </div>
        </div>
        <div class="route-card">
          <div class="route-row"><span>起点坐标</span><b>${place.lon.toFixed(2)}°E / ${place.lat.toFixed(2)}°N <em>海拔 ${fmt0(place.alt)} m</em></b></div>
          <div class="route-row"><span>到 ${CFG.DEST.name}</span><b class="hl">${fmt0(km)} km</b></div>
          <div class="route-row"><span>当前日程</span><b id="pickDays">${selDays} 天 <em>${sel.name} · 布施率 ${(sel.alms * 100).toFixed(0)}%</em></b></div>
          <div class="route-row"><span>赛博历法</span><b>1 分钟 = 1 天 <em>可切 2× / 4×</em></b></div>
        </div>
        <div class="start-note">${note}<br>六种走法从出发起就能换。走得越快，路越短，能遇见的人也越少——没有最优解，只有你想怎么走。</div>
        <div class="start-actions">
          <button class="btn-primary" id="beginBtn">在此启程</button>
          <button class="btn-ghost" id="changeStart">换个起点</button>
        </div>
      </div>
    `);
    $('#beginBtn').onclick = () => { Sound.setEnabled(this.soundOn); begin(place, this.startMode); };
    $('#changeStart').onclick = () => this.showCityPicker('重新选择你的起点');
    $$('[data-startmode]').forEach(b => {
      b.onclick = () => {
        this.startMode = b.dataset.startmode;
        $$('[data-startmode]').forEach(x => x.classList.toggle('on', x === b));
        $('#pickModeName').textContent = `${MODES[this.startMode].name} · ${MODES[this.startMode].kmDay} km/日`;
        $('#pickDays').innerHTML = `${Math.ceil(km / MODES[this.startMode].kmDay)} 天 <em>${MODES[this.startMode].name} · 布施率 ${(MODES[this.startMode].alms * 100).toFixed(0)}%</em>`;
      };
    });
  },

  showCityPicker(note) {
    const cities = CITIES.slice().sort((a, b) => a[0].localeCompare(b[0], 'zh-Hans-CN'));
    const provs = Object.keys(PROV_FULL).filter(p => cities.some(c => c[1] === p));
    this.setIntro(`
      <div class="start-panel">
        <div class="intro-kicker" style="margin-bottom:16px">选择起点 · YOUR ORIGIN</div>
        <h2>你从哪座城市出发？</h2>
        <p class="sub">${note || '搜索你的城市，或先选省份。'} · 共 ${CITIES.length} 个起点</p>
        <div class="city-box">
          <div class="city-tools">
            <input class="city-search" id="citySearch" placeholder="搜索城市，例如 长沙 / 喀什 / 漠河…">
            <b class="city-count" id="cityCount"></b>
          </div>
          <div class="prov-chips" id="provChips">
            <button class="prov-chip on" data-prov="">全部</button>
            ${provs.map(p => `<button class="prov-chip" data-prov="${p}" title="${PROV_FULL[p]}">${PROV_FULL[p]}</button>`).join('')}
          </div>
          <div class="city-list" id="cityList"></div>
        </div>
        <div class="start-actions">
          <button class="btn-ghost" id="backLocate">试试自动定位</button>
          <button class="btn-ghost" id="backWelcome">返回</button>
        </div>
      </div>
    `);
    let prov = '';
    const render = (q = '') => {
      const list = cities.filter(c => (!prov || c[1] === prov) && (!q || c[0].includes(q) || (PROV_FULL[c[1]] || '').includes(q)));
      $('#cityCount').textContent = `${list.length} 座`;
      $('#cityList').innerHTML = list.map(c => {
        const km = hav(c[3], c[2], CFG.DEST.lat, CFG.DEST.lon);
        return `<button class="city-item" data-name="${c[0]}"><b>${c[0]}</b><span>${PROV_FULL[c[1]] || c[1]} · ${fmt0(km)} km</span></button>`;
      }).join('') || '<div class="empty">没有找到这座城。试试别的写法。</div>';
      $$('#cityList .city-item').forEach(b => {
        b.onclick = () => {
          const c = CITIES.find(x => x[0] === b.dataset.name);
          this.confirmStart({ name: c[0], prov: c[1], lon: c[2], lat: c[3], alt: c[4], overseas: false });
        };
      });
    };
    render();
    $('#citySearch').oninput = e => render(e.target.value.trim());
    $$('#provChips .prov-chip').forEach(b => {
      b.onclick = () => {
        prov = b.dataset.prov;
        $$('#provChips .prov-chip').forEach(x => x.classList.toggle('on', x === b));
        render($('#citySearch').value.trim());
      };
    });
    $('#backLocate').onclick = () => this.showStartFlow();
    $('#backWelcome').onclick = () => this.showIntro();
  },

  hideIntro() {
    const intro = $('#intro');
    document.body.classList.remove('intro-open');
    intro.classList.add('hide');
    setTimeout(() => { if (intro.classList.contains('hide')) intro.style.display = 'none'; }, 750);
  },

  /* ---------- drawer ---------- */
  openVow() {
    if (!S) return;
    if (S.finished) { this.toast('已经抵达', '山在那里，不用再立愿了', 'amber'); return; }
    if (S.modal) return;
    if (S.vow && S.vow.day === S.day) {
      const v = VOWS[S.vow.id];
      this.toast('今日愿已立', `${v.name} · ${v.desc}`, 'amber');
      return;
    }
    S.modal = {
      kind: 'vow', kicker: '今日 · 一念', title: '今天，想怎样走？',
      body: '天亮以后，路还是那条路。但你可以决定，今天把心放在哪里。<br><br>立愿不花布施值。它只作用于今天，明天日出后可以重新选。',
      wasTraveling: S.traveling,
      choices: [
        { label: '慈悲愿', note: '遇见人时，多给一点。', tags: [{ t: '布施福报 +50%', c: 'amber' }], act: () => setVow('mercy') },
        { label: '精进愿', note: '少停一会儿，多走一段。', tags: [{ t: '日行速度 +12%', c: 'cyan' }], act: () => setVow('diligence') },
        { label: '静观愿', note: '不急着赶路，把风景看进去。', tags: [{ t: '所有福报 +30%', c: 'mag' }], act: () => setVow('insight') },
      ],
      after: null,
    };
    this.renderModal();
    save();
  },

  openDrawer(kind) {
    if (!S) return;
    if (S.modal && S.modal.kind !== 'arrive') return;
    this.drawer = kind;
    if (kind === 'bag') this.drawerTab = 'items';
    if (kind === 'codex') this.codexTab = 'npc';
    this.renderDrawer();
  },

  closeDrawer() {
    const w = document.getElementById('drawerWrap');
    if (w) w.remove();
    this.drawer = null;
  },

  renderDrawer() {
    if (!this.drawer || !S) return;
    let w = document.getElementById('drawerWrap');
    if (!w) {
      w = document.createElement('div');
      w.id = 'drawerWrap'; w.className = 'drawer-wrap';
      w.onclick = e => { if (e.target === w) this.closeDrawer(); };
      document.body.appendChild(w);
    }
    const titles = { bag: ['行囊', 'INVENTORY'], mount: ['坐骑', 'MOUNTS'], codex: ['图鉴', 'CODEX'], journal: ['朝圣日记', 'JOURNAL'], share: ['明信片', 'POSTCARD'] };
    const [h3, en] = titles[this.drawer] || ['行囊', 'INVENTORY'];
    const body = this.drawer === 'bag' ? this.bagBody()
      : this.drawer === 'mount' ? this.mountBody()
      : this.drawer === 'codex' ? this.codexBody()
      : this.drawer === 'journal' ? this.journalBody()
      : this.shareBody();
    w.innerHTML = `
      <aside class="drawer" role="dialog" aria-label="${h3}">
        <div class="drawer-head">
          <div><h3>${h3}</h3><p>${en} · ${S.start.name} → ${CFG.DEST.name}</p></div>
          <button class="drawer-close" id="drawerClose">×</button>
        </div>
        <div class="drawer-body">${body}</div>
        <div class="drawer-foot">布施值 ${fmt0(S.alms)} · 福报 ${fmt0(S.blessing)} · 第 ${S.day} 天 · 退出后路会停在这里</div>
      </aside>
    `;
    document.getElementById('drawerClose').onclick = () => this.closeDrawer();
    this.bindDrawerBody();
  },

  bagBody() {
    const owned = Object.values(ITEMS).filter(i => hasItem(i.id)).length;
    const items = Object.values(ITEMS).map(it => {
      const o = hasItem(it.id);
      const ch = it.charges ? itemCharges(it.id) : 0;
      const canBuy = S.blessing >= it.price;
      const status = o ? (it.charges ? `剩 ${ch} 次` : '已结缘') : `价格 ${it.price}`;
      return `<div class="item ${o ? 'owned' : ''}">
        <div class="item-sigil">${it.sigil}</div>
        <div class="item-main">
          <div class="item-name">${it.name}<em>${it.charges ? 'CONSUMABLE' : 'PASSIVE'}</em></div>
          <div class="item-desc">${it.desc}</div>
        </div>
        <div class="item-buy">
          ${o ? `<span class="owned-mark">${status}</span>` : `<span class="price">${it.price}</span>`}
          ${(!o || (it.charges && ch === 0)) ? `<button class="buy-btn" data-buy="${it.id}" ${canBuy ? '' : 'disabled'}>${o ? '补充' : '结缘'}</button>` : ''}
        </div>
      </div>`;
    }).join('');
    return `<div class="codex-count">行囊 ${owned} / ${Object.keys(ITEMS).length} · 福报 ${fmt0(S.blessing)}</div>
      <div class="tabs"><button class="on">行囊</button><button id="tabMounts">坐骑</button></div>
      <div class="item-list">${items}</div>`;
  },

  mountBody() {
    const modes = Object.values(MODES).map(m => {
      const o = S.modes[m.id];
      const active = S.mode === m.id;
      return `<div class="item ${active ? 'owned' : ''}">
        <div class="item-sigil">${m.sigil}</div>
        <div class="item-main">
          <div class="item-name">${m.name}<em>${m.en}</em></div>
          <div class="item-desc">${m.desc}<br>${m.kmDay} km/日 · 徒步布施率 ${(m.alms * 100).toFixed(0)}%</div>
        </div>
        <div class="item-buy">
          ${o ? `<span class="owned-mark">${active ? '使用中' : '可换乘'}</span>
                 ${active ? '' : `<button class="buy-btn" data-mode="${m.id}">换乘</button>`}`
              : `<span class="price" style="color:var(--cyan)">${m.cost}</span><button class="buy-btn" style="border-color:var(--cyan-dim);color:var(--cyan)" data-buymode="${m.id}" ${S.alms >= m.cost ? '' : 'disabled'}>结缘</button>`}
        </div>
      </div>`;
    }).join('');
    return `<div class="codex-count">6 种走法已解锁 · 当前 ${MODES[S.mode].name} · 布施值 ${fmt0(S.alms)}</div>
      <div class="tabs"><button id="tabItems">行囊</button><button class="on">坐骑</button></div>
      <div class="item-list">${modes}</div>
      <div class="empty" style="text-align:left;padding:14px 2px">徒步布施率最高；坐骑越快，路边的人越少。六种走法随时可换，怎么走，是你的选择。</div>`;
  },

  bindDrawerBody() {
    $$('[data-buy]').forEach(b => b.onclick = () => buyItem(b.dataset.buy));
    $$('[data-buymode]').forEach(b => b.onclick = () => buyMode(b.dataset.buymode));
    $$('[data-mode]').forEach(b => b.onclick = () => { setMode(b.dataset.mode); this.renderDrawer(); });
    const tm = document.getElementById('tabMounts');
    if (tm) tm.onclick = () => { this.drawer = 'mount'; this.renderDrawer(); };
    const ti = document.getElementById('tabItems');
    if (ti) ti.onclick = () => { this.drawer = 'bag'; this.renderDrawer(); };
    $$('[data-codex]').forEach(b => b.onclick = () => { this.codexTab = b.dataset.codex; this.renderDrawer(); });
    $$('[data-download]').forEach(b => b.onclick = () => this.downloadPostcard());
    $$('[data-copy]').forEach(b => b.onclick = () => this.copyShare());
    $$('[data-journal]').forEach(b => b.onclick = () => { this.drawer = 'journal'; this.renderDrawer(); });
  },

  codexBody() {
    const tabs = [['npc', '路人'], ['weather', '天象'], ['site', '圣迹'], ['sutra', '经文']];
    const tabHtml = tabs.map(([id, name]) => `<button data-codex="${id}" class="${this.codexTab === id ? 'on' : ''}">${name}</button>`).join('');
    let content = '';
    if (this.codexTab === 'npc') {
      content = `<div class="codex-count">遇见 ${S.codex.npc.length} / ${NPCS.length}</div><div class="codex-grid">` +
        NPCS.map(n => {
          const on = S.codex.npc.includes(n.id);
          return `<div class="codex-card ${on ? 'on' : 'locked'}"><div class="cx-seal">${on ? n.sigil : '？'}</div><h4>${on ? n.name : '未遇见'}</h4><p>${on ? n.line : '路上会遇到的。'}</p></div>`;
        }).join('') + '</div>';
    } else if (this.codexTab === 'weather') {
      content = `<div class="codex-count">经历 ${S.codex.weather.length} / ${Object.keys(WEATHERS).length}</div><div class="codex-grid">` +
        Object.values(WEATHERS).map(w => {
          const on = S.codex.weather.includes(w.id);
          return `<div class="codex-card ${on ? 'on' : 'locked'}"><div class="cx-seal">${on ? w.sigil : '？'}</div><h4>${on ? w.name : '未经历'}</h4><p>${on ? `行进速度 ${(w.speed * 100).toFixed(0)}%` + (w.counter ? ` · ${ITEMS[w.counter].name}可减免` : '') : '山里的天，说变就变。'}</p></div>`;
        }).join('') + '</div>';
    } else if (this.codexTab === 'site') {
      const sites = S.codex.site.slice().reverse();
      content = `<div class="codex-count">寻见 ${sites.length} 处圣迹</div>` + (sites.length ?
        `<div class="codex-grid">${sites.map(n => `<div class="codex-card on"><div class="cx-seal">圣</div><h4>${n}</h4><p>你从这里走过，海拔与风都记得。</p></div>`).join('')}</div>`
        : '<div class="empty">还没有遇见湖、寺、垭口与雪峰。<br>继续走，它们会在某个拐弯后出现。</div>');
    } else {
      content = `<div class="codex-count">经文 ${S.codex.sutra.length} / ${SUTRA.length}</div><div class="codex-grid">` +
        SUTRA.map(s => {
          const on = S.codex.sutra.includes(s.id);
          return `<div class="codex-card ${on ? 'on' : 'locked'}"><div class="cx-seal">${on ? '经' : '？'}</div><h4>${on ? s.name : '残页'}</h4><p>${on ? s.line : '还在某块石头缝里。'}</p></div>`;
        }).join('') + '</div>' +
        (S.codex.sutra.length === SUTRA.length ? '<div class="result" style="margin-top:14px">九页经文已经集齐。你把它们按顺序排开，发现第一句和最后一句，说的是同一件事。</div>' : '');
    }
    return `<div class="tabs">${tabHtml}<button data-journal="1">日记</button></div>${content}`;
  },

  journalBody() {
    const logs = S.log.slice().reverse();
    const left = Math.max(0, S.totalKm - S.km);
    const top = `<div class="journal-top">
      <div class="jstat"><i>已走</i><b>${fmt0(S.km)}</b><em>km</em></div>
      <div class="jstat"><i>剩余</i><b>${fmt0(left)}</b><em>km</em></div>
      <div class="jstat"><i>第几天</i><b>${S.day}</b><em>天</em></div>
    </div>`;
    const next = R.waypoints.find(w => w.km > S.km + 1) || R.waypoints[R.waypoints.length - 1];
    const ahead = R.waypoints.filter(w => w.km > S.km + 1).slice(0, 4);
    const vow = S.vow && S.vow.day === S.day ? VOWS[S.vow.id] : null;
    const route = `<div class="journal-route">
      <div class="jr-next"><i>下一站</i><b>${next.name}</b><span>${fmt0(Math.max(0, next.km - S.km))} km · ${fmt0(next.alt)} m</span></div>
      <div class="jr-ahead">${ahead.map(w => `<span>${w.name}<em>${fmt0(w.km)}km</em></span>`).join('') || '<span>前面就是山了</span>'}</div>
      <div class="jr-vow">今日愿 · <b>${vow ? vow.name + ' / ' + vow.short : '未立愿'}</b></div>
    </div>`;
    const items = logs.map(l => `<div class="jitem ${l.kind || ''}"><em>D${l.t}</em><span>${l.text}</span></div>`).join('');
    return `<div class="codex-count">${logs.length} 条记录 · ${regionName()} · ${S.weather ? (WEATHERS[S.weather]?.name || '') : ''}</div>` + top + route +
      (logs.length ? `<div class="journal-line">${items}</div>`
        : '<div class="empty">日记还是空的。<br>走出去，第一行会自己出现。</div>');
  },

  shareBody() {
    const url = this.makePostcard();
    return `<div class="codex-count">${S.finished ? '你已抵达' : '走到这里，也值得一张明信片'} · ${fmt0(S.km)} km</div>
      <img class="share-preview" src="${url}" alt="朝圣明信片">
      <div class="share-actions">
        <button class="btn-line" data-download="1">下载图片</button>
        <button class="btn-line" data-copy="1">复制文案</button>
      </div>
      <div class="drawer-foot" style="padding:14px 0 0;border:0">分享时请保留右下角的路标。山不收费，路也不。</div>`;
  },

  makePostcard() {
    const Wc = 1080, Hc = 1350;
    const cv = document.createElement('canvas');
    cv.width = Wc; cv.height = Hc;
    const c = cv.getContext('2d');
    const bg = c.createLinearGradient(0, 0, Wc * 0.2, Hc);
    bg.addColorStop(0, '#070a14');
    bg.addColorStop(0.55, '#0b1324');
    bg.addColorStop(1, '#101a30');
    c.fillStyle = bg; c.fillRect(0, 0, Wc, Hc);

    const glow = c.createRadialGradient(Wc * 0.5, Hc * 0.28, 0, Wc * 0.5, Hc * 0.28, Wc * 0.7);
    glow.addColorStop(0, 'rgba(102,240,255,.13)');
    glow.addColorStop(0.5, 'rgba(102,240,255,.03)');
    glow.addColorStop(1, 'rgba(102,240,255,0)');
    c.fillStyle = glow; c.fillRect(0, 0, Wc, Hc);

    // grid
    c.strokeStyle = 'rgba(120,190,220,.055)';
    c.lineWidth = 1;
    for (let x = 60; x < Wc; x += 90) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hc); c.stroke(); }
    for (let y = 120; y < Hc; y += 90) { c.beginPath(); c.moveTo(0, y); c.lineTo(Wc, y); c.stroke(); }

    // mountains
    c.save();
    c.beginPath();
    c.moveTo(0, Hc * 0.72);
    const seed = mulberry32(77);
    for (let x = 0; x <= Wc; x += 24) {
      const y = Hc * 0.72 - (Math.sin(x * 0.006) * 40 + Math.sin(x * 0.017) * 22 + seed() * 12);
      c.lineTo(x, y);
    }
    c.lineTo(Wc, Hc); c.lineTo(0, Hc);
    c.closePath();
    c.fillStyle = 'rgba(4,7,14,.72)';
    c.fill();
    c.restore();

    // seal
    c.save();
    c.translate(Wc - 96, 108);
    c.rotate(Math.PI / 4);
    c.strokeStyle = 'rgba(102,240,255,.55)'; c.lineWidth = 1.4;
    c.strokeRect(-34, -34, 68, 68);
    c.restore();
    c.fillStyle = 'rgba(102,240,255,.9)';
    c.font = '600 34px "Noto Serif SC", "Songti SC", serif';
    c.textAlign = 'center';
    c.fillText('山', Wc - 96, 121);

    c.textAlign = 'left';
    c.fillStyle = '#f2f6fb';
    c.font = '600 34px "Noto Serif SC", "Songti SC", serif';
    c.fillText('朝 圣 者 之 路', 82, 128);
    c.fillStyle = 'rgba(140,160,185,.75)';
    c.font = '14px ui-monospace, monospace';
    c.fillText('C Y B E R   P I L G R I M A G E', 84, 162);

    // kicker
    c.fillStyle = 'rgba(102,240,255,.85)';
    c.font = '12px ui-monospace, monospace';
    c.fillText(S.finished ? 'ARRIVED · 2026' : 'ON THE ROAD · 2026', 84, 226);

    // huge numbers
    c.fillStyle = '#f7fbff';
    c.font = '600 96px ui-monospace, "SF Mono", monospace';
    c.fillText(fmt1(S.km), 78, 350);
    c.fillStyle = 'rgba(102,240,255,.8)';
    c.font = '16px ui-monospace, monospace';
    c.fillText('KILOMETERS', 84, 382);

    c.fillStyle = 'rgba(230,238,248,.9)';
    c.font = '500 26px "Noto Serif SC", "Songti SC", serif';
    c.fillText(`从 ${S.start.prov ? S.start.prov + ' · ' : ''}${S.start.name} 出发，第 ${S.day} 天`, 84, 446);
    c.fillStyle = 'rgba(160,175,196,.75)';
    c.font = '18px "Noto Serif SC", "Songti SC", serif';
    c.fillText(S.finished ? '已抵达冈仁波齐 · 海拔 4,670 米' : `距冈仁波齐 ${fmt0(Math.max(0, S.totalKm - S.km))} 公里 · 海拔 ${fmt0(altAt(S.km))} 米`, 84, 484);

    // route line
    const rx0 = 84, rx1 = Wc - 84, ry = 570;
    c.strokeStyle = 'rgba(102,240,255,.22)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(rx0, ry); c.lineTo(rx1, ry); c.stroke();
    const prog = clamp(S.km / S.totalKm, 0, 1);
    const px = rx0 + (rx1 - rx0) * prog;
    c.strokeStyle = 'rgba(102,240,255,.85)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(rx0, ry); c.lineTo(px, ry); c.stroke();
    c.fillStyle = 'rgba(102,240,255,.4)';
    c.beginPath(); c.arc(rx0, ry, 5, 0, 7); c.fill();
    c.fillStyle = '#ff63d6';
    c.beginPath(); c.arc(px, ry, 8, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,99,214,.25)';
    c.beginPath(); c.arc(px, ry, 15, 0, 7); c.fill();
    c.fillStyle = 'rgba(160,175,196,.7)';
    c.font = '11px ui-monospace, monospace';
    c.fillText(S.start.name, rx0 - 2, ry + 28);
    c.textAlign = 'right';
    c.fillText(CFG.DEST.name, rx1, ry + 28);

    // stats
    const stats = [
      ['布施', fmt0(S.stats.given)],
      ['福报', fmt0(S.blessing)],
      ['已走日程', S.day + ' 天'],
    ];
    const sy = 680;
    c.textAlign = 'left';
    stats.forEach((s, i) => {
      const x = 84 + i * 320;
      c.fillStyle = 'rgba(240,246,255,.95)';
      c.font = '600 42px ui-monospace, monospace';
      c.fillText(s[1], x, sy);
      c.fillStyle = 'rgba(130,150,178,.8)';
      c.font = '13px "Noto Sans SC", sans-serif';
      c.fillText(s[0], x, sy + 30);
    });

    // quote
    const q = this.quoteForShare();
    c.fillStyle = 'rgba(255,196,107,.9)';
    c.font = '18px "Noto Serif SC", "Songti SC", serif';
    c.fillText('「', 84, 820);
    c.fillStyle = 'rgba(225,233,245,.92)';
    c.font = '28px "Noto Serif SC", "Songti SC", serif';
    const lines = this.wrap(c, q, 460);
    lines.forEach((line, i) => c.fillText(line, 84, 862 + i * 46));
    c.fillStyle = 'rgba(255,196,107,.9)';
    c.fillText('」', 84 + 500, 862 + lines.length * 46 - 10);

    // footer
    c.strokeStyle = 'rgba(255,255,255,.1)';
    c.beginPath(); c.moveTo(84, 1120); c.lineTo(Wc - 84, 1120); c.stroke();
    c.fillStyle = 'rgba(150,168,192,.7)';
    c.font = '14px "Noto Serif SC", serif';
    c.fillText('神山不动，众生往之。', 84, 1166);
    c.fillStyle = 'rgba(102,240,255,.55)';
    c.font = '11px ui-monospace, monospace';
    c.fillText('朝圣者之路 · CYBER PILGRIMAGE · ' + S.date, 84, 1196);
    c.textAlign = 'right';
    c.fillStyle = 'rgba(120,140,168,.5)';
    c.fillText('p i l g r i m . r o a d', Wc - 84, 1196);

    return cv.toDataURL('image/png');
  },

  wrap(c, text, maxW) {
    const chars = Array.from(text);
    const lines = [];
    let line = '';
    for (const ch of chars) {
      const test = line + ch;
      if (c.measureText(test).width > maxW && line) { lines.push(line); line = ch; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  },

  quoteForShare() {
    if (S.finished) return '山没有顶峰，只有归途。';
    if (S.codex.sutra.length) {
      const s = SUTRA.find(x => x.id === S.codex.sutra[S.codex.sutra.length - 1]);
      if (s) return s.line;
    }
    if (S.km < S.totalKm * 0.2) return '路远，但从第一步起，就已经在山里了。';
    if (S.km < S.totalKm * 0.6) return '把风雪咽成灯火，把名字留在山下。';
    return '知路远而不问归期。';
  },

  shareText() {
    const left = Math.max(0, S.totalKm - S.km);
    return `《朝圣者之路》· 赛博朝圣\n我从${S.start.name}出发，走到第 ${fmt1(S.km)} 公里，第 ${S.day} 天。\n布施 ${fmt0(S.stats.given)}，福报 ${fmt0(S.blessing)}，海拔 ${fmt0(altAt(S.km))} 米。\n距冈仁波齐还有 ${fmt0(left)} 公里。\n「${this.quoteForShare()}」`;
  },

  downloadPostcard() {
    const url = this.makePostcard();
    const a = document.createElement('a');
    a.href = url;
    a.download = `朝圣者之路-${S.start.name}-${Math.round(S.km)}km.png`;
    document.body.appendChild(a); a.click(); a.remove();
    this.toast('已生成', '明信片正在下载', 'cyan');
  },

  copyShare() {
    const text = this.shareText();
    const done = () => this.toast('已复制', '把它发给一个也在走路的人', 'cyan');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopy(text, done));
    } else this.fallbackCopy(text, done);
  },

  fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { this.toast('复制失败', '可以长按图片保存', 'amber'); }
    ta.remove();
  },

  /* ---------- modal ---------- */
  renderModal() {
    const root = $('#overlayRoot');
    if (!root) return;
    if (!S || !S.modal) { root.innerHTML = ''; this.updateTravelButton(); return; }
    const m = S.modal;
    if (m.kind === 'arrive') { root.innerHTML = this.arrivalHtml(); this.bindArrival(); return; }
    const isResult = m.kind === 'result';
    let art = '';
    if (m.kind === 'npc') art = `<div class="modal-art"><div class="seal"><span>${S.npc ? S.npc.sigil : '人'}</span></div><div class="art-text">A STRANGER ON THE ROAD</div></div>`;
    if (m.kind === 'event') art = `<div class="modal-art"><div class="seal"><span>${m.kicker.startsWith('无常') ? '无' : '喜'}</span></div><div class="art-text">${m.kicker.startsWith('无常') ? 'IMPERMANENCE' : 'A SMALL MIRACLE'}</div></div>`;
    if (m.kind === 'vow') art = `<div class="modal-art"><div class="seal"><span>愿</span></div><div class="art-text">A VOW FOR TODAY</div></div>`;
    let choices = '';
    if (!isResult) {
      choices = `<div class="choices">${(m.choices || []).map((c, i) => {
        const why = this.choiceBlocked(c);
        const tags = (c.tags || []).map(t => `<span class="tag ${t.c}">${t.t}</span>`).join('');
        return `<button class="choice" data-choice="${i}" ${why ? 'disabled' : ''}>
          <span class="choice-num">0${i + 1}</span>
          <span class="choice-main">
            <span class="choice-label">${c.label}</span>
            ${c.note ? `<span class="choice-note">${c.note}</span>` : ''}
            <span class="choice-tags">${tags}${why ? `<span class="tag off">${why}</span>` : ''}</span>
          </span>
        </button>`;
      }).join('')}</div>`;
    }
    const result = isResult ? `<div class="result">${m.body}
        ${(m.rewards && m.rewards.length) ? `<div class="reward">${m.rewards.map(r => `<span>${r.label} <b>${r.v}</b></span>`).join('')}</div>` : ''}
      </div>
      <div class="modal-foot"><span class="modal-hint">路没有变短，也没有变长。</span><button class="btn-primary" id="modalContinue">继续走</button></div>` : '';
    root.innerHTML = `<div class="overlay" id="modalOverlay">
      <div class="modal" role="dialog" aria-modal="true">
        ${(isResult || m.kind === 'vow') ? '<button class="modal-close" id="modalClose" aria-label="回到路上">×</button>' : ''}
        <div class="modal-kicker">${isResult ? '后来 · AFTERWARDS' : m.kicker}</div>
        <h2 class="modal-title">${isResult ? (m.from || '后来') : m.title}</h2>
        <div class="modal-body">${isResult ? '' : m.body}</div>
        ${art}
        ${choices}
        ${result}
        ${!isResult ? '<div class="modal-foot"><span class="modal-hint">你的选择不会让旅程失败，只会让路变得不一样。</span></div>' : ''}
      </div>
    </div>`;
    if (!isResult) {
      $$('[data-choice]').forEach(b => b.onclick = () => {
        const c = m.choices[parseInt(b.dataset.choice, 10)];
        applyChoice(c);
      });
      if (m.kind === 'vow') {
        const close = document.getElementById('modalClose');
        if (close) close.onclick = () => finishModal();
        const ov = document.getElementById('modalOverlay');
        if (ov) ov.onclick = e => { if (e.target === ov) finishModal(); };
      }
    } else {
      const btn = document.getElementById('modalContinue');
      if (btn) btn.onclick = () => finishModal();
      const close = document.getElementById('modalClose');
      if (close) close.onclick = () => finishModal();
      const ov = document.getElementById('modalOverlay');
      if (ov) ov.onclick = e => { if (e.target === ov) finishModal(); };
    }
    this.updateTravelButton();
  },

  choiceBlocked(c) {
    if (c.usable === false) return '布施值不足';
    if (c.req && !hasItem(c.req)) return '缺少' + ITEMS[c.req].name;
    if (c.charges && itemCharges(c.req) <= 0) return ITEMS[c.req].name + '已用完';
    if (c.cost && c.cost.alms && S.alms < c.cost.alms) return '布施值不足';
    if (c.cost && c.cost.bless && S.blessing < c.cost.bless) return '福报不足';
    return '';
  },

  arrivalHtml() {
    const left = 0;
    const d = arrivalInfo();
    return `<div class="overlay" id="modalOverlay">
      <div class="modal">
        <div class="modal-kicker">抵达 · ARRIVED</div>
        <h2 class="modal-title">你到了。</h2>
        <div class="modal-body">海拔 4,670 米，风从四面来。那座山就在你面前，比你想象的更近，也比你想象的更沉默。<br><br>你走了 <strong>${fmt0(d.km)} 公里</strong>，用了 <strong>${d.days} 天</strong>。没有人给你发奖章，但山看见了。</div>
        <div class="stat-grid">
          <div class="stat-cell"><b>${fmt0(d.km)}</b><span>公里</span></div>
          <div class="stat-cell"><b>${d.days}</b><span>天</span></div>
          <div class="stat-cell"><b>${fmt0(d.given)}</b><span>布施</span></div>
          <div class="stat-cell"><b>${fmt0(d.blessing)}</b><span>福报</span></div>
          <div class="stat-cell"><b>${d.npc}</b><span>遇见的人</span></div>
          <div class="stat-cell"><b>${d.sutra}/9</b><span>经文</span></div>
        </div>
        <div class="result" style="margin-top:16px">${this.quoteForShare()}<div class="reward"><span>徒步 <b>${fmt0(d.walkKm)} km</b></span><span>坐骑 <b>${fmt0(d.rideKm)} km</b></span><span>绕路 <b>${fmt0(d.extra)} km</b></span></div></div>
        <div class="modal-foot" style="justify-content:flex-end;gap:10px">
          <button class="btn-line" id="arrShare">生成明信片</button>
          <button class="btn-line" id="arrRestart">重新出发</button>
        </div>
        <div class="modal-hint" style="margin-top:10px;text-align:right">你可以留在这里，也可以再走一次。山都不介意。</div>
      </div>
    </div>`;
  },

  bindArrival() {
    const sh = document.getElementById('arrShare');
    if (sh) sh.onclick = () => this.openDrawer('share');
    const rs = document.getElementById('arrRestart');
    if (rs) rs.onclick = () => {
      if (this._restartArm) { this._restartArm = false; restartJourney(); this.renderModal(); }
      else {
        this._restartArm = true;
        rs.textContent = '再点一次，确认重走';
        rs.style.borderColor = 'rgba(255,107,107,.5)';
        rs.style.color = '#ff9b9b';
        setTimeout(() => { this._restartArm = false; if (rs.isConnected) { rs.textContent = '重新出发'; rs.style.borderColor = ''; rs.style.color = ''; } }, 4000);
      }
    };
  },

  showHelp() {
    if (this.helpOpen) return;
    if (S && S.modal) return;
    this.helpOpen = true;
    const root = $('#overlayRoot');
    root.innerHTML = `<div class="overlay" id="helpOverlay">
      <div class="modal">
        <div class="modal-kicker">玩法 · HOW TO WALK</div>
        <h2 class="modal-title">这条路，不会让你失败</h2>
        <ul class="rule-list">
          <li><b>一分钟 = 一天路。</b>游戏按真实距离与每日行程换算日程。徒步约 40 公里/天，坐骑更快，但布施值涨得更慢。</li>
          <li><b>徒步积累布施值。</b>每走一公里，布施值 +1。遇见路边的人，停下来，布施一次，换回福报与一个故事。</li>
          <li><b>福报换行囊。</b>斗篷、伞、暖炉、氧气、绳索、打狗棒……每件道具都对应一种路上的难。</li>
          <li><b>风雪不会杀死你。</b>最坏的结果是休整、绕路、变慢。你会一直走下去。</li>
          <li><b>退出即暂停。</b>关掉页面，路就停在原地；回来时，风才继续吹。没有离线收益，也没有倒计时。</li>
          <li><b>坐骑是选择。</b>马、牛车、自行车、三轮车、拖拉机，各有各的速度与代价。没有最优解。</li>
          <li><b>终点不是结束。</b>抵达冈仁波齐后，你可以生成一张明信片，或重新出发。图鉴会记住你遇见的一切。</li>
        </ul>
        <div class="modal-foot"><span class="modal-hint">神山不动，众生往之。</span><button class="btn-line" id="helpClose">知道了</button></div>
      </div>
    </div>`;
    document.getElementById('helpClose').onclick = () => this.closeHelp();
    const ov = document.getElementById('helpOverlay');
    ov.onclick = e => { if (e.target === ov) this.closeHelp(); };
  },

  closeHelp() {
    this.helpOpen = false;
    const ov = document.getElementById('helpOverlay');
    if (ov) ov.remove();
  },
};

function toast(title, body, tone) {
  UI.toast(title, body, tone);
}
