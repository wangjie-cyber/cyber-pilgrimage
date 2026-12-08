/* ============================================================
   LOGIC — 事件 / 布施 / 交易 / 启程 / 抵达
   ============================================================ */

const NPC_REPLY = {
  kneeler: '他没有接钱，先把手掌合起来，额头触地。然后把钱折好，塞进胸前的布袋。',
  blindman: '他把琴盒推近一点，让你自己放。琴弦又响了一下，像在替他说谢谢。',
  dog: '它低头吃了两口，又抬头看你。你把剩下的糌粑放在石头上，它没有跟上来。',
  oldwoman: '她把转经筒交到你手里，让你替她转了三圈。筒身很暖，像刚从她怀里拿出来。',
  student: '他接过钱，跑去路边的修车摊。链条装回去的时候，他冲你比了个大拇指。',
  tourist: '他的同伴正好赶回来。你还是把钱留下了，他们把随身的一板葡萄糖塞给你。',
  monk: '它用机械的手指接过钱，合十，说：愿你路上少风。胸腔里的诵经声忽然清楚了。',
  child: '他把手串塞进你手里，转身就跑。跑出十几步，又回头喊了一声：谢谢！',
  keeper: '他没收，指了指前面的路，说：那段有落石，走外侧。钱最后被他塞回你口袋。',
  family: '男人接过钱，女人把婴儿抱低一点，让你看了一眼。孩子脸红红的，睡着了。',
  photographer: '他让你看取景器。屏幕里，雪山正在变金。他说，你看，等到了。',
  returner: '他把钱收下，说他许的愿是：明年还能再来。',
  teacher: '她把钱夹进课本里，说正好缺一盒粉笔。山里的孩子，粉笔用得很快。',
  courier: '他愣了一下，说不用不用。你还是塞给他。他骑车走了，背影很快消失在拐弯处。',
};

function weightedPick(list) {
  const total = list.reduce((a, b) => a + (b.w || 1), 0);
  let r = Math.random() * total;
  for (const x of list) { if ((r -= (x.w || 1)) <= 0) return x; }
  return list[list.length - 1];
}

function pickEvent() {
  let pool = EVENTS.filter(e => !e.cond || e.cond(S));
  const recent = S.recent.slice(-4);
  const fresh = pool.filter(e => !recent.includes(e.id));
  const src = fresh.length ? fresh : pool;
  const bad = src.filter(e => e.kind === 'bad');
  const good = src.filter(e => e.kind === 'good');
  const wantGood = Math.random() < 0.42;
  let list = wantGood ? good : bad;
  if (!list.length) list = src;
  return weightedPick(list);
}

function openEvent() {
  if (S.modal || S.finished) return;
  const ev = pickEvent();
  if (!ev) return;
  S.stats.events++;
  S.modal = {
    kind: 'event', evId: ev.id, kicker: ev.kind === 'bad' ? '无常 · 路上的事' : '惊喜 · 路上的事',
    title: ev.title, body: ev.body, wasTraveling: S.traveling,
    choices: ev.choices.map(c => ({ ...c })),
    after: null,
  };
  S.modal.after = () => {
    S.nextEventKm = S.km + rnd(58, 96);
    S.recent.push(ev.id);
    if (S.recent.length > 12) S.recent.shift();
  };
  UI.renderModal();
  save();
}

function openNpc() {
  if (S.modal || S.finished) return;
  const fresh = NPCS.filter(n => !S.codex.npc.includes(n.id));
  const npc = pick(fresh.length ? fresh : NPCS);
  S.npc = npc;
  const canGive = S.alms >= npc.need;
  S.modal = {
    kind: 'npc', kicker: '路边 · 有人', title: npc.name, body: npc.line,
    wasTraveling: S.traveling, npcId: npc.id,
    choices: [
      {
        label: `布施 ${npc.need} 布施值`, note: '他会记得你，你也会。',
        tags: [{ t: `布施 -${npc.need}`, c: 'mag' }, { t: '福报 +', c: 'cyan' }],
        usable: canGive,
        act: () => giveAlms(npc),
      },
      {
        label: '合十，继续走', note: '不布施也能走过去。',
        tags: [{ t: '福报 +5', c: 'cyan' }],
        act: () => { gainBless(5); addLog(`合十 · ${npc.name}`, 'npc'); return RES('你把手掌合起来，点了点头。走过去很远，你还记得他的样子。', [{ label: '福报', v: '+5' }]); },
      },
    ],
    after: () => { S.nextNpcKm = S.km + rnd(32, 62); S.npc = null; },
  };
  UI.renderModal();
  save();
}

