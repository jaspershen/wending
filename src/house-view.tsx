import { Palace } from "./council-view.tsx";
import { dual } from "./era.ts";
import { useState } from "react";
import { Crown, BookOpen, Landmark, Swords, ScrollText } from "lucide-react";
import { fmt, type Game } from "./game.ts";
import {
  abdicate,
  age,
  chosen,
  completed,
  designate,
  forecastHeir,
  handoverError,
  lessons,
  rank,
  statecraft,
  studies,
  teach,
  traits,
  treat,
  tuition,
  year,
} from "./dynasty.ts";

type Props = {
  s: Game;
  records: boolean;
  update: (f: (g: Game) => void | string, msg?: string) => void;
};
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const labels = ["治政", "统率", "德望"];
const icons = [Landmark, Swords, BookOpen];
export function HouseLink({
  s,
  records = false,
  open,
}: {
  s: Game;
  records?: boolean;
  open: () => void;
}) {
  const h = s.house;
  return (
    <button className="choice court-link" onClick={open}>
      {records ? <ScrollText /> : <Crown />}
      {records ? "宗室纪事" : "皇室与继承"}
      {h.unread ? " · 未读 " + h.unread : ""}
      <small>
        {records
          ? h.news[0]
          : s.officers[0].name +
            " " +
            age(s) +
            " 岁 · 体力 " +
            h.health +
            " · " +
            (h.heir ? rank(s) + " " + h.heir : "未立" + rank(s))}
      </small>
    </button>
  );
}
export function House({ s, records, update }: Props) {
  const h = s.house,
    r = s.officers[0],
    heir = chosen(s),
    next = heir ?? h.children[0];
  const [tab, view] = useState(records ? 2 : 0),
    [index, select] = useState(Math.max(0, h.children.indexOf(heir!))),
    [confirm, ask] = useState("");
  const p = h.children[index] ?? h.children[0],
    scores = p ? traits(s, p) : [],
    q = next ? forecastHeir(s, next) : null;
  const why = handoverError(s),
    nextCare = h.care < 0 ? 0 : h.care + year;
  const position = s.side === 7 ? "皇帝" : s.side === 8 ? "节度使" : "家主";
  function show(i: number) {
    ask("");
    view(i);
    if (i === 2 && h.unread)
      update((g) => {
        g.house.unread = 0;
      });
  }
  return (
    <section className="court-view dynasty">
      <div className="court-seal house-head">
        <div className="row">
          <strong>
            {r.name} · {age(s)} 岁
          </strong>
          <b>第 {h.gen} 代</b>
        </div>
        <small className="house-data">
          <span>{age(s) < 16 ? "群臣辅政" : position}</span>
          <span>统率 {r.skill}</span>
          <span>声望 {s.glory}</span>
          <span>体力 {h.health}</span>
        </small>
        <div className="house-meter">
          <i
            style={{
              width: h.health + "%",
              background: h.health <= 30 ? "#ea8758" : "#f4cd81",
            }}
          />
        </div>
        <small className="house-data">
          <span>{fmt(s.money)} 两</span>
          <span>政令 {s.points}</span>
          <span>{h.heir ? rank(s) + " " + h.heir : "未立" + rank(s)}</span>
        </small>
      </div>
      <Palace s={s} update={update} />
      <div className="tabs court-tabs">
        {["教养", "传位", "纪事" + (h.unread ? " " + h.unread : "")].map(
          (t, i) => (
            <button
              key={i}
              className={i === tab ? "teal" : ""}
              aria-pressed={i === tab}
              onClick={() => show(i)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {tab === 0 && (
        <>
          {p ? (
            <section className="edict-box">
              <div className="house-tree">
                <span>赵氏宗支</span>
                <div className="house-sons">
                  {h.children.map((v, i) => (
                    <button
                      key={v.name}
                      aria-pressed={v === p}
                      onClick={() => {
                        select(i);
                        ask("");
                      }}
                    >
                      <b>{v.name}</b>
                      <small>
                        {v === heir ? rank(s) : i ? "次子" : "长子"} ·{" "}
                        {age(s, v.birth)} 岁
                      </small>
                    </button>
                  ))}
                </div>
              </div>
              <div className="house-scores">
                {labels.map((x, i) => (
                  <div key={x}>
                    <b>{scores[i]}</b>
                    {x}
                  </div>
                ))}
              </div>
              <div className="row">
                <b>
                  {p.name} · 课业 {completed(p)}/{lessons}
                </b>
                <span>
                  {p.due
                    ? "修习中"
                    : completed(p) === lessons
                      ? "已结业"
                      : "待授课"}
                </span>
              </div>
              {p.due ? (
                <div className="house-study">
                  <b>
                    {studies[p.course]} · 尚需 {p.due - s.day} 日
                  </b>
                  <div className="house-meter">
                    <i
                      style={{ width: ((30 - p.due + s.day) / 30) * 100 + "%" }}
                    />
                  </div>
                  <small>
                    {dual(s, p.due)} 结课，{labels[p.course]}升至{" "}
                    {Math.min(100, scores[p.course] + 6)}
                  </small>
                </div>
              ) : (
                completed(p) < lessons && (
                  <>
                    <div className="house-courses">
                      {studies.map((t, k) => {
                        const Icon = icons[k];
                        return (
                          <button
                            disabled={
                              !s.points || s.money < tuition || scores[k] >= 100
                            }
                            key={t}
                            onClick={() =>
                              update(
                                (g) => teach(g, p.name, k),
                                p.name + "开始修习" + t,
                              )
                            }
                          >
                            <Icon size={17} />
                            {t}
                          </button>
                        );
                      })}
                    </div>
                    <small>
                      点课程即授课，每课 {tuition} 两、1 政令，30 日后对应能力
                      +6，最高 100。每人限六课。
                    </small>
                  </>
                )
              )}
              {p === heir ? (
                <button onClick={() => show(1)}>查看传位安排</button>
              ) : confirm === "change" ? (
                <>
                  <small>
                    将{rank(s)}由{h.heir}改为{p.name}，声望 −5，消耗 1 政令。
                  </small>
                  <div className="tabs">
                    <button onClick={() => ask("")}>保留原议</button>
                    <button
                      className="teal"
                      onClick={() => {
                        update((g) => designate(g, p.name), "已改立" + p.name);
                        ask("");
                      }}
                    >
                      确认改立
                    </button>
                  </div>
                </>
              ) : (
                <button
                  className="teal wide"
                  disabled={!s.points}
                  onClick={() =>
                    heir
                      ? ask("change")
                      : update(
                          (g) => designate(g, p.name),
                          "已立" + p.name + "为" + rank(s),
                        )
                  }
                >
                  {heir ? "改立" : "立"}
                  {p.name}为{rank(s)} · 1 政令
                </button>
              )}
            </section>
          ) : (
            <section className="edict-box">
              <h3>尚无子嗣</h3>
              <small>
                按本局设定，第二代起，家主满 20 岁、24
                岁时分别迎来长子和次子。目前 {age(s)} 岁。
              </small>
            </section>
          )}
          <section className="edict-box">
            <h3>宗室助政 · +{statecraft(s)}%</h3>
            <small>
              继位者以治政协助州政。已立的子嗣年满八岁且修完一课，也可助政。开启文官治理后生效，月报可查。
            </small>
            <small>
              兵法决定继位后的统率。德望影响交接时的声望和将领忠诚。
              {!s.path && "陈桥抉择前可先立家嗣，建宋后转为太子。"}
            </small>
          </section>
        </>
      )}
      {tab === 1 && (
        <>
          <section className="edict-box">
            <h3>继承安排</h3>
            {q && next ? (
              <>
                <div className="house-transfer">
                  <b>{r.name}</b>
                  <span>传于</span>
                  <b>{next.name}</b>
                </div>
                <small>
                  {!heir
                    ? "尚未立储，寿终时由长子接任，额外损失 10 声望、5 忠诚。"
                    : rank(s) + "已定。"}
                  {q.minor
                    ? "未满十六，群臣辅政，统率暂减 15，交接时声望 −6、忠诚 −3。"
                    : ""}
                </small>
                <div className="row">
                  <span>继位后声望</span>
                  <b>
                    {s.glory} → {q.glory}
                  </b>
                </div>
                <div className="row">
                  <span>在职将领忠诚</span>
                  <b>{signed(q.support)}</b>
                </div>
                <div className="row">
                  <span>新主治政 / 统率</span>
                  <b>
                    {q.politics} / {q.skill}
                  </b>
                </div>
                {confirm === "pass" ? (
                  <>
                    <small>
                      传位后由{next.name}
                      接掌，保留疆域、军团、朝臣和军令。其余子嗣退出本代储位之争。此决定无法撤销。
                    </small>
                    <div className="tabs">
                      <button onClick={() => ask("")}>暂缓传位</button>
                      <button
                        className="teal"
                        onClick={() => {
                          update((g) => {
                            const err = abdicate(g, next.name);
                            if (!err) g.house.unread = 0;
                            return err;
                          }, next.name + "继位");
                          ask("");
                          select(0);
                          view(2);
                        }}
                      >
                        确认传位
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    className="wide teal"
                    disabled={!!why}
                    onClick={() => ask("pass")}
                  >
                    {why || "传位给" + next.name + " · 1 政令"}
                  </button>
                )}
                <small>
                  主动传位需{!s.path && "完成陈桥抉择，"}
                  选定年满八岁且修完一课的子嗣，待所有课程结束并卸下亲征军令。
                </small>
              </>
            ) : (
              <small>家主满二十岁后可立嗣。</small>
            )}
          </section>
          <section className="edict-box">
            <h3>调养与寿命</h3>
            <small>
              一年 360 日。年满 45、55、65 岁起，每季分别损耗 1、2、3
              点体力，领军在外再耗 1 点。体力降至零时自动继承，战事和国政继续。
            </small>
            <button
              className="wide"
              disabled={
                !s.points ||
                s.money < 1000 ||
                h.health === 100 ||
                nextCare > s.day
              }
              onClick={() => update(treat, "已延医调养")}
            >
              {h.health === 100
                ? "身体康健"
                : nextCare > s.day
                  ? dual(s, nextCare) + "可再调养"
                  : "延医调养 · 1,000 两"}
            </button>
            <small>
              每年可调养一次，消耗 1 政令，体力
              +4。年龄、子嗣与寿命均按剧本推演。
            </small>
          </section>
        </>
      )}
      {tab === 2 && (
        <>
          <section className="edict-box">
            <h3>赵氏世系</h3>
            <div className="house-entry">
              <b>
                第 {h.gen} 代 · {r.name}
              </b>
              <small>
                {dual(s, h.since)}至今 · 战功 {r.merit}
              </small>
            </div>
            {h.history
              .slice()
              .reverse()
              .map((v, i) => (
                <div className="house-entry" key={v.end}>
                  <b>
                    第 {h.gen - i - 1} 代 · {v.name}
                  </b>
                  <small>
                    {dual(s, v.start)}至{dual(s, v.end)}
                  </small>
                  <small>
                    {v.age} 岁{v.reason} · 战功 {v.merit} · {v.heir}继位
                  </small>
                </div>
              ))}
          </section>
          <section className="edict-box">
            <h3>宗室纪事</h3>
            {h.news.length ? (
              h.news.map((text, i) => <small key={i}>{text}</small>)
            ) : (
              <small>子嗣结课、诞生、体力预警和继位消息将记录在这里。</small>
            )}
          </section>
        </>
      )}
    </section>
  );
}
