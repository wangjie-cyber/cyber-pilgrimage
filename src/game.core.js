/* ============================================================
   CORE — 数据 / 地理 / 存档 / 模拟
   朝圣者之路 · CYBER PILGRIMAGE
   ============================================================ */

const CFG = {
  DEST: { name: '冈仁波齐', en: 'MOUNT KAILASH', lon: 81.3119, lat: 31.0675, alt: 6656, baseAlt: 4670 },
  SECONDS_PER_DAY: 60,
  VERSION: 1,
  SAVE_KEY: 'cyber-pilgrim-v1',
};

/* ---------- utils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const pad2 = n => String(n).padStart(2, '0');
const fmt1 = n => Number(n).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt0 = n => Math.round(n).toLocaleString('en-US');
const D2R = Math.PI / 180;

function hav(lat1, lon1, lat2, lon2) {
  const dLat = (lat2 - lat1) * D2R, dLon = (lon2 - lon1) * D2R;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}
function gcPoint(lat1, lon1, lat2, lon2, f) {
  const φ1 = lat1 * D2R, λ1 = lon1 * D2R, φ2 = lat2 * D2R, λ2 = lon2 * D2R;
  const d = 2 * Math.asin(Math.min(1, Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2)));
  if (d < 1e-9) return [lat1, lon1];
  const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
  const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
  const z = A * Math.sin(φ1) + B * Math.sin(φ2);
  return [Math.atan2(z, Math.hypot(x, y)) / D2R, Math.atan2(y, x) / D2R];
}
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function addDaysISO(s, n) {
  const d = new Date(s + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return todayISO(d);
}
function cnDate(s) {
  const d = new Date(s + 'T12:00:00');
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/* ---------- places ---------- */
/* [名称, 省简称, 经度, 纬度, 海拔] */
const CITIES = [
  ['北京','京',116.41,39.90,44],['天津','津',117.20,39.13,5],['石家庄','冀',114.51,38.04,80],
  ['太原','晋',112.55,37.87,800],['呼和浩特','蒙',111.75,40.84,1050],['沈阳','辽',123.43,41.80,45],
  ['长春','吉',125.32,43.82,220],['哈尔滨','黑',126.53,45.80,150],['上海','沪',121.47,31.23,4],
  ['南京','苏',118.80,32.06,20],['杭州','浙',120.16,30.27,14],['合肥','皖',117.28,31.86,30],
  ['福州','闽',119.30,26.08,15],['南昌','赣',115.89,28.68,25],['济南','鲁',117.00,36.65,50],
  ['郑州','豫',113.63,34.75,110],['武汉','鄂',114.30,30.59,23],['长沙','湘',112.94,28.23,63],
  ['广州','粤',113.26,23.13,21],['深圳','粤',114.06,22.55,10],['南宁','桂',108.37,22.82,80],
  ['海口','琼',110.20,20.04,10],['重庆','渝',106.55,29.56,260],['成都','川',104.07,30.67,500],
  ['贵阳','黔',106.63,26.65,1100],['昆明','滇',102.83,25.04,1890],['拉萨','藏',91.14,29.65,3650],
  ['西安','陕',108.94,34.34,400],['兰州','甘',103.83,36.06,1520],['西宁','青',101.78,36.62,2260],
  ['银川','宁',106.23,38.49,1110],['乌鲁木齐','新',87.62,43.82,800],['香港','港',114.17,22.32,20],
  ['苏州','苏',120.62,31.30,10],['无锡','苏',120.31,31.49,10],['宁波','浙',121.55,29.87,10],
  ['温州','浙',120.70,28.00,10],['徐州','苏',117.18,34.26,40],['洛阳','豫',112.45,34.62,150],
  ['开封','豫',114.31,34.80,70],['襄阳','鄂',112.14,32.04,70],['宜昌','鄂',111.29,30.69,60],
  ['岳阳','湘',113.13,29.36,40],['常德','湘',111.70,29.03,40],['张家界','湘',110.48,29.12,180],
  ['怀化','湘',109.98,27.55,200],['桂林','桂',110.29,25.27,150],['柳州','桂',109.41,24.33,90],
  ['大理','滇',100.27,25.61,2000],['丽江','滇',100.23,26.87,2400],['香格里拉','滇',99.71,27.83,3280],
  ['德钦','滇',98.91,28.49,3400],['西双版纳','滇',100.80,22.01,550],['攀枝花','川',101.72,26.58,1100],
  ['西昌','川',102.27,27.89,1550],['雅安','川',103.01,29.98,620],['康定','川',101.96,30.05,2560],
  ['理塘','川',100.27,29.99,4010],['巴塘','川',99.10,30.00,2580],['芒康','藏',98.59,29.68,3870],
  ['昌都','藏',97.17,31.14,3240],['八宿','藏',96.92,30.05,3260],['波密','藏',95.77,29.86,2750],
  ['林芝','藏',94.36,29.65,3040],['山南','藏',91.77,29.24,3560],['日喀则','藏',88.88,29.27,3840],
  ['狮泉河','藏',80.10,32.50,4300],['普兰','藏',81.18,30.29,3900],['叶城','新',77.42,37.88,1350],
  ['喀什','新',75.99,39.47,1290],['和田','新',79.92,37.11,1370],['阿克苏','新',80.26,41.17,1100],
  ['库尔勒','新',86.15,41.76,950],['吐鲁番','新',89.19,42.94,30],['哈密','新',93.51,42.83,740],
  ['敦煌','甘',94.66,40.14,1140],['酒泉','甘',98.49,39.73,1480],['张掖','甘',100.45,38.93,1480],
  ['武威','甘',102.64,37.93,1530],['格尔木','青',94.90,36.40,2780],['德令哈','青',97.37,37.37,2980],
  ['玉树','青',97.01,33.00,3700],['玛多','青',98.20,34.90,4300],['那曲','藏',92.06,31.48,4500],
  ['安多','藏',91.68,32.26,4700],['当雄','藏',91.10,30.47,4200],['日土','藏',79.73,33.38,4250],
  ['仲巴','藏',84.03,29.77,4600],['萨嘎','藏',85.23,29.33,4500],['拉孜','藏',87.63,29.08,4000],
  ['定日','藏',87.12,28.66,4300],['吉隆','藏',85.30,28.85,2800],['樟木','藏',85.98,27.98,2300],
  ['亚东','藏',88.93,27.48,2900],['墨脱','藏',95.33,29.33,1100],['稻城','川',100.30,29.04,3750],
  ['乡城','川',99.80,28.93,2900],['得荣','川',99.28,28.72,2400],['九寨沟','川',103.92,33.26,2400],
  ['松潘','川',103.60,32.65,2850],['若尔盖','川',102.96,33.57,3500],['合作','甘',102.91,35.00,2900],
  ['夏河','甘',102.52,35.20,2900],['同仁','青',102.02,35.52,2500],['共和','青',100.62,36.29,2800],
  ['玛沁','青',100.24,34.48,3720],['达日','青',99.65,33.75,3970],['称多','青',97.28,33.47,3800],
  ['类乌齐','藏',96.60,31.21,3800],['丁青','藏',95.60,31.41,3870],['边坝','藏',94.70,30.93,3600],
  ['比如','藏',93.68,31.48,4000],['嘉黎','藏',93.23,30.64,4500],['工布江达','藏',93.25,29.88,3400],
  ['朗县','藏',93.07,29.04,3200],['加查','藏',92.59,29.14,3200],['曲松','藏',92.20,29.06,4000],
  ['贡嘎','藏',90.98,29.29,3570],['江孜','藏',89.60,28.91,4050],['康马','藏',89.68,28.56,4300],
  ['岗巴','藏',88.52,28.28,4500],['定结','藏',87.77,28.36,4300],['萨迦','藏',88.02,28.90,4300],
  ['昂仁','藏',87.24,29.30,4000],['措勤','藏',85.16,31.02,4700],['改则','藏',84.06,32.30,4500],
  ['革吉','藏',81.96,32.39,4500],['札达','藏',79.80,31.48,3700],['门士','藏',80.70,31.10,4400],
  ['巴嘎','藏',81.20,30.60,4600],['霍尔','藏',81.05,30.85,4600],['塔尔钦','藏',81.30,30.98,4670],
  ['巴音布鲁克','新',84.15,43.03,2500],['伊宁','新',81.32,43.92,770],['克拉玛依','新',84.89,45.60,450],
  ['阿勒泰','新',88.14,47.85,735],['格尔木','青',94.90,36.40,2780],['玉树','青',97.01,33.00,3700],
];

