import { useId } from "react";

/**
 * Official L4 mark, SVG mein (client ke 380×295 PNG se trace kiya, 4 Dec; original se ~97% match).
 * PNG 82 KB tha aur navbar mein sirf 26 px dikhta tha — yeh ~0.6 KB hai aur har size pe sharp.
 * Rang bhi PNG se liye: upar chartreuse (#d6fc05), neeche green (#05d42b).
 * Gradient ka id useId() se: ek page pe kai marks hote hain (navbar, mobile menu, footer, splash).
 */
export const L4_MARK_PATH =
  "M98 5L183 5L126 177L291 176L319 60.5L297 60L202 158L174 157.5L290.5 36.5L353.5 36.5L318 176L375.5 177L345 290L261.5 290L283 201.5L92.5 201.5L149 28.5L112.5 28.5L40 232L255.5 233L248.5 256.5L4.5 256L51.5 122ZM311 201.5L345 201.5L329 266L294.5 266Z";

export function L4Mark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 380 295" aria-hidden className={className}>
      <defs>
        <linearGradient id={id} x1="0.7" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#d6fc05" />
          <stop offset="0.6" stopColor="#66f308" />
          <stop offset="1" stopColor="#05d42b" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} fillRule="evenodd" d={L4_MARK_PATH} />
    </svg>
  );
}
