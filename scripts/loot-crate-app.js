import { LootCrateAuth } from "./auth.js";
import { PartyCrates } from "./features/party-crates.js";
import { Trade }       from "./features/trade.js";
import { Craft }       from "./features/craft.js";
import { openCurrencyConfig } from "./currency-config.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class LootCrateApp extends HandlebarsApplicationMixin(ApplicationV2) {

  static DEFAULT_OPTIONS = {
    id: "rpgx-loot-crate-app",
    classes: ["rpgx-loot-crate-app", "rpgx-module-app"],
    window: {
      frame: true,
      positioned: true,
      title: "RPGX Loot Crate",
      resizable: true,
      minimizable: true,
    },
    position: { width: 660, height: 750, top: 80, left: 120 },
  };

  static PARTS = {
    shell: {
      template: "modules/rpgx-loot-crate/templates/main-panel.hbs",
      scrollable: [],
    },
  };

  // View state
  _activeTab  = "party-crates";
  _activeView = "list";
  _viewData   = {};

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  async _prepareContext(options) {
    return {
      activeTab:    this._activeTab,
      isPro:        LootCrateAuth.isPro,
      protonOnline: LootCrateAuth.protonOnline,
      isGM:         game.user.isGM,
    };
  }

  _onRender(context, options) {
    this.element.querySelectorAll(".lc-tab-btn[data-tab]").forEach(btn => {
      btn.addEventListener("click", e => this._switchTab(e.currentTarget.dataset.tab));
    });
    this.element.querySelector(".lc-currency-config-btn")?.addEventListener("click", () => {
      openCurrencyConfig();
    });
    this._renderContent();
  }

  // ── Content rendering ──────────────────────────────────────────────────────

  async _renderContent() {
    const el = this.element.querySelector(".lc-content-area");
    if (!el) return;

    const isPro = LootCrateAuth.isPro;

    if (this._activeTab === "craft" && !isPro) {
      el.innerHTML = this._proLockHTML(this._activeTab);
      el.querySelector(".lc-refresh-proton-btn")?.addEventListener("click", async () => {
        await LootCrateAuth.refreshStatus();
        this.render();
      });
      return;
    }

    let template, context;
    switch (this._activeTab) {
      case "party-crates":
        [template, context] = await PartyCrates.getView(this._activeView, this._viewData, isPro);
        break;
      case "trade":
        [template, context] = await Trade.getView(this._activeView, this._viewData, isPro);
        break;
      case "craft":
        [template, context] = await Craft.getView(this._activeView, this._viewData, isPro);
        break;
      default: return;
    }

    el.innerHTML = await foundry.applications.handlebars.renderTemplate(template, context);

    switch (this._activeTab) {
      case "party-crates": PartyCrates.activateListeners(el, this); break;
      case "trade":        Trade.activateListeners(el, this);       break;
      case "craft":        Craft.activateListeners(el, this);       break;
    }
  }

  // ── Navigation ─────────────────────────────────────────────────────────────

  _switchTab(tab) {
    this._activeTab  = tab;
    this._activeView = "list";
    this._viewData   = {};
    this.render();
  }

  /** Navigate to a different view within the active tab. */
  navigate(view, data = {}) {
    this._activeView = view;
    this._viewData   = data;
    // Craft form needs more height than the list view
    if (this._activeTab === "craft" && view === "form") {
      this.setPosition({ height: 700 });
    } else if (view === "list" || view === "") {
      this.setPosition({ height: 560 });
    }
    this._renderContent();
  }

  /** Re-render only the content area (after socket updates, etc.). */
  refreshContent() {
    this._renderContent();
  }

  // ── PRO lock HTML ──────────────────────────────────────────────────────────

  _proLockHTML(tab) {
    const labels = { trade: "Trade Items", craft: "Craft Item" };
    return `
      <div class="lc-pro-lock">
        <img src="modules/rpgx-loot-crate/images/rpgx-logo.png" class="lc-pro-logo" alt="RPGX Game Studios">
        <div class="lc-pro-lock-icon"><i class="fas fa-lock"></i></div>
        <h3>${labels[tab] ?? tab}: PRO Feature</h3>
        <p>This feature requires the <strong>RPGX Proton</strong> desktop application with an active Patreon subscription.</p>
        <div class="lc-pro-lock-actions">
          <a href="https://www.rpgxstudios.com" target="_blank" class="lc-btn lc-btn-gold">
            <i class="fas fa-download"></i> Download RPGX Proton Free
          </a>
          <a href="https://www.patreon.com/c/rpgxstudios" target="_blank" class="lc-btn lc-btn-patreon">
            <i class="fab fa-patreon"></i> Subscribe on Patreon
          </a>
        </div>
        <p class="lc-pro-lock-note">Already a subscriber? Make sure RPGX Proton is running and connected to your Patreon account.</p>
        <button class="lc-btn lc-btn-secondary lc-refresh-proton-btn">
          <i class="fas fa-sync-alt"></i> Retry Connection
        </button>
      </div>
    `;
  }
}
