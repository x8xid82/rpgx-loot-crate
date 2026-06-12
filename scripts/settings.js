export const MODULE_ID         = "rpgx-loot-crate";
export const FREE_CRATE_LIMIT  = 3;
export const FREE_TRADE_ITEM_LIMIT = 3;

// ── Model tier list — Phi4 family, matches RPGX AI Assistant ─────────────────
const MODEL_TIERS = [
  { label: "Lite (phi4-mini)",                value: "phi4-mini"           },
  { label: "Standard (phi4) ⭐",               value: "phi4"                },
  { label: "Enhanced (phi4-reasoning)",       value: "phi4-reasoning"      },
  { label: "Premium (phi4-reasoning:plus)",   value: "phi4-reasoning:plus" },
];

// ── Token helper — reads rpgx-ai first, falls back to own setting ─────────────
/**
 * Returns the active Proton RAG auth token.
 * Checks the RPGX AI Assistant module first so users with multiple RPGX
 * modules only need to configure the token in one place.
 */
export function getProtonToken() {
  try {
    const aiMod = game.modules.get("rpgx-ai");
    if (aiMod?.active) {
      const t = game.settings.get("rpgx-ai", "ragToken");
      if (t?.trim()) return t.trim();
    }
  } catch { /* rpgx-ai not configured yet */ }
  return game.settings.get(MODULE_ID, "ragToken")?.trim() || "";
}

// ── Context helpers — read rpgx-ai first, fall back to own settings ───────────
/**
 * Returns the active game system string.
 * Checks rpgx-ai first so the value stays in sync across modules.
 */
export function getGameSystem() {
  try {
    const aiMod = game.modules.get("rpgx-ai");
    if (aiMod?.active) {
      const v = game.settings.get("rpgx-ai", "gameSystem");
      if (v?.trim()) return v.trim();
    }
  } catch {}
  return game.settings.get(MODULE_ID, "gameSystem")?.trim() || "";
}

/**
 * Returns the active campaign genre string.
 * Checks rpgx-ai first. Genre governs narrative content and always wins
 * over game system for descriptive/flavour output.
 */
export function getCampaignGenre() {
  try {
    const aiMod = game.modules.get("rpgx-ai");
    if (aiMod?.active) {
      const v = game.settings.get("rpgx-ai", "campaignGenre");
      if (v?.trim()) return v.trim();
    }
  } catch {}
  return game.settings.get(MODULE_ID, "campaignGenre")?.trim() || "";
}

// ── Model dropdown enhancement ────────────────────────────────────────────────
function _enhanceModelInput(input) {
  if (!input || input.dataset.rpgxEnhanced) return;
  input.dataset.rpgxEnhanced = "true";

  const currentVal = input.value || "phi4";
  const isCustom   = !MODEL_TIERS.some(t => t.value === currentVal);

  const wrapper = document.createElement("div");
  wrapper.className = "rpgx-model-combo";

  const select = document.createElement("select");
  for (const tier of MODEL_TIERS) {
    const opt = document.createElement("option");
    opt.value       = tier.value;
    opt.textContent = tier.label;
    if (tier.value === currentVal) opt.selected = true;
    select.appendChild(opt);
  }
  const customOpt = document.createElement("option");
  customOpt.value       = "__custom__";
  customOpt.textContent = "Custom...";
  if (isCustom) customOpt.selected = true;
  select.appendChild(customOpt);

  const custom = document.createElement("input");
  custom.type          = "text";
  custom.placeholder   = "Enter model name (e.g. llama3, mistral:7b)";
  custom.value         = isCustom ? currentVal : "";
  custom.style.display = isCustom ? "block" : "none";

  wrapper.appendChild(select);
  wrapper.appendChild(custom);
  input.style.display = "none";
  input.parentNode.insertBefore(wrapper, input.nextSibling);

  select.addEventListener("change", () => {
    if (select.value === "__custom__") {
      custom.style.display = "block";
      custom.focus();
      input.value = custom.value;
    } else {
      custom.style.display = "none";
      input.value = select.value;
    }
    input.dispatchEvent(new Event("change"));
  });
  custom.addEventListener("input", () => {
    input.value = custom.value;
    input.dispatchEvent(new Event("change"));
  });
}

