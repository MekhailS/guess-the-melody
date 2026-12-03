# Guess the Melody — agent guide

A party "guess the melody" game: a host console (`/host`) on the laptop, an audience screen (`/screen`) on
the TV, and a pack editor (`/editor`). One Node/TypeScript service, a React frontend, music from YouTube
embeds. No accounts, no database: packs are YAML files, the live game is one JSON file.

People open this repo for one of two jobs. Figure out which one and follow that section:

1. **"Run it" / «запусти игру» / "set this up for New Year's"**: someone has just cloned the repo and
   wants to play. Go to [Run the game](#run-the-game), then [Walk the host through the first
   game](#walk-the-host-through-the-first-game).
2. **"Let's make songs for the party" / «накидаю песен»**: go to [Building song packs](#building-song-packs).

Reply in the user's language (often Russian). Keep replies short: steps, tables, no essays.

**The repo ships with only the demo pack** (`data/packs/demo.yaml`, 6 themes of world hits) and the lobby
playlist (`data/lobby.yaml`). Everything else in `data/` is git-ignored and never goes into git: other
song packs and the live game (`data/game.json`). More songs come as a separate archive, see
[Add the songs](#add-the-songs); or build a pack with the user ([Building song packs](#building-song-packs)).

---

## Run the game

### Requirements

- A computer with a modern desktop browser.
- Internet: every song streams from YouTube.
- **Docker**, or **Node.js 24 or newer** (what the Dockerfile uses). The server runs `.ts` files directly
  through Node's built-in type stripping; older Node versions may fail at startup.

Check what's there: `docker info` (is the daemon running?) and `node -v`.

### Start it

Pick the first option that works on this machine:

| Option | Command | URL |
| --- | --- | --- |
| Docker | `docker compose up --build -d` (stop: `docker compose down`) | http://localhost:4747/host |
| Node 24+ | `npm ci && npm run build && npm start`, run it in the background | http://localhost:4747/host |
| Changing app code (hot reload) | `npm ci && npm run dev` | http://localhost:4748/host |

- No Docker and Node is older than 24: offer to install Node 24 (`brew install node@24`, `nvm install 24`,
  `fnm install 24`, or the installer from nodejs.org). Ask before installing anything system-wide.
- Port 4747 is busy: `PORT=4750 npm start`, or change the left side of `ports:` in `docker-compose.yml`.
- In Docker, `./data` is mounted into the container. Pack edits apply without a rebuild: press
  **Reload pack** in the host console.

### Add the songs

Songs come separately, usually as a zip archive (`guess-the-melody-songs-<date>.zip`) the user got from
the author. Ask the user where it is (often `~/Downloads`), then, from the repo root:

```bash
unzip -o <path-to>/guess-the-melody-songs-<date>.zip -d /tmp/gm-songs
mkdir -p data/packs
cp /tmp/gm-songs/guess-the-melody-songs/packs/*.yaml data/packs/
```

Layout inside the archive: `packs/*.yaml` (song packs), `songs.csv` (all songs as one table, for ideas;
the game doesn't read it). No restart needed: the host console lists
packs on load, so refresh it. Check with `curl -s http://localhost:4747/api/packs`: every pack should be
listed with `"error":null`. No archive: build a pack with the user ([Building song packs](#building-song-packs)).
These files are the author's private songs: never commit them, never push them anywhere.

### Check it

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4747/host   # 200
curl -s http://localhost:4747/api/packs                               # every pack has "error":null
```

Then open the host console for the user: `open` on macOS, `xdg-open` on Linux, `start` on Windows.

Before a real party, run `npm run check-packs -- --online`. It asks YouTube whether every video in every
pack still exists and allows embedding. Videos get taken down; fix the ones it reports (see
[Building song packs](#building-song-packs), step 2–3).

---

## Walk the host through the first game

Tell the user this in their language, a few lines at a time, not all at once.

**Setup.** The laptop is the host console. The TV or projector is the audience screen: connect it as a
**second (extended) display, not a mirror**. Players need nothing: they clap, shout or press a buzzer,
and the host presses that player's number.

**Try the demo first** (two minutes, shows everything):

1. In the host console press **Try the demo**: it adds four players, loads the demo pack and opens the
   screen window.
2. Drag the screen window onto the TV and make it full screen (⌃⌘F on macOS, F11 on Windows/Linux).
3. Click **Start the show** in the screen window. Browsers only play sound after a click in that window.
4. Back in the host console: **Start the game**, then **Show the board** (or Enter).

**Controls** (host console):

| Key | Action |
| --- | --- |
| click a cell | open that theme and price on the TV |
| Space | play the clip; after a wrong answer, keep playing |
| 1–9 | that player buzzed: music pauses |
| Enter | correct (+points) |
| Backspace | wrong (−points) |
| R | reveal: the video from its best moment, with the answer |
| Esc | back to the board |
| ⌘Z or Ctrl+Z, or Undo in the log | undo the last scoring |

The player who guessed picks next; if nobody did, the next one in turn (the star reassigns it). The ±
next to a player is a manual score fix. The game state lives in `data/game.json`, so reloading either
window loses nothing.

**For the real party:**

1. Type the player names in the Players panel, in seating order.
2. Pick a pack. In **Plan the rounds** set themes per round (default: one per player), shuffle, or drop
   themes that don't fit the crowd.
3. While the host sets up, the TV plays background music from `data/lobby.yaml`. It skips songs from the chosen pack and fades out on **Start the game**.

**Tips worth passing on:**

- YouTube may show an ad before a clip. Logging in to YouTube Premium in the browser that shows the
  screen removes ads.
- Test the sound on the TV before guests arrive.
- The interface (buttons, labels) is in English. Pack text (themes, questions, answers) is shown exactly
  as written, and the fonts include Cyrillic, so a Russian party can have a Russian pack.

---

## What's in the repo

| Path | What it is |
| --- | --- |
| `data/packs/demo.yaml` | The demo pack: 6 themes, 24 world hits. |
| `data/lobby.yaml` | Background music for the setup screen. |
| `data/` (rest) | Git-ignored: other song packs, `game.json` (the live game). |
| `drafts/` | Raw song collections while building a pack (Stage 1 below). |
| `src/shared` | Types and the game reducer. |
| `src/server` | Fastify + WebSocket server, pack YAML reading and writing. |
| `src/web` | Screen, host console, editor (React). |

Type check: `npm run typecheck`.

---

## Building song packs

The user throws songs at you in loose, high-level form, usually in Russian: "что-то из Цоя",
"та песня из Шрека", "Despacito", a batch of ten at once, sometimes with a theme, sometimes a theme
with no songs yet. You turn that into a playable pack in two stages: **collect** (raw draft) and
**organize** (the pack file).

**Repeats.** Before proposing a song, check the packs in `data/packs/`: if the same crowd already
played one of them, say so.

### How the game uses a pack

- A pack is a **pool of themes**. Each theme is a question shown on the TV ("Name the artist",
  "Name the city the song is about") with usually 4 songs worth 100/200/300/400 by difficulty.
- Rounds are formed when the game starts: by default each round gets **one theme per player**, in
  pack order; the host can shuffle or leave themes out. So a pack needs at least
  `players × rounds` themes. Extra themes are fine.
- During guessing the screen plays `clip_start`–`clip_end` of the video while it is hidden. When the
  host reveals, the video appears and plays from `reveal_start` (or from `reveal_youtube` if set),
  with the `answer` and `title` on screen.

### Stage 1 — collect into a draft

Work file: `drafts/<name>.yaml` (one per party or pack; use `drafts/inbox.yaml` until the user names
it). Never write to `data/packs/` in this stage.

For every song the user mentions:

1. **Resolve it** to one concrete recording: artist + title. If it's ambiguous, take the most famous
   match and say which one you picked. Ask only when there's no sensible default.
2. **Find the YouTube video** with web search. Prefer, in order: the official music video on the
   artist's or label's channel (VEVO, "Official Video"); official audio / "Topic" channel; an official
   lyric video. Avoid live versions, covers, fan uploads, compilations. **Never invent or guess an
   ID** — every link must come from a page you actually saw.
3. **Verify the link** — `npm run check-packs` can't see drafts, so check directly:
   `curl -s "https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=<ID>"`.
   200 with a matching title = ok; 401/403 = embedding blocked → find another upload; 404/400 = wrong
   ID. Age-restricted videos also fail in the embed — skip them if you can tell.
4. **Find the hype moment** for the reveal: `npm run find-hype -- <ID> [<ID> ...]`. It reads YouTube's
   "Most replayed" graph and prints a `reveal_start` a few seconds before the biggest peak — usually
   the chorus or the drop. Use it. If there's no data, use your knowledge of the song (first chorus,
   the famous riff) and mark `reveal_from: guess`.
5. **Tag themes.** Themes the user names go to `theme_ideas`. Tag each song with every theme it could
   fit. Point out themes you notice ("three of these are about cities").
6. **Guess difficulty** (100–400): 100 = recognized from the first notes by anyone; 400 = a deep cut
   or a misleading intro.

After each batch, reply with a compact table — request → resolved song → link status → reveal_start →
themes — then problems, then totals (songs, themes, songs without a theme).

Draft format:

```yaml
name: Friday party
players: 4-6                 # if the user mentioned it
theme_ideas:
  - name: Cities
    question: Name the city the song is about
  - name: Movie soundtracks
    question: Name the movie
songs:
  - request: "та песня из Шрека"        # the user's words, verbatim
    artist: Smash Mouth
    title: All Star
    youtube: https://www.youtube.com/watch?v=<ID>
    link_status: ok                      # ok | embedding-blocked | not-found | missing
    reveal_start: "0:42"
    reveal_from: most-replayed           # most-replayed | guess
    themes: [Movie soundtracks]
    difficulty: 100
    notes: ""
```

### Stage 2 — organize into a pack

When the user asks to organize (or the draft clearly has enough):

1. **Propose the layout in chat first**: themes, each with 4 songs ordered 100→400, the answer for
   each song, and which draft songs stay unused. Get the user's OK before writing.
2. **Answers depend on the theme's question**: "Name the song" → the title; "Name the artist" → the
   artist; "Cities" → the city; "Name the movie" → the movie. Put alternative accepted spellings in
   `note` (only the host sees it).
3. **Size**: if the player count is unknown, ask for a range. Aim for `players × 2` themes or more.
4. **Write `data/packs/<pack-id>.yaml`** (`pack-id`: lowercase latin letters, digits, dashes). Text the
   TV shows — theme `name`, `description`, `answer` — is **in English** unless the user says
   otherwise (for a Russian-speaking party, ask); `title` stays in the song's original form.
5. **Timings**:
   - `reveal_start` — the hype moment from Stage 1.
   - `clip_start` / `clip_end` — what players guess from: a recognizable stretch that does **not** sing
     the answer. Default `"0:00"`–`"0:20"`; move `clip_start` past a long non-musical video intro if
     you know one; keep `clip_end` before the first lyric that contains the answer.
   - Tell the user the clips can be fine-tuned in `/editor`: click a song, scrub the player, press
     "Start =", "End =", "Answer starts =" (or "Most replayed =").
6. **Validate**: `npm run check-packs -- --online data/packs/<pack-id>.yaml` and fix every problem.
7. **Mark used songs** in the draft (`used_in: <pack-id>`) so leftovers are easy to find later.
8. Tell the user how to play it: pick the pack in the host console; during a game press
   "Reload pack" to pull in edits without resetting scores.

Pack format (exactly these keys; times as quoted `"m:ss"`):

```yaml
title: Friday Night
themes:
  - name: Cities
    description: Name the city the song is about
    songs:
      - points: 100
        answer: New York
        title: Frank Sinatra — New York, New York
        youtube: https://www.youtube.com/watch?v=<ID>
        clip_start: "0:00"
        clip_end: "0:20"
        reveal_start: "1:05"
        note: Accept “NYC”                    # optional, host only
        reveal_youtube: https://...           # optional: reveal a different video than the clip
```

The editor saves times unquoted (`clip_start: 0:33`). The app reads both forms as text. If you parse
pack files with another YAML library, make it read times as strings: YAML 1.1 parsers such as
PyYAML's `safe_load` turn `3:31` into the number 211.

### Lobby music

`data/lobby.yaml` is the background playlist the screen plays while the host sets up (15-second excerpts
that crossfade; songs from the loaded pack are skipped automatically). When the user asks to add or
remove lobby songs, edit the `tracks:` list (`title`, `youtube`), then run `npm run prepare-lobby-music`:
it drops videos YouTube won't embed and fills `start` with the "Most replayed" peak.

### Rules

- Never invent YouTube IDs. Every link in a pack must pass `npm run check-packs -- --online`.
- The editor rewrites pack files when the user edits them in the UI, dropping YAML comments — keep
  reasoning and leftovers in the draft, not in the pack.
- Don't change app code while building packs unless the user asks.
- Don't delete or hand-edit `data/game.json` during a game: it is the live score.
- Never commit anything from `data/` except `data/packs/demo.yaml` and `data/lobby.yaml`, and nothing
  from `drafts/*.yaml`:
  songs stay out of git. Don't force-add them.
