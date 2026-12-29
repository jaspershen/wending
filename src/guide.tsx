import { dual } from "./era.ts";
import { type Game, fmt, power, rations } from "./game.ts";
import { at } from "./civil.ts";

const key = "wd959-guide-v30";
export function guideVisible() {
  try {
    return !localStorage.getItem(key);
  } catch {
    return true;
  }
}
export function Guide({
  s,
  go,
  finish,
  i,
  set,
}: {
  s: Game;
  i: number;
  set: (i: number) => void;
  go: (v: string) => void;
  finish: () => void;
}) {
  const food = Math.floor(s.grain / Math.max(1, rations(s)));
  const z = s.civil;
  const steps = [
    [
      "认清局势",
      "你是" +
        s.officers[0].name +
        (s.side === 7 ? "，大宋皇帝。点「朝堂」可任命宰相、治理天下。" : "。") +
        "点地图上的州城可看民心与守军，地图放大到三倍可见行军路线。" +
        (!s.path ? "陈桥驿变时，军权达到 68 才能选择黄袍加身。" : ""),
      "当前军权 " + power(s) + " · 声望 " + s.glory,
      "查看局势",
      "局势",
    ],
    [
      "先备粮，再出兵",
      "点顶部白银进入府库，在「开源筹粮」招租官铺，免本开办盐茶、边市和军屯。月初收税，每日发饷耗粮，点粮草可买粮。",
      "粮 " + fmt(s.grain) + " 石 · 按当前日耗约够 " + food + " 日",
      "前往购粮",
      "购粮",
    ],
    [
      "把州政交给宰相",
      "在「朝堂 → 文官与朝廷」核对人选和经费，照准后知州自动办事。月初点「奏报」查看月报。你可以随时停拨或换人。",
      at(s, "宰相")
        ? "宰相 " + at(s, "宰相")!.name + " · 月限 " + fmt(z.budget) + " 两"
        : "尚未任命宰相",
      "查看国策",
      "文官与朝廷",
    ],
    [
      "组建第一支军团",
      "在「军务 → 组军」可点选邻城，或下达战略任务。选将配兵后核对是否宣战。战时在「军团」接管，缺粮时可先补给。",
      "军团 " + (s.fronts.length + s.legions.length) + " 支 · 训练 " + s.drill,
      "前往组军",
      "组军",
    ],
    [
      "推进与存档",
      "点右下角推进一旬，旁边箭头可改步长。要事会暂停时间。进度自动保存在本机，更换设备前请在菜单导出存档。",
      "今日 " + dual(s) + " · 下一旬 " + dual(s, s.day + 10),
      "查看存档菜单",
      "菜单",
    ],
  ];
  const [title, body, current, label, target] = steps[i];
  function done() {
    try {
      localStorage.setItem(key, "done");
    } catch {}
    finish();
  }
  return (
    <section className="court-view">
      <div className="court-seal">
        <strong>
          初掌军政 · 第 {i + 1} / {steps.length} 步
        </strong>
        <small>{current}</small>
      </div>
      <div className="edict-box">
        <h3>{title}</h3>
        <p>{body}</p>
        <button className="wide" onClick={() => go(target)}>
          {label}
        </button>
      </div>
      <div className="tabs">
        <button disabled={!i} onClick={() => set(i - 1)}>
          上一步
        </button>
        <button
          className="teal"
          onClick={() => (i === steps.length - 1 ? done() : set(i + 1))}
        >
          {i === steps.length - 1 ? "完成引导" : "下一步"}
        </button>
      </div>
      <button className="wide" onClick={done}>
        跳过引导
      </button>
      <small>
        可随时从「菜单 → 新手引导」重新查看。浏览引导不耗政令，不推进日期。
      </small>
    </section>
  );
}