/* [名称, 类型(城/驿/湖/寺/峰/垭), 经度, 纬度, 海拔] */
const LANDMARKS = [
  ['折多山','垭',101.80,30.06,4298],['高尔寺山','垭',101.40,30.05,4412],['剪子弯山','垭',100.90,30.00,4659],
  ['卡子拉山','垭',100.60,30.03,4718],['海子山','垭',99.60,29.92,4500],['宗拉山','垭',99.30,29.80,4150],
  ['拉乌山','垭',98.90,29.72,4370],['觉巴山','垭',98.30,29.75,3911],['东达山','垭',98.00,29.72,5130],
  ['业拉山','垭',97.20,30.05,4658],['安久拉山','垭',96.70,29.70,4468],['色季拉山','垭',94.60,29.62,4728],
  ['米拉山','垭',92.30,29.80,5013],['岗巴拉山','垭',90.70,29.10,4990],['加乌拉山','垭',86.90,28.50,5210],
  ['昆仑山口','垭',94.00,35.60,4768],['风火山','垭',92.90,34.70,5010],['唐古拉山口','垭',91.00,32.90,5231],
  ['界山达坂','垭',80.30,34.60,5347],['麻扎达坂','垭',77.30,36.20,4960],['黑卡达坂','垭',77.50,36.80,4930],
  ['库地达坂','垭',77.30,37.50,3150],['冈仁波齐','峰',81.31,31.07,6656],['玛旁雍措','湖',81.45,30.70,4588],
  ['纳木错','湖',90.60,30.70,4718],['羊卓雍措','湖',90.70,29.00,4441],['然乌湖','湖',96.80,29.50,3850],
  ['巴松措','湖',93.90,30.00,3480],['米堆冰川','峰',95.90,29.45,3800],['珠峰大本营','峰',86.85,28.15,5200],
  ['古格遗址','寺',79.70,31.40,3700],['扎什伦布寺','寺',88.88,29.27,3840],['布达拉宫','寺',91.12,29.66,3700],
  ['大昭寺','寺',91.13,29.65,3650],['色拉寺','寺',91.15,29.70,3700],['塔尔寺','寺',101.57,36.49,2670],
  ['拉卜楞寺','寺',102.51,35.19,2900],['强巴林寺','寺',97.17,31.14,3240],['孜珠寺','寺',96.60,31.30,4400],
  ['茶马古道','驿',102.00,30.00,900],['唐蕃古道','驿',101.00,34.00,2200],['昆仑圣泉','湖',94.20,35.80,3700],
  ['班公湖','湖',79.90,33.60,4240],['拉昂错','湖',81.20,30.40,4570],['希夏邦马峰','峰',85.78,28.35,8027],
  ['卓奥友峰','峰',86.10,28.10,8201],['南迦巴瓦','峰',95.06,29.63,7782],['贡嘎山','峰',101.88,29.60,7556],
  ['四姑娘山','峰',102.90,31.08,6250],['雀儿山','垭',99.10,31.80,5050],['雀儿山垭口','垭',99.05,31.78,4916],
  ['妥乐村','驿',104.60,26.10,1800],['丙察察','驿',98.60,27.90,2200],['怒江七十二拐','垭',97.30,30.10,4618],
];

const ALL_PLACES = CITIES.map(([name, prov, lon, lat, alt]) => ({ name, prov, lon, lat, alt, type: '城' }))
  .concat(LANDMARKS.map(([name, type, lon, lat, alt]) => ({ name, prov: '', lon, lat, alt, type })));

const GATEWAYS = ['上海', '北京', '成都', '昆明', '西安', '乌鲁木齐', '拉萨', '广州', '香港'];

/* ---------- modes ---------- */
const MODES = {
  walk:    { id:'walk',    name:'徒步',   sigil:'步', en:'ON FOOT',   kmDay:40,  alms:1.00, cost:0,    desc:'一步一布施。走得慢，但每一公里都算数。' },
  bike:    { id:'bike',    name:'自行车', sigil:'骑', en:'BICYCLE',   kmDay:100, alms:0.32, cost:260,  desc:'轮子转得快，路边的人退得也快。' },
  horse:   { id:'horse',   name:'马',     sigil:'马', en:'HORSE',     kmDay:75,  alms:0.24, cost:420,  desc:'马背上的风，比走路时更像自由。' },
  ox:      { id:'ox',      name:'牛车',   sigil:'牛', en:'OX CART',   kmDay:45,  alms:0.72, cost:300,  desc:'慢，但稳。车上能装下整个家。' },
  trike:   { id:'trike',   name:'三轮车', sigil:'三', en:'TRICYCLE',  kmDay:110, alms:0.30, cost:620,  desc:'铁皮棚子挡雨，也挡住了半条路的风景。' },
  tractor: { id:'tractor', name:'拖拉机', sigil:'拖', en:'TRACTOR',   kmDay:150, alms:0.12, cost:900,  desc:'最快，也最吵。路人听不见你的布施。' },
};

/* ---------- items ---------- */
const ITEMS = {
  cloak:    { id:'cloak',    name:'防风斗篷',   sigil:'篷', price:60,  desc:'把横风挡在布外面。大风减速减半。' },
  umbrella: { id:'umbrella', name:'油纸伞',     sigil:'伞', price:45,  desc:'雨落在纸上，像有人在敲木鱼。暴雨、冰雹减速减半。' },
  stove:    { id:'stove',    name:'铜暖炉',     sigil:'炉', price:80,  desc:'一小块烧红的炭，能救回一根手指。暴雪、寒潮、失温减半。' },
  rope:     { id:'rope',     name:'绳索与冰镐', sigil:'绳', price:100, desc:'塌方与冰河前，多一条退路。灾害休整时间减半。' },
  stick:    { id:'stick',    name:'打狗棒',     sigil:'杖', price:50,  desc:'不打好狗，只挡住它。狗咬事件免疫。' },
  oxygen:   { id:'oxygen',   name:'氧气瓶',     sigil:'氧', price:120, charges:3, desc:'海拔四千米以上的第二口气。高反免疫，3 次。' },
  patch:    { id:'patch',    name:'补胎工具',   sigil:'胎', price:40,  desc:'自行车与三轮的命。爆胎免疫。' },
  wrench:   { id:'wrench',   name:'修车工具',   sigil:'修', price:70,  desc:'拧紧一颗松掉的螺丝，也拧紧一天的心情。抛锚免疫。' },
  power:    { id:'power',    name:'充电宝',     sigil:'电', price:55,  desc:'赛博朝圣的续命丹。断电事件免疫。' },
  map:      { id:'map',      name:'经幡地图',   sigil:'图', price:65,  desc:'风把经幡吹向哪里，路就在哪里。迷路免疫。' },
  lamp:     { id:'lamp',     name:'头灯',       sigil:'灯', price:35,  desc:'夜里也有自己的小太阳。夜间不再减速。' },
  prayer:   { id:'prayer',   name:'转经筒',     sigil:'筒', price:150, desc:'每转一圈，福报多一点。福报获取 +20%。' },
  ghee:     { id:'ghee',     name:'酥油茶壶',   sigil:'茶', price:75,  desc:'每天清晨一碗，腿脚更暖。每日速度 +8%。' },
};

/* ---------- weather ---------- */
const WEATHERS = {
  clear:    { id:'clear',    name:'晴',    sigil:'晴', speed:1.00, counter:null,      sky:0 },
  cloud:    { id:'cloud',    name:'多云',  sigil:'云', speed:0.98, counter:null,      sky:1 },
  rain:     { id:'rain',     name:'小雨',  sigil:'雨', speed:0.82, counter:'umbrella',sky:2 },
  storm:    { id:'storm',    name:'暴雨',  sigil:'暴', speed:0.66, counter:'umbrella',sky:3 },
  wind:     { id:'wind',     name:'大风',  sigil:'风', speed:0.76, counter:'cloak',   sky:4 },
  snow:     { id:'snow',     name:'小雪',  sigil:'雪', speed:0.78, counter:'stove',   sky:5 },
  blizzard: { id:'blizzard', name:'暴雪',  sigil:'暴', speed:0.52, counter:'stove',   sky:6 },
  sand:     { id:'sand',     name:'沙尘',  sigil:'沙', speed:0.70, counter:'cloak',   sky:7 },
  hail:     { id:'hail',     name:'冰雹',  sigil:'雹', speed:0.62, counter:'umbrella',sky:8 },
  fog:      { id:'fog',      name:'大雾',  sigil:'雾', speed:0.86, counter:'map',     sky:9 },
  cold:     { id:'cold',     name:'寒潮',  sigil:'寒', speed:0.80, counter:'stove',   sky:10 },
  heat:     { id:'heat',     name:'酷暑',  sigil:'暑', speed:0.85, counter:'umbrella',sky:11 },
};