function setVow(id) {
  const v = VOWS[id];
  if (!v) return RES('');
  if (S.vow && S.vow.day === S.day) return RES('今日愿已经立过了。明天太阳升起时，可以再选一次。');
  S.vow = { id, day: S.day };
  const add = gainBless(6);
  addLog(`立愿 · ${v.name}`, 'vow');
  if (UI && UI.renderHUD) UI.renderHUD();
  return RES(`你没有焚香，只在路边捡起一块石头，放在玛尼堆上。今天你决定：${v.desc}`, [
    { label: '今日愿', v: v.name }, { label: '福报', v: '+' + add },
  ]);
}

function giveAlms(npc) {
  if (S.alms < npc.need) return RES('你的布施值不够。');
  S.alms -= npc.need;
  S.stats.given += npc.need;
  S.stats.givenCount++;
  const base = npc.need * 1.5 + 6;
  const add = gainBless(base * (vowActive('mercy') ? 1.5 : 1));
  unlockNpc(npc.id);
  addLog(`布施 ${npc.need} · ${npc.name}`, 'npc');
  const rewards = [{ label: '福报', v: '+' + add }, { label: '图鉴', v: npc.name }];
  let extra = '';
  // 偶尔的回礼
  if (Math.random() < 0.22) {
    const left = Object.keys(ITEMS).filter(k => !S.items[k]);
    if (left.length) {
      const id = pick(left);
      S.items[id] = true;
      if (ITEMS[id].charges) S.itemCharges[id] = ITEMS[id].charges;
      extra = `临走时，他把「${ITEMS[id].name}」塞给了你。`;
      rewards.push({ label: '行囊', v: ITEMS[id].name });
    }
  } else if (Math.random() < 0.18) {
    const s = gainSutra();
    if (s) { extra = `他念了一句：${s.line}`; rewards.push({ label: '经文', v: s.name }); }
  }
  return RES((NPC_REPLY[npc.id] || '他收下了。') + (extra ? ' ' + extra : ''), rewards);
}

function applyChoice(choice) {
  if (!S.modal || S.modal.kind === 'result') return;
  if (choice.usable === false) return;
  if (choice.req && !hasItem(choice.req)) return;
  if (choice.charges && itemCharges(choice.req) <= 0) return;
  if (choice.cost && choice.cost.alms && S.alms < choice.cost.alms) return;
  if (choice.cost && choice.cost.bless && S.blessing < choice.cost.bless) return;
  if (choice.cost) {
    if (choice.cost.alms) S.alms -= choice.cost.alms;
    if (choice.cost.bless) S.blessing -= choice.cost.bless;
  }
  const after = S.modal.after;
  const kicker = S.modal.kicker;
  const title = S.modal.title;
  let res;
  try { res = choice.act() || RES(''); } catch (e) { res = RES('风太大了，你什么也没做成。'); }
  S.modal = { kind: 'result', kicker, title: '后来', body: res.text, rewards: res.rewards || [], after, from: title };
  UI.renderModal();
  save();
}

function finishModal() {
  if (!S.modal) return;
  const m = S.modal;
  if (m.kind === 'result' && m.after) { try { m.after(); } catch (e) {} }
  closeModal();
}

function closeModal() {
  if (!S.modal) return;
  const was = S.modal.wasTraveling;
  S.modal = null;
  S.npc = null;
  if (was && !S.finished) S.traveling = true;
  UI.renderAll();
  save();
}

