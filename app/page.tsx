import { createClient } from "@/lib/supabase/server";

const courses = [
  {
    number: "01",
    category: "MARKETPLACE OPERATIONS",
    title: "Amazon Seller Masterclass",
    description:
      "Understand seller operations, catalogue management, fulfilment and marketplace growth.",
    level: "Beginner to Advanced",
    format: "Structured video lessons",
    accent: "sage",
  },
  {
    number: "02",
    category: "GCC MARKETPLACES",
    title: "Noon Seller Training",
    description:
      "Learn the workflows behind product setup, account operations, fulfilment and performance.",
    level: "Practical training",
    format: "Step-by-step lessons",
    accent: "sand",
  },
  {
    number: "03",
    category: "D2C & BRAND BUILDING",
    title: "Build Your Online Brand",
    description:
      "Go from product idea to a customer-ready online store and a consistent brand experience.",
    level: "All levels",
    format: "Guided learning path",
    accent: "blue",
  },
];

const benefits = [
  ["01", "Practical knowledge", "Learn real operating workflows, not just theory."],
  ["02", "Learn at your pace", "Revisit lessons and track your learning progress."],
  ["03", "Career-oriented", "Build skills that matter in modern commerce."],
];

export default async function Home() {
  const supabase = await createClient();
  const { data: publishedCourses } = await supabase
    .from("courses")
    .select("id, title")
    .eq("status", "published");
  const courseIds = new Map((publishedCourses ?? []).map((course) => [course.title.toLowerCase(), course.id]));

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="/" aria-label="TROVIO Academy home">
          <span className="brand-mark">T</span>
          <span className="brand-copy">
            <strong>TROVIO</strong>
            <small>ACADEMY</small>
          </span>
        </a>
        <nav className="nav-links" aria-label="Main navigation">
          <a href="#courses">Courses</a>
          <a href="#approach">Our approach</a>
          <a href="#about">About</a>
        </nav>
        <div className="nav-actions">
          <a className="login-link" href="/login">Log in</a>
          <a className="button button-dark button-small" href="/courses">Explore courses <span>↗</span></a>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> THE TROVIO LEARNING EXPERIENCE</div>
          <h1>Build skills.<br /><em>Build brands.</em><br />Build what’s next.</h1>
          <p className="hero-description">
            Practical e-commerce education for people building businesses,
            growing brands and shaping their careers.
          </p>
          <div className="hero-actions">
            <a className="button button-green" href="#courses">Explore learning paths <span>↗</span></a>
            <a className="text-link" href="#approach">Discover our approach <span>→</span></a>
          </div>
          <div className="hero-note">
            <span className="note-line" />
            <span>MARKETPLACE KNOW-HOW. REAL-WORLD THINKING.</span>
          </div>
        </div>
        <div className="hero-art" aria-label="Illustration representing connected e-commerce learning">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-card card-top">
            <span className="mini-label">LEARNING PATH</span>
            <strong>From operator<br />to entrepreneur.</strong>
            <span className="card-arrow">↗</span>
          </div>
          <div className="art-center">
            <div className="center-ring"><span>T</span></div>
            <small>TROVIO ACADEMY</small>
          </div>
          <div className="art-card card-bottom">
            <span className="mini-label">YOUR NEXT CHAPTER</span>
            <strong>Learn. Apply.<br />Grow.</strong>
            <div className="progress-line"><span /></div>
          </div>
          <div className="floating-dot dot-one" />
          <div className="floating-dot dot-two" />
        </div>
      </section>

      <section className="trust-strip">
        <span>DESIGNED FOR THE PEOPLE BUILDING COMMERCE</span>
        <div><b>SELLERS</b><i /> <b>FOUNDERS</b><i /> <b>MARKETERS</b><i /> <b>CAREER BUILDERS</b></div>
      </section>

      <section className="section courses-section" id="courses">
        <div className="section-heading">
          <div>
            <div className="eyebrow">LEARN WITH PURPOSE</div>
            <h2>Choose your next<br /><em>learning path.</em></h2>
          </div>
          <p>Focused programmes designed to help you understand the tools, systems and decisions behind successful e-commerce operations.</p>
        </div>
        <div className="course-grid">
          {courses.map((course) => (
            <article className="course-card" key={course.number}>
              <div className={`course-visual ${course.accent}`}>
                <span className="course-number">{course.number}</span>
                <div className="visual-symbol">{course.number === "01" ? "↗" : course.number === "02" ? "◎" : "✳"}</div>
                <span className="visual-caption">TROVIO / LEARNING SERIES</span>
              </div>
              <div className="course-content">
                <span className="course-category">{course.category}</span>
                <h3>{course.title}</h3>
                <p>{course.description}</p>
                <div className="course-meta"><span>{course.level}</span><span>{course.format}</span></div>
                <a className="course-link" href={courseIds.has(course.title.toLowerCase()) ? `/courses/${courseIds.get(course.title.toLowerCase())}` : "/courses"}>View programme <span>↗</span></a>
              </div>
            </article>
          ))}
        </div>
        <div className="catalogue-footer">
          <span>More programmes are being prepared.</span>
          <a className="text-link" href="/courses">View all courses <span>→</span></a>
        </div>
      </section>

      <section className="approach-section" id="approach">
        <div className="approach-intro">
          <div className="eyebrow eyebrow-light">A BETTER WAY TO LEARN</div>
          <h2>Knowledge that<br /><em>moves you forward.</em></h2>
          <p>We turn complex e-commerce operations into clear, structured learning experiences you can put into practice.</p>
          <a className="button button-light" href="/about">About TROVIO Academy <span>↗</span></a>
        </div>
        <div className="benefit-list">
          {benefits.map(([number, title, description]) => (
            <div className="benefit" key={number}>
              <span className="benefit-number">{number}</span>
              <div><h3>{title}</h3><p>{description}</p></div>
              <span className="benefit-arrow">↗</span>
            </div>
          ))}
        </div>
      </section>

      <section className="closing-cta" id="about">
        <div className="eyebrow">YOUR NEXT STEP STARTS HERE</div>
        <h2>Make your next move<br /><em>a smarter one.</em></h2>
        <a className="button button-dark" href="/courses">Start exploring <span>↗</span></a>
      </section>

      <footer className="footer">
        <a className="brand brand-footer" href="/">
          <span className="brand-mark">T</span>
          <span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span>
        </a>
        <span>© {new Date().getFullYear()} TROVIO E-Commerce Solution</span>
        <div><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/contact">Contact</a></div>
      </footer>
    </main>
  );
}
