export function HomePage() {
  return (
    <div className="home">
      <h1 className="home-title gold-text">Guess the Melody</h1>
      <nav className="home-links">
        <a className="home-link" href="/host">
          <b>Host console</b>
          <span>Open on your laptop</span>
        </a>
        <a className="home-link" href="/screen" target="guess-melody-screen">
          <b>Audience screen</b>
          <span>Drag the window to the TV and click “Start the show”</span>
        </a>
        <a className="home-link" href="/editor">
          <b>Pack editor</b>
          <span>Themes, songs, links and timings</span>
        </a>
      </nav>
    </div>
  )
}
