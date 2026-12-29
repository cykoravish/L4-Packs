"use client";

import { useEffect, useRef } from "react";
import { useMotion } from "./perf-mode";

/**
 * Site ka background + pointer ke effects (client, 27 Dec §02): saaf dark background, particles jo cursor se door hat-te
 * hain, cursor ke saath chalta crop frame (buttons pe chipak jaata hai), aur headings pe lime roshni (`.live-head`).
 * Ek hi rAF loop. Touch pe particles khade rehte hain (battery), Performance Mode / reduced motion pe kuch nahi.
 */
export function Effects() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const motion = useMotion();

  useEffect(() => {
    if (motion && canvas.current && frame.current) return start(canvas.current, frame.current);
  }, [motion]);

  return (
    <>
      <div aria-hidden className="cfbg">
        <canvas ref={canvas} className="size-full" />
      </div>
      <div ref={frame} aria-hidden className="cf-cursor" />
    </>
  );
}

type Dot = { x: number; y: number; vx: number; vy: number; ox: number; oy: number; r: number; lime: boolean };

const HOT = "a,button,summary,label,select,[role=button],[role=switch],[role=tab]";
const TYPING = "input:not([type=checkbox],[type=radio],[type=range]),textarea,iframe,dialog,[contenteditable]";
const REACH = 150;

function start(canvas: HTMLCanvasElement, frame: HTMLElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const heads = document.getElementsByClassName("live-head") as HTMLCollectionOf<HTMLElement>;
  let w = 0;
  let h = 0;
  let dots: Dot[] = [];
  let raf = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    // Phone pe address bar aane-jaane se height badalti hai: sirf chaudai badle tabhi naye dots
    const keep = dots.length > 0 && w === window.innerWidth;
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!keep) {
      const count = Math.round(Math.min(90, Math.max(26, (w * h) / 19000)) * (fine ? 1 : 0.6));
      dots = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        ox: 0,
        oy: 0,
        r: 0.7 + Math.random() * 1.1,
        lime: i % 4 === 0,
      }));
    }
    if (!fine) draw(false);
  };

  // Pointer aur uska frame
  const p = { x: -999, y: -999, on: false, moved: false, down: false };
  const box = { x: 0, y: 0, w: 0, h: 0 };
  let hot: Element | null = null;
  let hide = true;

  const draw = (move: boolean) => {
    ctx.clearRect(0, 0, w, h);
    for (const d of dots) {
      if (move) {
        d.x = (d.x + d.vx + w) % w;
        d.y = (d.y + d.vy + h) % h;
      }
      const dx = d.x - p.x;
      const dy = d.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const near = p.on && dist < REACH ? 1 - dist / REACH : 0;
      // Cursor se halka dhakka, phir wapas apni jagah
      d.ox += ((dx / dist) * near * 34 - d.ox) * 0.09;
      d.oy += ((dy / dist) * near * 34 - d.oy) * 0.09;
      const x = d.x + d.ox;
      const y = d.y + d.oy;
      if (near > 0.05) {
        ctx.strokeStyle = `rgb(195 239 46 / ${(near * 0.22).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.fillStyle = d.lime || near > 0.05 ? `rgb(195 239 46 / ${(0.3 + near * 0.6).toFixed(3)})` : "rgb(255 255 255 / 0.2)";
      ctx.beginPath();
      ctx.arc(x, y, d.r + near * 0.9, 0, 6.3);
      ctx.fill();
    }
  };

  const follow = () => {
    if (hot && !hot.isConnected) hot = null;
    const r = hot?.getBoundingClientRect();
    // Chhota button / link: frame uske charon taraf. Bada card: cursor ke paas, thoda bada
    const snap = r && r.width > 0 && r.width <= 340 && r.height <= 76;
    const size = p.down ? 20 : hot ? 46 : 28;
    const to = snap ? { x: r.left - 5, y: r.top - 5, w: r.width + 10, h: r.height + 10 } : { x: p.x - size / 2, y: p.y - size / 2, w: size, h: size };
    const k = snap ? 0.24 : 0.3;
    box.x += (to.x - box.x) * k;
    box.y += (to.y - box.y) * k;
    box.w += (to.w - box.w) * k;
    box.h += (to.h - box.h) * k;
    frame.style.transform = `translate3d(${box.x.toFixed(1)}px,${box.y.toFixed(1)}px,0)`;
    frame.style.width = `${box.w.toFixed(1)}px`;
    frame.style.height = `${box.h.toFixed(1)}px`;
    frame.style.opacity = !p.on || hide ? "0" : snap ? "1" : "0.65";
  };

  const light = () => {
    // Pehle saari jagah padho, phir likho (beech mein layout dobara na bane)
    const rects = Array.from(heads, (el) => el.getBoundingClientRect());
    rects.forEach((r, i) => {
      const near = p.on && p.y > r.top - 130 && p.y < r.bottom + 130 && p.x > r.left - 130 && p.x < r.right + 130;
      const s = heads[i].style;
      if (near) {
        s.setProperty("--lx", `${(p.x - r.left).toFixed(0)}px`);
        s.setProperty("--ly", `${(p.y - r.top).toFixed(0)}px`);
      } else if (s.getPropertyValue("--lx")) {
        s.removeProperty("--lx");
        s.removeProperty("--ly");
      }
    });
  };

  // Kamzor computer: lagataar dheere frames aayein toh particles rok do, baaki sab chalta rahe
  let last = 0;
  let slow = 0;
  let still = false;
  const loop = (t: number) => {
    const gap = t - last;
    last = t;
    if (!still && gap < 500) {
      slow = gap > 34 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45) {
        still = true;
        draw(false);
      }
    }
    if (!still) draw(true);
    follow();
    if (p.moved) {
      light();
      p.moved = false;
    }
    raf = requestAnimationFrame(loop);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (!p.on) Object.assign(box, { x: e.clientX, y: e.clientY, w: 0, h: 0 });
    p.x = e.clientX;
    p.y = e.clientY;
    p.on = p.moved = true;
    const el = e.target instanceof Element ? e.target : null;
    hide = !el || el.closest(TYPING) !== null;
    hot = hide ? null : el!.closest(HOT);
  };
  const onScroll = () => {
    p.moved = true;
  };
  const onLeave = () => {
    p.on = false;
    p.moved = true;
  };
  const onDown = () => {
    p.down = true;
  };
  const onUp = () => {
    p.down = false;
  };

  resize();
  window.addEventListener("resize", resize);
  if (fine) {
    raf = requestAnimationFrame(loop);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("scroll", onScroll, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
  }
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("scroll", onScroll);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    document.removeEventListener("pointerdown", onDown);
    document.removeEventListener("pointerup", onUp);
    ctx.clearRect(0, 0, w, h);
    frame.style.opacity = "0";
    for (const el of Array.from(heads)) {
      el.style.removeProperty("--lx");
      el.style.removeProperty("--ly");
    }
  };
}
