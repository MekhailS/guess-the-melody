import type { Pack, Song, Theme } from './types.ts'

export function createSong(points: number): Song {
  return {
    points,
    answer: '',
    title: '',
    youtube: '',
    clipStart: 0,
    clipEnd: null,
    revealStart: 0,
    revealYoutube: null,
    note: '',
  }
}

export function createTheme(pointSteps: number[] = [100, 200, 300, 400]): Theme {
  return { name: '', description: '', songs: pointSteps.map(createSong) }
}

export function createPack(title: string): Pack {
  return { title, themes: [] }
}
