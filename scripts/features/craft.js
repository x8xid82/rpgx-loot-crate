import { MODULE_ID, getProtonToken, getGameSystem, getCampaignGenre } from "../settings.js";
import { generateId, getAllOwnedActors, getOwnedActorsInScene, formatCurrency, currencyToGP, deductActorCurrency, addActorCurrency, saveWorldSetting, sendChatCard } from "../helpers.js";
import { LootCrateSocket, SocketTypes } from "../socket.js";
import { LootCrateAuth } from "../auth.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

// ── GM review dialog ──────────────────────────────────────────────────────────

class CraftGMReviewApp extends HandlebarsApplicationMixin(ApplicationV2) {

  static DEFAULT_OPTIONS = {
    id: "rpgx-craft-gm-review",
    classes: ["rpgx-loot-crate-app", "rpgx-craft-review-app"],
    window: { frame: true, positioned: true, title: "Craft Request: GM Review", resizable: false, minimizable: false },
    position: { width: 480, height: 655 },
  };

  static PARTS = {
    review: { template: "modules/rpgx-loot-crate/templates/craft/gm-review.hbs" },
  };

  #craftId;
  constructor(craftId) { super(); this.#craftId = craftId; }

  async _prepareContext() {
    const craft = Craft.getCrafts().find(c => c.id === this.#craftId);
    if (!craft) return {};
    return {
      craftId:         this.#craftId,
      actorName:       game.actors.get(craft.actorId)?.name ?? "Unknown",
      currencyDisplay: formatCurrency(craft.currencyInvested || {}),
      materials:       craft.materials || [],
      targetType:      craft.targetType || "",
    };
  }

  _onRender() {
    const el = this.element;
    el.querySelector("#lc-craft-approve-btn")?.addEventListener("click", async () => {
      const rests    = parseInt(el.querySelector("#lc-gm-rests-required")?.value) || 3;
      const itemType = el.querySelector("#lc-gm-item-type")?.value?.trim() || "";
      await Craft.approveCraft(this.#craftId, rests, itemType);
      this.close();
    });
    el.querySelector("#lc-craft-deny-btn")?.addEventListener("click", async () => {
      await Craft.denyCraft(this.#craftId);
      this.close();
    });
  }
}

// ── GM award dialog ───────────────────────────────────────────────────────────

async function openCraftAwardDialog(craftId) {
  const craft = Craft.getCrafts().find(c => c.id === craftId);
  if (!craft) { ui.notifications.error("Craft not found."); return; }

  const actor    = game.actors.get(craft.actorId);
  const totalGP  = currencyToGP(craft.currencyInvested || {});
  const matNames = (craft.materials || []).map(m => m.name).join(", ") || "none";

  let droppedItemData = null;
  let $html = null;

  const content = `
    <div style="display:flex;flex-direction:column;gap:12px;padding:10px 14px;">

      <p class="lc-craft-award-summary" style="margin:0;padding-bottom:8px;border-bottom:1px solid var(--lc-border,#1e2c47);">
        Awarding to <strong>${actor?.name ?? "Unknown"}</strong>
        &nbsp;·&nbsp; <strong>${totalGP} GP</strong> invested
        &nbsp;·&nbsp; ${matNames}
      </p>

      <section class="lc-craft-award-section">
        <div class="lc-craft-award-section-label">
          <i class="fas fa-magic"></i> AI Suggested Item
          <button id="lc-regen-btn" class="lc-craft-regen-btn" title="Re-generate">
            <i class="fas fa-sync-alt"></i> Re-generate
          </button>
        </div>
        <div id="lc-ai-result" class="lc-craft-ai-result">
          <span class="lc-craft-ai-loading">
            <i class="fas fa-circle-notch fa-spin"></i> Generating item details...
          </span>
        </div>
      </section>

      <section class="lc-craft-award-section">
        <div class="lc-craft-award-section-label">
          <i class="fas fa-plus-square"></i> Create the Item
        </div>
        <p class="lc-craft-award-hint">
          Click to create a new item in the world pre-filled with the AI name.
          Build it out on the sheet, save it, then drag it to the award zone below.
        </p>
        <button id="lc-create-item-btn" class="lc-craft-award-btn-secondary">
          <i class="fas fa-plus"></i> Create Item in World
        </button>
      </section>

      <section class="lc-craft-award-section">
        <div class="lc-craft-award-section-label">
          <i class="fas fa-gift"></i> Award Zone
        </div>
        <div id="lc-award-drop-zone" class="lc-craft-award-drop">
          <i class="fas fa-hand-holding"></i> Drag the completed item here from the sidebar or an actor sheet
        </div>
        <button id="lc-award-item-btn" class="lc-craft-award-btn-primary" disabled>
          <i class="fas fa-check"></i> Award to ${actor?.name ?? "Character"}
        </button>
        <div id="lc-award-error" class="lc-error-box" style="display:none"></div>
      </section>

    </div>
  `;

  const dialog = new Dialog({
    title: `Award Crafted Item`,
    content,
    buttons: {},
    render: (html) => {
      $html = html;
      _wireAwardDialog(html, craftId, craft, actor);
    },
  }, { width: 500, height: 300, classes: ["rpgx-loot-crate-app"] });

  dialog.render(true);

  // Generate AI details in background after dialog is visible
  setTimeout(() => _generateAndPopulate(craftId, craft), 120);

  // ── Inner helpers ──────────────────────────────────────────────────────────

  async function _generateAndPopulate(craftId, craft) {
    if (!$html) return;
    try {
      const result = await Craft._generateItemDetails(craftId);
      _setAIResult(result, craft);
    } catch {
      _setAIResult(null, craft);
    }
    _resizeToContent();
  }

  function _resizeToContent() {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const contentDiv = $html?.find("> div")[0];
      const windowEl   = $html?.closest(".window-app")[0];
      if (!contentDiv || !windowEl) return;
      const headerEl = windowEl.querySelector(".window-header");
      const headerH  = headerEl ? headerEl.offsetHeight : 36;
      const needed   = headerH + contentDiv.offsetHeight + 16;
      dialog.setPosition({ height: Math.min(needed, window.innerHeight - 80) });
    }));
  }

  function _setAIResult(result, craft) {
    if (!$html) return;
    const itemType = result?.type || craft.targetType || "";
    const name     = result?.name || "Crafted Item";
    // Strip HTML tags for the textarea — GM sees readable text, not markup
    const rawDesc  = result?.description || "";
    const descText = rawDesc
      ? rawDesc.replace(/<[^>]+>/g, "").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim()
      : "AI unavailable. Enter a description on the item sheet.";

    $html.find("#lc-ai-result").html(`
      <div class="lc-craft-ai-name-row" style="margin-bottom:6px;">
        <label style="font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--lc-text-muted,#8e9bb5);flex-shrink:0;width:42px;">Type</label>
        <input type="text" id="lc-item-type-input" value="${itemType}" placeholder="Ring, Shortsword, Cloak..."
               style="flex:1;background:var(--lc-bg,#0e1422);border:1px solid var(--lc-border,#1e2c47);border-radius:4px;color:var(--lc-text,#e2e8f0);padding:4px 8px;font-size:0.82rem;">
      </div>
      <div class="lc-craft-ai-name-row" style="margin-bottom:6px;">
        <label style="font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--lc-text-muted,#8e9bb5);flex-shrink:0;width:42px;">Name</label>
        <input type="text" id="lc-item-name-input" value="${name}" placeholder="Item name"
               style="flex:1;background:var(--lc-bg,#0e1422);border:1px solid var(--lc-border,#1e2c47);border-radius:4px;color:var(--lc-text,#e2e8f0);padding:4px 8px;font-size:0.86rem;font-weight:600;">
      </div>
      <div style="margin-top:4px;">
        <label style="font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--lc-text-muted,#8e9bb5);display:block;margin-bottom:4px;">Description</label>
        <textarea id="lc-item-desc-input" rows="8"
          style="width:100%;box-sizing:border-box;background:var(--lc-bg,#0e1422);border:1px solid var(--lc-border,#1e2c47);border-radius:4px;color:var(--lc-text,#e2e8f0);padding:6px 8px;font-size:0.82rem;line-height:1.5;resize:vertical;font-family:inherit;min-height:180px;"
        >${descText}</textarea>
      </div>
    `);
  }

  function _wireAwardDialog(html, craftId, craft, actor) {
    // Re-generate button
    html.on("click", "#lc-regen-btn", async () => {
      html.find("#lc-ai-result").html(
        `<span class="lc-craft-ai-loading"><i class="fas fa-circle-notch fa-spin"></i> Re-generating...</span>`
      );
      try {
        const r = await Craft._generateItemDetails(craftId);
        _setAIResult(r, craft);
      } catch { _setAIResult(null, craft); }
      _resizeToContent();
    });

    // Create Item in World — use Foundry's native createDialog so GM gets the
    // type-picker first. Works across all game systems.
    html.find("#lc-create-item-btn").on("click", async () => {
      const name = html.find("#lc-item-name-input").val()?.trim() || craft.resolvedName || "Crafted Item";
      try {
        if (typeof Item.createDialog === "function") {
          // Standard Foundry API — opens type-picker with name pre-filled
          await Item.createDialog({ name });
        } else {
          const types = (game.documentTypes?.Item ?? []).filter(t => t !== "base");
          const item  = await Item.create({ name, type: types[0] ?? "item" });
          item?.sheet?.render(true);
        }
      } catch (e) {
        console.error("[RPGX Loot Crate] Create item dialog failed:", e);
        ui.notifications.warn("Could not open item creator. Use the Items sidebar to create the item manually, then drag it to the Award Zone.");
      }
    });

    // Award drop zone
    const dz = html.find("#lc-award-drop-zone")[0];
    if (dz) {
      dz.addEventListener("dragover",  e => { e.preventDefault(); dz.classList.add("lc-drag-over"); });
      dz.addEventListener("dragleave", () => dz.classList.remove("lc-drag-over"));
      dz.addEventListener("drop", async e => {
        e.preventDefault();
        dz.classList.remove("lc-drag-over");
        let data;
        try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
        if (data.type !== "Item") return;
        const item = await fromUuid(data.uuid);
        if (!item) return;
        droppedItemData = item.toObject();
        dz.classList.add("has-item");
        $(dz).html(`
          <div class="lc-craft-award-drop-item">
            <img src="${item.img}" width="28" height="28" style="border-radius:3px;object-fit:cover">
            <strong>${item.name}</strong>
          </div>
        `);
        html.find("#lc-award-item-btn").prop("disabled", false);
      });
    }

    // Award button
    html.find("#lc-award-item-btn").on("click", async () => {
      if (!droppedItemData) return;
      try {
        await Craft.awardItem(craftId, droppedItemData);
        dialog.close();
      } catch (err) {
        console.error("[RPGX Loot Crate] Award failed:", err);
        html.find("#lc-award-error").show().text("Award failed. See browser console.");
      }
    });
  }
}

// ── Rest prompt (GM) ──────────────────────────────────────────────────────────

function _showRestPromptDialog(actorId, actorName, craftIds) {
  new Dialog({
    title: "Crafting Rest",
    content: `
      <div style="text-align:center; padding: 8px 0 4px 0;">
        <p style="margin:0 0 4px 0;"><strong>${actorName}</strong> is resting.</p>
        <p style="margin:0 0 4px 0;">Can they work on their crafting tonight?</p>
        <p style="margin:0; color:#8e9bb5; font-size:0.82rem;">Approving counts as one rest toward their crafting progress.</p>
      </div>
    `,
    buttons: {
      yes: {
        icon:  '<i class="fas fa-bed"></i>',
        label: "Yes, Progress Craft",
        callback: async () => {
          for (const id of craftIds) await Craft.applyRest(id);
          LootCrateSocket.emit(SocketTypes.REST_APPROVED, { actorId, denied: false });
        },
      },
      no: {
        icon:  '<i class="fas fa-times"></i>',
        label: "No",
        callback: () => {
          LootCrateSocket.emit(SocketTypes.REST_APPROVED, { actorId, denied: true });
        },
      },
    },
    default: "yes",
  }, { width: 360 }).render(true);
}

// ── dnd5e long rest hook (registered once) ────────────────────────────────────
let _dnd5eHookId = null;

// ── Craft class ───────────────────────────────────────────────────────────────

/** Walk the string character-by-character to find the first balanced { } block.
 *  Handles strings containing braces and escaped characters correctly, so
 *  models that append explanatory text after the JSON don't break parsing. */
function _extractFirstJsonObject(text) {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth    = 0;
  let inString = false;
  let escape   = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escape)                    { escape = false; continue; }
    if (ch === "\\" && inString)   { escape = true;  continue; }
    if (ch === '"')                { inString = !inString; continue; }
    if (inString)                  continue;
    if (ch === "{")                depth++;
    if (ch === "}")                { depth--; if (depth === 0) return text.slice(start, i + 1); }
  }
  return null; // no balanced object found
}

