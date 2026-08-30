# Pokédex

A working, retro-styled Pokédex built with vanilla HTML, CSS, and JavaScript (ES modules) — no frameworks, no build step, no API key. Live data comes from [PokéAPI](https://pokeapi.co/).

![status](https://img.shields.io/badge/status-working-brightgreen)

## Features

- 🔍 Search by name or National Dex number, with **live autocomplete** (prefix match, falls back to fuzzy edit-distance ranking)
- ◀️ ▶️ Step to the previous/next Pokémon, or 🎲 pull a random one
- ⭐ **Favorites** and **recent scans**, persisted to `localStorage`
- 🧬 **Evolution chain** — click any stage to jump straight to it
- 🛡️ **Type weaknesses**, computed from the type damage-relations endpoint
- ⌨️ Keyboard shortcuts: `/` focus search, `←`/`→` prev/next, `R` random, `F` favorite
- In-memory response caching + request de-duplication, so re-visiting a Pokémon never re-fetches it

## Running it locally

Static files only — but ES modules need to be served over HTTP (they won't run from `file://`):

```bash
git clone https://github.com/YOUR-USERNAME/pokedex.git
cd pokedex
python3 -m http.server 8000
# visit http://localhost:8000
```

## Project structure

```
pokedex/
├── index.html
├── style.css
├── js/
│   ├── app.js      # controller: wires api + store + ui, event/keyboard handling
│   ├── api.js       # PokeApiClient — fetch, caching, weaknesses lookup
│   ├── store.js      # localStorage-backed favorites & recent searches
│   ├── ui.js        # all DOM rendering, isolated from app logic
│   └── utils.js      # formatting, debounce, edit-distance, small helpers
└── README.md
```

**Why split it up?** `app.js` never touches the DOM directly, and `ui.js` never talks to the network — each module has one job, which makes it easy to change how data is fetched without touching how it's rendered, or vice versa.

## Data source

All Pokémon, species, evolution, and type data comes from the free [PokéAPI](https://pokeapi.co/docs/v2) REST API.

## Ideas to extend

- Add move lists per Pokémon
- Add a compare-two-Pokémon view (stat radar chart)
- Add sound effects (classic Pokédex cry / scan sound)
- Add a dark/night mode toggle
- Cache API responses in `localStorage` too, for full offline support
