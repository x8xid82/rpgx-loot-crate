import { LootCrateApp }    from "./loot-crate-app.js";
import { LootCrateAuth }   from "./auth.js";
import { LootCrateSocket, SocketTypes } from "./socket.js";
import { registerSettings, MODULE_ID } from "./settings.js";
import { PartyCrates }     from "./features/party-crates.js";
import { Trade }           from "./features/trade.js";
import { Craft }           from "./features/craft.js";

let _appInstance = null;

// ── init ─────────────────────────────────────────────────────────────────────

Hooks.once("init", () => {
  registerSettings();
});

// ── ready ─────────────────────────────────────────────────────────────────────

Hooks.once("ready", async () => {
  LootCrateSocket.register();

  // GM relay — players cannot write world-scoped settings directly;
  // they emit RELAY_SETTINGS_SET and the GM's client performs the actual write.
  LootCrateSocket.on(SocketTypes.RELAY_SETTINGS_SET, async (data) => {
    if (!game.user.isGM) return;
    try {
      await game.settings.set(MODULE_ID, data.key, data.value);
    } catch (e) {
      console.error("[RPGX Loot Crate] Settings relay failed:", e);
    }
  });

  // Non-GM players cannot delete items from actors they don't own.
  // They relay trade execution to the GM who has blanket permissions.
  LootCrateSocket.on(SocketTypes.RELAY_EXECUTE_TRADE, async (data) => {
    if (!game.user.isGM) return;
    try {
      const { Trade } = await import("./features/trade.js");
      await Trade._executeTransfer(data.sessionId);
    } catch (e) {
      console.error("[RPGX Loot Crate] Trade execution relay failed:", e);
    }
  });

  PartyCrates.registerSocketHandlers(() => _appInstance);
  Trade.registerSocketHandlers();
  Craft.registerSocketHandlers(() => _appInstance);

  // Refresh the open app on any world-state change so all clients stay in sync
  LootCrateSocket.on(SocketTypes.CRATE_UPDATED, () => {
    _appInstance?.refreshContent();
  });

  // Inject the button immediately — auth runs in the background.
  // The PRO gate is checked when the user opens the app, not at load time.
  _injectFloatingButton();
  LootCrateAuth.init(); // intentionally not awaited

  console.log(
    `%c[RPGX Loot Crate] v${game.modules.get("rpgx-loot-crate")?.version ?? "?"} loaded | PRO: ${LootCrateAuth.isPro}`,
    "color: #d4a017; font-weight: bold;"
  );
});

// ── Floating button ───────────────────────────────────────────────────────────

function _injectFloatingButton() {
  if (document.getElementById("rpgx-loot-crate-btn")) return;

  const btn = document.createElement("button");
  btn.id        = "rpgx-loot-crate-btn";
  btn.className = "rpgx-float-btn rpgx-loot-btn";
  btn.title     = "RPGX Loot Crate";
  btn.setAttribute("aria-label", "Open RPGX Loot Crate");
  btn.innerHTML = _chestSVG();

  btn.addEventListener("click", () => {
    if (!_appInstance || !_appInstance.rendered) {
      _appInstance = new LootCrateApp();
      _appInstance.render(true);
    } else if (_appInstance.minimized) {
      _appInstance.maximize();
    } else {
      _appInstance.close();
      _appInstance = null;
    }
  });

  document.body.appendChild(btn);
}

function _chestSVG() {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none">
      <rect x="2" y="11" width="20" height="11" rx="2" fill="#166534"/>
      <path d="M2 11 C2 7 4 4 12 4 C20 4 22 7 22 11 Z" fill="#15803d"/>
      <rect x="2" y="9.5" width="20" height="2.5" rx="0.5" fill="#22c55e"/>
      <rect x="9.5" y="12" width="5" height="5" rx="1" fill="#22c55e"/>
      <circle cx="12" cy="14.2" r="1.1" fill="#166534"/>
      <rect x="3" y="9.5" width="2" height="3" rx="0.5" fill="#22c55e"/>
      <rect x="19" y="9.5" width="2" height="3" rx="0.5" fill="#22c55e"/>
    </svg>
  `;
}
