import { createClient } from "@/lib/supabase/server";

const modules = [
  ["01", "E-Commerce Foundations", "Business models, niche selection, market research and product validation."],
  ["02", "Sourcing & Business Setup", "Alibaba, AliExpress, Indian suppliers, pricing, profit and compliance."],
  ["03", "UAE Marketplace Mastery", "Amazon UAE and Noon seller registration, listings, fulfilment and growth."],
  ["04", "India Marketplace Mastery", "Amazon India, Flipkart and Meesho operations, catalogue and advertising."],
  ["05", "Shopify & Brand Building", "Build your online store, launch your own product and grow across channels."],
];

export default async function Home() {
  const supabase = await createClient();
  const { data: course } = await supabase.from("courses")
    .select("id,title,slug,price_inr,compare_at_price_inr")
    .eq("slug", "e-commerce-mastering-uae-india-shopify")
    .eq("status", "published").not("published_at", "is", null).maybeSingle();
  const courseHref = course ? `/courses/${course.id}` : "/courses";

  return (
    <main className="master-home">
      <header className="topbar">
        <a className="brand" href="/" aria-label="TROVIO Academy home"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></a>
        <nav className="nav-links" aria-label="Main navigation"><a href="#programme">Programme</a><a href="#curriculum">What you’ll learn</a><a href="#about">About</a></nav>
        <div className="nav-actions"><a className="login-link" href="/login">Student / Staff Login</a><a className="button button-dark button-small" href={courseHref}>View Masterclass <span>↗</span></a></div>
      </header>

      <section className="master-hero">
        <div className="master-hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> TROVIO ACADEMY PRESENTS</div>
          <p className="master-kicker">THE COMPLETE E-COMMERCE PROGRAMME</p>
          <h1>Master E-Commerce.<br /><em>Build what’s next.</em></h1>
          <p className="master-lead">One practical programme to understand online business, master leading marketplaces and build your own e-commerce brand — across the UAE, India and Shopify.</p>
          <div className="master-hero-actions"><a className="button button-green" href={courseHref}>Explore the Masterclass <span>↗</span></a><a className="text-link" href="#curriculum">Explore the curriculum <span>↓</span></a></div>
          <div className="master-proof"><span>30 DAYS</span><i /><span>30 LIVE LEARNING HOURS</span><i /><span>BEGINNER TO ADVANCED</span></div>
        </div>
        <div className="master-hero-visual" aria-label="E-commerce mastering programme illustration">
          <div className="master-visual-orbit orbit-a" /><div className="master-visual-orbit orbit-b" />
          <div className="master-visual-core"><span>T</span><small>MASTERING</small></div>
          <div className="master-float master-float-top"><small>MARKETPLACES</small><strong>UAE + INDIA</strong></div>
          <div className="master-float master-float-bottom"><small>YOUR OWN STORE</small><strong>SHOPIFY & D2C</strong></div>
          <span className="master-visual-star star-a">✳</span><span className="master-visual-star star-b">✦</span>
        </div>
      </section>

      <section className="master-stats" aria-label="Programme highlights">
        <div><strong>30</strong><span>Structured lessons</span></div><div><strong>1 HR</strong><span>Daily learning session</span></div><div><strong>5</strong><span>Major learning stages</span></div><div><strong>2 MARKETS</strong><span>UAE & India + Shopify</span></div>
      </section>

      <section className="master-programme" id="programme">
        <div className="master-section-intro">
          <div className="eyebrow">ONE PROGRAMME. COMPLETE PICTURE.</div>
          <h2>{course?.title || "E-Commerce Mastering: UAE, India & Shopify"}</h2>
          <p>A structured, instructor-led 30-day learning experience that brings marketplace operations, sourcing, online stores and brand building together in one course.</p>
        </div>
        <div className="master-offer">
          <div><span className="master-offer-label">MASTERCLASS ENROLMENT</span><strong className="master-price">{course ? `₹${course.price_inr.toLocaleString("en-IN")}` : "₹3,000"}</strong><span className="master-original">{course && course.compare_at_price_inr > course.price_inr ? `₹${course.compare_at_price_inr.toLocaleString("en-IN")}` : "₹6,000"} <b>50% OFF</b></span><small>30 days · 1 hour per day · 30 live learning hours</small></div>
          <a className="button button-green" href={courseHref}>View course & enrol <span>↗</span></a>
        </div>
      </section>

      <section className="master-curriculum" id="curriculum">
        <div className="master-curriculum-heading"><div className="eyebrow eyebrow-light">WHAT YOU’LL MASTER</div><h2>From first idea<br /><em>to online business.</em></h2><p>Five connected stages. Thirty focused lessons. Practical knowledge you can put to work.</p></div>
        <div className="master-module-list">{modules.map(([number, title, description]) => <article className="master-module" key={number}><span>{number}</span><div><h3>{title}</h3><p>{description}</p></div><b>↗</b></article>)}</div>
      </section>

      <section className="master-outcomes">
        <div className="eyebrow">BUILT FOR REAL-WORLD APPLICATION</div><h2>Learn the work behind<br /><em>e-commerce growth.</em></h2>
        <div className="master-outcome-grid">
          <article><span>01</span><h3>Operate marketplaces</h3><p>Understand seller accounts, catalogues, fulfilment, advertising and performance.</p></article>
          <article><span>02</span><h3>Source with confidence</h3><p>Research products, evaluate suppliers and calculate practical selling economics.</p></article>
          <article><span>03</span><h3>Build your own brand</h3><p>Connect your product, Shopify store, customer experience and multi-channel growth.</p></article>
        </div>
      </section>

      <section className="master-cta" id="about"><div className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</div><h2>One course. A wider<br /><em>world of opportunity.</em></h2><p>Start your e-commerce journey with TROVIO Academy’s complete mastering programme.</p><a className="button button-dark" href={courseHref}>Discover E-Commerce Mastering <span>↗</span></a></section>

      <footer className="footer">
        <a className="brand brand-footer" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></a>
        <span>© {new Date().getFullYear()} TROVIO INCORPORATION</span>
        <div><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/contact">Contact</a><a href="/login">Login</a></div>
      </footer>
    </main>
  );
}