/** Replace literal newlines / carriage-returns inside JSON string values with
 *  their JSON-escaped equivalents.  LLMs frequently output bare newlines inside
 *  strings which is illegal JSON and causes JSON.parse to throw. */
function _normalizeJsonStrings(text) {
  let result   = "";
  let inString = false;
  let escape   = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escape)                           { escape = false; result += ch; continue; }
    if (ch === "\\" && inString)          { escape = true;  result += ch; continue; }
    if (ch === '"')                       { inString = !inString; result += ch; continue; }
    if (inString && ch === "\n")          { result += "\\n"; continue; }
    if (inString && ch === "\r")          { result += "\\r"; continue; }
    if (inString && ch === "\t")          { result += "\\t"; continue; }
    result += ch;
  }
  return result;
}

export class Craft {

  // ── Data access ────────────────────────────────────────────────────────────

  static getCrafts() { return game.settings.get(MODULE_ID, "crafts") || []; }

  static async saveCrafts(c) { await saveWorldSetting("crafts", c); }

  /** Build a Set of actor IDs the current user (non-GM) owns, using three methods
   *  to handle all the ways Foundry can link a player to their character. */
  static _getOwnedActorIds() {
    const ids        = new Set();
    const ownerLevel = CONST.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
    // Method 1: user.character assignment (most common)
    if (game.user.character?.id) ids.add(game.user.character.id);
    for (const a of game.actors) {
      // Method 2: Foundry's isOwner flag
      if (a.isOwner && !game.user.isGM) ids.add(a.id);
      // Method 3: explicit entry in the ownership object
      if ((a.ownership?.[game.user.id] ?? 0) >= ownerLevel) ids.add(a.id);
    }
    return ids;
  }

