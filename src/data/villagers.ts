// 青穗小镇居民名册：身份、性别、生日、礼物偏好、日程、台词（全部原创）
// 坐标为「脚底中心」像素，与主角 (s.x, s.y) 同义；from 是相对 06:00 的分钟（0=06:00，180=09:00，1200=26:00）。
// map 为空字符串表示不在外面（在家休息 / 还没出门）。
// v0.11.0：20 位居民、每人有性别与人生阶段（adult / elder / child）、已婚标记；日程加入巡逻点，走动更频繁。

export type Gender = "m" | "f";
export type LifeStage = "adult" | "elder" | "child";

export interface SchedSlot {
  from: number;
  map: string;
  x: number;
  y: number;
  /** 只在指定的星期出现（0=周一 … 6=周日）；省略=每天 */
  wd?: number[];
}

export interface VillagerDef {
  id: string;
  name: string;
  title: string;
  spr: string;
  gender: Gender;
  stage: LifeStage;
  /** 已和镇上的人成家（不可作为结婚对象） */
  married?: boolean;
  /** 住处地图 id（傍晚后回到家里，玩家关系够好可以进屋做客） */
  home?: string;
  bday: [number, number]; // [季节 0..3, 日 1..30]
  loves: string[];
  likes: string[];
  hates: string[];
  sched: SchedSlot[];
  intro: string[];
  talk: string[][];
  friend: string[][];
  giftLove: string[];
  giftLike: string[];
  giftMeh: string[];
  giftHate: string[];
}

const t = (h: number, m = 0) => (h - 6) * 60 + m;
const NO_WED = [0, 1, 3, 4, 5, 6];
const WED = [2];
const NO_MON = [1, 2, 3, 4, 5, 6];
const MON = [0];
const WEEKDAY = [0, 1, 2, 3, 4];
const WEEKEND = [5, 6];

type Pt = [number, number];

// ---- 小镇巡逻点：都在主路 / 广场 / 南街的可行走地面上 ----
const PTS_N: Pt[] = [[64, 118], [144, 118], [196, 118], [264, 118], [310, 118], [372, 118], [420, 118], [486, 118], [540, 118], [614, 118], [664, 118], [734, 118]];
const PTS_P: Pt[] = [[320, 144], [350, 138], [386, 140], [424, 146], [444, 166], [432, 184], [392, 188], [352, 186], [326, 180], [312, 162]];
const PTS_S: Pt[] = [[70, 288], [150, 288], [230, 288], [310, 288], [390, 288], [470, 288], [550, 288], [630, 288], [706, 288], [736, 288]];
const PTS_BEACH: Pt[] = [[120, 80], [200, 100], [280, 110], [340, 130], [400, 120], [240, 140], [160, 130], [360, 140], [90, 60], [300, 70]];

/** 从 from 起每 every 分钟走到下一个巡逻点，生成到 to（不含）为止的日程段 */
function patrol(map: string, pts: Pt[], from: number, to: number, every: number, phase = 0): SchedSlot[] {
  const out: SchedSlot[] = [];
  let i = phase;
  for (let m = from; m < to; m += every) {
    const p = pts[i % pts.length];
    out.push({ from: m, map, x: p[0], y: p[1] });
    i++;
  }
  return out;
}
interface FixedSlot { from: number; map: string; x?: number; y?: number }

/** 把固定时段（工作 / 回家 / 消失）与巡逻段合成同一天（同一 weekday 组）的日程 */
function daySched(wd: number[] | undefined, fixed: FixedSlot[], ...segs: SchedSlot[][]): SchedSlot[] {
  const out: SchedSlot[] = [{ from: 0, map: "", x: 0, y: 0 }];
  for (const f of fixed) out.push({ from: f.from, map: f.map, x: f.x || 0, y: f.y || 0 });
  for (const sg of segs) out.push(...sg);
  out.sort((a, b) => a.from - b.from);
  const seen = new Set<number>();
  const uniq: SchedSlot[] = [];
  for (const s of out) {
    if (s.from < 0 || s.from >= 1200 || seen.has(s.from)) continue;
    seen.add(s.from);
    if (wd) s.wd = wd;
    uniq.push(s);
  }
  return uniq;
}
/** 把巡逻起点换成指定位置（例如店门口），后面再接巡逻点 */
const lead = (first: Pt, pool: Pt[]): Pt[] => [first, ...pool];

// 住处室内站位（与 home_* 地图一致）
const HOME_SPOT: Pt = [150, 112];

