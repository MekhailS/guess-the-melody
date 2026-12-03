import { EditorPage } from './editor/EditorPage.tsx'
import { HomePage } from './HomePage.tsx'
import { HostPage } from './host/HostPage.tsx'
import { ScreenPage } from './screen/ScreenPage.tsx'

export function App() {
  const path = window.location.pathname
  if (path.startsWith('/screen')) return <ScreenPage preview={new URLSearchParams(window.location.search).has('preview')} />
  if (path.startsWith('/host')) return <HostPage />
  if (path.startsWith('/editor')) return <EditorPage />
  return <HomePage />
}
