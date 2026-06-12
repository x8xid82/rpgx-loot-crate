import { MODULE_ID, FREE_TRADE_ITEM_LIMIT } from "../settings.js";
import { generateId, getOwnedActorsInScene, getAllActorsInScene, getActorOwnerUser, sendChatCard, saveWorldSetting, deductActorCurrency, addActorCurrency } from "../helpers.js";
import { LootCrateSocket, SocketTypes } from "../socket.js";
import { LootCrateAuth } from "../auth.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

// ── Live trade screen (one per active session) ────────────────────────────────

class TradeScreenApp extends HandlebarsApplicationMixin(ApplicationV2) {

  static DEFAULT_OPTIONS = {
    id: "rpgx-trade-screen",
    classes: ["rpgx-loot-crate-app", "rpgx-trade-screen-app"],
    window: { frame: true, positioned: true, title: "Trade in Progress", resizable: false, minimizable: false },
    position: { width: 600, height: 540 },
  };

  static PARTS = {
    screen: { template: "modules/rpgx-loot-crate/templates/trade/trade-screen.hbs" },
  };

  #sessionId;
  #myActorId;
  #isInitiator;

  constructor(sessionId, myActorId, isInitiator) {
    super();
    this.#sessionId    = sessionId;
    this.#myActorId    = myActorId;
    this.#isInitiator  = isInitiator;
  }