const REGION_NAMES = { plain:'平原', hill:'丘陵', mtn:'山地', plateau:'高原', snow:'雪山' };

/* ---------- titles ---------- */
const TITLES = [
  [0, '香客'], [100, '行者'], [300, '苦行者'], [600, '转经人'],
  [1000, '朝圣者'], [1600, '雪山客'], [2200, '高原魂'], [2800, '近山者'], [3000, '转山人'],
];

/* ---------- sutra ---------- */
const SUTRA = [
  { id:'s1', name:'布施', line:'布施者，先渡己心。' },
  { id:'s2', name:'持戒', line:'持戒者，于无人处见己。' },
  { id:'s3', name:'忍辱', line:'忍辱者，把风雪咽成灯火。' },
  { id:'s4', name:'精进', line:'精进者，一步即是千里。' },
  { id:'s5', name:'禅定', line:'禅定者，听心跳与山的呼吸同频。' },
  { id:'s6', name:'智慧', line:'智慧者，知路远而不问归期。' },
  { id:'s7', name:'无常', line:'无常者，云散云聚皆是朝圣。' },
  { id:'s8', name:'无我', line:'无我者，把名字留在山下。' },
  { id:'s9', name:'慈悲', line:'慈悲者，为陌生人留一盏灯。' },
];

/* ---------- npcs ---------- */
const NPCS = [
  { id:'kneeler', name:'磕长头的老人', sigil:'拜', role:'同行者', need:20,
    line:'他从青海来，额头有一块磨白的茧。他说，他替全村人磕。' },
  { id:'blindman', name:'盲人琴师', sigil:'琴', role:'卖艺人', need:15,
    line:'他拉一首没有名字的曲子。琴盒里散着几张皱掉的纸币。' },
  { id:'dog', name:'瘸腿的流浪狗', sigil:'犬', role:'众生', need:10,
    line:'它跟了你两公里，停在玛尼堆旁边，用三条腿坐下。' },
  { id:'oldwoman', name:'转经的老阿妈', sigil:'经', role:'转经人', need:25,
    line:'她的转经筒卡住了，轴心磨得发亮。她说，转不动了，就想找个人替她转一会儿。' },
  { id:'student', name:'骑行的学生', sigil:'骑', role:'旅人', need:30,
    line:'车链断了，工具箱是空的。他离家还有四百公里，车把上绑着一面小旗。' },
  { id:'tourist', name:'高反的游客', sigil:'喘', role:'旅人', need:40,
    line:'嘴唇发紫，坐在路边吸氧。他的同伴去镇上找车，已经三个小时。' },
  { id:'monk', name:'赛博僧侣', sigil:'机', role:'机械', need:20,
    line:'一台人形机器人在充电桩旁合十。太阳能板碎了半边，胸腔里循环着一段古老的诵经声。' },
  { id:'child', name:'卖手串的孩子', sigil:'珠', role:'孩子', need:10,
    line:'手串是塑料的，他坚持说是菩提。他说，卖完这串就回家写作业。' },
  { id:'keeper', name:'守路工', sigil:'路', role:'守路人', need:35,
    line:'一个人在四千五百米的路段守了二十年。他认得每一块会松动的石头。' },
  { id:'family', name:'朝圣的一家人', sigil:'家', role:'同行者', need:50,
    line:'母亲背着婴儿，婴儿在发烧。男人把最后半壶水递给路过的人。' },
  { id:'photographer', name:'等金山的摄影者', sigil:'影', role:'旅人', need:15,
    line:'三脚架断了一条腿，他还在等一场日照金山。已经等了四天。' },
  { id:'returner', name:'还愿的男人', sigil:'愿', role:'还愿者', need:20,
    line:'三年前他来过一次，许了一个愿。今年生意赔了，他还是来了。' },
  { id:'teacher', name:'乡小的老师', sigil:'书', role:'教书人', need:30,
    line:'背着一包课本，走了两天山路。孩子们的学校在云的下面。' },
  { id:'courier', name:'送药的骑手', sigil:'药', role:'赶路人', need:25,
    line:'保温箱里是给山上一位老人的药。他的电瓶车没电了，离村子还有八公里。' },
];

/* ---------- events ---------- */
function RES(text, rewards) { return { text, rewards: rewards || [] }; }