// ── Ethics card + bug report ──────────────────────────────────────────────────
function _ethicsCardHTML() {
  return `
    <div class="rpgx-ethics-card" style="
      background:#0b1120; border:1px solid #1e2c47; border-radius:6px;
      padding:14px 16px; margin-top:16px;
    ">
      <div style="text-align:center; color:#22c55e; font-size:0.69rem; font-weight:700;
        letter-spacing:.1em; text-transform:uppercase; margin-bottom:10px;">
        OUR COMMITMENT TO ETHICAL AI
      </div>
      <p style="font-size:0.78rem; color:#c5cee0; line-height:1.5; margin:0 0 10px 0;">
        RPGX Proton is built on the belief that AI should be a tool that serves people, not one
        that replaces them, exploits them, or extracts value from them without consent. Every
        design decision in this software reflects that belief.
      </p>
      <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:12px;">
        <div>
          <div style="color:#22c55e; font-size:0.68rem; font-weight:700; letter-spacing:.07em;
            text-transform:uppercase; margin-bottom:3px;">&#9679; ENVIRONMENTAL RESPONSIBILITY</div>
          <div style="font-size:0.76rem; color:#8e9bb5; line-height:1.45;">
            All inference runs locally on your hardware. No data is sent to external servers and
            no cloud compute is consumed on your behalf. The resources used are yours, and only yours.
          </div>
        </div>
        <div>
          <div style="color:#22c55e; font-size:0.68rem; font-weight:700; letter-spacing:.07em;
            text-transform:uppercase; margin-bottom:3px;">&#9679; HUMAN RIGHTS &amp; PRIVACY</div>
          <div style="font-size:0.76rem; color:#8e9bb5; line-height:1.45;">
            Your game data, your world lore, your players' stories -- none of it leaves your machine.
            We will never harvest, sell, or train on your content. What happens at your table stays
            at your table. RPGX Studios does not partner with, endorse, or support companies who
            permit their tools to be used in ways that threaten human civil rights.
          </div>
        </div>
        <div>
          <div style="color:#22c55e; font-size:0.68rem; font-weight:700; letter-spacing:.07em;
            text-transform:uppercase; margin-bottom:3px;">&#9679; CREATOR RIGHTS</div>
          <div style="font-size:0.76rem; color:#8e9bb5; line-height:1.45;">
            AI should amplify human creativity, not replace it. RPGX tools are built to help Game
            Masters bring their own ideas to life faster -- not to generate content that displaces
            the writers, artists, and designers who make this hobby worth loving.
          </div>
        </div>
      </div>
      <div style="font-size:0.7rem; color:#4a5a7a; text-align:center; margin-bottom:12px;">
        RPGX Studios | X8 Studios &middot; Fort Worth, TX &middot;
        <a href="https://www.rpgxstudios.com" target="_blank"
          style="color:#4a5a7a; text-decoration:underline;">RPGXStudios.com</a>
      </div>
      <button onclick="window.open('https://discord.gg/BAXavrCxyT','_blank')" style="
        width:100%; background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.3);
        border-radius:4px; color:#ef4444; padding:7px 14px; cursor:pointer;
        font-size:0.82rem; font-weight:600; display:flex; align-items:center;
        justify-content:center; gap:7px;
      ">
        <i class="fas fa-bug"></i> Report a Bug
      </button>
    </div>
  `;
}

// ── Settings render hooks ─────────────────────────────────────────────────────
for (const hookName of ["renderSettingsConfig", "renderPackageConfiguration", "renderSettings", "renderApplicationV2"]) {
  Hooks.on(hookName, (_app, html) => {
    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root) return;

    // Enhance model dropdown
    const input = root.querySelector(`[name="${MODULE_ID}.protonModel"]`);
    if (input) _enhanceModelInput(input);

    // Find our module's settings section
    const moduleSection =
      root.querySelector(`[data-module="${MODULE_ID}"], section[data-tab="${MODULE_ID}"]`)
      ?? Array.from(root.querySelectorAll("h2,h3"))
           .find(h => h.textContent.includes("RPGX Loot Crate"))
           ?.closest("section, div");

    if (moduleSection) {
      // Version badge at the top
      if (!moduleSection.querySelector(".rpgx-version-badge")) {
        const version = game.modules.get(MODULE_ID)?.version ?? "unknown";
        const badge = document.createElement("p");
        badge.className = "rpgx-version-badge";
        badge.style.cssText = "margin:4px 0 8px;font-size:0.78rem;opacity:0.55;";
        badge.textContent = `RPGX Loot Crate v${version}`;
        moduleSection.prepend(badge);
      }
      // Ethics card + bug button at the bottom
      if (!moduleSection.querySelector(".rpgx-ethics-card")) {
        moduleSection.insertAdjacentHTML("beforeend", _ethicsCardHTML());
      }
    }
  });
}