  async _prepareContext() {
    const session    = Trade.getSession(this.#sessionId);
    if (!session) return { error: true };

    const myItems    = this.#isInitiator ? session.initiatorItems : session.targetItems;
    const theirItems = this.#isInitiator ? session.targetItems    : session.initiatorItems;
    const myConfirmed    = this.#isInitiator ? session.initiatorConfirmed : session.targetConfirmed;
    const theirConfirmed = this.#isInitiator ? session.targetConfirmed    : session.initiatorConfirmed;
    const bothConfirmed  = session.initiatorConfirmed && session.targetConfirmed;

    const myActorId    = this.#isInitiator ? session.initiatorActorId : session.targetActorId;
    const theirActorId = this.#isInitiator ? session.targetActorId    : session.initiatorActorId;

    const myActor    = game.actors.get(myActorId);
    const theirActor = game.actors.get(theirActorId);

    const currencies    = game.settings.get(MODULE_ID, "currencies") || [];
    const rawMyCur      = this.#isInitiator ? (session.initiatorCurrency || {}) : (session.targetCurrency    || {});
    const rawTheirCur   = this.#isInitiator ? (session.targetCurrency    || {}) : (session.initiatorCurrency || {});

    // Build display-ready arrays with guaranteed numeric values
    const myCurrencyDisplay    = currencies.map(c => ({ key: c.key, abbr: c.abbr, value: rawMyCur[c.key]    || 0 }));
    const theirCurrencyDisplay = currencies.map(c => ({ key: c.key, abbr: c.abbr, value: rawTheirCur[c.key] || 0 }));
    const theirHasCurrency     = theirCurrencyDisplay.some(c => c.value > 0);

    return {
      session: { ...session, myItems, theirItems },
      myActor:    myActor    ? { id: myActor.id,    name: myActor.name,    img: myActor.img }    : null,
      theirActor: theirActor ? { id: theirActor.id, name: theirActor.name, img: theirActor.img } : null,
      myConfirmed,
      theirConfirmed,
      bothConfirmed,
      currencies,
      myCurrencyDisplay,
      theirCurrencyDisplay,
      theirHasCurrency,
      isPro:     LootCrateAuth.isPro,
      itemCount: myItems.length,
    };
  }

  _onRender(context, options) {
    this._bindListeners();

    // Real-time socket hooks (re-registered on each render)
    LootCrateSocket.on(SocketTypes.TRADE_UPDATE, d => {
      if (d.sessionId === this.#sessionId) this.render();
    });
    LootCrateSocket.on(SocketTypes.TRADE_COMPLETE, d => {
      if (d.sessionId === this.#sessionId) { ui.notifications.info("Trade completed!"); this.close(); }
    });
    LootCrateSocket.on(SocketTypes.TRADE_CANCEL, d => {
      if (d.sessionId === this.#sessionId) { ui.notifications.warn("Trade was cancelled."); this.close(); }
    });
  }

  _bindListeners() {
    const el = this.element;

    // A — Actor name/avatar click opens character sheet (tries to land on inventory tab)
    el.querySelectorAll(".lc-actor-sheet-link").forEach(h => {
      h.addEventListener("click", async () => {
        const actor = game.actors.get(h.dataset.actorId);
        if (!actor) return;
        const sheet = actor.sheet;
        await sheet.render(true);
        // Best-effort: navigate to the inventory tab after the sheet renders.
        // Works for dnd5e ("inventory") and many other systems. Silently
        // does nothing if the tab doesn't exist in the active game system.
        requestAnimationFrame(() => {
          const tabEl = sheet.element?.querySelector('[data-tab="inventory"]')
                     ?? sheet.element?.querySelector('[data-tab="items"]')
                     ?? sheet.element?.querySelector('[data-tab="equipment"]');
          tabEl?.click();
        });
      });
    });

    // Drop items onto my side
    const dz = el.querySelector("#lc-my-item-drop-zone");
    if (dz) {
      dz.addEventListener("dragover", e => { e.preventDefault(); dz.classList.add("lc-drag-over"); });
      dz.addEventListener("dragleave", () => dz.classList.remove("lc-drag-over"));
      dz.addEventListener("drop", async e => {
        e.preventDefault();
        dz.classList.remove("lc-drag-over");
        await this._handleItemDrop(e);
      });
    }

    // B — Remove item: save + self-render (socket won't deliver back to sender)
    el.querySelectorAll(".lc-trade-remove-item").forEach(btn => {
      btn.addEventListener("click", async () => {
        await Trade.removeMyItem(this.#sessionId, this.#isInitiator, parseInt(btn.dataset.idx));
        this.render(); // B fix: re-render self
      });
    });

    // Confirm my offer — await so render sees the updated session
    el.querySelector("#lc-trade-confirm-btn")?.addEventListener("click", async () => {
      await Trade.confirmSide(this.#sessionId, this.#isInitiator);
      this.render();
    });

    // D — Unconfirm (edit offer) — can be multiple buttons (body + footer)
    el.querySelectorAll(".lc-trade-edit-offer-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        await Trade.unconfirmSide(this.#sessionId, this.#isInitiator);
        this.render();
      });
    });

    // C — Accept trade (appears only when both confirmed)
    el.querySelector("#lc-trade-accept-btn")?.addEventListener("click", () =>
      Trade.acceptFinalTrade(this.#sessionId)
    );

    // Cancel trade
    el.querySelector(".lc-trade-cancel-btn")?.addEventListener("click", () =>
      Trade.cancelTrade(this.#sessionId)
    );

    // Currency inputs — save on change (fires when value changes and field blurs)
    const currencyInputs = el.querySelectorAll(".lc-trade-currency-input");
    if (currencyInputs.length) {
      let _currTimer = null;
      const saveCurrency = () => {
        clearTimeout(_currTimer);
        _currTimer = setTimeout(async () => {
          const obj = {};
          currencyInputs.forEach(i => { obj[i.dataset.key] = Math.max(0, parseInt(i.value) || 0); });
          await Trade.updateMyCurrency(this.#sessionId, this.#isInitiator, obj);
          // Don't self-render — values are already in the DOM and re-rendering would
          // interrupt typing. TRADE_UPDATE socket will update the other party.
        }, 150);
      };
      currencyInputs.forEach(inp => {
        inp.addEventListener("change", saveCurrency);
        inp.addEventListener("blur",   saveCurrency);
      });
    }
  }

  async _handleItemDrop(e) {
    let data;
    try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
    if (data.type !== "Item") return;

    const session = Trade.getSession(this.#sessionId);
    if (!session) return;

    const myItems = this.#isInitiator ? session.initiatorItems : session.targetItems;
    if (!LootCrateAuth.isPro && myItems.length >= FREE_TRADE_ITEM_LIMIT) {
      ui.notifications.warn(`Free tier allows up to ${FREE_TRADE_ITEM_LIMIT} items per side. Upgrade to PRO for unlimited.`);
      return;
    }

    const item = await fromUuid(data.uuid);
    if (!item) return;

    await Trade.addMyItem(this.#sessionId, this.#isInitiator, {
      id:            item.id,
      name:          item.name,
      img:           item.img,
      type:          item.type,
      uuid:          data.uuid,
      parentActorId: item.parent?.id ?? null,
      data:          item.toObject(),
    });
    this.render(); // B fix: socket doesn't deliver to sender, so re-render self
  }

  async close(options = {}) {
    LootCrateSocket.off(SocketTypes.TRADE_UPDATE);
    LootCrateSocket.off(SocketTypes.TRADE_COMPLETE);
    LootCrateSocket.off(SocketTypes.TRADE_CANCEL);
    return super.close(options);
  }
}

// ── Incoming trade request dialog ─────────────────────────────────────────────

function _showTradeRequestDialog(sessionId, fromName, toName, toActorId) {
  new Dialog({
    title: "Trade Request",
    content: `
      <div style="text-align:center; padding: 8px 0 4px 0;">
        <p style="margin:0 0 4px 0; font-size:0.9rem;">
          <strong>${fromName}</strong> wants to trade with <strong>${toName}</strong>.
        </p>
      </div>
    `,
    buttons: {
      accept: {
        icon:  '<i class="fas fa-handshake"></i>',
        label: "Accept",
        callback: () => Trade.acceptTrade(sessionId, toActorId),
      },
      decline: {
        icon:  '<i class="fas fa-times"></i>',
        label: "Decline",
        callback: () => Trade.declineTrade(sessionId),
      },
    },
    default: "accept",
  }, { width: 360 }).render(true);
}

// ── Active screen registry ────────────────────────────────────────────────────
const _screens = {};

// ── Trade class ───────────────────────────────────────────────────────────────

export class Trade {

  // ── Session access ─────────────────────────────────────────────────────────

  static getSession(id) {
    return (game.settings.get(MODULE_ID, "tradeSessions") || {})[id] ?? null;
  }

  static async _saveSession(session) {
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    all[session.id] = session;
    await saveWorldSetting("tradeSessions", all);
  }

  static async _deleteSession(id) {
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    delete all[id];
    await saveWorldSetting("tradeSessions", all);
  }

  // ── Socket registration ────────────────────────────────────────────────────

  static registerSocketHandlers() {
    LootCrateSocket.on(SocketTypes.TRADE_REQUEST, async d => {
      // Route to the specific target user if known (non-GM player-owned character).
      // If no userId is set the target is a GM-controlled actor — only that GM sees it.
      if (d.targetUserId) {
        if (game.user.id !== d.targetUserId) return;
      } else {
        // targetUserId was not resolved at send-time (ownership lookup failed).
        // Fall back to actor ownership check on the receiving end.
        const actor = game.actors.get(d.targetActorId);
        if (!actor?.isOwner) return;
        // Still skip the GM if a non-GM player owns the actor —
        // they should have caught it via targetUserId. If we're here with
        // a GM client, it's a genuinely GM-owned actor.
        if (game.user.isGM) {
          const hasPlayerOwner = game.users.some(u => !u.isGM &&
            (u.character?.id === actor.id || (actor.ownership?.[u.id] ?? 0) >= 3));
          if (hasPlayerOwner) return;
        }
      }
      _showTradeRequestDialog(d.sessionId, d.fromActorName, d.toActorName, d.targetActorId);
    });

    LootCrateSocket.on(SocketTypes.TRADE_ACCEPT, async d => {
      const session = Trade.getSession(d.sessionId);
      if (!session) return;
      // Route back to the specific initiator only.
      if (session.initiatorUserId) {
        if (game.user.id !== session.initiatorUserId) return;
      } else {
        // Fallback: ownership check on receiving end
        const initiatorActor = game.actors.get(session.initiatorActorId);
        if (!initiatorActor?.isOwner) return;
        if (game.user.isGM) {
          const hasPlayerOwner = game.users.some(u => !u.isGM &&
            (u.character?.id === initiatorActor.id || (initiatorActor.ownership?.[u.id] ?? 0) >= 3));
          if (hasPlayerOwner) return;
        }
      }
      const screen = new TradeScreenApp(d.sessionId, session.initiatorActorId, true);
      _screens[d.sessionId] = screen;
      screen.render(true);
    });

    LootCrateSocket.on(SocketTypes.TRADE_DECLINE, d => {
      // Only notify the initiator — use userId if available to avoid GM spam.
      if (d.initiatorUserId) {
        if (game.user.id !== d.initiatorUserId) return;
      } else {
        if (game.user.isGM) return;
        const initiatorActor = game.actors.get(d.initiatorActorId);
        if (!initiatorActor?.isOwner) return;
      }
      ui.notifications.warn(`${d.toActorName} declined your trade request.`);
      sendChatCard(`<i class="fas fa-times"></i> <strong>${d.toActorName}</strong> declined the trade request from <strong>${d.fromActorName}</strong>.`);
    });
  }

  // ── View builder ───────────────────────────────────────────────────────────

  static async getView(view, data, isPro) {
    const myActors  = getOwnedActorsInScene().map(a => ({ id: a.id, name: a.name, img: a.img }));
    const allActors = getAllActorsInScene().map(a => ({ id: a.id, name: a.name, img: a.img }));
    return [
      "modules/rpgx-loot-crate/templates/trade/trade-select.hbs",
      { myActors, allActors, isPro, freeLimit: FREE_TRADE_ITEM_LIMIT },
    ];
  }

  static activateListeners(html, app) {
    const mySelect     = html.querySelector("#lc-trade-my-actor");
    const targetSelect = html.querySelector("#lc-trade-target-actor");
    const reqBtn       = html.querySelector("#lc-trade-request-btn");

    // Rebuild target options excluding whatever is selected as "My Character"
    const allOptions = Array.from(targetSelect?.options ?? []).map(o => ({
      value: o.value, text: o.textContent,
    }));

    const refreshTargets = () => {
      if (!targetSelect) return;
      const myId   = mySelect?.value;
      const prevId = targetSelect.value;
      targetSelect.innerHTML = `<option value="">— Select target character —</option>` +
        allOptions
          .filter(o => o.value && o.value !== myId)
          .map(o => `<option value="${o.value}" ${o.value === prevId ? "selected" : ""}>${o.text}</option>`)
          .join("");
    };

    const check = () => {
      if (reqBtn) reqBtn.disabled = !mySelect?.value || !targetSelect?.value;
    };

    mySelect?.addEventListener("change", () => { refreshTargets(); check(); });
    targetSelect?.addEventListener("change", check);

    // Run once on load so initial state is correct
    refreshTargets();
    check();

    reqBtn?.addEventListener("click", () => {
      if (mySelect.value && targetSelect.value) Trade.requestTrade(mySelect.value, targetSelect.value);
    });
  }

  // ── Trade actions ──────────────────────────────────────────────────────────

  static async requestTrade(myActorId, targetActorId) {
    const myActor     = game.actors.get(myActorId);
    const targetActor = game.actors.get(targetActorId);
    if (!myActor || !targetActor) return;

    const sessionId = generateId();
    await this._saveSession({
      id: sessionId,
      initiatorActorId: myActorId,    initiatorUserId: game.user.id,
      targetActorId,                  targetUserId: getActorOwnerUser(targetActor)?.id ?? null,
      initiatorItems: [],             targetItems: [],
      initiatorCurrency: {},          targetCurrency: {},
      initiatorConfirmed: false,      targetConfirmed: false,
      status: "pending",              createdAt: Date.now(),
    });

    LootCrateSocket.emit(SocketTypes.TRADE_REQUEST, {
      sessionId,
      initiatorActorId: myActorId,
      fromActorName: myActor.name,
      targetActorId,
      toActorName: targetActor.name,
    });

    ui.notifications.info(`Trade request sent to ${targetActor.name}.`);
  }

  static async acceptTrade(sessionId, myActorId) {
    const all     = game.settings.get(MODULE_ID, "tradeSessions") || {};
    const session = all[sessionId];
    if (!session) return;
    session.status = "active";
    await saveWorldSetting("tradeSessions", all);

    const screen = new TradeScreenApp(sessionId, myActorId, false);
    _screens[sessionId] = screen;
    screen.render(true);

    // Tell initiator to open their screen
    LootCrateSocket.emit(SocketTypes.TRADE_ACCEPT, { sessionId });
  }

  static async declineTrade(sessionId) {
    const session = this.getSession(sessionId);
    if (!session) return;
    await this._deleteSession(sessionId);
    const fromActor = game.actors.get(session.initiatorActorId);
    const toActor   = game.actors.get(session.targetActorId);
    LootCrateSocket.emit(SocketTypes.TRADE_DECLINE, {
      sessionId,
      initiatorActorId: session.initiatorActorId,
      initiatorUserId:  session.initiatorUserId,
      fromActorName: fromActor?.name ?? "Unknown",
      toActorName:   toActor?.name   ?? "Unknown",
    });
  }

  static async addMyItem(sessionId, isInitiator, itemData) {
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    const s   = all[sessionId];
    if (!s) return;
    if (isInitiator) s.initiatorItems.push(itemData);
    else             s.targetItems.push(itemData);
    await saveWorldSetting("tradeSessions", all);
    LootCrateSocket.emit(SocketTypes.TRADE_UPDATE, { sessionId });
  }

  static async removeMyItem(sessionId, isInitiator, idx) {
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    const s   = all[sessionId];
    if (!s) return;
    if (isInitiator) { s.initiatorItems.splice(idx, 1); s.initiatorConfirmed = false; }
    else             { s.targetItems.splice(idx, 1);    s.targetConfirmed    = false; }
    await saveWorldSetting("tradeSessions", all);
    LootCrateSocket.emit(SocketTypes.TRADE_UPDATE, { sessionId });
  }

  static async updateMyCurrency(sessionId, isInitiator, currencyObj) {
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    const s   = all[sessionId];
    if (!s) return;
    if (isInitiator) s.initiatorCurrency = currencyObj;
    else             s.targetCurrency    = currencyObj;
    await saveWorldSetting("tradeSessions", all);
    LootCrateSocket.emit(SocketTypes.TRADE_UPDATE, { sessionId });
  }

  static async confirmSide(sessionId, isInitiator) {
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    const s   = all[sessionId];
    if (!s) return;
    if (isInitiator) s.initiatorConfirmed = true;
    else             s.targetConfirmed    = true;
    await saveWorldSetting("tradeSessions", all);
    // Use TRADE_UPDATE only — both screens re-render and show
    // "Accept Trade" button when bothConfirmed is true.
    LootCrateSocket.emit(SocketTypes.TRADE_UPDATE, { sessionId });
  }

  // D — Undo a confirm so the player can edit their offer
  static async unconfirmSide(sessionId, isInitiator) {
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    const s   = all[sessionId];
    if (!s) return;
    if (isInitiator) s.initiatorConfirmed = false;
    else             s.targetConfirmed    = false;
    await saveWorldSetting("tradeSessions", all);
    LootCrateSocket.emit(SocketTypes.TRADE_UPDATE, { sessionId });
  }

  // C — Called when a player clicks "Accept Trade" (only shown when both confirmed)
  static async acceptFinalTrade(sessionId) {
    const session = this.getSession(sessionId);
    if (!session) return;
    if (!session.initiatorConfirmed || !session.targetConfirmed) {
      ui.notifications.warn("Both parties must confirm before the trade can be accepted.");
      return;
    }
    // Guard against double-clicks: mark as executing immediately
    const all = game.settings.get(MODULE_ID, "tradeSessions") || {};
    const s   = all[sessionId];
    if (!s || s.status === "executing") return;
    s.status = "executing";
    await saveWorldSetting("tradeSessions", all);

    if (game.user.isGM) {
      // GM has permission to delete items on any actor
      await this._executeTransfer(sessionId);
    } else {
      // Non-GM: relay to GM who has blanket item-delete permissions
      LootCrateSocket.emit(SocketTypes.RELAY_EXECUTE_TRADE, { sessionId });
    }
  }

  static async cancelTrade(sessionId) {
    await this._deleteSession(sessionId);
    LootCrateSocket.emit(SocketTypes.TRADE_CANCEL, { sessionId });
  }

  static async _executeTransfer(sessionId) {
    const session = this.getSession(sessionId);
    if (!session) return;

    const initiator = game.actors.get(session.initiatorActorId);
    const target    = game.actors.get(session.targetActorId);
    if (!initiator || !target) return;

    // Move initiator's offered items to target
    for (const i of session.initiatorItems) {
      if (i.parentActorId) await game.actors.get(i.parentActorId)?.items.get(i.id)?.delete();
      await target.createEmbeddedDocuments("Item", [i.data]);
    }

    // Move target's offered items to initiator
    for (const i of session.targetItems) {
      if (i.parentActorId) await game.actors.get(i.parentActorId)?.items.get(i.id)?.delete();
      await initiator.createEmbeddedDocuments("Item", [i.data]);
    }

    // Transfer initiator's offered currency to target
    const initCur = session.initiatorCurrency || {};
    if (Object.values(initCur).some(v => v > 0)) {
      await deductActorCurrency(initiator, initCur);
      await addActorCurrency(target, initCur);
    }

    // Transfer target's offered currency to initiator
    const targCur = session.targetCurrency || {};
    if (Object.values(targCur).some(v => v > 0)) {
      await deductActorCurrency(target, targCur);
      await addActorCurrency(initiator, targCur);
    }

    await this._deleteSession(sessionId);
    LootCrateSocket.emit(SocketTypes.TRADE_COMPLETE, { sessionId });

    // Socket.io never delivers events back to the sender, so if _executeTransfer
    // ran on this client (GM relay or GM direct accept), close this client's
    // trade screen manually — the other party's screen closes via the socket event.
    const localScreen = _screens[sessionId];
    if (localScreen) {
      ui.notifications.info("Trade completed!");
      localScreen.close();
      delete _screens[sessionId];
    }

    await sendChatCard(
      `<i class="fas fa-handshake"></i> Trade completed between <strong>${initiator.name}</strong> and <strong>${target.name}</strong>.`
    );
  }
}