const EVENTS = [
  /* ------- 困难 ------- */
  {
    id:'wind', kind:'bad', w:9, title:'横风过境',
    body:'山口的风像一堵看不见的墙。经幡被扯成直线，你的帽檐在抖，脚下的碎石开始往一个方向跑。',
    choices:[
      { label:'压低身形，硬走', note:'速度 -28%，持续约两天', tags:[{t:'减速', c:'off'}],
        act(){ addBuff(0.72, 85, '横风'); return RES('你把身体压成一张弓。风从背上跨过去，像跨过一块石头。'); } },
      { label:'找背风的岩窝歇脚', note:'休整约 8 小时', tags:[{t:'休整', c:'off'}],
        act(){ rest(0.33); return RES('岩窝里有一小片干地。你抱着膝盖坐了一会儿，听见风在外面找不到你。'); } },
      { label:'支起防风斗篷', req:'cloak', note:'斗篷挡住大半横风', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('斗篷撑起来的一瞬，风被分成两股，从你两边绕过去。你像一块被水流绕开的礁石。'); } },
    ],
  },
  {
    id:'storm', kind:'bad', w:8, title:'暴雨切断山脊',
    body:'云像被撕开的墨。雨点砸在石头上碎成雾，前方的路基开始渗水，鞋底踩下去会陷半寸。',
    choices:[
      { label:'冒雨前行', note:'速度 -35%，有小概率失温', tags:[{t:'减速', c:'off'}],
        act(){
          addBuff(0.65, 80, '暴雨');
          if (Math.random() < 0.22) { rest(0.5); return RES('雨把体温一点点偷走。你在一处牧屋下抖了半个下午，才把手指重新找回来。', [{label:'状态', v:'轻度失温'} ]); }
          return RES('雨顺着领口灌进来。你索性不躲了，走得像一块被水磨亮的石头。');
        } },
      { label:'躲进路边的牧屋', note:'休整约 12 小时，等雨过去', tags:[{t:'休整', c:'off'}],
        act(){ rest(0.5); return RES('牧屋里有牛粪火的味道。你烘干袜子，看雨在门外织成一张帘子。'); } },
      { label:'撑开油纸伞', req:'umbrella', note:'伞面挡雨，减速减半', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('雨落在油纸上，声音很闷，像有人在很远的地方敲木鱼。你走得比雨慢一点。'); } },
    ],
  },
  {
    id:'blizzard', kind:'bad', w:6, title:'雪线之上',
    body:'雪不是落下来的，是横着飞过来的。能见度只剩三米，你的睫毛结了冰，呼吸在围巾上结出一圈白霜。',
    choices:[
      { label:'继续向上', note:'速度 -45%，有失温风险', tags:[{t:'减速', c:'off'}, {t:'风险', c:'mag'}],
        act(){
          addBuff(0.55, 80, '暴雪');
          if (Math.random() < 0.35) { rest(1); return RES('你在一处岩壁下挖了个雪窝，裹着所有衣服熬到天亮。那一夜很长，像一辈子。', [{label:'状态', v:'失温 · 休整 1 天'} ]); }
          return RES('你盯着自己前脚踩出的坑，一步一步往里走。雪很快把脚印填平，像什么都没发生过。');
        } },
      { label:'扎营，等雪停', note:'休整 1 天', tags:[{t:'休整', c:'off'}],
        act(){ rest(1); return RES('帐篷被雪压得低下去。你煮了一壶雪水，喝出一股铁的味道。第二天中午，天开了。'); } },
      { label:'升起铜暖炉', req:'stove', note:'暖炉护住心口，减速减半', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('一小块炭在手心里红着。你把暖炉塞进怀里，像揣着一只很小的兽。'); } },
    ],
  },
  {
    id:'mudslide', kind:'bad', w:7, title:'泥石流',
    body:'半边山塌了下来。黄泥裹着石头漫过路面，电线杆斜着插在泥里。前面的路，断了。',
    choices:[
      { label:'翻山绕行', note:'绕路 22 公里，休整半天', tags:[{t:'绕路', c:'off'}],
        act(){ S.stats.extraKm += 22; rest(hasItem('rope') ? 0.25 : 0.5); return RES('你从塌方的上沿翻过去，多走了二十二公里。鞋里灌满泥，每一步都重得像在还债。'); } },
      { label:'等抢通', note:'休整 1.5 天；有绳索冰镐则减半', tags:[{t:'休整', c:'off'}],
        act(){ rest(hasItem('rope') ? 0.75 : 1.5); return RES('你在警戒线外坐了一天半。推土机的声音从很远的地方传来，像一头困兽在喘。'); } },
      { label:'请当地向导带路', cost:{ bless:60 }, note:'花 60 福报，从山脊小路穿过去', tags:[{t:'福报 -60', c:'mag'}],
        act(){ return RES('向导是个沉默的藏族男人。他带你走了一条只有羊知道的路，临走时指了指山，说了一句你听不懂的话。'); } },
    ],
  },
  {
    id:'dog', kind:'bad', w:7, title:'獒',
    body:'一条铁包金从玛尼堆后面窜出来，喉咙里滚着雷。它不叫，只是盯着你，尾巴绷成一条直线。',
    choices:[
      { label:'举起打狗棒', req:'stick', note:'挡住它，不伤它', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('你把棒子横在身前，慢慢后退。它跟了十几步，最后在界碑边停下，看你走远。'); } },
      { label:'把糌粑扔过去', cost:{ alms:18 }, note:'布施值 -18', tags:[{t:'布施 -18', c:'mag'}],
        act(){ return RES('糌粑在空中散开。它低头去闻，你趁机走过去。回头看，它正坐在路中间吃，像一尊小神。'); } },
      { label:'转身就跑', note:'有概率被咬，被咬则休整 2 天', tags:[{t:'风险', c:'mag'}],
        act(){
          if (Math.random() < 0.45) {
            rest(2);
            if (S.blessing >= 40) { S.blessing -= 40; return RES('小腿被撕开一道口子。你搭车到镇上打了疫苗，花了 40 福报，躺了两天。', [{label:'福报', v:'-40'} ]); }
            S.alms -= Math.min(S.alms, 30);
            return RES('小腿被撕开一道口子。没有疫苗，你用酒精烧了烧刀，咬着毛巾处理了伤口，躺了两天。', [{label:'布施值', v:'-30'} ]); }
          return RES('你跑得比想象中快。它追到路口就停了，回头看一眼，像在笑你。');
        } },
    ],
  },
  {
    id:'altitude', kind:'bad', w:7, cond: s => altAt(s.km) > 3700, title:'空气变薄',
    body:'海拔四千七百米。你数着自己的心跳，像数一串不听话的念珠。太阳穴一下一下地跳。',
    choices:[
      { label:'吸氧', req:'oxygen', charges:true, note:'消耗 1 次氧气', tags:[{t:'道具', c:'cyan'}],
        act(){ useCharge('oxygen'); return RES('氧气冲进肺里，世界重新有了边缘。你坐着吸了十分钟，站起来时像换了一副身体。'); } },
      { label:'放慢脚步', note:'速度 -30%，持续约三天', tags:[{t:'减速', c:'off'}],
        act(){ addBuff(0.7, 120, '高反'); return RES('你把每一步拆成两半来走。心跳慢慢退回胸腔里，不再敲耳朵。'); } },
      { label:'下撤休整', note:'休整 2 天', tags:[{t:'休整', c:'off'}],
        act(){ rest(2); return RES('你退到低处的一个道班。屋里有一张床，你睡得像一块沉下去的石头。'); } },
    ],
  },
  {
    id:'flat', kind:'bad', w:5, cond: s => (s.mode === 'bike' || s.mode === 'trike'), title:'爆胎',
    body:'后轮在碎石上发出闷响，像谁在很远的地方叹了口气。车圈碾过地面，发出金属的哀鸣。',
    choices:[
      { label:'蹲下来补胎', req:'patch', note:'补胎工具派上用场', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('你撬开外胎，摸到那枚细小的铁刺。补胎胶的味道很难闻，但轮子重新鼓起来的时候，你笑了。'); } },
      { label:'搭一段顺风车', cost:{ bless:35 }, note:'花 35 福报，前进 30 公里', tags:[{t:'福报 -35', c:'mag'}, {t:'前进 30km', c:'cyan'}],
        act(){ addProgress(30); return RES('一辆皮卡停下来。司机帮你把车扔进后斗，说前面三十公里都是碎石路。你坐在车斗里，看山往后跑。', [{label:'前进', v:'+30 km'} ]); } },
      { label:'推着车走', note:'速度 -50%，持续约两天', tags:[{t:'减速', c:'off'}],
        act(){ addBuff(0.5, 60, '推车'); return RES('你推着车走，链条在地上拖出一路火星。两天后遇到一个修车摊，老板摇头说，你这车也是拼的。'); } },
    ],
  },
  {
    id:'breakdown', kind:'bad', w:5, cond: s => (s.mode === 'tractor' || s.mode === 'trike' || s.mode === 'ox'), title:'抛锚',
    body:'发动机咳了两声，熄了。四周只有风和经幡。你坐在驾驶位上，听见自己的呼吸在铁皮里回响。',
    choices:[
      { label:'拿出修车工具', req:'wrench', note:'修车工具免疫抛锚', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('是一根松掉的油管。你拧紧它，擦了擦手上的油，发动机重新活过来，声音像一个老人清了清嗓子。'); } },
      { label:'等路过的车', note:'休整 1 天', tags:[{t:'休整', c:'off'}],
        act(){ rest(1); return RES('你等了一整天。傍晚有一辆货车停下来，司机用一根绳子把你的车拖到了下一个镇子。'); } },
      { label:'弃车，重新徒步', note:'回到徒步，车以后还能取回', tags:[{t:'换徒步', c:'off'}],
        act(){ setMode('walk', true); return RES('你把车推到路边，锁好，留了一张纸条。然后背上包，继续走。脚踩在地上的感觉，居然有点陌生。'); } },
    ],
  },
  {
    id:'lost', kind:'bad', w:6, cond: s => altAt(s.km) > 2500, title:'岔路',
    body:'雾把山吞了。三条路，三条都像真的。手机上的箭头在原地打转，像一只找不到方向的虫。',
    choices:[
      { label:'展开经幡地图', req:'map', note:'地图免疫迷路', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('地图上的经幡线在雾里微微发亮。你顺着它走，二十分钟后听见了水声。'); } },
      { label:'问放牧的孩子', cost:{ alms:12 }, note:'布施值 -12', tags:[{t:'布施 -12', c:'mag'}],
        act(){ return RES('孩子指了指最不像路的那条。你走过去，果然是对的。他收下钱，转身跑向一群牦牛。'); } },
      { label:'跟着牦牛走', note:'一半概率绕路，一半概率走对', tags:[{t:'风险', c:'mag'}],
        act(){
          if (Math.random() < 0.5) { S.stats.extraKm += 18; rest(0.3); return RES('牦牛带你绕了十八公里的山坳。你跟着它们，最后从另一条沟里钻了出来。', [{label:'绕路', v:'+18 km'} ]); }
          return RES('牦牛走的路比地图还准。你跟着它们翻过垭口，看见了远处的经幡。');
        } },
    ],
  },
  {
    id:'cold', kind:'bad', w:5, cond: s => altAt(s.km) > 3300, title:'失温',
    body:'手指先是不听使唤，然后是牙齿。你意识到，笑是不好的征兆。风从衣服的每一条缝里钻进来。',
    choices:[
      { label:'扎营生火', note:'休整 12 小时', tags:[{t:'休整', c:'off'}],
        act(){ rest(0.5); return RES('你捡了半袋干牛粪，火苗很小，但够了。你把湿袜子贴在火边烤，闻到一股羊毛的焦味。'); } },
      { label:'用铜暖炉', req:'stove', note:'暖炉护住心口', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('暖炉贴在胸口，热量一点点渗进去。你走了两个小时，手指才重新长回自己身上。'); } },
      { label:'继续走，走起来就暖了', note:'40% 概率生病，休整 3 天', tags:[{t:'风险', c:'mag'}],
        act(){
          if (Math.random() < 0.4) { rest(3); return RES('你在第二天早上起不来床。道班的师傅给你灌了姜汤，你烧了三天，梦见自己变成了一块冰。', [{label:'状态', v:'生病 · 休整 3 天'} ]); }
          return RES('你走得很快，快到自己都害怕。半小时后，身体重新烧起来，像一台被强行启动的旧机器。');
        } },
    ],
  },
  {
    id:'sand', kind:'bad', w:4, cond: s => altAt(s.km) < 3300, title:'沙墙',
    body:'戈壁起风，天变成一块脏掉的铜。沙子打在脸上像细针，远处的山只剩下一个影子。',
    choices:[
      { label:'戴上防风斗篷', req:'cloak', note:'斗篷挡住沙尘', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('你把斗篷的帽子压到眉毛，只留一条缝看路。沙子在布外面沙沙地走，像一群赶路的小虫。'); } },
      { label:'背风蹲守', note:'休整约 8 小时', tags:[{t:'休整', c:'off'}],
        act(){ rest(0.33); return RES('你蹲在一块风蚀岩后面，吃了半块压缩饼干。风停的时候，你从头发里抖出半斤沙。'); } },
    ],
  },
  {
    id:'hail', kind:'bad', w:4, title:'冰雹',
    body:'豆大的冰粒砸在驮包上，像有人在天上撒石子。路面很快白了一层，踩上去咯吱响。',
    choices:[
      { label:'护住头，快走', note:'速度 -30%，持续约一天', tags:[{t:'减速', c:'off'}],
        act(){ addBuff(0.7, 40, '冰雹'); return RES('你用背包顶在头上，跑了一公里。冰雹在包上敲出密集的鼓点，像一场没有观众的演出。'); } },
      { label:'钻到岩壁下', note:'休整约 6 小时', tags:[{t:'休整', c:'off'}],
        act(){ rest(0.25); return RES('岩壁下已经有一只冻僵的旱獭。你把它挪到里面一点，和它一起等天晴。'); } },
      { label:'撑开油纸伞', req:'umbrella', note:'伞面挡住冰雹', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('伞面被砸得砰砰响，但没有破。你举着它走，像举着一面不太结实的盾。'); } },
    ],
  },
  {
    id:'battery', kind:'bad', w:5, cond: s => s.km > 150, title:'离线',
    body:'充电宝最后一点电量耗尽。屏幕黑下去，导航、经幡、音乐一起消失。世界突然很安静。',
    choices:[
      { label:'换一块充电宝', req:'power', note:'充电宝免疫断电', tags:[{t:'道具', c:'cyan'}],
        act(){ return RES('屏幕重新亮起来的时候，你居然松了一口气。原来你已经习惯了那根看不见的线。'); } },
      { label:'向货车司机借电', cost:{ bless:25 }, note:'福报 -25', tags:[{t:'福报 -25', c:'mag'}],
        act(){ return RES('司机把逆变器插上，你的手机在驾驶室里充了半小时。他请你喝了一杯很甜的茶。'); } },
      { label:'关掉设备，用脚记路', note:'速度 -20%，持续约一天', tags:[{t:'减速', c:'off'}],
        act(){ addBuff(0.8, 60, '离线'); return RES('你把手机塞进包底。路突然变得很大，风声、水声、自己的脚步声，全都回来了。'); } },
    ],
  },
  {
    id:'flood', kind:'bad', w:4, cond: s => altAt(s.km) > 3000, title:'冰河',
    body:'融水把路面漫成一条河，水底的石头上结着薄冰。水流很急，声音像一匹马在远处跑。',
    choices:[
      { label:'直接涉水', note:'一半概率湿鞋，速度下降', tags:[{t:'风险', c:'mag'}],
        act(){
          if (Math.random() < 0.5) { addBuff(0.75, 60, '湿鞋'); return RES('水比想象中深，没过膝盖。你上岸后鞋里灌满了冰水，走了两个小时才暖回来。', [{label:'减速', v:'2 天'} ]); }
          return RES('你踩着石头跳过去，只在岸上留下两串湿脚印。回头看，河已经把脚印冲掉了。');
        } },
      { label:'绕到上游浅滩', note:'绕路 8 公里，休整 4 小时', tags:[{t:'绕路', c:'off'}],
        act(){ S.stats.extraKm += 8; rest(0.15); return RES('上游有一片浅滩。你脱鞋过去，脚底被冰水刺得发麻，但安全。'); } },
      { label:'请牦牛驮过去', cost:{ alms:20 }, note:'布施值 -20', tags:[{t:'布施 -20', c:'mag'}],
        act(){ return RES('牧民把牦牛牵过来，你抓着牛尾巴过了河。牛背上的鞍子湿了，他摆摆手说没事。'); } },
    ],
  },

  /* ------- 惊喜 ------- */
  {
    id:'hotspring', kind:'good', w:8, title:'野温泉',
    body:'河滩上冒着白汽，硫磺味像一枚旧硬币。水温刚好，水底的石头被矿物质染成锈红色。',
    choices:[
      { label:'泡一会儿', note:'速度 +15%，持续三天；福报 +20', tags:[{t:'加速', c:'cyan'}, {t:'福报 +20', c:'mag'}],
        act(){ addBuff(1.15, 120, '温泉'); gainBless(20); rest(0.15); return RES('你脱了鞋，把脚放进水里。那一瞬间，所有走路的疼都从脚底退到很远的地方。', [{label:'福报', v:'+20'} ]); } },
      { label:'赶路，回头再说', note:'轻微福报 +5', tags:[{t:'福报 +5', c:'mag'}],
        act(){ gainBless(5); return RES('你回头看了一眼那团白汽，继续走。有些好东西，错过了也会在心里冒一会儿热气。'); } },
    ],
  },
  {
    id:'companion', kind:'good', w:8, title:'同行者',
    body:'一个磕长头的人从后面赶上来。他的护膝磨穿了，额头有一块常年磨出的茧。他说：一起走一段？',
    choices:[
      { label:'一起走', note:'速度 +20%，持续约三天', tags:[{t:'加速', c:'cyan'}],
        act(){ addBuff(1.2, 100, '同行'); gainBless(15); unlockNpc('kneeler'); return RES('他三步一磕，你按自己的节奏走。你们不说话，但休息的时候，他分给你一块糌粑。', [{label:'福报', v:'+15'} ]); } },
      { label:'各自走', note:'福报 +8', tags:[{t:'福报 +8', c:'mag'}],
        act(){ gainBless(8); return RES('他冲你点点头，先走了。他的背影在公路上一起一伏，像一截被风吹动的经幡。'); } },
    ],
  },
  {
    id:'nomad', kind:'good', w:7, title:'牧人的帐篷',
    body:'牛粪火很旺，老阿妈把酥油茶倒进你碗里，茶面上浮着一层金色的光。帐篷外，牦牛在雪地里拱草。',
    choices:[
      { label:'喝一碗再走', note:'布施值 +30，速度 +10%，休整片刻', tags:[{t:'布施 +30', c:'cyan'}, {t:'加速', c:'cyan'}],
        act(){ S.alms += 30; addBuff(1.1, 60, '酥油茶'); rest(0.12); return RES('茶很咸，很烫。你喝完，老阿妈又给你添满。你把碗捧在手里，舍不得放下。', [{label:'布施值', v:'+30'} ]); } },
      { label:'合十谢过', note:'福报 +15', tags:[{t:'福报 +15', c:'mag'}],
        act(){ gainBless(15); return RES('你把手掌合起来，她笑着摆手。走出很远，你还闻得到牛粪火的味道。'); } },
    ],
  },
  {
    id:'rainbow', kind:'good', w:6, title:'雨后',
    body:'云裂开一道缝，彩虹从山这头搭到山那头。你想起某个很久没联系的人，连他的声音都记不清了。',
    choices:[
      { label:'停下来看', note:'福报 +30', tags:[{t:'福报 +30', c:'mag'}],
        act(){ gainBless(30); return RES('你站在路边，看了整整十分钟。彩虹慢慢淡下去，像有人把一幅画收走了。', [{label:'福报', v:'+30'} ]); } },
      { label:'拍下来', note:'福报 +15，解锁一张明信片素材', tags:[{t:'福报 +15', c:'mag'}],
        act(){ gainBless(15); S.flags.rainbow = true; return RES('你举着手机找了半天角度，最后拍到的只有半截。但你知道，另外半截在你眼睛里。', [{label:'福报', v:'+15'} ]); } },
    ],
  },
  {
    id:'sutra', kind:'good', w:6, title:'石缝里的经书',
    body:'一页被雨泡软的经书卡在石缝里，字迹晕开，像有人在纸上哭过。纸边被风掀起来，又落回去。',
    choices:[
      { label:'收进怀里', note:'获得一枚经文碎片', tags:[{t:'经文 +1', c:'cyan'}],
        act(){ const got = gainSutra(); gainBless(20); return RES(got ? '你把那页纸夹进笔记本。字已经看不清了，但你记住了它被风掀起来的样子。' : '你已经有这一页了。你还是把它抚平，夹回原处。', got ? [{label:'经文', v:'+1'}, {label:'福报', v:'+20'}] : [{label:'福报', v:'+20'} ]); } },
      { label:'放回原处', note:'福报 +25', tags:[{t:'福报 +25', c:'mag'}],
        act(){ gainBless(25); return RES('你把纸抚平，重新塞回石缝。风会接着读它。'); } },
    ],
  },
  {
    id:'theophany', kind:'good', w:5, cond: s => s.km > R.totalKm * 0.55, title:'神山显影',
    body:'云层忽然退开。金字塔形的山体在夕阳里亮了一瞬，像有人在天边划着一根火柴。四面的雪脊同时亮起来。',
    choices:[
      { label:'跪下', note:'福报 +120，解锁圣迹', tags:[{t:'福报 +120', c:'mag'}],
        act(){ gainBless(120); unlockSite('冈仁波齐'); flashScene(1); return RES('你跪在碎石上。膝盖很疼，但你没有起来。那一刻，你觉得山在看你，而你只是恰好抬头。', [{label:'福报', v:'+120'} ]); } },
      { label:'站着看', note:'福报 +40', tags:[{t:'福报 +40', c:'mag'}],
        act(){ gainBless(40); flashScene(0.6); return RES('你站着，手插在口袋里，像一个路过的人。但你的呼吸慢了半拍。', [{label:'福报', v:'+40'} ]); } },
    ],
  },
  {
    id:'tailwind', kind:'good', w:7, title:'顺风',
    body:'风从背后推着你，经幡全部朝向同一个方向。云跑得很快，影子在地上追着你走。',
    choices:[
      { label:'借风赶路', note:'速度 +30%，持续约两天', tags:[{t:'加速', c:'cyan'}],
        act(){ addBuff(1.3, 80, '顺风'); return RES('你几乎不用使劲。风把背包鼓成一张帆，你走得像个被放出去的风筝。'); } },
      { label:'停下来，让风过去', note:'福报 +10', tags:[{t:'福报 +10', c:'mag'}],
        act(){ gainBless(10); return RES('你站在路边，让风从耳边过去。它带走了一点什么，你说不清。'); } },
    ],
  },
  {
    id:'ride', kind:'good', w:6, cond: s => s.km > 40, title:'老乡的拖拉机',
    body:'拖拉机斗里堆着青稞，司机拍了拍身边的空位。他要去前面的乡，顺路。',
    choices:[
      { label:'搭一程', note:'前进 35 公里', tags:[{t:'前进 35km', c:'cyan'}],
        act(){ addProgress(35); return RES('你坐在青稞袋上，颠得像一袋土豆。司机大声说话，风把他的话吹散，你只听懂了“前面”。', [{label:'前进', v:'+35 km'} ]); } },
      { label:'谢过，继续走', note:'福报 +10', tags:[{t:'福报 +10', c:'mag'}],
        act(){ gainBless(10); return RES('你摆摆手。拖拉机开走了，留下一路灰尘。你拍了拍身上的土，继续走。'); } },
    ],
  },
  {
    id:'cybermonk', kind:'good', w:5, cond: s => s.km > 80, title:'赛博僧侣',
    body:'一台人形机器人在太阳能充电桩旁合十。它的外壳被风沙磨花，胸腔里循环着一段古老的诵经声。电量只剩 3%。',
    choices:[
      { label:'与它对话', note:'随机获得一件行囊或福报', tags:[{t:'随机', c:'cyan'}],
        act(){
          const left = Object.keys(ITEMS).filter(k => !S.items[k]);
          if (left.length && Math.random() < 0.55) {
            const id = pick(left); S.items[id] = true; if (ITEMS[id].charges) S.itemCharges[id] = ITEMS[id].charges;
            return RES(`它抬起头，说：施主，这件东西我带着也没用了。你收下了「${ITEMS[id].name}」。`, [{label:'行囊', v:ITEMS[id].name} ]);
          }
          gainBless(45);
          return RES('它说了一段你听不懂的话，最后一句听懂了：路还长。你离开时，它又低下头去。', [{label:'福报', v:'+45'} ]);
        } },
      { label:'为它充一点电', cost:{ alms:10 }, note:'布施值 -10，福报 +50', tags:[{t:'福报 +50', c:'mag'}],
        act(){ gainBless(50); return RES('你把充电线插进它后颈的接口。它的眼睛亮了一下，诵经声变得清楚了一点。它说：谢谢。', [{label:'福报', v:'+50'} ]); } },
    ],
  },
  {
    id:'yak', kind:'good', w:4, cond: s => altAt(s.km) > 3800, title:'野牦牛',
    body:'一头野牦牛站在路中央，像一座黑色的山。它看了你一眼，鼻息在冷空气里结成两团白雾。',
    choices:[
      { label:'绕开它', note:'绕路 5 公里', tags:[{t:'绕路', c:'off'}],
        act(){ S.stats.extraKm += 5; rest(0.05); return RES('你从下风口绕过去。它一直看着你，直到你走出它的领地。'); } },
      { label:'等它先走', note:'休整 4 小时，福报 +10', tags:[{t:'福报 +10', c:'mag'}],
        act(){ rest(0.17); gainBless(10); return RES('你蹲在路边等。它站了很久，最后慢吞吞地走进山里。你忽然觉得，是它给你让了路。', [{label:'福报', v:'+10'} ]); } },
    ],
  },
  {
    id:'stars', kind:'good', w:6, cond: s => s.km > 60, title:'银河',
    body:'夜里没有云。银河像一条撒了盐的伤口，横在天上。四周安静得能听见自己眼睛眨动的声音。',
    choices:[
      { label:'躺下看一会儿', note:'福报 +35，速度 +8%', tags:[{t:'福报 +35', c:'mag'}],
        act(){ gainBless(35); addBuff(1.08, 60, '星空'); return RES('你躺在防潮垫上，看了很久。有一颗流星划过，你来不及许愿，只是笑了。', [{label:'福报', v:'+35'} ]); } },
      { label:'继续赶路', note:'福报 +10', tags:[{t:'福报 +10', c:'mag'}],
        act(){ gainBless(10); return RES('你借着星光走夜路。脚下的石头被照得发白，像一条没有尽头的盐路。'); } },
    ],
  },
  {
    id:'cairn', kind:'good', w:5, title:'玛尼堆',
    body:'前人堆的石堆上，每一块都刻着字。你摸到一块还带着体温的，不知道是谁刚放下。',
    choices:[
      { label:'添一块石头', note:'布施值 +15，福报 +10', tags:[{t:'布施 +15', c:'cyan'}],
        act(){ S.alms += 15; gainBless(10); return RES('你在附近找了一块扁平的石头，放在最上面。石头有点晃，你又调整了一下。', [{label:'布施值', v:'+15'}, {label:'福报', v:'+10'} ]); } },
      { label:'合十，绕一圈', note:'福报 +20', tags:[{t:'福报 +20', c:'mag'}],
        act(){ gainBless(20); return RES('你绕着石堆走了一圈。风把上面的经幡吹得啪啪响，像有人在替你鼓掌。'); } },
    ],
  },
];

