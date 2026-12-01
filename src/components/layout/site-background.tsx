/**
 * Poori site ke peeche ek fixed layer: bahut dheere tairte lime / teal glows, upar ki taraf faint dot grid,
 * aur grain. Sab CSS hai (sirf transform animate hota hai), isliye scroll pe koi cost nahi.
 * Styles globals.css mein `.site-bg` ke neeche hain.
 */
export function SiteBackground() {
  return (
    <div aria-hidden className="site-bg">
      <div className="site-bg-glow site-bg-glow-a" />
      <div className="site-bg-glow site-bg-glow-b" />
      <div className="site-bg-glow site-bg-glow-c" />
      <div className="site-bg-grid" />
      <div className="site-bg-grain" />
    </div>
  );
}
