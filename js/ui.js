import { padId, formatMeters, formatKg, titleCase, clamp } from "./utils.js";

const TYPE_COLORS = {
  normal: "#A8A77A", fire: "#EE8130", water: "#6390F0", electric: "#F7D02C",
  grass: "#7AC74C", ice: "#96D9D6", fighting: "#C22E28", poison: "#A33EA1",
  ground: "#E2BF65", flying: "#A98FF3", psychic: "#F95587", bug: "#A6B91A",
  rock: "#B6A136", ghost: "#735797", dragon: "#6F35FC", dark: "#705746",
  steel: "#B7B7CE", fairy: "#D685AD",
};

const STAT_LABELS = {
  hp: "HP", attack: "ATK", defense: "DEF",
  "special-attack": "SP.A", "special-defense": "SP.D", speed: "SPD",
};

/**
 * Owns every DOM read/write. Keeping this separate from app.js means
 * app.js only ever talks about *data*, never about elements — the two
 * layers can change independently.
 */
export class PokedexUI {
  constructor(root = document) {
    this.root = root;
    this.el = this._collectRefs();
    this._outsideClickHandler = null;
  }

  _collectRefs() {
    const q = (id) => this.root.getElementById(id);
    return {
      form: q("searchForm"),
      input: q("searchInput"),
      suggestions: q("suggestions"),
      prevBtn: q("prevBtn"),
      nextBtn: q("nextBtn"),
      randomBtn: q("randomBtn"),
      favBtn: q("favBtn"),
      favCount: q("favCount"),
      favPanel: q("favPanel"),
      favList: q("favList"),
      recentList: q("recentList"),
      light: q("mainLight"),
      status: q("pokeStatus"),
      idBadge: q("pokeId"),
      idleMsg: q("idleMsg"),
      errorMsg: q("errorMsg"),
      errorText: q("errorText"),
      result: q("result"),
      sprite: q("sprite"),
      name: q("pokeName"),
      typeRow: q("typeRow"),
      height: q("pokeHeight"),
      weight: q("pokeWeight"),
      abilities: q("pokeAbilities"),
      stats: q("pokeStats"),
      evolutionRow: q("evolutionRow"),
      weaknessRow: q("weaknessRow"),
    };
  }

  setStatus(state, label) {
    this.el.light.classList.remove("status-loading", "status-ok", "status-error");
    if (state) this.el.light.classList.add(`status-${state}`);
    this.el.status.textContent = label;
  }

  showPanel(panel) {
    this.el.idleMsg.hidden = panel !== "idle";
    this.el.errorMsg.hidden = panel !== "error";
    this.el.result.hidden = panel !== "result";
  }

  showError(message) {
    this.el.errorText.textContent = message;
    this.showPanel("error");
  }

  setIdBadge(text) {
    this.el.idBadge.textContent = text;
  }

  setFavoriteButtonState(isFavorite) {
    this.el.favBtn.classList.toggle("is-active", isFavorite);
    this.el.favBtn.textContent = isFavorite ? "★" : "☆";
    this.el.favBtn.setAttribute("aria-pressed", String(isFavorite));
  }

  renderPokemon(data, { isFavorite }) {
    this.setIdBadge(padId(data.id));
    this.el.name.textContent = data.name;
    this.setFavoriteButtonState(isFavorite);

    const artwork =
      data.sprites?.other?.["official-artwork"]?.front_default ||
      data.sprites?.front_default ||
      "";
    this.el.sprite.src = artwork;
    this.el.sprite.alt = data.name;

    this._renderTypes(data.types);
    this.el.height.textContent = formatMeters(data.height);
    this.el.weight.textContent = formatKg(data.weight);
    this._renderAbilities(data.abilities);
    this._renderStats(data.stats);

    // Evolution and weaknesses load asynchronously and separately —
    // clear them now so stale data from the previous Pokémon never lingers.
    this.el.evolutionRow.innerHTML = `<span class="loading-chip">Loading…</span>`;
    this.el.weaknessRow.innerHTML = `<span class="loading-chip">Loading…</span>`;

    this.showPanel("result");
  }

  _renderTypes(types) {
    this.el.typeRow.innerHTML = "";
    types.forEach(({ type }) => {
      const badge = document.createElement("span");
      badge.className = "type-badge";
      badge.textContent = type.name;
      badge.style.background = TYPE_COLORS[type.name] || "#777";
      this.el.typeRow.appendChild(badge);
    });
  }

