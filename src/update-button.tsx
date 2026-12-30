import { useLayoutEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { Game } from "./game.ts";
import { backupForUpdate, verifyUpdate } from "./store.ts";
import { upgrade } from "./updates.ts";

declare const GAME_VERSION: string;
export function UpdateButton({ game, cache }: { game?: Game; cache?: string }) {
  const [text, show] = useState("");
  const [checking, setChecking] = useState(false);
  const active = useRef<AbortController | null>(null);
  const panel = useRef<HTMLElement>(null);
  const offline = location.protocol === "file:";
  useLayoutEffect(() => {
    setChecking(false);
    show("");
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [game]);
  async function check() {
    if (active.current || offline) return;
    const request = new AbortController();
    active.current = request;
    setChecking(true);
    try {
      const id = document.querySelector<HTMLMetaElement>(
        'meta[name="wending-build"]',
      )!.content;
      await upgrade(
        { version: GAME_VERSION, id },
        (message) => {
          if (active.current === request) show(message);
        },
        async () => {
          if (game) await backupForUpdate(game);
        },
        request,
        async () => {
          if (game) await verifyUpdate(game);
          if (panel.current?.closest("[hidden]"))
            throw new Error("已离开菜单，更新就绪后请重新打开。");
        },
      );
    } finally {
      if (active.current === request) {
        active.current = null;
        setChecking(false);
      }
    }
  }
  return (
    <section ref={panel} className="game-update">
      <div>
        <b>陈桥风云　V{GAME_VERSION}</b>
        <small>{cache}</small>
      </div>
      {!offline && (
        <button
          className="teal"
          disabled={checking}
          onClick={check}
          aria-busy={checking}
        >
          <RefreshCw size={17} />
          检查更新
        </button>
      )}
      <small role="status" aria-live="polite">
        {offline
          ? "单文件版请导出存档后，在新版中导入。"
          : text ||
            (game
              ? "有新版时自动备份当前进度，更新后继续游戏。"
              : "仅更新游戏程序，原档保持不变。")}
      </small>
    </section>
  );
}