/* ---------- ambient ---------- */
const AMBIENT = {
  plain: [
    '麦田退到身后，路面开始有了坡度。',
    '路边的白杨把影子排成一列，像一段没有唱完的经。',
    '小卖部的灯亮着。老板娘问你去哪儿，你说，去山那边。',
    '一辆长途车从身边过去，车窗里有人在看你。',
    '油菜花田的边缘，停着一只很白的蝴蝶。',
  ],
  hill: [
    '雾从山谷里漫上来，先吞掉电线杆，再吞掉你。',
    '茶园的垄沟像指纹，一圈一圈绕着山。',
    '路过一个没有人的候车亭，椅子上落着松针。',
    '溪水在桥下响，声音里有一点铁的味道。',
  ],
  mtn: [
    '山开始变高，云开始变低。你走在它们中间。',
    '路边出现第一条经幡，颜色被晒得很淡。',
    '一辆货车鸣笛过去，回声在峡谷里转了三圈。',
    '你数着路边的公里桩，数着数着就忘了数到几。',
  ],
  plateau: [
    '草甸一直铺到天边，牦牛像撒在上面的黑豆。',
    '海拔让天空变近，云影从脸上直接走过去。',
    '风里有酥油和牛粪火的味道。',
    '一处无人的帐篷，门帘被风吹得一掀一掀。',
    '你看见鹰。它几乎不扇翅膀，只是挂在风里。',
  ],
  snow: [
    '雪线以上没有树。石头和雪，就是全部。',
    '每走十步，你就要停下来喘一次。',
    '远处的雪山一直在那里，像一个不说话的答案。',
    '风把雪吹成一条条横线，世界像一张没信号的电视。',
  ],
};