  static getVisibleCrafts() {
    if (game.user.isGM) return this.getCrafts();
    const owned = this._getOwnedActorIds();
    return this.getCrafts().filter(c => owned.has(c.actorId));
  }

  // ── Socket registration ────────────────────────────────────────────────────

  static registerSocketHandlers(getApp = () => null) {
    // GM receives a new craft submission
    LootCrateSocket.on(SocketTypes.CRAFT_GM_NOTIFY, d => {
      if (!game.user.isGM) return;
      new CraftGMReviewApp(d.craftId).render(true);
    });

    // Player receives approval — show notification and refresh their panel
    LootCrateSocket.on(SocketTypes.CRAFT_APPROVED, d => {
      const ownedIds = Craft._getOwnedActorIds();
      if (!ownedIds.has(d.actorId)) return;
      ui.notifications.info(`Your crafting request was approved! ${d.restsRequired} rest(s) required.`);
      getApp()?.refreshContent();
    });

    // Player receives denial — show notification and refresh their panel
    LootCrateSocket.on(SocketTypes.CRAFT_DENIED, d => {
      const ownedIds = Craft._getOwnedActorIds();
      if (!ownedIds.has(d.actorId)) return;
      ui.notifications.warn("Your crafting request was denied. Currency and materials have been refunded.");
      getApp()?.refreshContent();
    });

    // GM receives a rest request
    LootCrateSocket.on(SocketTypes.REST_REQUEST, d => {
      if (!game.user.isGM) return;
      const pendingCrafts = Craft.getCrafts().filter(c => c.actorId === d.actorId && c.status === "pending" && c.restsRemaining > 0);
      if (!pendingCrafts.length) return;
      const actor = game.actors.get(d.actorId);
      _showRestPromptDialog(d.actorId, actor?.name ?? "Unknown", pendingCrafts.map(c => c.id));
    });

    // Player hears back on their rest — refresh their panel to show new count
    LootCrateSocket.on(SocketTypes.REST_APPROVED, d => {
      const ownedIds = Craft._getOwnedActorIds();
      if (!ownedIds.has(d.actorId)) return;
      if (!d.denied) ui.notifications.info(`Rest counted toward crafting progress for ${game.actors.get(d.actorId)?.name ?? "your character"}.`);
      getApp()?.refreshContent();
    });

    // Player notified their craft is ready — refresh their panel to show ready state
    LootCrateSocket.on(SocketTypes.CRAFT_READY, d => {
      const ownedIds = Craft._getOwnedActorIds();
      if (!ownedIds.has(d.actorId)) return;
      ui.notifications.info("Your crafting project is complete! The GM will award your item.");
      getApp()?.refreshContent();
    });

    // Player receives crafted item
    LootCrateSocket.on(SocketTypes.CRAFT_COMPLETE, d => {
      const actor = game.actors.get(d.actorId);
      if (!actor?.isOwner) return;
      ui.notifications.info(`You received a crafted item: ${d.itemName}!`);
    });

    // Optional: hook into dnd5e long rest
    if (game.system.id === "dnd5e" && _dnd5eHookId === null) {
      _dnd5eHookId = Hooks.on("dnd5e.longRest", (actor) => {
        const ownedIds = Craft._getOwnedActorIds();
        if (!ownedIds.has(actor.id)) return;
        const hasPending = Craft.getCrafts().some(c => c.actorId === actor.id && c.status === "pending");
        if (hasPending) LootCrateSocket.emit(SocketTypes.REST_REQUEST, { actorId: actor.id });
      });
    }
  }