export const VILLAGERS: VillagerDef[] = [
  {
    id: "ahe", name: "阿禾", title: "种苗铺老板", spr: "npc_ahe",
    gender: "f", stage: "adult",
    bday: [0, 8],
    loves: ["crop_strawberry"], likes: ["crop_turnip", "crop_cucumber", "egg", "dish_turnip_soup"], hates: ["crop_potato"],
    sched: [
      ...daySched(NO_WED, [
        { from: t(9), map: "store", x: 78, y: 68 },
        { from: t(20), map: "" },
      ],
        patrol("town", lead([342, 118], [...PTS_N, ...PTS_P]), t(8, 30), t(9), 24, 0),
        patrol("town", lead([342, 118], [...PTS_N, ...PTS_S, ...PTS_P]), t(17), t(20), 24, 3)),
      // 周三休息：在镇上逛逛
      ...daySched(WED, [{ from: t(18, 30), map: "" }],
        patrol("town", lead([326, 152], [...PTS_P, ...PTS_N]), t(9, 30), t(17), 24, 2)),
    ],
    intro: ["你就是接手老农场的新邻居吧？我是阿禾，种苗铺的店主。", "种子按季节卖，来店里看看挑一挑吧！"],
    talk: [
      ["欢迎光临种苗铺～", "当季的种子种下去，每天浇水才会长哦。"],
      ["早上先看看电视预报：下雨天田里的地会自己湿透，省一趟浇水。", "如果预报是台风，记得提前收好该收的菜。"],
      ["周三我休息，店门不开，别白跑一趟啦。", "那天我一般会在广场喷泉边上晒太阳。"],
    ],
    friend: [
      ["你最近种的菜越来越有精神了！", "下次进了稀奇种子，我先给你留一包。"],
      ["说真的，看到那片荒田重新绿起来，我比谁都高兴。"],
    ],
    giftLove: ["呀，是{item}！这正是我最喜欢的，谢谢你！"],
    giftLike: ["是{item}呀，很新鲜，谢谢你！"],
    giftMeh: ["是{item}啊，谢谢你，放店里当摆设也不错。"],
    giftHate: ["唔……{item}？我其实不太擅长处理这个……"],
  },
  {
    id: "xu", name: "老许", title: "退休老农", spr: "npc_xu",
    gender: "m", stage: "elder", home: "home_xu",
    bday: [2, 12],
    loves: ["crop_potato"], likes: ["crop_cabbage", "crop_corn", "milk", "fish_crucian"], hates: ["crop_pepper"],
    sched: [
      ...daySched(undefined, [{ from: t(18, 30), map: "home_xu", x: HOME_SPOT[0], y: HOME_SPOT[1] }],
        patrol("town", lead([318, 176], [...PTS_P, ...PTS_N, ...PTS_S]), t(6, 30), t(18, 30), 25, 0)),
    ],
    intro: ["早啊，新来的。这片农场荒了几年，总算有人接手了。", "我是老许，种了一辈子地，现在就在镇上晒晒太阳。"],
    talk: [
      ["种苗铺九点开门、五点关门，周三休息，别白跑一趟。", "铁匠和木匠铺也是周三休息，全镇的铺子就这规矩。"],
      ["下雨天不用浇水——老天爷替你干了。", "不过雨停以后，地又会慢慢变干，别偷懒。"],
      ["地的边角长杂草、枯枝、石块最烦人，出门先带着镰刀斧头锤子清一圈。"],
    ],
    friend: [
      ["我看你翻地的样子，越来越像那么回事了。", "累了就去种苗铺买点种子，或者回家炖碗汤。"],
      ["年轻人，土地不会骗人。你待它好，它就给你长东西。"],
    ],
    giftLove: ["{item}！这可是我的心头好，够意思！"],
    giftLike: ["{item}啊，实在，我收下了。"],
    giftMeh: ["{item}……嗯，心意我领了。"],
    giftHate: ["{item}？哎呀，我这把年纪实在消受不起。"],
  },
  {
    id: "tie", name: "铁川", title: "铁匠", spr: "npc_tie",
    gender: "m", stage: "adult",
    bday: [3, 3],
    loves: ["crop_pumpkin"], likes: ["crop_tomato", "crop_carrot", "dish_grilled_fish"], hates: ["crop_cucumber"],
    sched: [
      ...daySched(NO_WED, [
        { from: t(9), map: "forge", x: 78, y: 68 },
        { from: t(20), map: "" },
      ],
        patrol("town", lead([222, 118], [...PTS_N, ...PTS_S, ...PTS_P]), t(8, 30), t(9), 26, 0),
        patrol("town", lead([222, 118], [...PTS_S, ...PTS_N, ...PTS_P]), t(17), t(20), 22, 2)),
      ...daySched(WED, [{ from: t(18), map: "" }],
        patrol("town", lead([446, 176], [...PTS_S, ...PTS_N, ...PTS_P]), t(9, 30), t(18), 24, 3)),
    ],
    intro: ["我是铁川，镇上的铁匠。", "工具用旧了、想更省力气，就拿来我这儿升级：铜、银、金、秘银，一级比一级省力。"],
    talk: [
      ["锄头、水壶、斧头、锤子、镰刀都能升级。", "银器耗体力更少，秘银工具干活不费一点力气。"],
      ["洒水壶升级后一次能装更多水：铜 30、银 40、金 50、秘银 60 格。"],
      ["烧红的铁得趁早打，升工具也一样——钱攒够了就早点来。"],
    ],
    friend: [
      ["听这挥锤的动静，你也是个肯下力气的。", "等你凑齐一套秘银，我免费给你打磨一遍！"],
      ["镇上谁家锄头断了都找我。你的工具，我记在心里呢。"],
    ],
    giftLove: ["{item}！这么大个儿，晚上炖一锅！谢了兄弟！"],
    giftLike: ["{item}啊，好东西，配饭正好。"],
    giftMeh: ["{item}？行，放炉子边上烤烤就能吃。"],
    giftHate: ["{item}……我对着这东西没胃口，你留着自己吃吧。"],
  },
  {
    id: "tong", name: "阿桐", title: "木匠", spr: "npc_tong",
    gender: "m", stage: "adult",
    bday: [0, 17],
    loves: ["crop_corn"], likes: ["crop_yam", "crop_cabbage", "dish_roast_sweetpotato"], hates: ["crop_onion"],
    sched: [
      ...daySched(NO_WED, [
        { from: t(9), map: "carpenter", x: 78, y: 68 },
        { from: t(20), map: "" },
      ],
        patrol("town", lead([102, 118], [...PTS_N, ...PTS_P, ...PTS_S]), t(8, 30), t(9), 26, 0),
        patrol("town", lead([102, 118], [...PTS_N, ...PTS_S, ...PTS_P]), t(17), t(20), 22, 5)),
      ...daySched(WED, [{ from: t(18), map: "" }],
        patrol("town", lead([318, 152], [...PTS_P, ...PTS_N, ...PTS_S]), t(9, 30), t(18), 24, 4)),
    ],
    intro: ["你好，我是木匠阿桐。", "农舍太小、没有像样的厨房？找我，扩建加建都拿手。"],
    talk: [
      ["农舍扩建 3000G，屋子会大出一倍；扩建之后就能加建厨房，2000G。"],
      ["再攒些钱，还能在二楼加盖一层，甚至改造成气派的大屋。"],
      ["鸡舍和畜棚也能翻修扩大，一次能多养好几只动物。"],
      ["周三我要背着工具上门给别人修屋顶，铺子不开门，见谅啊。"],
    ],
    friend: [
      ["你家的柱子我瞧过了，结实！扩建的事，包在我身上。", "加建厨房的话，记得把灶台摆在朝南那面墙边，做饭时心情好。"],
    ],
    giftLove: ["{item}！刨了一上午木头，正想这一口，太谢谢了！"],
    giftLike: ["{item}呀，新鲜，收下啦。"],
    giftMeh: ["{item}……嗯，拿去给芸姐做个菜应该不错。"],
    giftHate: ["{item}？抱歉，我闻着这个味儿就头疼……"],
  },
  {
    id: "su", name: "苏医生", title: "诊所医生", spr: "npc_su",
    gender: "f", stage: "adult",
    bday: [1, 21],
    loves: ["crop_spinach"], likes: ["crop_carrot", "crop_tomato", "dish_veg_salad"], hates: ["crop_pumpkin"],
    sched: [
      ...daySched(NO_MON, [
        { from: t(9), map: "clinic", x: 78, y: 68 },
        { from: t(20), map: "" },
      ],
        patrol("town", lead([462, 118], [...PTS_N, ...PTS_P, ...PTS_S]), t(8, 30), t(9), 26, 0),
        patrol("town", lead([462, 118], [...PTS_P, ...PTS_N, ...PTS_S]), t(18), t(20), 22, 0)),
      ...daySched(MON, [{ from: t(18), map: "" }],
        patrol("town", lead([440, 170], [...PTS_P, ...PTS_S, ...PTS_N]), t(9), t(18), 24, 2)),
    ],
    intro: ["你好，我是诊所的苏医生。", "干活累了、体力见底，就在柜台这里挂个号，我帮你调理一下。"],
    talk: [
      ["看诊一次 30G，能把体力完全恢复。比起硬撑到晕倒，可划算多了。"],
      ["每天下地前吃点东西，别空着肚子干活。", "家里要是建了厨房，煮碗鲜汤能顶不少力气。"],
      ["诊所周一休息。真不舒服也别硬撑到第二天——晕倒了要难受一整天的。"],
    ],
    friend: [
      ["你最近气色好多了，看来作息规律了不少。", "记住：按时吃饭、按时睡觉，比什么补品都管用。"],
    ],
    giftLove: ["{item}！太好了，这正是我最喜欢的，谢谢你。"],
    giftLike: ["是{item}呀，很新鲜的蔬菜，谢谢。"],
    giftMeh: ["{item}啊，谢谢，我收下啦。"],
    giftHate: ["{item}……这个太腻了，我建议你也少吃点。"],
  },
  {
    id: "wen", name: "文静", title: "图书管理员", spr: "npc_wen",
    gender: "f", stage: "adult",
    bday: [2, 5],
    loves: ["crop_tomato"], likes: ["crop_strawberry", "crop_cucumber", "wool", "dish_milk_shake"], hates: ["crop_eggplant"],
    sched: [
      ...daySched(NO_WED, [
        { from: t(9), map: "library", x: 150, y: 84 },
        { from: t(20), map: "" },
      ],
        patrol("town", lead([582, 118], [...PTS_N, ...PTS_S, ...PTS_P]), t(8, 30), t(9), 26, 0),
        patrol("town", lead([582, 118], [...PTS_N, ...PTS_P, ...PTS_S]), t(17), t(20), 22, 3)),
      ...daySched(WED, [{ from: t(18), map: "" }],
        patrol("town", lead([360, 150], [...PTS_P, ...PTS_N, ...PTS_S]), t(10), t(18), 24, 3)),
    ],
    intro: ["欢迎来到青穗小镇图书馆。我是管理员文静。", "书架上的书可以随便翻，按 A 就能读，每次记一条农事笔记。"],
    talk: [
      ["图书馆周三整理书库，不对外开放。", "想看书的话，每天收工后来都行。"],
      ["书架上的书我按季节理过了，读到有用的就记下来。"],
      ["书里夹着一张旧借书卡，上一个借书的人，好像也经营过一片农场。"],
    ],
    friend: [
      ["你常来翻书，我很开心。", "这本《青穗小镇农事笔记》……等你看完，我想听听你的心得。"],
    ],
    giftLove: ["{item}！酸酸甜甜的，看书的时候吃最合适了，谢谢！"],
    giftLike: ["{item}呀，很新鲜，谢谢你。"],
    giftMeh: ["{item}……谢谢，我放到茶水间去吧。"],
    giftHate: ["{item}……不好意思，我实在不太喜欢它的味道。"],
  },
  {
    id: "an", name: "安安", title: "教堂修女", spr: "npc_an",
    gender: "f", stage: "adult",
    bday: [3, 18],
    loves: ["crop_cabbage"], likes: ["crop_turnip", "crop_spinach", "dish_egg_soup"], hates: ["crop_pineapple"],
    sched: [
      ...daySched(undefined, [
        { from: t(8), map: "church", x: 118, y: 86 },
        { from: t(20), map: "" },
      ],
        patrol("town", lead([702, 118], [...PTS_N, ...PTS_S, ...PTS_P]), t(7, 30), t(8), 15, 0),
        patrol("town", lead([702, 118], [...PTS_S, ...PTS_N, ...PTS_P]), t(17, 30), t(20), 18, 0)),
    ],
    intro: ["愿青穗小镇的风保佑你。我是安安，在这座小教堂里帮忙。", "每天来祈祷一次，心里会踏实许多，身体也会轻快一些。"],
    talk: [
      ["累了就来教堂坐一会儿吧。", "祭坛前祈祷一次，可以恢复 10 点体力——每天一次就好。"],
      ["礼拜堂的长椅谁都可以坐，不用拘束。"],
      ["丰收也好，歉收也好，都是土地给我们的功课。"],
    ],
    friend: [
      ["你每次来，教堂的光好像都亮了一些。", "愿你的田里永远有雨水和阳光。"],
    ],
    giftLove: ["{item}！圆鼓鼓的，真让人欢喜。谢谢你的心意。"],
    giftLike: ["是{item}呀，谢谢你，我会好好珍惜的。"],
    giftMeh: ["{item}，谢谢你的分享。"],
    giftHate: ["{item}……太贵重了，还是留给更需要的人吧。"],
  },
  {
    id: "yun", name: "芸姐", title: "旅馆老板娘", spr: "npc_yun",
    gender: "f", stage: "adult",
    bday: [1, 9],
    loves: ["crop_pineapple", "dish_strawberry_cake"], likes: ["crop_tomato", "crop_corn", "egg", "milk"], hates: ["crop_yam"],
    sched: [
      // 早上在旅馆门口迎客（不再和阿禾站到一起），9:30 后回店里，晚上打烊
      ...daySched(undefined, [
        { from: t(8), map: "town", x: 374, y: 290 },
        { from: t(9, 30), map: "inn", x: 78, y: 68 },
        { from: t(22, 30), map: "" },
      ]),
    ],
    intro: ["欢迎欢迎，我是青穗旅馆的老板娘芸姐。", "走累了就进来歇歇脚，喝杯暖茶，或者住一晚。"],
    talk: [
      ["店里暖茶 10G 一杯，喝了恢复 20 点体力。", "要是天太晚回不了家，住一晚 50G，明早六点在自家床上醒来。"],
      ["镇上的人我都熟。谁喜欢什么、哪天生日，多看多聊慢慢就知道了。"],
      ["老海天天泡在海边，他那人话不多，但心肠好。"],
    ],
    friend: [
      ["你可是我们店的常客啦。", "哪天收成好，拿点新鲜菜来，我给客人加个菜！"],
    ],
    giftLove: ["哎哟，{item}！这可是稀罕货，晚上给你做一桌好的！"],
    giftLike: ["{item}呀，正合我意，谢谢你啦。"],
    giftMeh: ["{item}，不错不错，我收下了。"],
    giftHate: ["{item}啊……处理起来太麻烦了，下次别带这个啦。"],
  },
  {
    id: "hai", name: "老海", title: "渔夫", spr: "npc_hai",
    gender: "m", stage: "elder",
    bday: [1, 28],
    loves: ["crop_onion", "fish_salmon"], likes: ["crop_potato", "crop_cucumber", "fish_crucian"], hates: ["crop_carrot"],
    sched: [
      ...daySched(undefined, [{ from: t(19), map: "" }],
        patrol("beach", lead([296, 168], PTS_BEACH), t(6, 30), t(19), 28, 0)),
    ],
    intro: ["……哦，新面孔。我叫老海，在这片海边打鱼。", "从镇子南边的路一直往下走就是海滩，随时来看看海。"],
    talk: [
      ["今天的浪不大，适合看海，不适合出远门。"],
      ["等我把船修好，或许能教你两手钓鱼的本事。", "现在嘛，你先专心把地种好。"],
      ["海滩上的贝壳别乱踩，说不定底下藏着螃蟹。"],
    ],
    friend: [
      ["你常来海边，身上都有海风的味道了。", "等船下水，第一个带你出海。"],
    ],
    giftLove: ["{item}……好，晚上就着烤鱼吃，够味。谢谢。"],
    giftLike: ["{item}，嗯，做得不错。"],
    giftMeh: ["{item}……放这儿吧。"],
    giftHate: ["{item}……我吃不惯这个，你拿回去吧。"],
  },
  {
    id: "man", name: "小满", title: "镇上少年", spr: "npc_man",
    gender: "m", stage: "child",
    bday: [0, 25],
    loves: ["crop_cucumber"], likes: ["crop_strawberry", "crop_tomato", "egg", "dish_fried_egg"], hates: ["crop_spinach"],
    sched: [
      ...daySched(WEEKDAY, [{ from: t(18, 30), map: "" }],
        patrol("town", lead([392, 148], [...PTS_P, ...PTS_S]), t(15, 30), t(18, 30), 24, 0)),
      ...daySched(WEEKEND, [{ from: t(18, 30), map: "" }],
        patrol("town", lead([360, 150], [...PTS_P, ...PTS_N, ...PTS_S]), t(9), t(18, 30), 24, 0)),
    ],
    intro: ["你就是新来的农场主？我是小满！", "放学后我都在广场玩，周末一整天都在——找我玩呀！"],
    talk: [
      ["我长大了也要种地！还要养鸡、养牛、养一匹马！", "……不过作业还没写完。"],
      ["喷泉里偶尔会掉进树叶，我负责把它们捞出来！"],
      ["阿禾姐姐的种苗铺里有好多花花绿绿的种子袋，我最喜欢去看了。"],
    ],
    friend: [
      ["跟你说话最开心了！", "等我再长大一点，就去农场帮你干活！"],
    ],
    giftLove: ["哇！是{item}！谢谢！我这就吃掉！"],
    giftLike: ["是{item}！谢谢你！"],
    giftMeh: ["{item}啊……嗯，我会吃的，应该吧。"],
    giftHate: ["{item}……这是大人吃的东西啦，我不要——"],
  },
  {
    id: "chun", name: "春婶", title: "广场花农", spr: "npc_chun",
    gender: "f", stage: "elder", home: "home_chun",
    bday: [0, 2],
    loves: ["crop_pepper"], likes: ["crop_eggplant", "crop_carrot", "wool", "dish_steamed_corn"], hates: ["crop_onion"],
    sched: [
      ...daySched(undefined, [{ from: t(19), map: "home_chun", x: HOME_SPOT[0], y: HOME_SPOT[1] }],
        patrol("town", lead([446, 152], [...PTS_P, ...PTS_S, ...PTS_N]), t(9), t(19), 26, 0)),
    ],
    intro: ["哎哟，这就是新来的农场主呀？我是春婶，平时在广场上摆弄花草。", "镇上的花坛都是我打理的，路过记得看一眼。"],
    talk: [
      ["广场上的花一茬接一茬，看着就舒心。"],
      ["花和庄稼一个理：水要浇匀，土要松透，急不得。"],
      ["铁匠铺、木匠铺、种苗铺，周三统统关门，要办事可得挑日子。"],
    ],
    friend: [
      ["你这孩子踏实，婶子喜欢。", "哪天农场里种不下了，分我两棵苗，我帮你种在花坛边上！"],
    ],
    giftLove: ["哎哟，{item}！红红绿绿的，看着就喜庆，多谢你惦记！"],
    giftLike: ["{item}呀，水灵灵的，婶子收下啦。"],
    giftMeh: ["{item}……行，拿回去炒个菜。"],
    giftHate: ["{item}？哎哟，婶子最怕这个味儿，快拿远点。"],
  },
  {
    id: "zhong", name: "老钟", title: "青穗小镇镇长", spr: "npc_zhong",
    gender: "m", stage: "elder",
    bday: [2, 26],
    loves: ["crop_yam"], likes: ["crop_cabbage", "crop_pumpkin", "dish_steamed_pumpkin"], hates: ["crop_eggplant"],
    sched: [
      ...daySched(undefined, [{ from: t(19, 30), map: "" }],
        patrol("town", lead([392, 148], [...PTS_N, ...PTS_P, ...PTS_S]), t(9), t(19, 30), 27, 0)),
    ],
    intro: ["咳咳，我是青穗小镇镇长，大家都叫我老钟。", "你能来接手农场，全镇都松了口气啊。镇上的事，有困难尽管说。"],
    talk: [
      ["小镇不大，可五脏俱全：种苗铺、铁匠铺、木匠铺、诊所、图书馆、教堂、旅馆，南边还有片海。"],
      ["镇上人人都有生日。生日那天送对礼物，对方会格外高兴——好感会翻倍。"],
      ["好好经营农场，镇上冷清了这些年，就盼着红火起来。"],
    ],
    friend: [
      ["有你在，青穗小镇又有了生气。", "镇民名册上，大家对你的评价越来越好了，继续加油。"],
    ],
    giftLove: ["{item}！好呀，好久没吃到这么地道的东西了，收下了！"],
    giftLike: ["{item}，不错不错，你有心了。"],
    giftMeh: ["{item}……嗯，心意到了就好。"],
    giftHate: ["{item}……恕老夫无福消受，哈哈。"],
  },
  // ===================== v0.11.0 新增的 8 位镇民 =====================
  {
    id: "lan", name: "阿岚", title: "邮差", spr: "npc_lan",
    gender: "m", stage: "adult", home: "home_lan",
    bday: [1, 4],
    loves: ["dish_egg_soup"], likes: ["crop_carrot", "crop_corn", "fish_trout"], hates: ["crop_onion"],
    sched: [
      ...daySched(undefined, [{ from: t(19, 30), map: "home_lan", x: HOME_SPOT[0], y: HOME_SPOT[1] }],
        patrol("town", lead([102, 118], [...PTS_N, ...PTS_S, ...PTS_P]), t(7, 30), t(19, 30), 22, 0)),
    ],
    intro: ["你好呀！我是镇上的邮差阿岚，每天挨家挨户送信。", "哪家的门牌、哪条巷子，我都门儿清！"],
    talk: [
      ["早上送信、下午分拣，全镇的信都得从我手里过一遍。"],
      ["你农场的信箱我每天都路过，迟早会塞满好东西的。"],
      ["石青修表、米露烤面包，他们的手艺可都不错。", "镇上的人各有各的活计，慢慢就都认识了。"],
    ],
    friend: [
      ["今天的信送完得早，正好陪你走一段。", "有你在，这条送信的路都轻快了不少。"],
    ],
    giftLove: ["{item}！跑了一上午，正需要这个填填肚子，谢啦！"],
    giftLike: ["{item}呀，真贴心，谢谢你！"],
    giftMeh: ["{item}，嗯，我收下啦。"],
    giftHate: ["{item}……这个我实在不拿手，你留着吧。"],
  },
  {
    id: "shi", name: "石青", title: "钟表匠", spr: "npc_shi",
    gender: "m", stage: "adult", home: "home_shi",
    bday: [2, 16],
    loves: ["dish_fried_egg"], likes: ["crop_potato", "crop_tomato", "fish_carp"], hates: ["crop_cucumber"],
    sched: [
      ...daySched(undefined, [{ from: t(19, 30), map: "home_shi", x: HOME_SPOT[0], y: HOME_SPOT[1] }],
        patrol("town", lead([372, 118], [...PTS_P, ...PTS_N, ...PTS_S]), t(8, 30), t(19, 30), 26, 0)),
    ],
    intro: ["我是石青，在镇上帮人修表、修钟。", "时间走得准不准，我一听就知道。"],
    talk: [
      ["钟表里的齿轮差一丝都不行，跟过日子一个道理。"],
      ["广场那座钟的摆锤，我每个月都去上一次油。", "哪天听到它报时不准，记得来告诉我。"],
      ["镇上最忙的人是阿岚，走得最快的也是他。", "所以他的表总是最先坏……"],
    ],
    friend: [
      ["我修过那么多只表，最想留住的，是你来时的这一段时光。", "下次我教你认钟面背后的花纹。"],
    ],
    giftLove: ["{item}！正好配我工作台上那杯浓茶，太谢谢了。"],
    giftLike: ["{item}，很精致，谢谢。"],
    giftMeh: ["{item}啊，行，放工作台边上。"],
    giftHate: ["{item}……这些零件最怕沾这个，还是你留着吧。"],
  },
  {
    id: "milu", name: "米露", title: "面包师", spr: "npc_milu",
    gender: "f", stage: "adult", home: "home_milu",
    bday: [0, 12],
    loves: ["milk", "dish_strawberry_cake"], likes: ["egg", "crop_strawberry", "crop_corn"], hates: ["crop_pepper"],
    sched: [
      ...daySched(undefined, [{ from: t(19, 30), map: "home_milu", x: HOME_SPOT[0], y: HOME_SPOT[1] }],
        patrol("town", lead([310, 118], [...PTS_N, ...PTS_P, ...PTS_S]), t(7, 30), t(19, 30), 24, 0)),
    ],
    intro: ["你是新来的农场主吧？我是米露，早上在广场边卖现烤面包。", "隔老远就能闻到我的面包香吧？"],
    talk: [
      ["天不亮我就起来揉面，面包要烤得外脆里软才好吃。"],
      ["要是镇上有新鲜牛奶和鸡蛋，我的面包还能更香。"],
      ["广场早晨最有人气，送信的、买菜的都会来我这儿停一停。"],
    ],
    friend: [
      ["给你留了一个刚出炉的圆面包，快尝尝！", "以后你的农场出什么好东西，也记得让我尝尝。"],
    ],
    giftLove: ["{item}！这可是做点心的好材料，我太喜欢了！"],
    giftLike: ["{item}呀，正好能用上，谢谢你。"],
    giftMeh: ["{item}，谢谢，我收下啦。"],
    giftHate: ["{item}……这个我烤不好，你留着自己吃吧。"],
  },
  {
    id: "kui", name: "小葵", title: "写生画家", spr: "npc_kui",
    gender: "f", stage: "adult", home: "home_kui",
    bday: [1, 17],
    loves: ["dish_veg_salad"], likes: ["crop_tomato", "crop_pumpkin", "fish_seabream"], hates: ["crop_onion"],
    sched: [
      ...daySched(undefined, [
        { from: t(9), map: "beach", x: 340, y: 130 },
        { from: t(12), map: "town", x: 424, y: 146 },
        { from: t(19), map: "home_kui", x: HOME_SPOT[0], y: HOME_SPOT[1] },
      ],
        patrol("town", lead([326, 180], PTS_P), t(7, 30), t(9), 25, 0),
        patrol("beach", lead([340, 130], PTS_BEACH), t(9), t(12), 36, 0),
        patrol("town", lead([424, 146], [...PTS_P, ...PTS_S, ...PTS_N]), t(12), t(19), 24, 0)),
    ],
    intro: ["你好，我是小葵，常常带着画板到处写生。", "青穗湾的浪、山谷的湖，我都画过好几遍啦。"],
    talk: [
      ["上午海边的光最好，颜色一层一层的，怎么画都画不够。"],
      ["你的农场一定很好看吧？改天让我去画一张！"],
      ["画得不好没关系，喜欢的东西，多看几眼就记住了。"],
    ],
    friend: [
      ["我画了一张速写，角落里那个小小的身影就是你。", "等颜料干了，我把它送给你。"],
    ],
    giftLove: ["{item}！颜色真漂亮，我灵感都来了，谢谢你！"],
    giftLike: ["{item}呀，很别致，谢谢。"],
    giftMeh: ["{item}，嗯，谢谢你的心意。"],
    giftHate: ["{item}……唔，这个我不太会画，你拿回去吧。"],
  },
  {
    id: "liu", name: "柳先生", title: "镇上老师", spr: "npc_liu",
    gender: "m", stage: "adult",
    bday: [3, 7],
    loves: ["dish_steamed_corn"], likes: ["crop_yam", "crop_cabbage", "fish_trout"], hates: ["crop_eggplant"],
    sched: [
      ...daySched(undefined, [{ from: t(19, 30), map: "" }],
        patrol("town", lead([386, 140], [...PTS_P, ...PTS_N, ...PTS_S]), t(8), t(19, 30), 25, 0)),
    ],
    intro: ["我是镇上的老师，大家叫我柳先生。", "小满和小豆都是我的学生，下课总爱往广场跑。"],
    talk: [
      ["孩子们最爱听镇上的老故事，你要是有新鲜事，也来讲讲。"],
      ["读书和种地一样，急不得，一天一点就能看到长进。"],
      ["图书馆里有不少农事旧书，闲下来可以去翻翻。"],
    ],
    friend: [
      ["你讲的那些农场见闻，孩子们听得眼睛都亮了。", "有空常来给孩子们说说吧。"],
    ],
    giftLove: ["{item}！讲了一上午课，这份正合我意，谢谢你。"],
    giftLike: ["{item}，有心了，谢谢。"],
    giftMeh: ["{item}，嗯，我收下了。"],
    giftHate: ["{item}……这个我消受不来，你留给别人吧。"],
  },
  {
    id: "gui", name: "桂姨", title: "裁缝", spr: "npc_gui",
    gender: "f", stage: "adult", married: true,
    bday: [2, 22],
    loves: ["wool", "crop_strawberry"], likes: ["egg", "crop_tomato", "dish_milk_shake"], hates: ["fish_puffer"],
    sched: [
      ...daySched(undefined, [{ from: t(19, 30), map: "" }],
        patrol("town", lead([230, 288], [...PTS_S, ...PTS_N, ...PTS_P]), t(8), t(19, 30), 27, 0)),
    ],
    intro: ["哎哟，这就是新来的农场主呀？我是桂姨，平时帮人缝缝补补。", "我家那口子大川在码头修船，整天一身木屑。"],
    talk: [
      ["布要顺着纹路裁，日子要顺着心意过。"],
      ["家里那口子嘴笨，修船倒是没人比得上。"],
      ["换季了就来我这儿看看，给你改件合身的衣裳。"],
    ],
    friend: [
      ["你这孩子实在，哪天衣裳破了拿来，姨给你缝得结结实实。"],
      ["大川常说，镇上多了个肯下力气的年轻人，他也高兴。"],
    ],
    giftLove: ["哎哟，{item}！正好拿来配新样子，姨收下啦！"],
    giftLike: ["{item}呀，真不错，谢谢。"],
    giftMeh: ["{item}，嗯，留着慢慢用。"],
    giftHate: ["{item}……这个味儿姨可受不了，拿远点。"],
  },
  {
    id: "chuan", name: "大川", title: "船匠", spr: "npc_chuan",
    gender: "m", stage: "adult", married: true,
    bday: [3, 14],
    loves: ["fish_tuna", "crop_potato"], likes: ["fish_crucian", "fish_carp", "egg"], hates: ["crop_cucumber"],
    sched: [
      ...daySched(undefined, [{ from: t(19), map: "" }],
        patrol("town", lead([470, 288], [...PTS_S, ...PTS_N, ...PTS_P]), t(7), t(19), 26, 0)),
    ],
    intro: ["我叫大川，在码头修船，偶尔也帮老海补补渔网。", "桂姨是我媳妇，她缝布我钉船，谁也不嫌谁忙。"],
    talk: [
      ["木头要顺着纹理刨，船才经得起浪。"],
      ["等我把手头这条小船修好，夏天赛马节的时候码头可红火了。"],
      ["老海那条船我修了三回，他嘴上不说，心里记着呢。"],
    ],
    friend: [
      ["有空来码头坐坐，我给你讲讲河上的老故事。"],
      ["你农场的栅栏要是松了，叫一声，我带着工具就过去。"],
    ],
    giftLove: ["{item}！嘿，干了一天活，正馋这一口，够意思！"],
    giftLike: ["{item}，不错，谢谢啦。"],
    giftMeh: ["{item}……行，先放着吧。"],
    giftHate: ["{item}？这个我可吃不惯，你留着自己用。"],
  },
  {
    id: "dou", name: "小豆", title: "镇上女孩", spr: "npc_dou",
    gender: "f", stage: "child",
    bday: [0, 29],
    loves: ["crop_strawberry"], likes: ["crop_cucumber", "egg", "dish_milk_shake"], hates: ["crop_pepper"],
    sched: [
      ...daySched(WEEKDAY, [{ from: t(18, 30), map: "" }],
        patrol("town", lead([326, 180], [...PTS_P, ...PTS_N]), t(15, 30), t(18, 30), 24, 2)),
      ...daySched(WEEKEND, [{ from: t(18, 30), map: "" }],
        patrol("town", lead([432, 184], [...PTS_P, ...PTS_S]), t(9), t(18, 30), 25, 2)),
    ],
    intro: ["我是小豆！小满的同班同学！", "放学我也爱在广场玩，你看见小满了吗？"],
    talk: [
      ["小满跑得可快了，我追都追不上！"],
      ["小葵姐姐画画的时候，我就蹲在旁边看，颜色可好看了。"],
      ["米露姐姐的面包出炉时，整条街都是香的！"],
    ],
    friend: [
      ["你农场里的小鸡小鸭，下次能带我去看看吗？"],
      ["拉钩！说好了要带我去看小马的！"],
    ],
    giftLove: ["哇！是{item}！谢谢！我最喜欢啦！"],
    giftLike: ["是{item}！谢谢你！"],
    giftMeh: ["{item}啊……嗯，我收下啦。"],
    giftHate: ["{item}……这个辣辣的，我不要——"],
  },
];

export const VILLAGER_BY_ID: Record<string, VillagerDef> = {};
for (const v of VILLAGERS) VILLAGER_BY_ID[v.id] = v;

/** 可作为结婚对象的镇民：成年人且未婚（与玩家性别相对，由恋爱系统再筛） */
export function isMarriageable(v: VillagerDef): boolean {
  return v.stage === "adult" && !v.married;
}

export const SEASON_CH = ["春", "夏", "秋", "冬"];
export function bdayText(v: VillagerDef): string {
  return `${SEASON_CH[v.bday[0]]}${v.bday[1]}日`;
}
export function genderText(v: Pick<VillagerDef, "gender">): string {
  return v.gender === "m" ? "男" : "女";
}
export function stageText(v: VillagerDef): string {
  if (v.stage === "child") return "孩子";
  if (v.stage === "elder") return "长辈";
  if (v.married) return "已婚";
  return "单身";
}
