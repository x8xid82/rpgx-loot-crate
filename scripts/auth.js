import { MODULE_ID, getProtonToken } from "./settings.js";

export class LootCrateAuth {
  static #isPro        = false;
  static #protonOnline = false;
  static #checked      = false;

  static async init() { await this.checkProton(); }

  static async checkProton() {
    const ragUrl = game.settings.get(MODULE_ID, "ragUrl")?.trim();
    const token  = getProtonToken();

    if (!ragUrl) { this.#checked = true; return; }

    // ── Step 1: confirm the RAG server is running ─────────────────────────
    try {
      const ctrl = new AbortController();
      const tid  = setTimeout(() => ctrl.abort(), 4000);
      const ping = await fetch(`${ragUrl}/ping`, { signal: ctrl.signal });
      clearTimeout(tid);
      if (!ping.ok) { this.#checked = true; return; }
      this.#protonOnline = true;
    } catch {
      this.#isPro = false; this.#protonOnline = false; this.#checked = true;
      console.log("%c[RPGX Loot Crate] Proton RAG server: offline", "color:#d4a017;");
      return;
    }

    // ── Step 2: validate the Bearer token against a protected endpoint ────
    // The token is sourced from rpgx-ai if installed, otherwise from our own setting.
    // If the server accepts it (non-401), the user is a valid subscriber.
    if (token) {
      try {
        const ctrl  = new AbortController();
        const tid   = setTimeout(() => ctrl.abort(), 4000);
        const check = await fetch(`${ragUrl}/worlds`, {
          signal: ctrl.signal,
          headers: { "Authorization": `Bearer ${token}` },
        });
        clearTimeout(tid);
        // 401 = bad/missing token. Anything else (200, 404 for empty worlds) = token accepted.
        this.#isPro = check.status !== 401;
      } catch {
        this.#isPro = false;
      }
    } else {
      // No token configured — can't confirm subscription
      this.#isPro = false;
    }

    this.#checked = true;
    console.log(
      `%c[RPGX Loot Crate] Proton: ${this.#protonOnline ? "online" : "offline"} | PRO: ${this.#isPro}`,
      "color:#d4a017;"
    );
  }

  static async refreshStatus() {
    this.#checked = false; this.#isPro = false; this.#protonOnline = false;
    await this.checkProton();
  }

  static get isPro()        { return this.#isPro; }
  static get protonOnline() { return this.#protonOnline; }
  static get isChecked()    { return this.#checked; }
}