/* ---------- shop ---------- */
function buyItem(id) {
  const it = ITEMS[id];
  if (!it) return;
  if (S.blessing < it.price) { toast('福报不足', `还需要 ${it.price - Math.round(S.blessing)} 福报`, 'amber'); return; }
  S.blessing -= it.price;
  const wasOwned = !!S.items[id];
  S.items[id] = true;
  if (it.charges) S.itemCharges[id] = (S.itemCharges[id] || 0) + it.charges;
  addLog(`${wasOwned ? '补充' : '结缘'} · ${it.name}`, 'item');
  toast(wasOwned ? '补充行囊' : '结缘', it.name + (it.charges ? ` · ${it.charges} 次` : ''), 'cyan');
  UI.renderDrawer();
  UI.renderHUD();
  save();
}

function buyMode(id) {
  const m = MODES[id];
  if (!m || S.modes[id]) return;
  if (S.alms < m.cost) { toast('布施值不足', `还需要 ${Math.ceil(m.cost - S.alms)} 布施值，多走一走`, 'mag'); return; }
  S.alms -= m.cost;
  S.modes[id] = true;
  addLog(`结缘坐骑 · ${m.name}`, 'mode');
  toast('结缘坐骑', m.name + ' · 从此路短了一截', 'mag');
  setMode(id, true);
  UI.renderDrawer();
  save();
}

function setMode(id, silent) {
  if (!S.modes[id]) return false;
  if (S.mode === id) return false;
  S.mode = id;
  addLog(`换乘 · ${MODES[id].name}`, 'mode');
  if (!silent) toast('换乘', MODES[id].name, 'cyan');
  UI.renderHUD();
  UI.renderDrawer && UI.renderDrawer();
  save();
  return true;
}

/* ---------- journey ---------- */
function begin(start, mode) {
  R = buildRoute(start);
  S = newState(start);
  S.settings.sound = UI.soundOn;
  S.settings.speed = 2;
  if (mode && MODES[mode]) S.mode = mode;
  S.traveling = true;
  S.flags.started = true;
  UI.hideIntro();
  UI.renderAll();
  Scene.reset();
  save();
  toast('启程', `${start.name} · 距${CFG.DEST.name} ${fmt0(R.totalKm)} 公里`, 'cyan');
  addLog(`从 ${start.name} 出发，目标是${CFG.DEST.name}。`, 'start');
  addLog('第一步 · 从此刻开始', 'start');
  UI.renderLog();
}

function resumeGame() {
  UI.hideIntro();
  UI.renderAll();
  Scene.reset();
  checkDaily();
  toast('继续行脚', `你停在 ${fmt0(S.km)} 公里处 · ${regionName()}`, 'cyan');
  save();
}

function checkDaily() {
  if (!S) return;
  const today = todayISO();
  if (S.daily.date !== today) {
    S.daily = { date: today, got: true };
    gainBless(18);
    addLog('晨钟 · 今日福报 +18', 'daily');
    setTimeout(() => toast('晨钟', '今日福报 +18 · 山一直在', 'amber'), 900);
  }
}

function regionName() {
  return REGION_NAMES[regionOf(altAt(S.km))];
}

function toggleTravel() {
  if (!S) return;
  if (S.finished) return;
  if (S.modal) return;
  S.traveling = !S.traveling;
  if (S.traveling && !S.flags.started) {
    S.flags.started = true;
    addLog('第一步 · 从此刻开始', 'start');
  }
  UI.updateTravelButton();
  save();
}

function setSpeed(n) {
  if (!S) return;
  S.settings.speed = n;
  UI.updateSpeed();
  save();
}

function simTick(dt) {
  if (!S || S.modal || S.finished) return;
  if (document.body.classList.contains('intro-open')) return;
  if (!S.traveling) return;
  S.stats.playSec += dt;
  advance(dt * S.settings.speed / CFG.SECONDS_PER_DAY);
}

function arrive() {
  if (!S || S.finished) return;
  S.finished = true;
  S.traveling = false;
  S.km = S.totalKm;
  addLog('抵达 · 冈仁波齐', 'arrive');
  S.modal = { kind: 'arrive', wasTraveling: false };
  flashScene(1);
  UI.renderModal();
  UI.renderAll();
  save();
}

function restartJourney() {
  clearSave();
  const root = document.getElementById('overlayRoot');
  if (root) root.innerHTML = '';
  UI.closeDrawer();
  S = null;
  R = null;
  UI.showIntroWelcome();
}
