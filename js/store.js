const FAVORITES_KEY = "pokedex:favorites";
const RECENTS_KEY = "pokedex:recents";
const RECENTS_LIMIT = 8;

/**
 * Persists favorites and recent-search history to localStorage.
 * All reads/writes are wrapped in try/catch since storage can be
 * unavailable (private browsing, disabled cookies, etc.) — in that
 * case the app should keep working, just without persistence.
 */
export class Store {
  constructor() {
    this.favorites = this._load(FAVORITES_KEY, []);
    this.recents = this._load(RECENTS_KEY, []);
  }

  _load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  _save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage unavailable — fail silently, app still works this session.
    }
  }

  isFavorite(id) {
    return this.favorites.some((f) => f.id === id);
  }

  toggleFavorite({ id, name }) {
    this.favorites = this.isFavorite(id)
      ? this.favorites.filter((f) => f.id !== id)
      : [...this.favorites, { id, name }];
    this._save(FAVORITES_KEY, this.favorites);
    return this.isFavorite(id);
  }

  addRecent({ id, name }) {
    this.recents = [{ id, name }, ...this.recents.filter((r) => r.id !== id)].slice(
      0,
      RECENTS_LIMIT
    );
    this._save(RECENTS_KEY, this.recents);
  }
}
