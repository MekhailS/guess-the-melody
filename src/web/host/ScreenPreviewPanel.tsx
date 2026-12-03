import { openScreenWindow } from '../screen-window.ts'

export function ScreenPreviewPanel() {
  return (
    <section className="panel screen-preview-panel">
      <header className="panel-head">
        <h2>On the TV now</h2>
        <button className="btn btn-ghost btn-small" onClick={openScreenWindow}>
          Open screen
        </button>
      </header>
      <div className="screen-preview">
        <iframe src="/screen?preview" title="Live preview of the audience screen" tabIndex={-1} />
      </div>
    </section>
  )
}