/* ============================================================
   ROUTE
   ============================================================ */
let R = null;

function buildRoute(start) {
  const totalKm = hav(start.lat, start.lon, CFG.DEST.lat, CFG.DEST.lon);
  const N = clamp(Math.round(totalKm / 4), 360, 960);
  const pts = [];
  const seed = Math.abs(Math.round(start.lon * 7 + start.lat * 13)) + 1;
  const nz = mulberry32(seed);
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const [lat, lon] = gcPoint(start.lat, start.lon, CFG.DEST.lat, CFG.DEST.lon, f);
    let alt = start.alt + (CFG.DEST.baseAlt - start.alt) * Math.pow(f, 1.55);
    alt += Math.sin(f * 31 + seed) * 110 * (0.2 + f) + Math.sin(f * 9.5 + 2.1) * 160 * f + (nz() - 0.5) * 40;
    if (alt < 0) alt = 0;
    pts.push({ f, lat, lon, km: totalKm * f, alt: Math.round(alt) });
  }
  const pointsFlat = [];
  CITIES.forEach(([name, prov, lon, lat, alt]) => pointsFlat.push({ name, prov, lon, lat, alt, type: '城', id: 'city:' + name }));
  LANDMARKS.forEach(([name, type, lon, lat, alt]) => pointsFlat.push({ name, prov: '', lon, lat, alt, type, id: 'site:' + name }));

  // 用沿线真实城镇/垭口海拔校正地形剖面
  const anchors = [];
  for (const p of pointsFlat) {
    let bd = 1e9, bi = 0;
    for (let i = 0; i <= N; i += 3) {
      const d = hav(p.lat, p.lon, pts[i].lat, pts[i].lon);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bd <= 50) anchors.push([bi, p.alt]);
  }
  for (const [i, alt] of anchors) {
    pts[i].alt = Math.round(alt * 0.72 + pts[i].alt * 0.28);
  }
  for (let pass = 0; pass < 2; pass++) {
    const clone = pts.map(p => p.alt);
    for (let i = 1; i < N; i++) pts[i].alt = Math.round((clone[i - 1] + clone[i] * 2 + clone[i + 1]) / 4);
  }

  const cands = [];
  for (const p of pointsFlat) {
    let bd = 1e9, bi = 0;
    for (let i = 0; i <= N; i += 4) {
      const d = hav(p.lat, p.lon, pts[i].lat, pts[i].lon);
      if (d < bd) { bd = d; bi = i; }
    }
    if (bd <= 38 && pts[bi].km > 18) {
      cands.push({ name: p.name, prov: p.prov, type: p.type, id: p.id, km: pts[bi].km, alt: p.alt, d: bd });
    }
  }
  cands.sort((a, b) => a.km - b.km);
  const waypoints = [{ name: start.name, prov: start.prov || '', type: 'start', id: 'start', km: 0, alt: start.alt }];
  let last = -999;
  for (const c of cands) {
    if (c.km - last < 16) continue;
    waypoints.push(c); last = c.km;
  }
  waypoints.push({ name: CFG.DEST.name, prov: '藏', type: 'dest', id: 'dest', km: totalKm, alt: CFG.DEST.baseAlt });
  waypoints.sort((a, b) => a.km - b.km);

  return { totalKm, pts, waypoints, start };
}

