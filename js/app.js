import { PokeApiClient, ApiError } from "./api.js";
import { Store } from "./store.js";
import { PokedexUI } from "./ui.js";
import { debounce, idFromResourceUrl, editDistance } from "./utils.js";

const MAX_POKEMON_ID = 1025;
const SUGGESTION_LIMIT = 6;

class PokedexApp {
  constructor() {
    this.api = new PokeApiClient();
    this.store = new Store();
    this.ui = new PokedexUI(document);

    this.currentId = null;
    this.currentTypes = [];
    this.allNames = null; // populated lazily on first keystroke

    this._bindEvents();
    this.ui.renderRecents(this.store.recents, (item) => this.load(item.id));
    this.ui.renderFavorites(this.store.favorites, (item) => this.load(item.id));
  }

  _bindEvents() {
    const { el } = this.ui;

    el.form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.ui.hideSuggestions();
      this.load(el.input.value);
    });

    el.input.addEventListener(
      "input",
      debounce((e) => this._handleSuggestions(e.target.value), 180)
    );

    el.input.addEventListener("blur", () => {
      // Small delay so a suggestion's mousedown handler still fires first.
      setTimeout(() => this.ui.hideSuggestions(), 100);
    });

    el.prevBtn.addEventListener("click", () => this._step(-1));
    el.nextBtn.addEventListener("click", () => this._step(1));
    el.randomBtn.addEventListener("click", () => this._loadRandom());

    el.favBtn.addEventListener("click", () => this._toggleCurrentFavorite());

    document.getElementById("favToggle")?.addEventListener("click", () => {
      this.ui.toggleFavPanel();
    });

    document.addEventListener("keydown", (e) => this._handleShortcut(e));
  }

  _handleShortcut(e) {
    const typingInInput = document.activeElement === this.ui.el.input;

    if (e.key === "/" && !typingInInput) {
      e.preventDefault();
      this.ui.el.input.focus();
      return;
    }
    if (typingInInput) return; // don't hijack arrow keys while typing

    if (e.key === "ArrowLeft") this._step(-1);
    if (e.key === "ArrowRight") this._step(1);
    if (e.key.toLowerCase() === "r") this._loadRandom();
    if (e.key.toLowerCase() === "f") this._toggleCurrentFavorite();
  }

  async _handleSuggestions(rawValue) {
    const query = rawValue.trim().toLowerCase();
    if (!query) {
      this.ui.hideSuggestions();
      return;
    }

    if (!this.allNames) {
      try {
        this.allNames = await this.api.getAllNames(MAX_POKEMON_ID);
      } catch {
        return; // autocomplete is a nice-to-have; fail quietly
      }
    }

    const starting = this.allNames.filter((p) => p.name.startsWith(query));
    const ranked = starting.length
      ? starting
      : this.allNames
          .map((p) => ({ ...p, distance: editDistance(query, p.name.slice(0, query.length)) }))
          .sort((a, b) => a.distance - b.distance);

    this.ui.renderSuggestions(ranked.slice(0, SUGGESTION_LIMIT), (match) => {
      this.ui.el.input.value = match.name;
      this.load(match.id);
    });
  }

  async load(query) {
    if (query === "" || query === undefined || query === null) return;

    this.ui.setStatus("loading", "SCANNING…");
    this.ui.showPanel("idle");
    this.ui.setIdBadge("#…");

    try {
      const data = await this.api.getPokemon(query);
      this.currentId = data.id;
      this.currentTypes = data.types.map((t) => t.type.name);

      this.ui.renderPokemon(data, { isFavorite: this.store.isFavorite(data.id) });
      this.ui.setStatus("ok", "SCAN COMPLETE");

      this.store.addRecent({ id: data.id, name: data.name });
      this.ui.renderRecents(this.store.recents, (item) => this.load(item.id));

      // These two enrich the screen but shouldn't block the main render.
      this._loadEvolutionChain(data.id);
      this._loadWeaknesses(this.currentTypes);
    } catch (err) {
      this.currentId = null;
      const message =
        err instanceof ApiError && err.status === 404
          ? "NO DATA FOUND.\nCHECK SPELLING\nAND TRY AGAIN."
          : "CONNECTION ERROR.\nCHECK YOUR NETWORK\nAND RETRY.";
      this.ui.showError(message);
      this.ui.setStatus("error", "ERROR");
      this.ui.setIdBadge("#???");
    }
  }

  async _loadEvolutionChain(pokemonId) {
    try {
      const species = await this.api.getSpecies(pokemonId);
      const chainData = await this.api.getEvolutionChain(species.evolution_chain.url);
      const nodes = this._flattenChain(chainData.chain);

      // Fetch a small sprite for each node in the chain, in parallel.
      const withSprites = await Promise.all(
        nodes.map(async (node) => {
          try {
            const p = await this.api.getPokemon(node.id);
            return { ...node, sprite: p.sprites?.front_default };
          } catch {
            return node;
          }
        })
      );

      // Ignore stale responses if the user has since navigated elsewhere.
      if (this.currentId !== pokemonId) return;
      this.ui.renderEvolutionChain(withSprites, pokemonId, (id) => this.load(id));
    } catch {
      if (this.currentId === pokemonId) {
        this.ui.el.evolutionRow.innerHTML = `<span class="empty-note">Evolution data unavailable</span>`;
      }
    }
  }

  /** Flattens a (possibly branching) evolution chain into an ordered list. */
  _flattenChain(node, acc = []) {
    acc.push({ name: node.species.name, id: idFromResourceUrl(node.species.url) });
    node.evolves_to.forEach((child) => this._flattenChain(child, acc));
    return acc;
  }

  async _loadWeaknesses(typeNames) {
    const snapshotId = this.currentId;
    try {
      const weaknesses = await this.api.getWeaknesses(typeNames);
      if (this.currentId !== snapshotId) return;
      this.ui.renderWeaknesses(weaknesses);
    } catch {
      if (this.currentId === snapshotId) {
        this.ui.el.weaknessRow.innerHTML = `<span class="empty-note">Type data unavailable</span>`;
      }
    }
  }

  _step(direction) {
    if (!this.currentId) return;
    const target = Math.min(MAX_POKEMON_ID, Math.max(1, this.currentId + direction));
    this.load(target);
  }

  _loadRandom() {
    const randomId = Math.floor(Math.random() * MAX_POKEMON_ID) + 1;
    this.load(randomId);
  }

  _toggleCurrentFavorite() {
    if (!this.currentId) return;
    const name = this.ui.el.name.textContent;
    const isFavorite = this.store.toggleFavorite({ id: this.currentId, name });
    this.ui.setFavoriteButtonState(isFavorite);
    this.ui.renderFavorites(this.store.favorites, (item) => this.load(item.id));
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new PokedexApp();
  app.load(25); // Pikachu as the default starter
});
