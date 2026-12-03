import { useCallback, useEffect, useRef, useState } from 'react'
import type { ClientMessage, GameState, ScreenTelemetry, ServerMessage } from '../shared/types.ts'

export type Presence = { screens: number; hosts: number }

export function useGameConnection(role: 'host' | 'screen' | 'preview') {
  const [state, setState] = useState<GameState | null>(null)
  const [telemetry, setTelemetry] = useState<ScreenTelemetry | null>(null)
  const [presence, setPresence] = useState<Presence>({ screens: 0, hosts: 0 })
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const socketRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    let disposed = false
    let retryTimer: number | undefined

    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
      const socket = new WebSocket(`${protocol}://${window.location.host}/ws?role=${role}`)
      socketRef.current = socket
      socket.onopen = () => setConnected(true)
      socket.onmessage = (event) => {
        const message = JSON.parse(String(event.data)) as ServerMessage
        if (message.type === 'state') setState(message.state)
        else if (message.type === 'telemetry') setTelemetry(message.telemetry)
        else if (message.type === 'presence') setPresence({ screens: message.screens, hosts: message.hosts })
        else setError(message.message)
      }
      socket.onclose = () => {
        setConnected(false)
        if (!disposed) retryTimer = window.setTimeout(connect, 1000)
      }
    }

    connect()
    return () => {
      disposed = true
      window.clearTimeout(retryTimer)
      socketRef.current?.close()
    }
  }, [role])

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
  }, [])

  const clearError = useCallback(() => setError(null), [])

  return { state, telemetry, presence, connected, error, clearError, send }
}