function altAt(km) {
  if (!R) return 400;
  const t = clamp(km / R.totalKm, 0, 1);
  const idx = t * (R.pts.length - 1);
  const i = Math.floor(idx), j = Math.min(R.pts.length - 1, i + 1);
  return lerp(R.pts[i].alt, R.pts[j].alt, idx - i);
}
function regionOf(alt) {
  if (alt < 700) return 'plain';
  if (alt < 1800) return 'hill';
  if (alt < 3500) return 'mtn';
  if (alt < 4400) return 'plateau';
  return 'snow';
}
function nearestCity(lat, lon) {
  let best = null;
  for (const [name, prov, clon, clat, alt] of CITIES) {
    const d = hav(lat, lon, clat, clon);
    if (!best || d < best.d) best = { name, prov, lon: clon, lat: clat, alt, d };
  }
  return best;
}
function nearestGateway(lat, lon) {
  let best = null;
  for (const gw of GATEWAYS) {
    const c = CITIES.find(c => c[0] === gw);
    if (!c) continue;
    const d = hav(lat, lon, c[3], c[2]);
    if (!best || d < best.d) best = { name: c[0], prov: c[1], lon: c[2], lat: c[3], alt: c[4], d, overseas: true };
  }
  return best;
}
function insideChina(lat, lon) {
  return lon >= 73 && lon <= 135.5 && lat >= 18 && lat <= 54.5;
}

/* ============================================================
   STATE
   ============================================================ */
let S = null;
let memorySave = null;

function newState(start) {
  return {
    v: CFG.VERSION,
    createdAt: Date.now(),
    lastAt: Date.now(),
    start,
    mode: 'walk',
    km: 0,
    totalKm: R.totalKm,
    alms: 30,
    blessing: 0,
    items: {},
    itemCharges: {},
    modes: { walk: true },
    day: 1,
    hour: 6,
    date: todayISO(),
    weather: 'clear',
    buff: null,
    nextEventKm: rnd(18, 26),
    nextNpcKm: rnd(9, 13),
    codex: { npc: [], weather: [], site: [], sutra: [] },
    seen: [],
    stats: { walkKm: 0, rideKm: 0, given: 0, givenCount: 0, events: 0, restDays: 0, extraKm: 0, playSec: 0, sessions: 1 },
    log: [],
    recent: [],
    titleIdx: 0,
    finished: false,
    traveling: false,
    modal: null,
    npc: null,
    settings: { sound: true, speed: 2 },
    flags: {},
    daily: { date: todayISO(), got: false },
    gheeDay: 0,
  };
}

function save() {
  if (!S || window.__DEMO) return;
  try {
    const data = JSON.stringify(S);
    localStorage.setItem(CFG.SAVE_KEY, data);
    memorySave = data;
  } catch (e) { memorySave = JSON.stringify(S); }
}
function loadSave() {
  let raw = null;
  try { raw = localStorage.getItem(CFG.SAVE_KEY); } catch (e) {}
  if (!raw) raw = memorySave;
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (!s || s.v !== CFG.VERSION || !s.start) return null;
    R = buildRoute(s.start);
    s.modal = null;
    s.npc = null;
    s.traveling = false;
    s.settings = s.settings || { sound: true, speed: 1 };
    return s;
  } catch (e) { return null; }
}
function hasSave() {
  try { return !!localStorage.getItem(CFG.SAVE_KEY); } catch (e) { return !!memorySave; }
}
function clearSave() {
  try { localStorage.removeItem(CFG.SAVE_KEY); } catch (e) {}
  memorySave = null;
}

/* ============================================================
   SIM
   ============================================================ */
function hasItem(id) { return !!(S && S.items[id]); }
function useCharge(id) {
  if (!S.itemCharges[id]) return false;
  S.itemCharges[id] = Math.max(0, S.itemCharges[id] - 1);
  return true;
}
function itemCharges(id) { return S.itemCharges[id] || 0; }

