const features = [
  { title: "Concert watchlist", description: "Keep event links and sale dates in one place." },
  { title: "Sale reminders", description: "Prepare reminders before the official sale starts." },
  { title: "Run history", description: "Review monitor runs, timestamps, and errors." }
];

export default function HomePage() {
  return (
    <main className="page-shell">
      <header className="topbar">
        <div className="brand-mark">CA</div>
        <span>Concert Assistant</span>
        <span className="status-pill">SPRINT 1 · FOUNDATION</span>
      </header>

      <section className="hero">
        <p className="eyebrow">PERSONAL CONCERT WORKSPACE</p>
        <h1>Never miss the<br /><span>on-sale moment.</span></h1>
        <p className="intro">
          A personal workspace for tracking concert announcements, sale schedules,
          and user-controlled booking preparation.
        </p>
        <div className="hero-actions">
          <a className="primary-button" href="https://www.allticket.com/" target="_blank" rel="noreferrer">
            Open AllTicket ↗
          </a>
          <span className="muted">Booking actions remain under your control.</span>
        </div>
      </section>

      <section className="feature-grid" aria-label="Project features">
        {features.map((feature, index) => (
          <article className="feature-card" key={feature.title}>
            <span className="feature-number">0{index + 1}</span>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>

      <footer>Concert Booking Assistant · Built for personal use</footer>
    </main>
  );
}
