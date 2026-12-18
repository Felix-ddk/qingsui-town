// M5 小矮人：住在青穗山谷矮人屋里的七兄弟（v0.10.0 起每人有一门不同的拿手活）
export interface DwarfDef {
  id: string;
  name: string;
  spr: string;
  color: string;   // 代表色（UI 点缀）
  motto: string;
  helpTitle: string; // 请来帮忙时做的活（告示牌 / 确认框用）
  helpDesc: string;  // 具体效果说明（次日清晨生效）
}

export const DWARVES: DwarfDef[] = [
  { id: "yan", name: "阿岩", spr: "dwarf_0", color: "#8a8074", motto: "石头不会骗人，你待它好它就给你矿。",
    helpTitle: "凿石采矿", helpDesc: "明早去矿洞帮你敲几块矿石，带回 2 块矿（铜、铁，运气好还有银矿）。" },
  { id: "song", name: "阿松", spr: "dwarf_1", color: "#4e8f42", motto: "松针铺的床最香。",
    helpTitle: "进山采集", helpDesc: "明早去林子里采些当季山货，带回 2～3 份采集物（野莓、青穗草或山菇）。" },
  { id: "miao", name: "阿苗", spr: "dwarf_2", color: "#67a94a", motto: "田里的苗，浇足了水才肯长。",
    helpTitle: "田间浇水", helpDesc: "明早替你给田里所有作物浇一遍水，没浇水的作物也照常长一天。" },
  { id: "huo", name: "阿火", spr: "dwarf_3", color: "#d0614a", motto: "灶膛里的火不能灭！",
    helpTitle: "下厨做菜", helpDesc: "明早用拿手手艺做好 1 道你已经学会的料理，放进背包。" },
  { id: "quan", name: "阿泉", spr: "dwarf_4", color: "#57a0c4", motto: "泉水叮咚，最解渴。",
    helpTitle: "泉边垂钓", helpDesc: "明早去水边钓鱼，带回 1～2 条当季的鱼。" },
  { id: "mai", name: "阿麦", spr: "dwarf_5", color: "#e8c96a", motto: "一碗暖汤面，胜过千句话。",
    helpTitle: "照料牧场", helpDesc: "明早替你喂饱鸡舍和畜棚里的所有动物，不耗筒仓饲料，当天也不用再喂。" },
  { id: "xing", name: "阿星", spr: "dwarf_6", color: "#8f89c4", motto: "夜里看星星，白天睡大觉。",
    helpTitle: "守夜观星", helpDesc: "整夜守着田并观星祈愿：明早必是晴天，田里也不会长出新杂物。" },
];

export const DWARF_BY_ID: Record<string, DwarfDef> = {};
for (const d of DWARVES) DWARF_BY_ID[d.id] = d;

/** 小矮人屋里的站位（脚底中心像素，与主角同义） */
export const DWARF_POS: Record<string, [number, number]> = {
  yan: [64, 84], song: [100, 84], miao: [136, 84], huo: [172, 84],
  quan: [208, 84], mai: [84, 116], xing: [132, 116],
};

export const DWARF_HELP_MIN = 20;   // 好感达到多少才肯来帮忙
export const DWARF_AFF_MAX = 100;
