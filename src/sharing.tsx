import { dual } from "./era.ts";
import { useMemo, useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import { type Game, factions, fmt, totalArmy } from "./game.ts";
import { geo, west, span, north, depth } from "./atlas-data.ts";
import { fills } from "./realms.ts";
import { difficulties } from "./opposition.ts";
declare const GAME_URL: string, LINK_QR: string[];
function qr(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number) {
  const size = cell * (LINK_QR.length + 8);
  ctx.fillStyle = "#fff";
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = "#102525";
  LINK_QR.forEach((row, i) =>
    Array.from(row).forEach((v, j) => {
      if (v === "1")
        ctx.fillRect(x + (j + 4) * cell, y + (i + 4) * cell, cell, cell);
    }),
  );
}
function picture(s: Game, record: boolean) {
  const canvas = document.createElement("canvas");
  const side = (LINK_QR.length + 8) * 14;
  canvas.width = record ? 960 : side;
  canvas.height = record ? 1350 : side;
  const ctx = canvas.getContext("2d")!;
  if (!record) {
    qr(ctx, 0, 0, 14);
    return canvas.toDataURL();
  }
  const green = "#143f3b",
    gold = "#f2d7a0",
    paper = "#fcf2d6",
    red = "#983923";
  const towns = s.cities.filter((c) => c.owner === s.side);
  const losses = s.conflicts.reduce((n, w) => n + w.defeats, 0);
  const paint = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    col: string,
    align: CanvasTextAlign = "left",
    width = 850,
  ) {
    ctx.fillStyle = col;
    ctx.textAlign = align;
    ctx.font = "bold " + size + 'px "Songti SC","STSong","PingFang SC",serif';
    ctx.fillText(text, x, y, width);
  }
  paint(0, 0, 960, 1350, paper);
  paint(0, 0, 960, 208, green);
  paint(0, 1084, 960, 266, green);
  ctx.strokeStyle = "#c29958";
  ctx.lineWidth = 3;
  ctx.strokeRect(19, 19, 922, 1312);
  label("问 鼎", 54, 111, 76, gold);
  label("五代十国  ·  陈桥风云", 60, 167, 30, paper);
  label(s.ending || s.path || "陈桥未变", 898, 97, 51, paper, "right", 510);
  label(
    dual(s) + "  ·  " + difficulties[s.difficulty].name,
    898,
    159,
    30,
    gold,
    "right",
    475,
  );
  const scale = 635 / depth,
    scaleX = (0.61 * 960) / span;
  ctx.save();
  ctx.translate(34 + west * scaleX, 241 + north * scale);
  ctx.scale(scaleX, scale);
  const land = new Path2D(geo.land);
  ctx.fillStyle = "#ddceae";
  ctx.fill(land);
  geo.districts.forEach((d, i) => {
    const p = new Path2D(d);
    ctx.fillStyle = ctx.strokeStyle =
      s.cities[i].owner === s.side ? "#17645a" : fills[s.cities[i].owner];
    ctx.lineWidth = 1.4;
    ctx.fill(p);
    ctx.stroke(p);
  });
  ctx.strokeStyle = "#f9efd9";
  ctx.lineWidth = 2.2;
  for (const { a, b, d } of geo.borders)
    if (s.cities[a].owner !== s.cities[b].owner) ctx.stroke(new Path2D(d));
  ctx.clip(land);
  ctx.strokeStyle = "#80b6c4";
  ctx.lineWidth = 3;
  ctx.stroke(new Path2D(geo.r0));
  ctx.restore();
  const hq = s.cities[s.hq];
  if (hq?.owner === s.side) {
    const [x, y] = geo.cities[s.hq],
      px = 34 + (x + west) * scaleX,
      py = 241 + (y + north) * scale;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fillStyle = red;
    ctx.fill();
    ctx.strokeStyle = paper;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  label(factions[s.side], 656, 343, 60, red);
  label(s.officers[0].name, 657, 398, 34, green);
  paint(657, 431, 226, 2, "#bd9f66");
  label("领有州城", 657, 506, 30, green);
  label(towns.length + " / " + s.cities.length, 655, 576, 49, red, "left", 244);
  label("统兵", 657, 666, 30, green);
  label(fmt(totalArmy(s)), 655, 729, 47, red, "left", 245);
  paint(657, 787, 26, 26, "#17645a");
  label("我方疆域", 698, 811, 28, green);
  paint(55, 891, 850, 2, "#bd9f66");
  const stats = [
    ["征程", fmt(s.day - s.startDay) + " 日"],
    ["战胜", fmt(s.wins) + " 场"],
    ["战败", fmt(losses) + " 场"],
    ["声望", String(s.glory)],
  ];
  stats.forEach(([name, n], i) => {
    label(name, 153 + i * 218, 951, 29, green, "center");
    label(n, 153 + i * 218, 1020, 42, red, "center", 198);
  });
  label("山 河 战 绩", 62, 1169, 44, gold);
  label(
    s.ending === "四海安宁"
      ? "四海安宁 · " + dual(s)
      : s.ending === "天下一统"
        ? "一统天下 · " + dual(s)
        : "扫码开局，书写你的五代十国",
    62,
    1230,
    32,
    paper,
    "left",
    600,
  );
  label(
    "战败按现有战簿统计  ·  二维码仅含游戏链接",
    62,
    1290,
    24,
    gold,
    "left",
    601,
  );
  qr(ctx, 694, 1099, 6);
  return canvas.toDataURL("image/png");
}
export function SharePanel({
  s,
  record = false,
}: {
  s: Game;
  record?: boolean;
}) {
  const uri = useMemo(() => picture(s, record), [s, record]);
  const [note, tell] = useState("");
  const name = record ? "问鼎战绩-" + dual(s) + ".png" : "问鼎游戏二维码.png";
  async function copy() {
    try {
      await navigator.clipboard.writeText(GAME_URL);
      tell("游戏链接已复制");
    } catch {
      tell("请长按下方链接复制");
    }
  }
  async function share() {
    try {
      if (!record) {
        await navigator.share({
          title: "问鼎 · 五代十国",
          text: "陈桥驿黄袍加身，从开封启程，书写你的大宋。",
          url: GAME_URL,
        });
        return;
      }
      const bytes = Uint8Array.from(atob(uri.split(",")[1]), (v) =>
        v.charCodeAt(0),
      );
      const file = new File([bytes], name, { type: "image/png" });
      if (!navigator.canShare?.({ files: [file] })) {
        tell("当前浏览器不支持直接分享图片，请先保存战绩图。");
        return;
      }
      await navigator.share({ files: [file], title: "问鼎 · 山河战绩" });
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        tell(
          record
            ? "请先保存图片，再发送给朋友。"
            : "请复制游戏链接发送给朋友。",
        );
    }
  }
  return (
    <section className="sharing">
      {!record && (
        <>
          <h3>问鼎 · 五代十国</h3>
          <p>扫码开局，或把链接发给朋友。</p>
        </>
      )}
      <img
        className={record ? "score-sheet" : "game-code"}
        src={uri}
        alt={record ? "山河战绩与本局疆域图" : "游戏入口二维码"}
      />
      <div className="tabs">
        {typeof navigator.share === "function" && (
          <button className="teal" onClick={share}>
            <Share2 size={16} />
            {record ? "分享图片" : "分享链接"}
          </button>
        )}
        {!record && (
          <button className="teal" onClick={copy}>
            <Copy size={16} />
            复制链接
          </button>
        )}
        <a className="wide" download={name} href={uri}>
          <Download size={16} />
          {record ? "保存战绩图" : "保存二维码"}
        </a>
      </div>
      {note && <b role="status">{note}</b>}
      {!record && (
        <input
          readOnly
          aria-label="游戏网址"
          value={GAME_URL}
          onFocus={(e) => e.target.select()}
        />
      )}
      <small>
        {record
          ? "战绩图在本机生成，可长按保存。只分享图上可见的内容，战败数不含旧战簿未记载的战斗。"
          : "链接和二维码只打开游戏，不含存档。请用系统浏览器打开，可添加到主屏幕。每人进度保存在自己的设备上。"}
      </small>
    </section>
  );
}