  _renderAbilities(abilities) {
    this.el.abilities.innerHTML = "";
    abilities.forEach(({ ability, is_hidden }) => {
      const pill = document.createElement("span");
      pill.className = "ability-pill";
      pill.textContent = titleCase(ability.name);
      if (is_hidden) pill.classList.add("ability-pill--hidden");
      this.el.abilities.appendChild(pill);
    });
  }

  _renderStats(stats) {
    this.el.stats.innerHTML = "";
    stats.forEach(({ base_stat, stat }) => {
      const row = document.createElement("div");
      row.className = "stat-row";

      const label = document.createElement("span");
      label.className = "stat-label";
      label.textContent = STAT_LABELS[stat.name] || stat.name;

      const track = document.createElement("div");
      track.className = "stat-track";
      const fill = document.createElement("div");
      fill.className = "stat-fill";
      fill.style.width = `${clamp((base_stat / 180) * 100, 4, 100)}%`;
      track.appendChild(fill);

      const value = document.createElement("span");
      value.className = "stat-value";
      value.textContent = base_stat;

      row.append(label, track, value);
      this.el.stats.appendChild(row);
    });
  }

  renderEvolutionChain(nodes, currentId, onPick) {
    this.el.evolutionRow.innerHTML = "";
    if (nodes.length <= 1) {
      this.el.evolutionRow.innerHTML = `<span class="empty-note">No further evolutions</span>`;
      return;
    }
    nodes.forEach((node, index) => {
      if (index > 0) {
        const arrow = document.createElement("span");
        arrow.className = "evo-arrow";
        arrow.textContent = "→";
        this.el.evolutionRow.appendChild(arrow);
      }
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "evo-chip";
      if (node.id === currentId) chip.classList.add("evo-chip--active");
      chip.innerHTML = `
        <img src="${node.sprite || ""}" alt="${node.name}" loading="lazy" />
        <span>${titleCase(node.name)}</span>
      `;
      chip.addEventListener("click", () => onPick(node.id));
      this.el.evolutionRow.appendChild(chip);
    });
  }

  renderWeaknesses(weaknesses) {
    this.el.weaknessRow.innerHTML = "";
    if (!weaknesses.length) {
      this.el.weaknessRow.innerHTML = `<span class="empty-note">No notable weaknesses</span>`;
      return;
    }
    weaknesses.forEach(({ name, mult }) => {
      const badge = document.createElement("span");
      badge.className = "type-badge type-badge--weak";
      badge.style.background = TYPE_COLORS[name] || "#777";
      badge.textContent = `${name} ${mult}×`;
      this.el.weaknessRow.appendChild(badge);
    });
  }

  renderSuggestions(matches, onPick) {
    const { suggestions } = this.el;
    suggestions.innerHTML = "";
    if (!matches.length) {
      suggestions.hidden = true;
      return;
    }
    matches.forEach((match) => {
      const item = document.createElement("li");
      item.textContent = `${padId(match.id)}  ${titleCase(match.name)}`;
      item.addEventListener("mousedown", (e) => {
        // mousedown (not click) so it fires before the input's blur event
        e.preventDefault();
        onPick(match);
      });
      suggestions.appendChild(item);
    });
    suggestions.hidden = false;
  }

  hideSuggestions() {
    this.el.suggestions.hidden = true;
  }

  renderRecents(recents, onPick) {
    this._renderPickableList(this.el.recentList, recents, onPick, "No recent scans yet");
  }

  renderFavorites(favorites, onPick) {
    this.el.favCount.textContent = String(favorites.length);
    this._renderPickableList(this.el.favList, favorites, onPick, "No favorites yet — tap ☆ to add one");
  }

  _renderPickableList(container, items, onPick, emptyMessage) {
    container.innerHTML = "";
    if (!items.length) {
      container.innerHTML = `<li class="empty-note">${emptyMessage}</li>`;
      return;
    }
    items.forEach((item) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `${padId(item.id)} ${titleCase(item.name)}`;
      btn.addEventListener("click", () => onPick(item));
      li.appendChild(btn);
      container.appendChild(li);
    });
  }

  toggleFavPanel(forceState) {
    const isHidden = this.el.favPanel.hidden;
    const next = forceState ?? isHidden;
    this.el.favPanel.hidden = !next;
  }
}