function weatherMul() {
  const w = WEATHERS[S.weather];
  let p = 1 - w.speed;
  if (w.counter && hasItem(w.counter)) p *= 0.45;
  return 1 - p;
}
function currentDailyKm() {
  let m = MODES[S.mode].kmDay;
  m *= weatherMul();
  if (S.buff && S.km < S.buff.untilKm) m *= S.buff.mul;
  if (hasItem('ghee') && S.gheeDay === S.day) m *= 1.08;
  const night = S.hour >= 20 || S.hour < 5;
  if (night && !hasItem('lamp')) m *= 0.82;
  return m;
}
function addBuff(mul, km, name) {
  S.buff = { mul, untilKm: S.km + km, name };
}
function gainBless(n) {
  const add = Math.round(n * (hasItem('prayer') ? 1.2 : 1));
  S.blessing += add;
  return add;
}
function gainSutra() {
  const left = SUTRA.filter(s => !S.codex.sutra.includes(s.id));
  if (!left.length) return false;
  const s = pick(left);
  S.codex.sutra.push(s.id);
  return s;
}
function unlockNpc(id) {
  if (!S.codex.npc.includes(id)) S.codex.npc.push(id);
}
function unlockSite(name) {
  if (!S.codex.site.includes(name)) S.codex.site.push(name);
}
function unlockWeather(id) {
  if (!S.codex.weather.includes(id)) S.codex.weather.push(id);
}

function rollWeather() {
  const month = new Date(S.date + 'T12:00:00').getMonth() + 1;
  const alt = altAt(S.km);
  const season = (month === 12 || month <= 2) ? 'winter' : (month <= 5 ? 'spring' : (month <= 8 ? 'summer' : 'autumn'));
  const mods = { clear: 30, cloud: 16, rain: 8, storm: 3, wind: 7, snow: 0, blizzard: 0, sand: 0, hail: 1.5, fog: 5, cold: 0, heat: 0 };
  if (season === 'winter') { mods.clear = 20; mods.snow = 14; mods.blizzard = 6; mods.cold = 10; mods.wind = 12; mods.fog = 6; mods.sand = 4; }
  if (season === 'spring') { mods.rain = 13; mods.wind = 14; mods.sand = 6; mods.hail = 4; mods.snow = 2; }
  if (season === 'summer') { mods.rain = 16; mods.storm = 8; mods.heat = 7; mods.hail = 3; mods.fog = 4; }
  if (season === 'autumn') { mods.clear = 32; mods.cloud = 18; mods.wind = 9; mods.fog = 7; }
  if (alt > 4200) { mods.snow += 14; mods.blizzard += 8; mods.wind += 10; mods.hail += 4; mods.rain -= 3; mods.heat = 0; }
  else if (alt > 3200) { mods.snow += 5; mods.wind += 5; mods.cold += 2; }
  if (alt < 900) { mods.snow = 0; mods.blizzard = 0; mods.cold = 0; mods.sand += 3; }
  const list = Object.keys(mods).map(id => ({ id, w: Math.max(0, mods[id]) })).filter(x => x.w > 0);
  const total = list.reduce((a, b) => a + b.w, 0);
  let r = Math.random() * total;
  let out = list[0].id;
  for (const x of list) { if ((r -= x.w) <= 0) { out = x.id; break; } }
  if (out === S.weather && Math.random() < 0.7) {
    const alt2 = list.filter(x => x.id !== S.weather);
    const t2 = alt2.reduce((a, b) => a + b.w, 0);
    let rr = Math.random() * t2;
    for (const x of alt2) { if ((rr -= x.w) <= 0) { out = x.id; break; } }
  }
  S.weather = out;
  unlockWeather(out);
  return out;
}

function newDay() {
  const w = rollWeather();
  S.gheeDay = S.day;
  addLog(`第 ${S.day} 天 · ${WEATHERS[w].name} · ${REGION_NAMES[regionOf(altAt(S.km))]}`, 'day');
  toast(`第 ${S.day} 天`, `天象：${WEATHERS[w].name} · ${REGION_NAMES[regionOf(altAt(S.km))]}`, 'amber');
}

function rest(days) {
  if (days <= 0) return;
  S.stats.restDays += days;
  let h = days * 24;
  S.hour += h;
  while (S.hour >= 24) { S.hour -= 24; S.day++; S.date = addDaysISO(S.date, 1); newDay(); }
  addLog(`休整了 ${days < 1 ? Math.round(days * 24) + ' 小时' : days + ' 天'}`, 'rest');
}

function addProgress(km) {
  const before = S.km;
  S.km = Math.min(S.totalKm, S.km + km);
  S.traveled = (S.traveled || 0) + km;
  S.stats[ S.mode === 'walk' ? 'walkKm' : 'rideKm' ] += km;
  S.alms += km * MODES[S.mode].alms;
  checkProgress(before, true);
}

function advance(days) {
  if (!S || S.finished) return;
  const before = S.km;
  const dkm = currentDailyKm() * days;
  S.km = Math.min(S.totalKm, S.km + dkm);
  S.traveled = (S.traveled || 0) + dkm;
  if (S.mode === 'walk') S.stats.walkKm += dkm; else S.stats.rideKm += dkm;
  S.alms += dkm * MODES[S.mode].alms;
  S.hour += days * 24;
  while (S.hour >= 24) { S.hour -= 24; S.day++; S.date = addDaysISO(S.date, 1); newDay(); }
  checkProgress(before);
}

function checkProgress(before, fromEvent) {
  if (!S || S.finished) return;
  if (S.km >= S.totalKm) { arrive(); return; }
  // waypoints
  for (const w of R.waypoints) {
    if (w.km > before && w.km <= S.km && !S.seen.includes(w.id)) {
      S.seen.push(w.id);
      onWaypoint(w);
    }
  }
  // 50km stones
  const a = Math.floor(before / 50), b = Math.floor(S.km / 50);
  if (b > a) {
    for (let m = a + 1; m <= b; m++) {
      if (m * 50 >= S.totalKm) break;
      addLog(`第 ${m * 50} 公里 · 玛尼石 +1`, 'stone');
      S.blessing += 4;
    }
  }
  // 100km toast + title
  const a100 = Math.floor(before / 100), b100 = Math.floor(S.km / 100);
  if (b100 > a100) {
    toast(`第 ${b100 * 100} 公里`, remainingText(), 'cyan');
    addLog(`第 ${b100 * 100} 公里 · 你仍在路上`, 'mile');
  }
  const ti = TITLES.reduce((acc, t, i) => (S.km >= t[0] ? i : acc), 0);
  if (ti > S.titleIdx) {
    S.titleIdx = ti;
    toast('称号 · ' + TITLES[ti][1], `第 ${Math.round(S.km)} 公里`, 'mag');
    addLog(`你被称作「${TITLES[ti][1]}」`, 'title');
  }
  if (!fromEvent && !S.modal && !S.npc) {
    if (S.km >= S.nextEventKm) { openEvent(); return; }
    if (S.km >= S.nextNpcKm) { openNpc(); return; }
  }
}

function onWaypoint(w) {
  const tag = { start: '出发', dest: '抵达', 城: '经过', 驿: '古道', 湖: '圣湖', 寺: '寺院', 峰: '雪山', 垭: '垭口' }[w.type] || '经过';
  addLog(`${tag} · ${w.name}${w.alt ? ' · ' + fmt0(w.alt) + 'm' : ''}`, 'place');
  if (['湖', '寺', '峰', '垭'].includes(w.type)) {
    unlockSite(w.name);
    S.blessing += 12;
    toast('圣迹 · ' + w.name, `${tag} · 海拔 ${fmt0(w.alt)} 米`, 'amber');
  }
}

function remainingText() {
  const left = Math.max(0, S.totalKm - S.km);
  return `距${CFG.DEST.name} ${fmt0(left)} 公里 · 第 ${S.day} 天`;
}

function addLog(text, kind) {
  if (!S) return;
  S.log.push({ t: `${S.day}`, text, kind: kind || 'note' });
  if (S.log.length > 120) S.log.shift();
  if (typeof UI !== 'undefined' && UI.renderLog) UI.renderLog();
}

function arrivalInfo() {
  return {
    km: S.km, days: S.day, given: Math.round(S.stats.given), blessing: Math.round(S.blessing),
    npc: S.codex.npc.length, sutra: S.codex.sutra.length, site: S.codex.site.length,
    walkKm: S.stats.walkKm, rideKm: S.stats.rideKm, extra: S.stats.extraKm,
  };
}
