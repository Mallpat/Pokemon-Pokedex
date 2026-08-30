const API_BASE = "https://pokeapi.co/api/v2/";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/**
 * Thin wrapper around the PokéAPI REST endpoints.
 * Every GET is memoized in-memory so re-visiting a Pokémon
 * (prev/next, favorites, evolution links) never re-fetches it.
 */
export class PokeApiClient {
  constructor() {
    this._cache = new Map();
    this._inflight = new Map();
    this._allNamesPromise = null;
  }

  async _getJSON(url) {
    if (this._cache.has(url)) return this._cache.get(url);

    // Coalesce duplicate concurrent requests for the same URL.
    if (this._inflight.has(url)) return this._inflight.get(url);

    const request = fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new ApiError(`Request failed with status ${res.status}`, res.status);
        }
        return res.json();
      })
      .then((data) => {
        this._cache.set(url, data);
        this._inflight.delete(url);
        return data;
      })
      .catch((err) => {
        this._inflight.delete(url);
        throw err;
      });

    this._inflight.set(url, request);
    return request;
  }

  getPokemon(query) {
    const normalized = String(query).trim().toLowerCase();
    if (!normalized) return Promise.reject(new ApiError("Empty query", 400));
    return this._getJSON(`${API_BASE}pokemon/${normalized}`);
  }

  getSpecies(idOrName) {
    return this._getJSON(`${API_BASE}pokemon-species/${idOrName}`);
  }

  getEvolutionChain(url) {
    return this._getJSON(url);
  }

  getType(name) {
    return this._getJSON(`${API_BASE}type/${name}`);
  }

  /** Lazily fetches and caches the full list of Pokémon names, used for autocomplete. */
  async getAllNames(limit = 1025) {
    if (!this._allNamesPromise) {
      this._allNamesPromise = this._getJSON(`${API_BASE}pokemon?limit=${limit}`).then((data) =>
        data.results.map((entry, index) => ({ name: entry.name, id: index + 1 }))
      );
    }
    return this._allNamesPromise;
  }

  /**
   * Merges the damage_relations of every type a Pokémon has, returning
   * the set of types it takes super-effective (2x or 4x) damage from.
   */
  async getWeaknesses(typeNames) {
    const typeData = await Promise.all(typeNames.map((name) => this.getType(name)));
    const multipliers = new Map();

    for (const type of typeData) {
      const relations = type.damage_relations;
      for (const t of relations.double_damage_from) {
        multipliers.set(t.name, (multipliers.get(t.name) || 1) * 2);
      }
      for (const t of relations.half_damage_from) {
        multipliers.set(t.name, (multipliers.get(t.name) || 1) * 0.5);
      }
      for (const t of relations.no_damage_from) {
        multipliers.set(t.name, 0);
      }
    }

    return [...multipliers.entries()]
      .filter(([, mult]) => mult > 1)
      .sort((a, b) => b[1] - a[1])
      .map(([name, mult]) => ({ name, mult }));
  }
}
