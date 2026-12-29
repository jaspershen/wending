import {
  createContext,
  memo,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronLeft, X } from "lucide-react";

type Entry = { id: number; scene: string; restore: () => void };
export function useMenus(initial: string) {
  const [nav, set] = useState({ view: initial, id: 0, parents: [] as Entry[] });
  const serial = useRef(0);
  function close() {
    set({ view: "", id: ++serial.current, parents: [] });
  }
  function back() {
    const last = nav.parents.at(-1);
    if (!last) return close();
    last.restore();
    set({ view: last.scene, id: last.id, parents: nav.parents.slice(0, -1) });
  }
  function enter(
    scene: string,
    restore: () => void,
    reset = false,
    changed = false,
  ) {
    if (!scene) return close();
    if (!reset && !changed && scene === nav.view) return;
    const entry = { id: nav.id, scene: nav.view, restore };
    // Limit retained forms even if cross-links lead through a cycle of realms.
    const parents =
      reset || !nav.view
        ? []
        : nav.view === "新设军区" && scene === "军区详情"
          ? nav.parents
          : [...nav.parents, entry].slice(-12);
    set({ view: scene, id: ++serial.current, parents });
  }
  return { ...nav, enter, close, back };
}

type Local = { title: string; back: () => void };
const Subpage = createContext<(value: Local | null) => void>(() => {});
// Internal editors share the same back affordance as full menu pages.
export function useSubpage(title: string, back: () => void) {
  const register = useContext(Subpage),
    latest = useRef(back);
  useLayoutEffect(() => {
    latest.current = back;
  });
  useLayoutEffect(() => {
    if (!title) return;
    register({ title, back: () => latest.current() });
    return () => register(null);
  }, [register, title]);
}
type Props = {
  title: string;
  locked: boolean;
  combat: boolean;
  back?: () => void;
  close: () => void;
  styleName: string;
  children: ReactNode;
};
const Page = memo(
  function Page({
    title,
    locked,
    combat,
    back,
    close,
    styleName,
    children,
  }: Props & { active: boolean }) {
    const [local, register] = useState<Local | null>(null);
    const previous = local?.back ?? back;
    const box = useRef<HTMLElement>(null);
    const scroll = useRef(new Map<string, number>());
    const here = local?.title ?? "";
    const before = useRef(here);
    useLayoutEffect(() => {
      const el = box.current;
      if (!el) return;
      const layer = el.parentElement!;
      if (locked) return;
      function key(e: KeyboardEvent) {
        if (
          !layer.hidden &&
          e.key === "Escape" &&
          !e.defaultPrevented &&
          !e.repeat
        ) {
          e.preventDefault();
          if (previous) previous();
          else close();
        }
      }
      window.addEventListener("keydown", key);
      return () => window.removeEventListener("keydown", key);
    }, [locked, previous, close]);
    useLayoutEffect(() => {
      if (before.current === here) return;
      before.current = here;
      const content = box.current?.querySelector<HTMLElement>(".content");
      if (content) content.scrollTop = scroll.current.get(here) ?? 0;
    }, [here]);
    return (
      <article
        ref={box}
        className={styleName}
        onScrollCapture={(e) => {
          const node = e.target as HTMLElement;
          if (
            node.classList.contains("content") &&
            !box.current?.parentElement?.hidden
          )
            scroll.current.set(here, node.scrollTop);
        }}
      >
        {!combat && (
          <div className="heading">
            {!locked && previous ? (
              <button
                type="button"
                className="menu-back"
                aria-label="返回"
                onClick={previous}
              >
                <ChevronLeft size={18} />
                返回
              </button>
            ) : (
              <div className="diamond" />
            )}
            <h2>{here || title}</h2>
            {!locked && (
              <button
                className="menu-close"
                type="button"
                aria-label="关闭"
                onClick={close}
              >
                <X />
              </button>
            )}
          </div>
        )}
        <Subpage.Provider value={register}>{children}</Subpage.Provider>
      </article>
    );
  },
  (_, next) => !next.active,
);

// Hidden parents stay mounted to retain drafts, scroll and selected tabs. They
// receive the latest game on return, never a restored copy of the simulation.
export function MenuStack({
  nav,
  ...props
}: Props & { nav: ReturnType<typeof useMenus> }) {
  const current = props.locked ? "event-" + props.title : nav.id;
  return (
    <>
      {[...(!props.locked ? nav.parents.map((p) => p.id) : []), current].map(
        (key) => (
          <div
            key={key}
            className="menu-layer"
            hidden={key !== current}
            inert={key !== current}
          >
            <Page
              {...props}
              active={key === current}
              back={nav.parents.length ? nav.back : undefined}
            />
          </div>
        ),
      )}
    </>
  );
}
