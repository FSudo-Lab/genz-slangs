"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";

interface Def {
  text: string;
  x: number;
  y: number;
  size: number;
  depth: number;
  rot: number;
  dur: number;
  delay: number;
  enter: number;
}

// Deterministic jittered grid so server and client render the same layout.
function build(words: string[]): Def[] {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const cols = 6;
  const rows = Math.max(1, Math.ceil(words.length / cols));
  return words.map((text, i) => {
    const depth = 0.35 + rnd() * 0.65;
    return {
      text,
      x: (((i % cols) + 0.5 + (rnd() - 0.5) * 0.7) / cols) * 100,
      y: ((Math.floor(i / cols) + 0.5 + (rnd() - 0.5) * 0.7) / rows) * 100,
      size: 34 + depth * 60,
      depth,
      rot: (rnd() - 0.5) * 14,
      dur: 5 + rnd() * 5,
      delay: -rnd() * 6,
      enter: 0.2 + rnd() * 0.9,
    };
  });
}

/**
 * Cursor-reactive slang background. Fill the nearest positioned parent.
 * One rAF loop, transforms only, paused while off-screen, disabled for reduced motion.
 */
export default function WordField({ words }: { words: string[] }) {
  const key = words.join("|");
  const defs = useMemo(() => build(words), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const host = useRef<HTMLDivElement | null>(null);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const el = host.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const state = defs.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0, near: false }));
    const ptr = { x: 0, y: 0, inside: false };
    let W = parent.clientWidth;
    let H = parent.clientHeight;
    let visible = true;

    const ro = new ResizeObserver(() => {
      W = parent.clientWidth;
      H = parent.clientHeight;
    });
    ro.observe(parent);
    const io = new IntersectionObserver((e) => (visible = !!e[0]?.isIntersecting));
    io.observe(parent);

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = parent.getBoundingClientRect();
      ptr.x = e.clientX - r.left;
      ptr.y = e.clientY - r.top;
      ptr.inside = true;
    };
    const leave = () => (ptr.inside = false);
    parent.addEventListener("pointermove", move);
    parent.addEventListener("pointerleave", leave);

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const px = ptr.inside ? ptr.x : W / 2;
      const py = ptr.inside ? ptr.y : H / 2;
      for (let i = 0; i < defs.length; i++) {
        const node = refs.current[i];
        if (!node) continue;
        const d = defs[i];
        const s = state[i];
        const bx = (d.x / 100) * W;
        const by = (d.y / 100) * H;
        let fx = (-((px / W - 0.5) * 46 * d.depth) - s.ox) * 0.06;
        let fy = (-((py / H - 0.5) * 34 * d.depth) - s.oy) * 0.06;
        let near = false;
        if (ptr.inside) {
          const dx = bx + s.ox - px;
          const dy = by + s.oy - py;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 200) {
            const f = (1 - dist / 200) ** 2 * 3.4;
            fx += (dx / dist) * f;
            fy += (dy / dist) * f;
          }
          near = dist < 140;
        }
        s.vx = (s.vx + fx) * 0.84;
        s.vy = (s.vy + fy) * 0.84;
        s.ox += s.vx;
        s.oy += s.vy;
        node.style.transform = `translate3d(${s.ox.toFixed(1)}px, ${s.oy.toFixed(1)}px, 0)`;
        if (near !== s.near) {
          s.near = near;
          node.dataset.near = near ? "1" : "0";
        }
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      parent.removeEventListener("pointermove", move);
      parent.removeEventListener("pointerleave", leave);
    };
  }, [defs]);

  return (
    <div className="wf" ref={host} aria-hidden="true">
      {defs.map((d, i) => (
        <span
          key={d.text}
          className={`wf-w ${i % 3 === 0 ? "hide-sm" : ""}`}
          ref={(node) => {
            refs.current[i] = node;
          }}
          style={{ left: `${d.x}%`, top: `${d.y}%` }}
        >
          <span
            className="wf-in"
            style={
              {
                ["--s" as string]: `${d.size}px`,
                ["--r" as string]: `${d.rot}deg`,
                ["--dur" as string]: `${d.dur}s`,
                ["--delay" as string]: `${d.delay}s`,
                ["--enter" as string]: `${d.enter}s`,
              } as CSSProperties
            }
          >
            {d.text}
          </span>
        </span>
      ))}
    </div>
  );
}
