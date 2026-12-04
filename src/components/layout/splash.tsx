import { L4_MARK_PATH } from "@/components/ui/l4-mark";

/**
 * Site khulte waqt ka intro (client, 3 Dec): L4 mark ki lime outline khud banti hai, phir gradient se
 * bhar jaati hai, "PACKS" bagal mein khulta hai aur neeche patli bar bharti hai. ~1.25 s mein gayab.
 * - Sirf CSS (globals.css `.splash`), koi JS library nahi. Page neeche saath-saath load hota rehta hai,
 *   toh site slow nahi hoti; clicks bhi block nahi hote (pointer-events: none).
 * - Session mein sirf pehli baar: <SplashGate /> ka script paint se pehle `html.no-splash` laga deta hai.
 * - Reduced motion waalon ko nahi dikhta.
 */
export function Splash() {
  return (
    <div className="splash" aria-hidden>
      <div className="splash-inner">
        <div className="splash-lockup">
          <svg viewBox="0 0 380 295" className="splash-mark">
            <defs>
              <linearGradient id="splash-mark-gradient" x1="0.7" y1="0" x2="0.3" y2="1">
                <stop offset="0" stopColor="#d6fc05" />
                <stop offset="0.6" stopColor="#66f308" />
                <stop offset="1" stopColor="#05d42b" />
              </linearGradient>
            </defs>
            <path className="splash-mark-fill" fill="url(#splash-mark-gradient)" fillRule="evenodd" d={L4_MARK_PATH} />
            <path className="splash-mark-line" fill="none" stroke="#d6fc05" strokeWidth={6} strokeLinejoin="round" pathLength={1} d={L4_MARK_PATH} />
          </svg>
          <span className="splash-word">PACKS</span>
        </div>
        <span className="splash-bar">
          <span className="splash-bar-fill" />
        </span>
      </div>
    </div>
  );
}

// Paint se pehle chalta hai: is tab/session mein intro dikh chuka hai toh dobara nahi
const gate = `try{if(sessionStorage.getItem("l4-splash"))document.documentElement.classList.add("no-splash");else sessionStorage.setItem("l4-splash","1")}catch(e){}`;

/** <head> mein lagta hai (root layout). */
export function SplashGate() {
  return <script dangerouslySetInnerHTML={{ __html: gate }} />;
}
