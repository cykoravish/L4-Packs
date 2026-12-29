"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useMotion } from "./perf-mode";

/**
 * Chhota silent preview: apne aap chalta aur dohrata hai. Performance Mode / reduced motion mein play dabane pe.
 * Scrub bar nahi (browser ki recording mein kul length nahi likhi hoti). Na chale toh sirf tasveer rehti hai.
 */
export function PreviewVideo({ src, image, label, preload, sizes }: { src: string; image: string; label: string; preload?: boolean; sizes: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const motion = useMotion();
  const [playing, setPlaying] = useState(false);
  const [shown, setShown] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v || !motion) return;
    // Sirf jab dikh raha ho: neeche scroll karne pe ruk jaata hai
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? void v.play().catch(() => {}) : v.pause()), { threshold: 0.35 });
    io.observe(v);
    return () => io.disconnect();
  }, [motion, src]);

  if (broken) return <Image src={image} alt={`Frame from ${label}`} fill sizes={sizes} className="object-cover" />;
  return (
    <>
      <Image src={image} alt={`Frame from ${label}`} fill preload={preload} sizes={sizes} className="object-cover" />
      <video
        ref={ref}
        src={src}
        muted
        loop
        playsInline
        preload={motion ? "auto" : "none"}
        aria-label={`${label}, silent preview`}
        onPlaying={() => {
          setPlaying(true);
          setShown(true);
        }}
        onPause={() => setPlaying(false)}
        onError={() => setBroken(true)}
        className={`absolute inset-0 size-full bg-black object-contain transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`}
      />
      <button
        type="button"
        onClick={() => (playing ? ref.current?.pause() : void ref.current?.play().catch(() => setBroken(true)))}
        aria-label={playing ? "Pause preview" : "Play preview"}
        className="absolute bottom-2 left-2 grid size-11 place-items-center rounded-full bg-black/70 text-white transition-colors hover:bg-black/90"
      >
        {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
      </button>
    </>
  );
}
