// M5 四季节日：每年在固定日期、固定地图举办；镇民会在当天聚到现场
export interface FestivalReward {
  item?: string;
  money?: number;
  aff?: number;   // 已认识镇民的好感都 +aff
}

export interface FestivalDef {
  id: string;
  name: string;
  season: number; // 0..3
  day: number;    // 1..30
  map: string;
  start: number;  // 相对 06:00 的分钟
  end: number;
  banner?: [number, number];
  desc: string;
  intro: string[];
  reward: FestivalReward;
  crowd: [string, number, number][];
  line: string;   // 节日当天和镇民说话时追加的一句
}

const TOWN_CROWD: [string, number, number][] = [
  ["ahe", 342, 118], ["xu", 350, 138], ["tie", 222, 118], ["tong", 102, 118],
  ["su", 462, 118], ["wen", 582, 118], ["an", 702, 118], ["yun", 326, 152],
  ["hai", 440, 170], ["man", 318, 176], ["chun", 446, 152], ["zhong", 410, 138],
  ["lan", 140, 118], ["shi", 300, 118], ["milu", 500, 118], ["kui", 540, 118],
  ["liu", 260, 118], ["gui", 620, 118], ["chuan", 660, 118], ["dou", 380, 118],
];

const BEACH_CROWD: [string, number, number][] = [
  ["ahe", 200, 120], ["xu", 140, 80], ["tie", 380, 140], ["tong", 160, 130],
  ["su", 240, 110], ["wen", 280, 120], ["an", 320, 120], ["yun", 360, 130],
  ["hai", 296, 168], ["man", 200, 80], ["chun", 400, 100], ["zhong", 120, 110],
  ["lan", 60, 100], ["shi", 420, 80], ["milu", 180, 50], ["kui", 340, 70],
  ["liu", 260, 60], ["gui", 100, 60], ["chuan", 440, 130], ["dou", 300, 50],
];

export const FESTIVALS: FestivalDef[] = [
  {
    id: "flower", name: "春日花祭", season: 0, day: 10, map: "town",
    start: 120, end: 600, banner: [306, 132],
    desc: "青穗小镇春天的花祭，广场上摆满花摊，镇民们都换上轻快的衣裳。",
    intro: [
      "镇上的广场一夜之间变成了花的海洋——春日花祭开始了！",
      "花香混着刚烤好的点心味，春婶在花坛旁忙得脚不沾地，大家都笑着和你打招呼。",
      "（你在花祭上尽兴地逛了一圈，还收到了镇上送的纪念缎带。）",
    ],
    reward: { item: "treasure_ribbon", aff: 2 },
    crowd: TOWN_CROWD,
    line: "今天的花祭真红火，你也来逛啦？",
  },
  {
    id: "fishing", name: "夏夜垂钓会", season: 1, day: 15, map: "beach",
    start: 480, end: 780, banner: [214, 74],
    desc: "夏天傍晚的青穗湾垂钓大会，老海当裁判，看谁钓得最起劲。",
    intro: [
      "太阳偏西，青穗湾的岸边插满了小旗子——夏夜垂钓会开场了！",
      "老海站在礁石上宣布规则，海风里满是笑声。你也甩下鱼竿，和大家一起等鱼上钩。",
      "（天色暗下来时，老海往你手里塞了一枚沉甸甸的垂钓会纪念章。）",
    ],
    reward: { item: "treasure_medal", money: 200 },
    crowd: BEACH_CROWD,
    line: "垂钓会太好玩了！你今天钓到几条？",
  },
  {
    id: "racing", name: "夏日赛马节", season: 1, day: 8, map: "town",
    start: 240, end: 600, banner: [306, 132],
    desc: "夏天在镇上广场举办的赛马节：带上自己的马绕镇跑一圈，优胜者能赢得鎏金蹄铁。",
    intro: [
      "广场上拉起彩旗，跑道两旁站满了人——夏日赛马节开场了！",
      "你牵着马站上起跑线，四周的加油声一浪高过一浪。",
      "（你带着自己的马冲过终点，赢得了一枚沉甸甸的鎏金蹄铁！）",
    ],
    reward: { item: "treasure_horseshoe", money: 300, aff: 2 },
    crowd: TOWN_CROWD,
    line: "赛马节太带劲了！你的马跑得真快！",
  },
  {
    id: "harvest", name: "秋收祭", season: 2, day: 20, map: "town",
    start: 120, end: 600, banner: [306, 132],
    desc: "秋天庆祝丰收的节日，广场上摆出了各家今年的得意收成。",
    intro: [
      "金黄的谷穗挂满了广场——秋收祭到了！",
      "长长的木桌上摆着南瓜、玉米和刚出炉的烤红薯，空气里都是甜味。镇长举杯感谢每一双勤劳的手。",
      "（大家把一份收成礼金塞给了你这个新农场主。）",
    ],
    reward: { item: "treasure_sheaf", money: 500 },
    crowd: TOWN_CROWD,
    line: "今年的收成真不错，多亏你让农场又绿起来了！",
  },
  {
    id: "star", name: "星夜祭", season: 3, day: 24, map: "town",
    start: 720, end: 900, banner: [306, 132],
    desc: "冬夜里，镇上点起一盏盏小灯，围着星光许下心愿。",
    intro: [
      "冬夜的广场上亮起了一盏盏暖黄的小灯——星夜祭开始了。",
      "大家围在喷泉边写下心愿，烛光在寒风里一闪一闪，却一点也不觉得冷。",
      "（你把一盏精致的小灯带回了家，把它挂在床头。）",
    ],
    reward: { item: "treasure_starlamp", aff: 2 },
    crowd: TOWN_CROWD,
    line: "这么冷的天，你也来星夜祭了呀。新的一年也要好好的！",
  },
];

export function festivalOfDate(season: number, day: number): FestivalDef | null {
  return FESTIVALS.find((f) => f.season === season && f.day === day) || null;
}
export function festivalAt(season: number, day: number, minutes: number): FestivalDef | null {
  const f = festivalOfDate(season, day);
  if (!f) return null;
  return minutes >= f.start && minutes < f.end ? f : null;
}
