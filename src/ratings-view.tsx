import {
  type Battle,
  type Game,
  type Legion,
  fmt,
  isFront,
  pendingCount,
} from "./game.ts";
import { type StaffPlan, general, readiness, forceRatings } from "./ratings.ts";

const delta = (x: number) => (x > 0 ? "+" : "") + x;
export function shortStats(s: Game, i: number) {
  const g = general(s, i);
  return g.age + "岁 · 战" + g.attack + " 防" + g.defense + " 忠" + g.loyal;
}
export function GeneralStats({
  s,
  i,
  explain = false,
}: {
  s: Game;
  i: number;
  explain?: boolean;
}) {
  if (i < 0) return null;
  const g = general(s, i);
  return (
    <>
      <div className="general-stats" aria-label={s.officers[i].name + "能力"}>
        {["战力", "防守", "鼓舞", "忠诚"].map((name, k) => {
          const n = [g.attack, g.defense, g.inspiration, g.loyal][k];
          return (
            <div key={name} className={k === 3 && n <= 30 ? "danger" : ""}>
              {name} <b>{n}</b>
              <i>
                <i style={{ width: n + "%" }} />
              </i>
            </div>
          );
        })}
      </div>
      {explain && (
        <div className="age-effect">
          {g.age} 岁 · 年龄修正　战力 {delta(g.vigor)}　防守{" "}
          {delta(g.experience)} · 武学修为对攻防各 +{g.martial}
          {g.injury > 0 && " · 负伤，战防与鼓舞各 −8"}
          <p>
            各项满分 100。25 至 35 岁进攻加成最高，45 至 60
            岁防守经验最足。统率、武力和智谋影响战力，守御专长提高防守。魅力与忠诚影响鼓舞。
          </p>
        </div>
      )}
    </>
  );
}
type Force = Legion | Battle;
export function PowerLine({ s, a }: { s: Game; a: Force }) {
  const r = forceRatings(s, a);
  return (
    <span>
      战斗力 {a.leader < 0 ? "待任" : fmt(r.power)} · 防守{" "}
      {a.leader < 0 ? "—" : r.cmd.defense}
    </span>
  );
}
export function Ratings({
  s,
  a,
  staff,
  counts,
  title,
}: { s: Game; title?: string } & (
  | { a: Force; staff?: StaffPlan; counts?: never }
  | { a?: never; staff: StaffPlan; counts: number[] }
)) {
  const r = a ? forceRatings(s, a, staff) : readiness(s, staff, counts);
  const leader = staff?.leader ?? a!.leader;
  const old = a && staff && a.leader >= 0 ? forceRatings(s, a) : null;
  const pending = a && !("city" in a) && isFront(a) ? pendingCount(a) : 0;
  const color = r.current <= 35 ? "broken" : "";
  return (
    <div className={"force-score " + color}>
      {title && (
        <div className="score-title">
          {title}
          {old &&
            leader >= 0 &&
            " · 战力变化 " +
              (r.power > old.power ? "+" : "") +
              fmt(r.power - old.power)}
        </div>
      )}
      <div className="score-values">
        <div>
          {pending ? "本阵" : "兵力"}
          <b>{fmt(r.size)}</b>
        </div>
        <div>
          士气<b>{r.current}</b>
        </div>
        <div>
          战斗力<b>{leader < 0 ? "待任" : fmt(r.power)}</b>
        </div>
        <div>
          防守<b>{leader < 0 ? "—" : r.cmd.defense}</b>
        </div>
      </div>
      <div
        className="spirit-track"
        role="meter"
        aria-label="士气"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={r.current}
      >
        <div style={{ width: r.current + "%" }} />
      </div>
      {pending > 0 && (
        <div>
          另有后军 {fmt(pending)} 人在途，共 {fmt(r.size + pending)} 人
        </div>
      )}
      {leader >= 0 && (
        <details>
          <summary>战力明细 · {s.officers[leader].name}领军</summary>
          <div>
            主将战力 {r.cmd.attack} · 忠诚 {r.cmd.loyal} · 全军训练 {s.drill}
          </div>
          <div>
            兵种倍率 {Math.round(r.quality * 100)}% · 将领、训练与士气合计 ×
            {r.multiplier.toFixed(2)} · 军团经验加成 +{r.veteran}%
          </div>
          <div>
            防守 {r.cmd.defense}，受到伤害 {delta(-r.protection)}
            %。主副将与随军将领共同影响攻防。
          </div>
          <div>
            将领鼓舞 {r.cmd.inspiration} · 军心 {s.trust} · 集结士气 {r.spirit}
            。亲军和禁军占比越高，集结士气越高，休整与战损时也更稳。换将保留当前士气。
          </div>
          <div>
            战斗力按本军兵力折算为基准城防军人数，未计后军、友军、地形、军械、战法与补给等临战因素。
          </div>
        </details>
      )}
    </div>
  );
}

export function OverviewForces({ s }: { s: Game }) {
  const groups = [...s.legions, ...s.fronts, ...s.rescues, ...s.defenses];
  if (!groups.length) return null;
  return (
    <section className="army-table">
      <div>
        <strong>诸军 · {groups.length}</strong>
        <span>兵力</span>
        <span>士气</span>
        <span>战斗力</span>
      </div>
      {groups.map((a, j) => {
        const r = forceRatings(s, a),
          pending = "target" in a ? pendingCount(a) : 0;
        return (
          <div key={j}>
            <div>
              <b>
                {a.banner?.name ??
                  s.cities["city" in a ? a.city : a.target].name + "援军"}
              </b>
              <small>
                {s.officers[a.leader]?.name ?? "主将空缺"} ·{" "}
                {s.cities["city" in a ? a.city : a.target].name}
              </small>
              {pending > 0 && <small>另有 {fmt(pending)} 在途</small>}
            </div>
            <span>{fmt(r.size)}</span>
            <span className={r.current <= 35 ? "caution" : ""}>
              {r.current}
            </span>
            <span>{a.leader < 0 ? "—" : fmt(r.power)}</span>
          </div>
        );
      })}
    </section>
  );
}
