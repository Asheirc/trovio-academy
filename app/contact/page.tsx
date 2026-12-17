export default function ContactPage() {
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
        <div className="eyebrow"><span className="eyebrow-dot" /> CONTACT TROVIO ACADEMY</div>
        <h1>Let’s start a<br /><em>conversation.</em></h1>
        <p>Have a question about our programmes, enrolment or learning experience? Get in touch with the TROVIO Academy team. We’ll be happy to help.</p>
      </section>

      <section style={{maxWidth: 1080, margin: "0 auto", padding: "12px 6% 110px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 22}}>
        <a href="mailto:trovioecom@gmail.com" style={{display:"block", textDecoration:"none", color:"inherit", background:"#F7F5EF", border:"1px solid #e5e2d9", borderRadius:18, padding:32}}>
          <span style={{fontSize:13, letterSpacing:2, color:"#657267"}}>EMAIL US</span>
          <h2 style={{fontSize:25, margin:"18px 0 10px"}}>Email support</h2>
          <p style={{color:"#58635b", lineHeight:1.7, overflowWrap:"anywhere"}}>trovioecom@gmail.com</p>
          <span style={{display:"inline-block", marginTop:18, fontWeight:600}}>Send an email ↗</span>
        </a>
        <a href="https://wa.me/971561978447" target="_blank" rel="noopener noreferrer" style={{display:"block", textDecoration:"none", color:"inherit", background:"#2F463A", borderRadius:18, padding:32}}>
          <span style={{fontSize:13, letterSpacing:2, color:"#d1ddd3"}}>WHATSAPP</span>
          <h2 style={{fontSize:25, margin:"18px 0 10px", color:"#fff"}}>Chat with us</h2>
          <p style={{color:"#e0e8e1", lineHeight:1.7}}>+971 56 197 8447</p>
          <span style={{display:"inline-block", marginTop:18, fontWeight:600, color:"#fff"}}>Message on WhatsApp ↗</span>
        </a>
      </section>

      <section className="about-commitment">
        <div className="eyebrow eyebrow-light">TROVIO ACADEMY</div>
        <h2>We’re here to<br /><em>help you move forward.</em></h2>
        <p>Whether you’re exploring e-commerce for the first time or building on your existing experience, reach out and tell us how we can help.</p>
        <a className="button button-light" href="/courses">Explore programmes <span>↗</span></a>
      </section>

      <footer className="footer">
        <a className="brand brand-footer" href="/"><span className="brand-mark">T</span><span className="brand-copy"><strong>TROVIO</strong><small>ACADEMY</small></span></a>
        <span>© {new Date().getFullYear()} TROVIO INCORPORATION</span>
        <div><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/contact">Contact</a></div>
      </footer>
    </main>
  );
}
