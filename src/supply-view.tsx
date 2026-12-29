import { distribute, forage } from "./arms.ts";
import { enemyRelief } from "./opposition.ts";
import { useState } from "react";
import { Wheat, ChevronRight, Castle, Milestone } from "lucide-react";
import { type Front, type Game, fmt, sum, stage, travel } from "./game.ts";
import {
  demand,
  freight,
  gearCost,
  gearNames,
  issue,
  roadTo,
  siegeOrders,
  supplyOrder,
  type SupplyOrder,
} from "./supply.ts";
import { disrupted } from "./intel-state.ts";

type Props = {
  s: Game;
  update: (f: (g: Game) => string | void, msg?: string) => void;
};
const names = (s: Game, path: number[]) =>
  path.map((i) => s.cities[i].name).join(" → ");
const numberDays = (b: Front) => Math.floor(b.train!.stock / demand(b));
export function SupplyEntry({
  s,
  open,
  active,
}: {
  s: Game;
  open: () => void;
  active: boolean;
}) {
  const fronts = s.fronts.filter((f) => f.train);
  const incoming = fronts.filter((f) => f.train?.convoy).length;
  const risk = fronts.filter((f) => numberDays(f) < 3).length;
  return (
    <button
      className={"train-entry" + (active ? " teal" : "")}
      aria-pressed={active}
      onClick={open}
    >
      <Wheat size={18} />
      <b>战争后勤</b>
      <span>
        {risk
          ? risk + " 路粮紧"
          : incoming
            ? incoming + " 队在途"
            : "粮道 · 围城 · 军械"}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
export function SupplyPreview({
  s,
  target,
  total,
  counts,
}: {
  s: Game;
  target: number;
  total: number;
  counts: number[];
}) {
  const feed = forage(distribute(counts, s.arms));
  const line = roadTo(s, target);
  return (
    <div className="train-preview">
      <b>出征拨粮 {fmt(issue(total))} 石</b>
      <small>
        筹备 200 石 · 随军 {fmt(issue(total) - 200)} 石，
        {feed > 100 ? "马料加耗 " + (feed - 100) + "%，" : ""}按满员约可战{" "}
        {Math.floor(
          (issue(total) - 200) / (2 * Math.ceil((total * feed) / 18500)),
        )}{" "}
        日。余粮归仓。
      </small>
      <small>
        {line.days
          ? "京仓 " + line.days + " 日 · " + names(s, line.path)
          : "京仓粮道中断，请留意军区急运。"}
      </small>
      <small>
        出发后在「军务 →
        战争后勤」调粮、制作军械或下令围城。亲自指挥请在抵达前下令。
      </small>
    </div>
  );
}
export function FieldStores({ b, open }: { b: Front; open: () => void }) {
  const t = b.train;
  if (!t) return <small>旧档出征 · 本战沿用国库直供</small>;
  return (
    <button className="train-entry" onClick={open}>
      <Wheat size={16} />
      <b>营粮 {fmt(t.stock)} 石</b>
      <span>
        {t.hungry
          ? "断粮"
          : t.convoy
            ? "运粮余 " + t.convoy.left + " 日"
            : "约 " + numberDays(b) + " 日"}{" "}
        · 后勤
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
function TrainPanel({ s, b, update }: { b: Front } & Props) {
  const [days, setDays] = useState(6),
    [local, useLocal] = useState(false);
  const t = b.train!,
    v = t.convoy,
    rate = demand(b),
    load = days * rate;
  const main = roadTo(s, b.target),
    fast = roadTo(s, b.target, true);
  const q = freight(s, b, load, local);
  const order = (o: SupplyOrder, msg: string) =>
    update((g) => supplyOrder(g, b.target, o), msg);
  const left = Math.max(0, t.siege - t.held);
  const relief = enemyRelief(
    s,
    b.target,
    b.difficulty ?? 0,
    Math.max(t.held, t.siege) * 8,
  ).total;
  const gap = v
    ? 0
    : Math.max(0, q.days - Math.max(0, b.arrival - s.day) - numberDays(b));
  return (
    <div className="train-panel">
      <div className="train-status">
        <div className="row">
          <strong>
            {s.cities[b.target].name} · {stage(s, b)}
          </strong>
          <b>{t.hungry ? "断粮" : numberDays(b) < 3 ? "粮紧" : "粮足"}</b>
        </div>
        <small>
          {s.officers[b.leader].name} · {fmt(sum(b.ours))} 人
          {t.gear ? " · " + gearNames[t.gear] : ""}
        </small>
        <div className="row">
          <span>
            营粮 <b>{fmt(t.stock)}</b> 石
          </span>
          <span>
            可战约 <b>{numberDays(b)}</b> 日
          </span>
        </div>
        <div className="train-meter">
          <i
            style={{
              width: Math.min(100, (t.stock * 100) / (rate * 10)) + "%",
            }}
          />
        </div>
        <small>
          按全军到齐每日两刻约 {fmt(rate)} 石，另从国库照常供应日粮。战场已耗{" "}
          {fmt(b.spent)} 石。
        </small>
      </div>
      <section>
        <div className="row">
          <strong>
            <Milestone size={16} />
            粮道与运粮队
          </strong>
          <button
            aria-pressed={t.auto}
            className={t.auto ? "teal" : ""}
            onClick={() =>
              order(
                { type: "自动" },
                t.auto ? "已改为手动运粮" : "已开启京仓自动补给",
              )
            }
          >
            自动 {t.auto ? "开" : "关"}
          </button>
        </div>
        {v ? (
          <>
            <b>
              {v.local ? "军区急运" : "京仓转运"} · {fmt(v.load)} 石 · 余{" "}
              {v.left} 日
            </b>
            <small>{names(s, v.path)}</small>
            <div className="train-meter">
              <i style={{ width: ((v.days - v.left) * 100) / v.days + "%" }} />
            </div>
            <small>沿途州城失守或受袭，运粮队将折返。运输损耗不退。</small>
          </>
        ) : (
          <>
            <div className="train-choices">
              {[main, fast].map((r, i) => (
                <button
                  key={i}
                  aria-pressed={local === !!i}
                  onClick={() => useLocal(!!i)}
                >
                  {i ? "军区急运" : "京仓转运"}
                  <small>{r.days ? r.days + " 日" : "路断"}</small>
                </button>
              ))}
            </div>
            <small>
              {q.days ? names(s, q.path) : "沿途州城失守或受袭，请改道或等待。"}
            </small>
            {q.days > 0 && gap > 0 && (
              <small className="caution">
                按每日两刻满员交战，送达前可能缺粮 {gap} 日。
              </small>
            )}
            <div className="train-choices">
              {[3, 6, 12].map((n) => (
                <button
                  aria-pressed={days === n}
                  key={n}
                  onClick={() => setDays(n)}
                >
                  {n} 日粮
                </button>
              ))}
            </div>
            <small>
              送达 {fmt(load)} 石 · 途中耗 {fmt(q.waste)} 石
              {local ? " · 急运 " + fmt(q.cost) + " 两" : ""}
            </small>
            <button
              className="teal wide"
              disabled={!!q.error}
              onClick={() =>
                order({ type: "运粮", load, local }, "运粮队已出发")
              }
            >
              {q.error || "发运 · 拨粮 " + fmt(load + q.waste) + " 石"}
            </button>
          </>
        )}
        <small>
          自动只走京仓，预留全国 3 日口粮。军区急运每 5 石收 1 两，需亲自下令。
        </small>
      </section>
      {b.clash ? (
        <small>军团决战只需保障粮道，攻城军械留待后战。</small>
      ) : (
        <section>
          <strong>
            <Castle size={16} />
            围城与攻坚
          </strong>
          {!b.duration ? (
            <>
              <div className="train-choices">
                {siegeOrders.map((n) => (
                  <button
                    key={n}
                    disabled={n > 0 && n <= t.held}
                    aria-pressed={t.siege === n}
                    onClick={() =>
                      order(
                        { type: "围城", value: n },
                        n ? "已定围期" : "按原令进攻",
                      )
                    }
                  >
                    {n ? n + " 日" : "直攻"}
                  </button>
                ))}
              </div>
              {t.siege > 0 && (
                <>
                  <button
                    className="wide"
                    aria-pressed={!!t.lure}
                    onClick={() =>
                      order(
                        { type: "围点打援" },
                        t.lure ? "已撤伏兵" : "已部署伏兵",
                      )
                    }
                  >
                    {t.lure ? "取消围点打援" : "围点打援"}
                  </button>
                  <small>
                    围满三日后截击来援敌军，最多歼俘四成。分兵设伏，攻城前六刻战力减一成。
                  </small>
                </>
              )}
              <small>
                城门 {b.wall} · 敌士气 {b.will} · 按现有兵力，届时预计敌援{" "}
                {fmt(relief)} 人。接战时核算。
              </small>
              <small>
                已围 {t.held} 日
                {left ? " · 还需约 " + fmt(rate * left) + " 石" : ""}
                。每天削弱城门和敌军士气，敌援每天减少
                8%，兵力不足守军一半或营粮不足即转攻。
                {disrupted(s, b.target) ? "密探已断敌粮，围困效果增强。" : ""}
              </small>
            </>
          ) : (
            <small>
              已接战，围城 {t.held} 日，城门余 {b.wall}。
            </small>
          )}
          {t.gear ? (
            <b>
              {gearNames[t.gear]}已随军 ·{" "}
              {t.gear === 1 ? "破门伤害 +80%" : "攻门时所受伤害 −25%"}
            </b>
          ) : b.wall ? (
            <>
              <div className="train-choices">
                {[1, 2].map((i) => (
                  <button
                    key={i}
                    disabled={s.money < gearCost[i]}
                    onClick={() =>
                      order({ type: "军械", value: i }, gearNames[i] + "已配发")
                    }
                  >
                    {gearNames[i]} · {gearCost[i]} 两
                    <small>{i === 1 ? "破门 +80%" : "攻门减伤 25%"}</small>
                  </button>
                ))}
              </div>
              <small>随军工匠就地打造，二选一，仅供本战使用。</small>
            </>
          ) : (
            <small>城门已破，无需军械。</small>
          )}
        </section>
      )}
    </div>
  );
}
export function SupplyDesk({
  s,
  update,
  focus,
  back,
}: Props & { focus: number; back: () => void }) {
  const armies = s.fronts.filter((b) => b.train);
  const [target, change] = useState(focus);
  const b = armies.find((f) => f.target === target) ?? armies[0];
  return (
    <div className="train-panel">
      <div className="row">
        <b>国粮 {fmt(s.grain)} 石</b>
        <b>库银 {fmt(s.money)} 两</b>
      </div>
      {b ? (
        <>
          <select
            aria-label="后勤战线"
            value={b.target}
            onChange={(e) => change(+e.target.value)}
          >
            {armies.map((f) => (
              <option key={f.target} value={f.target}>
                {s.cities[f.target].name} · {f.banner?.name} · {numberDays(f)}{" "}
                日粮
              </option>
            ))}
          </select>
          <TrainPanel key={b.target} s={s} b={b} update={update} />
        </>
      ) : (
        <section>
          <strong>暂无出征粮队</strong>
          <small>
            从「组军」选城出击后，每路进攻军团单独配粮。接战前可下令围城。守城、集结与旧档中已出发的部队仍由国库直供。
          </small>
        </section>
      )}
      <button className="wide" onClick={back}>
        返回军团
      </button>
    </div>
  );
}
export function ConvoyMap({
  s,
  points,
  boxes,
  open,
}: {
  s: Game;
  points: { x: number; y: number }[];
  boxes: [number, number, number, number][];
  open: (city: number) => void;
}) {
  const occupied = [...boxes];
  return (
    <>
      {s.fronts.map((b) => {
        const v = b.train?.convoy;
        if (!v) return null;
        let n = v.days - v.left,
          point = points[v.path[0]];
        for (let j = 1; j < v.path.length; j++) {
          const a = v.path[j - 1],
            z = v.path[j],
            d = travel(a, z);
          if (n < d) {
            const p = points[a],
              q = points[z];
            point = {
              x: p.x + ((q.x - p.x) * n) / d,
              y: p.y + ((q.y - p.y) * n) / d,
            };
            break;
          }
          n -= d;
        }
        const offsets = [
          [0, 0],
          [0, -37],
          [0, 37],
          [-54, 0],
          [54, 0],
          [-53, -38],
          [53, 38],
          [-53, 38],
          [53, -38],
          [0, 58],
          [0, -58],
        ];
        const badge =
          offsets
            .map(([dx, dy]) => ({ x: point.x + dx, y: point.y + dy }))
            .find(
              (p) =>
                p.x > 18 &&
                p.y > 18 &&
                !occupied.some(
                  ([x, y, w, h]) =>
                    Math.abs(p.x - x) < w + 16 && Math.abs(p.y - y) < h + 16,
                ),
            ) ?? point;
        occupied.push([badge.x, badge.y, 14, 14]);
        return (
          <g key={b.target} className="train-path">
            <polyline
              points={v.path
                .map((i) => points[i].x + "," + points[i].y)
                .join(" ")}
              fill="none"
              stroke="#fff2c4"
              strokeWidth="5"
            />
            <polyline
              points={v.path
                .map((i) => points[i].x + "," + points[i].y)
                .join(" ")}
              fill="none"
              stroke="#995b0d"
              strokeWidth="3"
              strokeDasharray="3 5"
            />
            <line
              x1={point.x}
              y1={point.y}
              x2={badge.x}
              y2={badge.y}
              stroke="#824007"
              strokeWidth="1.5"
            />
            <g
              role="button"
              aria-label={s.cities[b.target].name + "运粮队"}
              tabIndex={0}
              style={{ pointerEvents: "all", cursor: "pointer" }}
              onClick={() => open(b.target)}
              onKeyDown={(ev) => {
                if (ev.key === "Enter" || ev.key === " ") {
                  ev.preventDefault();
                  open(b.target);
                }
              }}
            >
              <circle cx={badge.x} cy={badge.y} r="17" fill="transparent" />
              <circle
                cx={badge.x}
                cy={badge.y}
                r="12"
                fill="#8a4809"
                stroke="#fcebbc"
                strokeWidth="1.5"
              />
              <text
                x={badge.x}
                y={badge.y + 4}
                textAnchor="middle"
                fontSize="12"
                fill="#fff6d3"
              >
                粮
              </text>
            </g>
          </g>
        );
      })}
    </>
  );
}
