const SCREEN_WINDOW_NAME = 'guess-melody-screen'

// Focuses the screen window if it is already open (reloading it would mute it again), otherwise opens it.
export function openScreenWindow() {
  const screenWindow = window.open('', SCREEN_WINDOW_NAME)
  if (!screenWindow) return
  if (screenWindow.location.href === 'about:blank') screenWindow.location.href = '/screen'
  screenWindow.focus()
}