  // ── View builder ───────────────────────────────────────────────────────────

  static async getView(view, data, isPro) {
    const currencies = game.settings.get(MODULE_ID, "currencies") || [];

    switch (view) {
      case "list": {
        const isGM  = game.user.isGM;
        const crafts = this.getVisibleCrafts().map(c => ({
          ...c,
          actorName:     game.actors.get(c.actorId)?.name ?? "Unknown",
          isGMClickable: isGM && c.status !== "complete" && c.status !== "ready",
        }));
        return [
          "modules/rpgx-loot-crate/templates/craft/craft-list.hbs",
          { crafts, isGM, isPro },
        ];
      }

      case "form": {
        const craftOwner = data.actorId ? game.actors.get(data.actorId) : null;
        return [
          "modules/rpgx-loot-crate/templates/craft/craft-form.hbs",
          {
            currencies,
            craftOwner: craftOwner ? { id: craftOwner.id, name: craftOwner.name, img: craftOwner.img } : null,
            craftMaterials: data.materials || [],
          },
        ];
      }
    }

    return this.getView("list", {}, isPro);
  }

  // ── Listener wiring ────────────────────────────────────────────────────────

  static activateListeners(html, app) {
    html.querySelector("#lc-new-craft-btn")?.addEventListener("click", () => app.navigate("form", { materials: [] }));
    html.querySelectorAll(".lc-back-btn").forEach(b => b.addEventListener("click", () => app.navigate("list")));

    // Rest button
    html.querySelector("#lc-rest-btn")?.addEventListener("click", () => this._handleRestClick());

    // GM award button
    html.querySelectorAll(".lc-complete-craft-btn").forEach(btn => {
      btn.addEventListener("click", () => openCraftAwardDialog(btn.dataset.craftId));
    });

    // GM advance button — manually advance rest count without player clicking Rest
    html.querySelectorAll(".lc-advance-craft-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        await Craft.applyRest(btn.dataset.craftId);
        app.navigate("list");
      });
    });

    // Cancel / delete craft
    html.querySelectorAll(".lc-cancel-craft-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        const craftId = btn.dataset.craftId;
        const craft   = Craft.getCrafts().find(c => c.id === craftId);
        if (!craft) return;

        const canRefund = ["submitted", "pending"].includes(craft.status);
        const msg = canRefund
          ? `Cancel this crafting project? Currency and materials will be refunded to ${game.actors.get(craft.actorId)?.name ?? "the character"}.`
          : "Remove this crafting entry?";

        const confirmed = await Dialog.confirm({ title: "Cancel Craft", content: `<p>${msg}</p>` });
        if (confirmed) {
          await Craft.cancelCraft(craftId);
          app.navigate("list"); // self-render — CRATE_UPDATED won't deliver to sender
        }
      });
    });

    // GM: click any non-complete craft row to re-open the review dialog
    // (catches missed or accidentally-closed popups)
    if (game.user.isGM) {
      html.querySelectorAll(".lc-craft-row").forEach(row => {
        row.addEventListener("click", e => {
          if (e.target.closest("button")) return; // let buttons handle their own clicks
          const craftId = row.dataset.craftId;
          const craft   = Craft.getCrafts().find(c => c.id === craftId);
          if (!craft || craft.status === "complete" || craft.status === "ready") return;
          new CraftGMReviewApp(craftId).render(true);
        });
      });
    }

    // Craft form submit
    html.querySelector("#lc-craft-submit-btn")?.addEventListener("click", () => this._submitCraftForm(html, app));

    // Owner drop zone on form
    this._wireOwnerDropZone(html, app);

    // Materials drop zone on form
    this._wireMaterialsDropZone(html, app);

    // Remove material chip
    html.querySelectorAll(".lc-material-chip .lc-chip-remove").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.idx);
        const mats = (app._viewData.materials || []).filter((_, i) => i !== idx);
        app.navigate("form", { actorId: app._viewData.actorId, materials: mats });
      });
    });
  }

  static _handleRestClick() {
    const ownedIds = this._getOwnedActorIds();

    // Find pending crafts belonging to this player — no scene token required.
    // The craft already stores the actorId; the character doesn't need a token placed.
    const pendingCrafts = Craft.getCrafts().filter(c =>
      ownedIds.has(c.actorId) && c.status === "pending"
    );

    if (!pendingCrafts.length) {
      ui.notifications.info("You have no active crafting projects to progress.");
      return;
    }

    // Notify GM once per actor (multiple crafts for the same actor = one rest event)
    const actorIds = [...new Set(pendingCrafts.map(c => c.actorId))];
    for (const actorId of actorIds) {
      LootCrateSocket.emit(SocketTypes.REST_REQUEST, { actorId });
    }

    const names = actorIds.map(id => game.actors.get(id)?.name ?? "Unknown").join(", ");
    ui.notifications.info(`Rest notification sent to GM for ${names}.`);
  }

  static _wireOwnerDropZone(html, app) {
    const zone = html.querySelector("#lc-craft-owner-zone");
    if (!zone) return;

    zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("lc-drag-over"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("lc-drag-over"));
    zone.addEventListener("drop", async e => {
      e.preventDefault();
      zone.classList.remove("lc-drag-over");
      let data;
      try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
      if (data.type !== "Actor") return;
      const actor = await fromUuid(data.uuid);
      if (!actor?.isOwner) return;
      app.navigate("form", { actorId: actor.id, materials: app._viewData.materials || [] });
    });
  }

  static _wireMaterialsDropZone(html, app) {
    const zone = html.querySelector("#lc-craft-materials-zone");
    if (!zone) return;

    zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("lc-drag-over"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("lc-drag-over"));
    zone.addEventListener("drop", async e => {
      e.preventDefault();
      zone.classList.remove("lc-drag-over");
      let data;
      try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
      if (data.type !== "Item") return;
      const item  = await fromUuid(data.uuid);
      if (!item) return;
      const mats  = [...(app._viewData.materials || [])];
      mats.push({ id: item.id, name: item.name, img: item.img, parentActorId: item.parent?.id ?? null, data: item.toObject() });
      app.navigate("form", { actorId: app._viewData.actorId, materials: mats });
    });
  }

  static async _submitCraftForm(html, app) {
    const actorId = html.querySelector(".lc-owner-chip")?.dataset.actorId;
    if (!actorId) { ui.notifications.warn("Assign a character to this craft before submitting."); return; }

    const actor = game.actors.get(actorId);
    if (!actor?.isOwner) { ui.notifications.warn("You don't own that character."); return; }

    const currencies     = game.settings.get(MODULE_ID, "currencies") || [];
    const currencyInvested = {};
    for (const c of currencies) {
      const v = parseInt(html.querySelector(`#lc-craft-currency-${c.key}`)?.value || 0);
      if (v > 0) currencyInvested[c.key] = v;
    }

    // Validate currency
    const actorCur = actor.system?.currency || {};
    for (const [k, v] of Object.entries(currencyInvested)) {
      if ((actorCur[k] || 0) < v) { ui.notifications.warn(`${actor.name} doesn't have enough ${k}.`); return; }
    }

    const targetType = html.querySelector("#lc-craft-target-type")?.value?.trim() || "";
    const materials  = app._viewData.materials || [];

    const craftId = generateId();
    const craft = {
      id: craftId, actorId, currencyInvested, materials, targetType,
      itemName: "???", resolvedName: "",
      restsRequired: 0, restsRemaining: 0,
      status: "submitted", submittedAt: Date.now(),
    };

    // Deduct currency and remove materials from actor
    if (Object.keys(currencyInvested).length) await deductActorCurrency(actor, currencyInvested);
    for (const mat of materials) {
      if (mat.parentActorId && mat.id) await game.actors.get(mat.parentActorId)?.items.get(mat.id)?.delete();
    }

    const crafts = this.getCrafts();
    crafts.push(craft);
    await this.saveCrafts(crafts);

    LootCrateSocket.emit(SocketTypes.CRAFT_GM_NOTIFY, { craftId });
    ui.notifications.info("Crafting request submitted. Awaiting GM approval.");
    app.navigate("list");
  }

  // ── GM actions ─────────────────────────────────────────────────────────────

  static async approveCraft(craftId, restsRequired, gmTargetType) {
    const crafts = this.getCrafts();
    const craft  = crafts.find(c => c.id === craftId);
    if (!craft) return;

    craft.status         = "pending";
    craft.restsRequired  = restsRequired;
    craft.restsRemaining = restsRequired;
    // GM can refine/set the item type; name is always AI-generated at award time
    if (gmTargetType) craft.targetType = gmTargetType;
    craft.resolvedName   = "";
    await this.saveCrafts(crafts);

    LootCrateSocket.emit(SocketTypes.CRAFT_APPROVED, { craftId, actorId: craft.actorId, restsRequired });
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {}); // push update to all clients
    // Self-refresh: socket doesn't deliver CRATE_UPDATED back to sender (the GM)
    foundry.applications?.instances?.get("rpgx-loot-crate-app")?.refreshContent?.();
  }

  static async denyCraft(craftId) {
    const crafts = this.getCrafts();
    const craft  = crafts.find(c => c.id === craftId);
    if (!craft) return;

    const actor = game.actors.get(craft.actorId);
    if (actor) {
      // Refund currency
      if (Object.keys(craft.currencyInvested || {}).length) await addActorCurrency(actor, craft.currencyInvested);
      // Refund materials
      for (const mat of (craft.materials || [])) await actor.createEmbeddedDocuments("Item", [mat.data]);
    }

    await this.saveCrafts(crafts.filter(c => c.id !== craftId));
    LootCrateSocket.emit(SocketTypes.CRAFT_DENIED, { craftId, actorId: craft.actorId });
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    foundry.applications?.instances?.get("rpgx-loot-crate-app")?.refreshContent?.();
    ui.notifications.info("Craft denied. Currency and materials refunded to the character.");
  }

  static async applyRest(craftId) {
    const crafts = this.getCrafts();
    const craft  = crafts.find(c => c.id === craftId);
    if (!craft || craft.status !== "pending") return;

    craft.restsRemaining = Math.max(0, craft.restsRemaining - 1);

    if (craft.restsRemaining === 0) {
      craft.status = "ready";
      await this.saveCrafts(crafts);
      LootCrateSocket.emit(SocketTypes.CRAFT_READY, { craftId, actorId: craft.actorId });
    } else {
      await this.saveCrafts(crafts);
    }
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    foundry.applications?.instances?.get("rpgx-loot-crate-app")?.refreshContent?.();
  }

  static async cancelCraft(craftId) {
    const crafts = this.getCrafts();
    const craft  = crafts.find(c => c.id === craftId);
    if (!craft) return;

    const actor = game.actors.get(craft.actorId);

    // Refund currency and materials if craft was still active
    if (["submitted", "pending"].includes(craft.status) && actor) {
      if (Object.keys(craft.currencyInvested || {}).length) {
        await addActorCurrency(actor, craft.currencyInvested);
      }
      for (const mat of (craft.materials || [])) {
        await actor.createEmbeddedDocuments("Item", [mat.data]);
      }
      ui.notifications.info(`Craft cancelled. Currency and materials refunded to ${actor.name}.`);
    }

    await this.saveCrafts(crafts.filter(c => c.id !== craftId));
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {}); // re-render all craft panels
  }

  static async awardItem(craftId, itemData) {
    const crafts = this.getCrafts();
    const craft  = crafts.find(c => c.id === craftId);
    if (!craft) return;

    const actor = game.actors.get(craft.actorId);
    if (!actor) { ui.notifications.error("Cannot find the character to award the item to."); return; }

    const [created] = await actor.createEmbeddedDocuments("Item", [itemData]);
    const itemName  = created?.name ?? itemData.name;

    // Remove the craft from the list — it's done
    await this.saveCrafts(crafts.filter(c => c.id !== craftId));

    // Public chat card so everyone (including the player) sees the award
    await sendChatCard(
      `<i class="fas fa-hammer"></i> <strong>${actor.name}</strong> has completed their crafting project and received <strong>${itemName}</strong>!`
    );

    // Socket notification to the player's client
    LootCrateSocket.emit(SocketTypes.CRAFT_COMPLETE, { actorId: craft.actorId, itemName });
    ui.notifications.info(`${itemName} awarded to ${actor.name}.`);
  }

  // ── AI generation ──────────────────────────────────────────────────────────

  /** Generate an item name and description via Proton/Ollama.
   *  Reads game system and genre from the rpgx-ai module settings if available.
   *  Returns { name, description } or null on failure. */
  static async _generateItemDetails(craftId) {
    const craft = this.getCrafts().find(c => c.id === craftId);
    if (!craft) return null;

    const actor    = game.actors.get(craft.actorId);
    const ragUrl  = game.settings.get(MODULE_ID, "ragUrl") || "http://127.0.0.1:3033";
    const token   = getProtonToken();
    const model   = game.settings.get(MODULE_ID, "protonModel");
    const totalGP  = currencyToGP(craft.currencyInvested || {});
    const matNames = (craft.materials || []).map(m => m.name).join(", ") || "none";
    const level    = actor?.system?.details?.level ?? 1;
    const hasName  = !!craft.resolvedName;

    // Pull game system and campaign genre. getGameSystem()/getCampaignGenre() check
    // rpgx-ai first, then fall back to Loot Crate's own settings.
    // Genre governs all narrative output; game system governs mechanics only.
    const rawSystem = getGameSystem();
    const rawGenre  = getCampaignGenre();
    const gameSystem = rawSystem || "generic tabletop RPG";
    const gameGenre  = rawGenre  || "";

    const prompt = [
      "You are a tabletop RPG item creation assistant.",
      gameGenre
        ? `Campaign Genre / Setting: ${gameGenre}  (governs all narrative tone, aesthetics, and flavour)`
        : "",
      `Game System: ${gameSystem}  (governs mechanical stats only)`,
      gameGenre
        ? "Genre always wins over game system for item descriptions, names, and flavour. Mechanics follow the game system."
        : "",
      "",
      "A character has crafted a custom item with these details:",
      `  Character Level: ${level}`,
      `  Gold Piece Value Invested: ${totalGP} GP`,
      `  Materials Used: ${matNames}`,
      `  Target Item Type: ${craft.targetType || "any"}`,
      hasName
        ? `  Item Name: ${craft.resolvedName}  ← use this name exactly`
        : "  Item Name: not yet set — please generate an appropriate thematic name",
      "",
      hasName
        ? `Write a compelling description for "${craft.resolvedName}".`
        : "Generate a thematic item name and a compelling description.",
      "",
      "Description guidelines:",
      "  - Genre governs all narrative content — appearance, tone, flavour, and lore.",
      "  - Game system governs mechanics only.",
      "  - Match item power level to the character level and GP investment.",
      "  - If you do not recognise the game system, write a vivid narrative description without mechanical stats.",
      "",
      "Provide ALL five fields in your response:",
      "  type        — specific item type/category (e.g. Ring, Shortsword, Cloak, Wand, Armor). One to three words.",
      "  name        — evocative item name appropriate to the genre.",
      "  description — 2-3 sentences of appearance, origin, and lore (wrap in <p> tags).",
      "  features    — special properties and abilities in plain terms (wrap in <p> tags).",
      `  statBlock   — ${rawSystem ? `mechanical stats in ${rawSystem} format` : "generic mechanical description"} (wrap in <p> tags, or empty string if system unknown).`,
      "",
      "Respond ONLY with valid JSON — no markdown fences, no extra text:",
      `{"type":"Item Type","name":"Item Name","description":"<p>...</p>","features":"<p>...</p>","statBlock":"<p>...</p>"}`,
    ].filter(Boolean).join("\n");

    try {
      const res = await fetch(`${ragUrl}/ollama/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ model, prompt, stream: false }),
      });
      if (!res.ok) {
        console.warn("[RPGX Loot Crate] /ollama/generate returned HTTP", res.status);
        return null;
      }
      // Read body as text first — the RAG server's /ollama/generate may return
      // NDJSON (Ollama streaming format) regardless of stream:false, which makes
      // res.json() throw when it hits the second JSON object on line 2.
      let raw;
      try {
        const bodyText = await res.text();

        // Try parsing as a single JSON object first
        let parsed;
        try {
          parsed = JSON.parse(bodyText);
          raw = parsed.response ?? "";
        } catch {
          // Fall back to NDJSON: each line is its own JSON chunk
          // Concatenate all response fields until done:true
          raw = "";
          for (const line of bodyText.split("\n")) {
            if (!line.trim()) continue;
            try {
              const chunk = JSON.parse(line);
              if (chunk.response) raw += chunk.response;
              if (chunk.done) break;
            } catch { /* skip malformed lines */ }
          }
        }
      } catch (bodyErr) {
        console.error("[RPGX Loot Crate] Failed to read RAG server response body:", bodyErr);
        return null;
      }

      const stripped = raw.replace(/```json|```/g, "").trim();
      const jsonStr  = _extractFirstJsonObject(stripped);
      if (!jsonStr) {
        console.warn("[RPGX Loot Crate] AI response contained no JSON object. Raw output:", stripped.substring(0, 300));
        return null;
      }

      // Normalize literal newlines/carriage-returns inside JSON string values —
      // LLMs commonly output these even though JSON spec forbids them.
      const normalized = _normalizeJsonStrings(jsonStr);

      try {
        const parsed = JSON.parse(normalized);
        return {
          type:        parsed.type        ?? "",
          name:        parsed.name        ?? "",
          description: parsed.description ?? "",
          features:    parsed.features    ?? "",
          statBlock:   parsed.statBlock   ?? "",
        };
      } catch (parseErr) {
        console.warn("[RPGX Loot Crate] JSON.parse failed. Normalized string was:", normalized.substring(0, 300));
        console.warn("[RPGX Loot Crate] Parse error:", parseErr.message);
        return null;
      }
    } catch (e) {
      console.error("[RPGX Loot Crate] AI item generation failed:", e);
      return null;
    }
  }
}
