export default function AboutPage() {
  return (
    <main className="about-page">
      <header className="topbar">
        <a className="brand" href="/" aria-label="TROVIO Academy home">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </a>
        <nav className="nav-links" aria-label="Main navigation">
          <a href="/courses">Courses</a><a href="/about">About</a><a href="/contact">Contact</a>
        </nav>
        <div className="nav-actions"><a className="login-link" href="/login">Log in</a><a className="button button-dark button-small" href="/courses">Explore courses <span>↗</span></a></div>
      </header>

      <section className="about-hero">
        <div className="eyebrow"><span className="eyebrow-dot" /> ABOUT TROVIO ACADEMY</div>
        <h1>Practical knowledge.<br /><em>Real-world progress.</em></h1>
        <p>TROVIO Academy is a practical learning platform created to help people understand e-commerce, build marketplace skills and grow with confidence in the digital economy.</p>
        <a className="button button-green" href="/courses">Explore our programmes <span>↗</span></a>
        <div className="about-hero-mark" aria-hidden="true"><span>T</span><small>LEARN · APPLY · GROW</small></div>
      </section>

      <section className="about-story">
        <div className="about-section-label">01 / OUR ACADEMY</div>
        <div className="about-story-copy">
          <h2>Learning built around<br /><em>how commerce works.</em></h2>
          <p>E-commerce moves quickly. Behind every successful online business are the day-to-day skills that make it work: product catalogues, listings, account operations, fulfilment, advertising, customer experience and performance analysis.</p>
          <p>TROVIO Academy turns these real business workflows into structured learning. Our aim is to make complex topics easier to understand, connect lessons with practical application, and help learners build skills they can use in the workplace or in their own businesses.</p>
        </div>
      </section>

      <section className="about-pillars">
        <div className="about-pillar"><span>01</span><h3>Practical first</h3><p>Learn the processes and decisions involved in real e-commerce operations.</p></div>
        <div className="about-pillar"><span>02</span><h3>Structured learning</h3><p>Follow clear lessons, assessments and learning paths at your own pace.</p></div>
        <div className="about-pillar"><span>03</span><h3>Built for growth</h3><p>Develop useful skills for careers, businesses and growing online brands.</p></div>
      </section>

      <section className="founder-section">
        <div className="founder-visual"><div className="founder-monogram">AC</div><span>FOUNDER · TROVIO</span></div>
        <div className="founder-copy">
          <div className="eyebrow">02 / MEET THE FOUNDER</div>
          <h2>Asheir Changarath</h2>
          <p className="founder-role">Founder, TROVIO Incorporation · E-commerce & Marketplace Specialist</p>
          <p>Asheir Changarath is an e-commerce and marketplace professional with more than 8 years of experience working across online selling operations. His work has involved Amazon Seller Central, Amazon Vendor Central and Noon, supporting marketplace activity across the UAE, Saudi Arabia, the USA and India.</p>
          <p>His areas of experience include marketplace account operations, product catalogue and listing optimisation, Amazon Brand Registry, storefront creation, account reinstatement support and marketplace process improvement.</p>
          <p>Through TROVIO and TROVIO Academy, Asheir aims to make practical e-commerce knowledge more accessible to aspiring professionals, existing sellers and entrepreneurs who want to build and grow online businesses.</p>
          <div className="founder-tags"><span>Amazon</span><span>Noon</span><span>Marketplace Operations</span><span>E-commerce Growth</span></div>
        </div>
      </section>

      <section className="about-commitment">
        <div className="eyebrow eyebrow-light">03 / OUR COMMITMENT</div>
        <h2>Make knowledge<br /><em>useful in the real world.</em></h2>
        <p>We are building TROVIO Academy around a simple belief: when people understand how e-commerce works, they can make better decisions, create new opportunities and move their ideas forward.</p>
        <a className="button button-light" href="/courses">Start learning <span>↗</span></a>
      </section>

      <footer className="footer">
        <a className="brand brand-footer" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></a>
        <span>© {new Date().getFullYear()} TROVIO INCORPORATION</span>
        <div><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/contact">Contact</a></div>
      </footer>
    </main>
  );
}