Hooks.once("ready", () => {
  // Enhance model dropdown via MutationObserver for late-render settings panels
  const observer = new MutationObserver(() => {
    const input = document.querySelector(`[name="${MODULE_ID}.protonModel"]`);
    if (input && !input.dataset.rpgxEnhanced) _enhanceModelInput(input);
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // Auto-import gameSystem and campaignGenre from rpgx-ai if our fields are blank.
  // Only runs once on ready; subsequent reads use getGameSystem()/getCampaignGenre()
  // which always check rpgx-ai live at call time.
  if (game.user.isGM) {
    const aiMod = game.modules.get("rpgx-ai");
    if (aiMod?.active) {
      try {
        if (!game.settings.get(MODULE_ID, "gameSystem")) {
          const v = game.settings.get("rpgx-ai", "gameSystem");
          if (v) game.settings.set(MODULE_ID, "gameSystem", v);
        }
        if (!game.settings.get(MODULE_ID, "campaignGenre")) {
          const v = game.settings.get("rpgx-ai", "campaignGenre");
          if (v) game.settings.set(MODULE_ID, "campaignGenre", v);
        }
      } catch { /* rpgx-ai settings not yet available */ }
    }
  }
});

// ── Setting registration ──────────────────────────────────────────────────────
export function registerSettings() {

  // ── Hidden world data ──────────────────────────────────────────────────────
  game.settings.register(MODULE_ID, "crates", {
    scope: "world", config: false, type: Array, default: [],
  });
  game.settings.register(MODULE_ID, "crafts", {
    scope: "world", config: false, type: Array, default: [],
  });
  game.settings.register(MODULE_ID, "tradeSessions", {
    scope: "world", config: false, type: Object, default: {},
  });
  game.settings.register(MODULE_ID, "currencies", {
    scope: "world",
    config: false,
    type: Array,
    default: [
      { key: "pp", label: "Platinum", abbr: "pp", systemPath: "system.currency.pp" },
      { key: "gp", label: "Gold",     abbr: "gp", systemPath: "system.currency.gp" },
      { key: "ep", label: "Electrum", abbr: "ep", systemPath: "system.currency.ep" },
      { key: "sp", label: "Silver",   abbr: "sp", systemPath: "system.currency.sp" },
      { key: "cp", label: "Copper",   abbr: "cp", systemPath: "system.currency.cp" },
    ],
  });

  // ── Proton / AI ────────────────────────────────────────────────────────────
  // Legacy — hidden. RAG Server URL is the active field for Proton v3+.
  game.settings.register(MODULE_ID, "protonUrl", {
    name: "RPGX Proton URL (legacy)",
    hint: "Legacy field. Set your RAG Server URL instead.",
    scope: "world",
    config: false,
    type: String,
    default: "http://127.0.0.1:3033",
  });
  game.settings.register(MODULE_ID, "protonModel", {
    name: "AI Language Model",
    hint: "Ollama model used for AI item generation. Must be installed in Proton. Lite (phi4-mini) = 4-6GB RAM | Standard (phi4) = 8-12GB RAM | Enhanced (phi4-reasoning) = 12GB+ RAM | Premium (phi4-reasoning:plus) = 16GB+ RAM.",
    scope: "world",
    config: true,
    type: String,
    default: "phi4",
  });

  // ── RAG Server ─────────────────────────────────────────────────────────────
  game.settings.register(MODULE_ID, "ragUrl", {
    name: "RAG Server URL",
    hint: "URL of your RPGX RAG server. Default is http://127.0.0.1:3033 — only change this if you have configured Proton to use a different port.",
    scope: "world",
    config: true,
    type: String,
    default: "http://127.0.0.1:3033",
  });
  game.settings.register(MODULE_ID, "ragToken", {
    name: "Proton RAG Auth Token",
    hint: "Authentication token for RPGX Proton. Must match the token shown in the Proton app settings. If the RPGX AI Assistant module is also installed, its token is used automatically — you only need to set this if Loot Crate is your only RPGX module.",
    scope: "world",
    config: true,
    type: String,
    default: "",
  });

  // ── Campaign context ───────────────────────────────────────────────────────
  game.settings.register(MODULE_ID, "gameSystem", {
    name: "Game System",
    hint: "The rule system your game runs on. Used by AI item generation to keep mechanics accurate. Examples: D&D 5E (2024), Pathfinder 2E, Shadowrun 6E, Homebrew, etc.",
    scope: "world",
    config: true,
    type: String,
    default: "",
  });
  game.settings.register(MODULE_ID, "campaignGenre", {
    name: "Campaign Genre",
    hint: "The mood and setting of your campaign. Genre governs narrative content — world, tone, flavour, and item descriptions. Genre always wins over game system for descriptive output. Examples: Modern Horror, Dark Fantasy, Futuristic Cyberpunk, Pirate Adventure, etc.",
    scope: "world",
    config: true,
    type: String,
    default: "",
  });

  // ── General ────────────────────────────────────────────────────────────────
  game.settings.register(MODULE_ID, "confirmDelete", {
    name: "Confirm Crate Deletion",
    hint: "Require typing the crate name to confirm deletion.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

}
