/* ============================================================
   BOOT — 启动 / 演示参数 / 主循环
   ============================================================ */

function setupDemo() {
  const params = new URLSearchParams(location.search);
  const demo = params.get('demo');
  if (demo === null) return false;
  window.__DEMO = true;
  const cityName = demo === '1' ? '长沙' : demo;
  const c = CITIES.find(x => x[0] === cityName) || CITIES.find(x => x[0] === '长沙');
  const start = { name: c[0], prov: c[1], lon: c[2], lat: c[3], alt: c[4] };
  R = buildRoute(start);
  S = newState(start);
  S.km = clamp(parseFloat(params.get('km') || '1260'), 0, R.totalKm - 200);
  S.day = Math.max(1, Math.ceil(S.km / MODES.walk.kmDay));
  S.date = addDaysISO(todayISO(), S.day - 1);
  S.alms = 236; S.blessing = 188;
  S.stats.walkKm = S.km * 0.92; S.stats.rideKm = S.km * 0.08;
  S.stats.given = 168; S.stats.givenCount = 11;
  S.items = { cloak: true, umbrella: true, stove: true, map: true, lamp: true };
  S.itemCharges = { oxygen: 3 };
  S.modes = { walk: true, bike: true, horse: true };
  S.codex.npc = ['kneeler', 'oldwoman', 'blindman', 'student'];
  S.codex.weather = ['clear', 'cloud', 'wind', 'snow', 'rain'];
  S.codex.site = ['然乌湖', '米拉山', '布达拉宫'];
  S.codex.sutra = ['s1', 's3', 's4'];
  S.weather = params.get('wx') || 'clear';
  S.hour = parseFloat(params.get('h') || '18.2');
  S.settings.speed = parseInt(params.get('speed') || '1', 10);
  S.traveling = params.get('walk') === '1';
  S.titleIdx = TITLES.reduce((acc, t, i) => (S.km >= t[0] ? i : acc), 0);
  S.log = [
    { t: S.day - 1, text: '第 ' + (S.day - 1) + ' 天 · 晴 · 高原', kind: 'day' },
    { t: S.day - 1, text: '经过 · 米拉山 · 5013m', kind: 'place' },
    { t: S.day, text: '布施 25 · 转经的老阿妈', kind: 'npc' },
    { t: S.day, text: '天象 · 大风', kind: 'day' },
  ];
  UI.hideIntro();
  UI.renderAll();
  Scene.reset();
  const panel = params.get('panel');
  if (panel) setTimeout(() => UI.openDrawer(panel), 300);
  const evId = params.get('ev');
  if (evId) {
    const ev = EVENTS.find(e => e.id === evId);
    if (ev) {
      S.modal = {
        kind: 'event', evId: ev.id, kicker: ev.kind === 'bad' ? '无常 · 路上的事' : '惊喜 · 路上的事',
        title: ev.title, body: ev.body, wasTraveling: false,
        choices: ev.choices.map(c => ({ ...c })),
        after: () => { S.nextEventKm = S.km + rnd(58, 96); },
      };
      UI.renderModal();
    }
  }
  const npcId = params.get('npc');
  if (npcId) {
    const npc = NPCS.find(n => n.id === npcId) || NPCS[0];
    S.npc = npc;
    S.modal = {
      kind: 'npc', kicker: '路边 · 有人', title: npc.name, body: npc.line, wasTraveling: false,
      choices: [
        { label: `布施 ${npc.need} 布施值`, note: '他会记得你，你也会。', cost: { alms: npc.need }, act: () => giveAlms(npc) },
        { label: '合十，继续走', note: '不布施也能走过去。', act: () => R('你把手掌合起来，点了点头。') },
      ],
      after: () => { S.npc = null; },
    };
    UI.renderModal();
  }
  return true;
}

function boot() {
  Scene.init();
  UI.init();

  if (new URLSearchParams(location.search).get('fresh') === '1') clearSave();
  const hadDemo = setupDemo();
  if (!hadDemo) {
    const saved = loadSave();
    if (saved) {
      S = saved;
      UI.soundOn = S.settings.sound !== false;
      const sb = document.getElementById('btnSound');
      if (sb) sb.classList.toggle('off', !UI.soundOn);
    } else {
      UI.soundOn = true;
    }
    UI.showIntro();
  }

  document.addEventListener('pointerdown', () => {
    if (UI.soundOn && (!S || S.settings.sound !== false)) Sound.setEnabled(true);
  }, { once: true });

  let last = performance.now();
  let saveAcc = 0;
  function loop(now) {
    const dt = Math.min(0.35, Math.max(0, (now - last) / 1000));
    last = now;
    simTick(dt);
    Scene.render(dt);
    UI.tick(dt);
    if (S && S.traveling) {
      saveAcc += dt;
      if (saveAcc > 22) { saveAcc = 0; save(); }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

boot();

if (new URLSearchParams(location.search).get('debug') === '1') {
  window.__pilgrim = {
    get S() { return S; },
    get R() { return R; },
    get VOWS() { return VOWS; },
    begin, arrive, save, currentDailyKm, gainBless, newDay, UI,
  };
}
