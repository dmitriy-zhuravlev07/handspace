import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "../i18n";
import { TABS, useApp } from "../state/appStore";
import { Glass } from "./Glass";

export function Tabs() {
  const t = useT();
  const tab = useApp((s) => s.tab);
  const setTab = useApp((s) => s.setTab);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ x: 0, w: 0 });
  const track = useRef<HTMLDivElement>(null);

  // When the tabs scroll sideways (phones), fade the edge(s) that hide more tabs.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const left = el.scrollLeft > 2;
      const right = el.scrollLeft < max - 2;
      el.dataset.fade =
        max <= 1
          ? "none"
          : left && right
            ? "both"
            : left
              ? "left"
              : right
                ? "right"
                : "none";
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    document.fonts?.ready.then(update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      const match = TABS.find((x) => x.key === e.key);
      if (match) setTab(match.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setTab]);

  // The liquid indicator slides to the active tab; re-measured when fonts or size change.
  useLayoutEffect(() => {
    const measure = () => {
      const b = buttons.current[tab];
      if (b) setIndicator({ x: b.offsetLeft, w: b.offsetWidth });
      // Phones scroll the tab bar sideways: keep the active tab in view.
      const bar = b?.parentElement;
      if (b && bar && bar.scrollWidth > bar.clientWidth) {
        bar.scrollTo({
          left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2,
          behavior: "smooth",
        });
      }
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, [tab]);

  return (
    <Glass
      as="nav"
      className="tabs rise"
      radius={40}
      bezel={18}
      refraction={40}
      frost={5}
      role="tablist"
      aria-label={t.tabs.aria}
    >
      <div ref={track} className="tabs-track" data-fade="none">
        <span
          className="tabs-indicator"
          aria-hidden="true"
          style={{ translate: `${indicator.x}px 0`, width: indicator.w }}
        />
        {TABS.map((tb, i) => (
          <button
            key={tb.id}
            ref={(el) => {
              buttons.current[tb.id] = el;
            }}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tb.id === tab}
            onClick={() => setTab(tb.id)}
          >
            <span className="tab-index">{String(i + 1).padStart(2, "0")}</span>
            <span className="tab-label">{t.tabs[tb.id]}</span>
          </button>
        ))}
      </div>
    </Glass>
  );
}
