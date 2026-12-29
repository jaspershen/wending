import { RefillOrders } from "./planning-view.tsx";
import { exercise, exercisePlan, drilling } from "./exercise.ts";
import { dual } from "./era.ts";
import { useState } from "react";
import { Award, Shield } from "lucide-react";
import { type Game, type Front, type Legion, fmt } from "./game.ts";
import {
  profile,
  attackBonus,
  strength,
  needs,
  rank,
  ranks,
  limits,
  modes,
  regiment,
  supplementGear,
} from "./service-roll.ts";
import { designs, manifest } from "./arsenal.ts";

type Props = {
  s: Game;
  a: Legion | Front;
  update: (fn: (g: Game) => string, msg: string) => void;
};
export function ServiceRoll({ s, a, update }: Props) {
  const k = a.banner!,
    r = profile(s, a),
    n = strength(a),
    i = rank(r.xp),
    missing = r.target - n;
  const [title, rename] = useState(r.title),
    [target, set] = useState(String(r.target)),
    [mode, change] = useState(r.mode);
  const stationed = "city" in a && a.ready <= s.day && !a.retreat && !a.wing;
  const course = "city" in a ? exercisePlan(s, a) : null;
  const need = needs(s, a),
    extra = need.some((v, j) => v < r.gear[j]),
    add = stationed ? supplementGear(s, a, true) : [];
  const carried = r.gear.map(
    (v, j) => v + ("target" in a ? (a.arms?.load?.issued[j] ?? 0) : 0),
  );
  const dirty =
    r.title !== title.trim() || +target !== r.target || mode !== r.mode;
  return (
    <details className="service-roll">
      <summary>
        <span>
          <Award size={17} />
          {ranks[i]} · 进攻 +{attackBonus(r.xp)}%
        </span>
        <span>
          {r.exercise ? "操练 " + r.exercise.left + " 日" : "军团档案"}
        </span>
      </summary>
      <div className="roll-body">
        <header>
          <strong>{r.title ? "「" + r.title + "」" : k.name}</strong>
          <small>
            {r.born === -1 ? "建军日期未载" : dual(s, r.born) + "建军"} · 攻克{" "}
            {r.taken} 州次
          </small>
          <div>
            <b>
              {fmt(n)} / {fmt(r.target)} 人
            </b>
            <span>
              {missing === 0
                ? "满编"
                : (missing > 0 ? "缺额 " : "超编 ") + fmt(Math.abs(missing))}
            </span>
          </div>
          <progress aria-label="军团经验" max={10000} value={r.xp} />
          <small>
            经验 {attackBonus(r.xp)} / 100　老兵约{" "}
            {Math.floor(r.veterans / 100)}%
          </small>
          <small>
            {i === 5
              ? "已达最高军阶"
              : "经验达 " +
                limits[i + 1] +
                " 晋为" +
                ranks[i + 1] +
                "，进攻 +" +
                limits[i + 1] +
                "%"}
          </small>
        </header>
        <RefillOrders s={s} a={a} update={update} />
        <section className="practice-box">
          <strong>军团操练</strong>
          {r.exercise ? (
            <>
              <progress
                aria-label="操练进度"
                max={10}
                value={10 - r.exercise.left}
              />
              <span>
                {!("city" in a) || !drilling(s, a)
                  ? "暂歇 · 归营后续训"
                  : "操练中"}{" "}
                · 还需 {r.exercise.left} 日
              </span>
            </>
          ) : course && course.gain > 0 ? (
            <>
              <span>
                驻营十日 · 经验 +{attackBonus(course.gain)} · 进攻加成可达{" "}
                {attackBonus(r.xp + course.gain)}%
              </span>
              <button
                className="wide teal"
                disabled={!!course.error}
                onClick={() =>
                  update((g) => exercise(g, k.id), "已下令操练，推进日期生效")
                }
              >
                操练十日 · {fmt(course.money)} 两 / {fmt(course.grain)} 石
              </button>
              <small>
                {course.error ||
                  "消耗 1 政令。出征暂停，回营续训。补兵按参训人数折算。"}
              </small>
            </>
          ) : (
            <small>
              {r.xp >= 4500
                ? "已达操练上限，可继续实战精进。"
                : "驻营后可下令操练。"}
            </small>
          )}
          <small>
            每点经验提高 1% 进攻。操练最多练到 45 点，实战可达 100 点。
          </small>
        </section>
        {r.born === -1 && (
          <small>
            旧档按原战绩估算初始经验与老兵比例。攻城数与逐战记录从本版起计。
          </small>
        )}
        <small>历任主将　{r.chiefs.join(" → ") || "未载"}</small>
        <div className="roll-heading">
          <Shield size={16} />
          随军装备 · {modes[r.mode]}
        </div>
        <table>
          <thead>
            <tr>
              <th>军器</th>
              <th>随军</th>
              <th>所需</th>
              <th>武库</th>
            </tr>
          </thead>
          <tbody>
            {designs.map((d, j) => (
              <tr key={j}>
                <td>{d.name}</td>
                <td className={carried[j] < need[j] ? "short" : ""}>
                  {fmt(carried[j])}
                </td>
                <td>{fmt(need[j])}</td>
                <td>{fmt(s.arsenal.stock[j])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {stationed ? (
          <>
            <small>可增配　{manifest(add) || "已足额或武库暂无匹配装备"}</small>
            <div className="roll-buttons">
              <button
                className="teal"
                disabled={!s.points || !add.some(Boolean)}
                onClick={() =>
                  update((g) => regiment(g, k.id, "补齐"), "已按库存补发")
                }
              >
                尽量补齐
              </button>
              <button
                disabled={!s.points || !extra}
                onClick={() =>
                  update((g) => regiment(g, k.id, "余装"), "多余装备已归库")
                }
              >
                缴回余装
              </button>
              <button
                disabled={!s.points || !r.gear.some(Boolean)}
                onClick={() => {
                  if (confirm("缴回全部装备并停用自动配发？")) {
                    change(3);
                    update(
                      (g) => regiment(g, k.id, "缴回"),
                      "已缴回，停用自动配发",
                    );
                  }
                }}
              >
                全部缴回
              </button>
            </div>
            <small>每次调拨用一道政令。全部缴回会改为仅用随军。</small>
            <div className="roll-heading">核定常备编制</div>
            <label>
              编制人数
              <input
                type="number"
                inputMode="numeric"
                min="1000"
                max="10000000"
                value={target}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <label>
              皇帝赐号
              <input
                placeholder="可留空，最多十二字"
                maxLength={12}
                value={title}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <label>
              军器补给
              <select value={mode} onChange={(e) => change(+e.target.value)}>
                {modes.map((v, j) => (
                  <option key={j} value={j}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <small>
              {
                [
                  "首次交战按军器监比例补足缺口。",
                  "每日驻定后按军器监比例补发，接战时再查缺。",
                  "驻地补发先于普通军团，同级按建军顺序。",
                  "不自动领用武库装备，仍可手动调拨。",
                ][mode]
              }
              核编只设目标人数，调兵请用补兵令。新兵会拉低全军平均经验。
            </small>
            <button
              className="teal"
              disabled={!s.points || !dirty}
              onClick={() =>
                update(
                  (g) => regiment(g, k.id, { title, target: +target, mode }),
                  "常备编制已核定",
                )
              }
            >
              核定编制 · 1 政令
            </button>
          </>
        ) : (
          <small>军团驻定后可核定编制、赐号及调拨装备。</small>
        )}
        <div className="roll-heading">
          军团战史 · {k.battles} 战 {k.victories} 胜
        </div>
        {r.history.length ? (
          r.history.map((e, j) => (
            <div className="roll-entry" key={j}>
              <b>
                {e.place} · {e.result}
              </b>
              <span> · {e.chief}</span>
              <small>
                {dual(s, e.day)}　折损 {fmt(e.loss)} 人　经验{" "}
                {e.gain >= 0 ? "+" : ""}
                {+(e.gain / 100).toFixed(2)}
              </small>
              {e.loot && <small>缴获 {e.loot}</small>}
            </div>
          ))
        ) : (
          <small>尚无逐战记录。保留最近三十场，包括交战后撤军。</small>
        )}
      </div>
    </details>
  );
}
