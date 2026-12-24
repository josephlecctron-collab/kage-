const navigation = [
  ["Home", "#home"],
  ["Discover", "#discover"],
  ["Schedule", "#schedule"],
  ["Live", "#live"],
  ["Community", "#community"],
] as const;

const collections = [
  { id: "continue", title: "Continue Watching", note: "Your progress will appear here after your first episode." },
  { id: "trending", title: "Trending Anime", note: "The catalog is being prepared. New titles will appear here." },
  { id: "updated", title: "Recently Updated", note: "Keep an eye out for newly released episodes." },
  { id: "seasonal", title: "Seasonal Anime", note: "Follow the current season and upcoming premieres." },
];

export default function HomePage() {
  return (
    <main id="home">
      <header className="site-header">
        <a className="wordmark" href="#home" aria-label="KAGE home">KAGE<span>.</span></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
        </nav>
        <div className="header-actions">
          <a className="icon-link" href="#discover" aria-label="Search">⌕</a>
          <a className="text-link" href="#my-list">My List</a>
          <a className="sign-in" href="#account">Sign in</a>
        </div>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> THE HOME OF ANIME</p>
          <h1 id="hero-title">Find your<br /><em>next world.</em></h1>
          <p className="hero-description">Discover stories worth getting lost in. One place for anime, your watchlist, and the people who love it.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#discover"><span aria-hidden="true">▶</span> Explore KAGE</a>
            <a className="button button-quiet" href="#about">Discover the experience <span aria-hidden="true">↗</span></a>
          </div>
          <div className="hero-footnote"><span className="live-dot" /> BUILT AROUND THE WAY YOU WATCH</div>
        </div>
        <div className="hero-art" aria-label="Abstract KAGE brand artwork">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-core"><span>K</span></div>
          <div className="art-index">KAGE / 001</div>
          <div className="art-caption"><span>YOUR NEXT OBSESSION</span><strong>STARTS HERE.</strong></div>
          <div className="art-corner">影</div>
        </div>
        <div className="hero-scroll"><span /> SCROLL TO EXPLORE</div>
      </section>

      <section className="intro-strip" id="about">
        <p>WATCH WITHOUT DISTRACTIONS.</p>
        <p>DISCOVER WITHOUT LIMITS.</p>
        <p>CONNECT THROUGH ANIME.</p>
      </section>

      <section className="collections" id="discover">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR ANIME SPACE</p><h2>Made for your next favorite.</h2></div>
          <a href="#discover" className="subtle-link">Explore discover <span>↗</span></a>
        </div>
        <div className="collection-grid">
          {collections.map((item, index) => (
            <article className="collection-card" key={item.id} id={item.id}>
              <div className="collection-top"><span>0{index + 1}</span><span className="collection-mark">↗</span></div>
              <h3>{item.title}</h3>
              <p>{item.note}</p>
              <div className="empty-track"><span /></div>
            </article>
          ))}
        </div>
      </section>

      <section className="feature-band" id="schedule">
        <div><p className="eyebrow">THE KAGE EXPERIENCE</p><h2>Your anime.<br /><em>Your way.</em></h2></div>
        <p>Adaptive streaming, personal audio and subtitle settings, a distraction-free player, and a library that follows you across devices. The details matter.</p>
        <a href="#live" className="button button-outline">See what's ahead <span>↗</span></a>
      </section>

      <section className="community-preview" id="community">
        <div><p className="eyebrow">MORE THAN THE NEXT EPISODE</p><h2>Anime is better<br />shared.</h2></div>
        <p>Follow friends, trade recommendations, join watch parties, and take part in official KAGE events. The community is here to support the stories—not get in their way.</p>
        <div className="community-stamp">K<br /><span>影</span></div>
      </section>

      <footer className="site-footer" id="account">
        <a className="wordmark" href="#home">KAGE<span>.</span></a>
        <p>Watch. Discover. Connect.</p>
        <span>© {new Date().getFullYear()} KAGE. All rights reserved.</span>
      </footer>
      <div id="my-list" />
      <div id="live" />
    </main>
  );
}
