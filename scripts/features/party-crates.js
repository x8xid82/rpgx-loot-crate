import { MODULE_ID, FREE_CRATE_LIMIT } from "../settings.js";
import { generateId, getAllOwnedActors, formatCurrency, deductActorCurrency, addActorCurrency, saveWorldSetting, sendChatCard } from "../helpers.js";
import { LootCrateSocket, SocketTypes } from "../socket.js";
import { LootCrateAuth } from "../auth.js";

export class PartyCrates {

  // ── Data access ────────────────────────────────────────────────────────────

  static getCrates() {
    return game.settings.get(MODULE_ID, "crates") || [];
  }

  static async saveCrates(crates) {
    await saveWorldSetting("crates", crates);
  }

  static getVisibleCrates() {
    if (game.user.isGM) return this.getCrates();
    const ownedIds = new Set(game.actors.filter(a => a.isOwner).map(a => a.id));
    return this.getCrates().filter(c => c.owners.some(id => ownedIds.has(id)));
  }

  // ── Socket handlers ────────────────────────────────────────────────────────

  static registerSocketHandlers(getApp) {
    LootCrateSocket.on(SocketTypes.CRATE_UPDATED, () => {
      const app = getApp();
      if (app?.rendered && app._activeTab === "party-crates") app.refreshContent();
    });
  }

  // ── View builder ──────────────────────────────────────────────────────────

  static async getView(view, data, isPro) {
    const currencies = game.settings.get(MODULE_ID, "currencies") || [];

    switch (view) {
      case "list": {
        const crates    = this.getVisibleCrates();
        const allCrates = this.getCrates();
        const limit     = isPro ? Infinity : FREE_CRATE_LIMIT;
        return [
          "modules/rpgx-loot-crate/templates/party-crates/crate-list.hbs",
          { crates, isPro, isGM: game.user.isGM, atLimit: allCrates.length >= limit, limit },
        ];
      }

      case "add": {
        return [
          "modules/rpgx-loot-crate/templates/party-crates/add-crate.hbs",
          { currencies, actors: getAllOwnedActors().map(a => ({ id: a.id, name: a.name, img: a.img })) },
        ];
      }

      case "view": {
        const crate = this.getCrates().find(c => c.id === data.crateId);
        if (!crate) return this.getView("list", {}, isPro);
        const owners      = crate.owners.map(id => game.actors.get(id)).filter(Boolean);
        const canWithdraw = game.user.isGM || owners.some(a => a.isOwner);
        return [
          "modules/rpgx-loot-crate/templates/party-crates/crate-view.hbs",
          { crate, owners: owners.map(a => ({ id: a.id, name: a.name, img: a.img })), currencies, canWithdraw, isGM: game.user.isGM },
        ];
      }
    }

    return this.getView("list", {}, isPro);
  }

  // ── Listener wiring ────────────────────────────────────────────────────────

  static activateListeners(html, app) {
    // ── List view ──────────────────────────────────────────────────────────
    html.querySelector("#lc-add-crate-btn")?.addEventListener("click", () => {
      if (this._canAddCrate()) app.navigate("add");
    });

    html.querySelectorAll(".lc-crate-row").forEach(row => {
      row.addEventListener("click", e => {
        if (e.target.closest(".lc-delete-btn")) return;
        app.navigate("view", { crateId: row.dataset.crateId });
      });
    });

    html.querySelectorAll(".lc-delete-btn").forEach(btn => {
      btn.addEventListener("click", async e => {
        e.stopPropagation();
        await this._deleteCrate(btn.dataset.crateId, app);
      });
    });

    // ── Add crate form ────────────────────────────────────────────────────
    html.querySelector("#lc-save-crate-btn")?.addEventListener("click", () => this._saveNewCrate(html, app));
    html.querySelectorAll(".lc-back-btn").forEach(b => b.addEventListener("click", () => app.navigate("list")));
    this._wireOwnerDropZone(html, app);

    // ── Crate view ────────────────────────────────────────────────────────
    html.querySelectorAll(".lc-crate-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.crateTab;
        html.querySelectorAll(".lc-crate-tab-btn").forEach(b => b.classList.toggle("active", b.dataset.crateTab === tab));
        html.querySelectorAll(".lc-crate-tab-pane").forEach(p => p.classList.toggle("active", p.dataset.crateTab === tab));
      });
    });

    html.querySelector("#lc-deposit-btn")?.addEventListener("click", () => this._depositCurrency(html, app));
    html.querySelector("#lc-withdraw-btn")?.addEventListener("click", () => this._withdrawCurrency(html, app));
    html.querySelector("#lc-gm-currency-save-btn")?.addEventListener("click", () => this._gmSaveCurrency(html, app));

    html.querySelectorAll(".lc-give-item-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        this._giveItem(html, btn.dataset.itemIdx, app);
      });
    });

    html.querySelectorAll(".lc-remove-item-btn").forEach(btn => {
      btn.addEventListener("click", async e => {
        e.stopPropagation();
        const crateId = html.querySelector("[data-crate-id]")?.dataset.crateId;
        await this._removeItem(crateId, parseInt(btn.dataset.itemIdx), app);
      });
    });

    // ── Inline name edit ──────────────────────────────────────────────────
    const nameInput = html.querySelector("#lc-crate-name-edit");
    if (nameInput) {
      nameInput.addEventListener("blur", async () => {
        const crateId = nameInput.dataset.crateId;
        const newName = nameInput.value.trim();
        if (!newName) { nameInput.value = nameInput.defaultValue; return; }
        if (newName === nameInput.defaultValue) return;
        const crates = this.getCrates();
        const crate  = crates.find(c => c.id === crateId);
        if (!crate) return;
        crate.name = newName;
        await this.saveCrates(crates);
        LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
      });
      // Confirm on Enter, blur on Escape
      nameInput.addEventListener("keydown", e => {
        if (e.key === "Enter")  nameInput.blur();
        if (e.key === "Escape") { nameInput.value = nameInput.defaultValue; nameInput.blur(); }
      });
    }

    // ── Remove owner ──────────────────────────────────────────────────────
    html.querySelectorAll(".lc-owner-remove-btn").forEach(btn => {
      btn.addEventListener("click", async e => {
        e.stopPropagation();
        const crateId = html.querySelector("[data-crate-id]")?.dataset.crateId;
        await this._removeOwner(crateId, btn.dataset.actorId, app);
      });
    });

    // ── Add owner drop zone ───────────────────────────────────────────────
    this._wireAddOwnerDrop(html, app);

    // ── Add owner via picker dialog (no drag-drop needed) ─────────────────
    html.querySelector("#lc-add-owner-btn")?.addEventListener("click", () => {
      const crateId = html.querySelector("[data-crate-id]")?.dataset.crateId;
      const crate   = PartyCrates.getCrates().find(c => c.id === crateId);
      if (!crate) return;

      // Show only Friendly and Neutral actors — never Hostile or Secret.
      // This prevents players from discovering enemies they can't see.
      const FRIENDLY = CONST.TOKEN_DISPOSITIONS?.FRIENDLY ?? 1;
      const NEUTRAL  = CONST.TOKEN_DISPOSITIONS?.NEUTRAL  ?? 0;
      const available = game.actors.filter(a => {
        const disp = a.prototypeToken?.disposition ?? FRIENDLY;
        return (disp === FRIENDLY || disp === NEUTRAL) && !crate.owners.includes(a.id);
      });

      if (!available.length) {
        ui.notifications.info("No available characters to add as owners.");
        return;
      }

      const rows = available.map(a =>
        `<div class="lc-owner-pick-row" data-actor-id="${a.id}" style="display:flex;align-items:center;gap:9px;padding:7px 10px;cursor:pointer;border-radius:4px;transition:.1s;">
          <img src="${a.img}" width="28" height="28" style="border-radius:50%;object-fit:cover;flex-shrink:0">
          <span>${a.name}</span>
        </div>`
      ).join("");

      const picker = new Dialog({
        title: "Add Owner",
        content: `<div class="lc-owner-picker" style="max-height:320px;overflow-y:auto;">${rows}</div>`,
        buttons: { cancel: { icon: '<i class="fas fa-times"></i>', label: "Cancel" } },
        render: ($ph) => {
          $ph.find(".lc-owner-pick-row")
            .on("mouseenter", function() { $(this).css("background", "rgba(255,255,255,0.06)"); })
            .on("mouseleave", function() { $(this).css("background", ""); })
            .on("click",      async function() {
              const actorId = this.dataset.actorId;
              const crates  = PartyCrates.getCrates();
              const c       = crates.find(cr => cr.id === crateId);
              if (!c || c.owners.includes(actorId)) { picker.close(); return; }
              c.owners.push(actorId);
              await PartyCrates.saveCrates(crates);
              LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
              picker.close();
              app.navigate("view", { crateId });
            });
        }
      }, { width: 320, classes: ["rpgx-loot-crate-app"] }).render(true);
    });

    // ── Item inspection ───────────────────────────────────────────────────
    html.querySelectorAll(".lc-item-inspectable").forEach(row => {
      row.addEventListener("click", e => {
        if (e.target.closest("button")) return; // don't fire on action buttons
        const crateId = html.querySelector("[data-crate-id]")?.dataset.crateId;
        const idx     = parseInt(row.dataset.itemIdx);
        this._inspectItem(crateId, idx);
      });
    });

    this._wireItemDropZone(html, app);
  }

  // ── Drag-drop ─────────────────────────────────────────────────────────────

  static _wireOwnerDropZone(html, app) {
    const zone = html.querySelector("#lc-owner-drop-zone");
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
      if (!actor) return;
      if (zone.querySelector(`[data-actor-id="${actor.id}"]`)) return; // already added

      const chip = document.createElement("div");
      chip.className          = "lc-owner-chip";
      chip.dataset.actorId    = actor.id;
      chip.innerHTML = `
        <img src="${actor.img}" width="20" height="20">
        <span>${actor.name}</span>
        <button class="lc-chip-remove" type="button">×</button>
      `;
      chip.querySelector(".lc-chip-remove").addEventListener("click", () => chip.remove());

      // Remove placeholder if present
      zone.querySelector(".lc-drop-placeholder")?.remove();
      zone.appendChild(chip);
    });
  }

  static _wireAddOwnerDrop(html, app) {
    const zone    = html.querySelector("#lc-add-owner-drop");
    const crateId = html.querySelector("[data-crate-id]")?.dataset.crateId;
    if (!zone || !crateId) return;

    zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("lc-drag-over"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("lc-drag-over"));
    zone.addEventListener("drop", async e => {
      e.preventDefault();
      zone.classList.remove("lc-drag-over");
      let data;
      try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
      if (data.type !== "Actor") return;

      const actor = await fromUuid(data.uuid);
      if (!actor) return;

      const crates = this.getCrates();
      const crate  = crates.find(c => c.id === crateId);
      if (!crate) return;
      if (crate.owners.includes(actor.id)) {
        ui.notifications.info(`${actor.name} is already an owner.`);
        return;
      }

      crate.owners.push(actor.id);
      await this.saveCrates(crates);
      LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
      app.navigate("view", { crateId });
    });
  }

  static async _removeOwner(crateId, actorId, app) {
    const crates = this.getCrates();
    const crate  = crates.find(c => c.id === crateId);
    if (!crate) return;
    if (crate.owners.length <= 1) {
      ui.notifications.warn("A crate must have at least one owner.");
      return;
    }
    crate.owners = crate.owners.filter(id => id !== actorId);
    await this.saveCrates(crates);
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    app.navigate("view", { crateId });
  }

  static async _inspectItem(crateId, itemIdx) {
    const crate    = this.getCrates().find(c => c.id === crateId);
    const itemData = crate?.items?.[itemIdx];
    if (!itemData) return;

    const tempData = foundry.utils.deepClone(itemData);
    delete tempData._id;
    tempData.ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS?.OBSERVER ?? 2 };

    // Item.create with temporary:true runs the full initialization pipeline
    // (including system data prep for containers, consumables, loot, etc.)
    // without persisting to the database — fixes sheets that crash on synthetic docs.
    const temp = await Item.create(tempData, { temporary: true });
    temp?.sheet?.render(true);
  }

  static _wireItemDropZone(html, app) {
    const zone    = html.querySelector("#lc-item-drop-zone");
    const crateId = html.querySelector("[data-crate-id]")?.dataset.crateId;
    if (!zone || !crateId) return;

    zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("lc-drag-over"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("lc-drag-over"));
    zone.addEventListener("drop", async e => {
      e.preventDefault();
      zone.classList.remove("lc-drag-over");
      let data;
      try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { return; }
      if (data.type !== "Item") return;

      const item = await fromUuid(data.uuid);
      if (!item) return;

      // Remove from actor if owned
      if (item.parent?.isOwner) await item.delete();

      const crates = this.getCrates();
      const crate  = crates.find(c => c.id === crateId);
      if (!crate) return;
      crate.items.push(item.toObject());
      await this.saveCrates(crates);
      LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
      app.navigate("view", { crateId });
    });
  }

  // ── CRUD operations ───────────────────────────────────────────────────────

  static _canAddCrate() {
    const limit = LootCrateAuth.isPro ? Infinity : FREE_CRATE_LIMIT;
    if (this.getCrates().length >= limit) {
      ui.notifications.warn(`Free tier is limited to ${FREE_CRATE_LIMIT} loot crates. Upgrade to PRO for unlimited.`);
      return false;
    }
    return true;
  }

  static async _saveNewCrate(html, app) {
    if (!this._canAddCrate()) return;

    const name = html.querySelector("#lc-crate-name")?.value?.trim();
    if (!name) { ui.notifications.warn("Please enter a crate name."); return; }

    const owners    = Array.from(html.querySelectorAll(".lc-owner-chip")).map(el => el.dataset.actorId);
    const currencies = game.settings.get(MODULE_ID, "currencies") || [];
    const emptyCur   = Object.fromEntries(currencies.map(c => [c.key, 0]));

    const crate = {
      id: generateId(), name, owners, items: [], currency: emptyCur,
      createdBy: game.user.id, createdAt: Date.now(),
    };

    const crates = this.getCrates();
    crates.push(crate);
    await this.saveCrates(crates);
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    app.navigate("view", { crateId: crate.id });
  }

  static async _deleteCrate(crateId, app) {
    const crates = this.getCrates();
    const crate  = crates.find(c => c.id === crateId);
    if (!crate) return;

    const confirmDelete = game.settings.get(MODULE_ID, "confirmDelete");
    if (confirmDelete) {
      const answer = await Dialog.prompt({
        title: `Delete "${crate.name}"?`,
        content: `<p>Type the crate name to confirm deletion. This cannot be undone.</p>
                  <input type="text" id="lc-confirm-name" style="width:100%;margin-top:6px" placeholder="${crate.name}">`,
        callback: html => html.find("#lc-confirm-name").val(),
        rejectClose: false,
      });
      if (answer !== crate.name) {
        ui.notifications.warn("Name did not match. Deletion cancelled.");
        return;
      }
    }

    await this.saveCrates(crates.filter(c => c.id !== crateId));
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    app.navigate("list");
  }

  static async _depositCurrency(html, app) {
    const crateId  = html.querySelector("[data-crate-id]")?.dataset.crateId;
    const actorId  = html.querySelector("#lc-currency-actor")?.value;
    if (!crateId || !actorId) return;

    const actor    = game.actors.get(actorId);
    if (!actor?.isOwner) return;

    const currencies = game.settings.get(MODULE_ID, "currencies") || [];
    const deposit    = {};
    for (const c of currencies) {
      const v = parseInt(html.querySelector(`#lc-deposit-${c.key}`)?.value || 0);
      if (v > 0) deposit[c.key] = v;
    }
    if (!Object.keys(deposit).length) { ui.notifications.warn("Enter an amount to deposit."); return; }

    const actorCur = actor.system?.currency || {};
    for (const [k, v] of Object.entries(deposit)) {
      if ((actorCur[k] || 0) < v) { ui.notifications.warn(`${actor.name} doesn't have enough ${k}.`); return; }
    }

    await deductActorCurrency(actor, deposit);

    const crates = this.getCrates();
    const crate  = crates.find(c => c.id === crateId);
    if (!crate) return;
    for (const [k, v] of Object.entries(deposit)) crate.currency[k] = (crate.currency[k] || 0) + v;
    await this.saveCrates(crates);
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    app.navigate("view", { crateId });
  }

  static async _withdrawCurrency(html, app) {
    const crateId  = html.querySelector("[data-crate-id]")?.dataset.crateId;
    const actorId  = html.querySelector("#lc-currency-actor")?.value;
    if (!crateId || !actorId) return;

    const actor    = game.actors.get(actorId);
    if (!actor?.isOwner) return;

    const currencies = game.settings.get(MODULE_ID, "currencies") || [];
    const withdrawal = {};
    for (const c of currencies) {
      const v = parseInt(html.querySelector(`#lc-withdraw-${c.key}`)?.value || 0);
      if (v > 0) withdrawal[c.key] = v;
    }
    if (!Object.keys(withdrawal).length) { ui.notifications.warn("Enter an amount to withdraw."); return; }

    const crates = this.getCrates();
    const crate  = crates.find(c => c.id === crateId);
    if (!crate) return;

    for (const [k, v] of Object.entries(withdrawal)) {
      if ((crate.currency[k] || 0) < v) { ui.notifications.warn(`The crate doesn't have enough ${k}.`); return; }
    }

    for (const [k, v] of Object.entries(withdrawal)) crate.currency[k] = (crate.currency[k] || 0) - v;
    await this.saveCrates(crates);
    await addActorCurrency(actor, withdrawal);
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});

    const currStr = Object.entries(withdrawal).map(([k, v]) => `${v} ${k}`).join(", ");
    await sendChatCard(
      `<i class="fas fa-coins"></i> <strong>${actor.name}</strong> withdrew <strong>${currStr}</strong> from the <strong>${crate.name}</strong> loot crate.`
    );

    app.navigate("view", { crateId });
  }

  static async _gmSaveCurrency(html, app) {
    if (!game.user.isGM) return;
    const crateId    = html.querySelector("[data-crate-id]")?.dataset.crateId;
    const currencies = game.settings.get(MODULE_ID, "currencies") || [];
    const crates     = this.getCrates();
    const crate      = crates.find(c => c.id === crateId);
    if (!crate) return;

    for (const c of currencies) {
      const v = parseInt(html.querySelector(`#lc-gm-cur-${c.key}`)?.value ?? 0);
      crate.currency[c.key] = Math.max(0, isNaN(v) ? 0 : v);
    }

    await this.saveCrates(crates);
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    ui.notifications.info("Crate balance updated.");
    app.navigate("view", { crateId });
  }

  static async _giveItem(html, itemIdx, app) {
    const crateId = html.querySelector("[data-crate-id]")?.dataset.crateId;
    const crate   = this.getCrates().find(c => c.id === crateId);
    if (!crate) return;

    // Only show owners the current user can control
    const owned = crate.owners
      .map(id => game.actors.get(id))
      .filter(a => a && (game.user.isGM || a.isOwner));

    if (!owned.length) { ui.notifications.warn("No owned characters are listed as crate owners."); return; }

    const opts    = owned.map(a => `<option value="${a.id}">${a.name}</option>`).join("");
    const actorId = await new Promise(resolve => {
      new Dialog({
        title: "Give Item To",
        content: `<select id="give-sel" style="width:100%">${opts}</select>`,
        buttons: {
          give:   { label: "Give",   callback: html => resolve(html.find("#give-sel").val()) },
          cancel: { label: "Cancel", callback: () => resolve(null) },
        },
      }).render(true);
    });

    if (!actorId) return;
    const actor = game.actors.get(actorId);
    if (!actor?.isOwner && !game.user.isGM) return;

    const crates = this.getCrates();
    const c2     = crates.find(c => c.id === crateId);
    if (!c2) return;

    const [itemData] = c2.items.splice(parseInt(itemIdx), 1);
    await actor.createEmbeddedDocuments("Item", [itemData]);
    await this.saveCrates(crates);
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});

    await sendChatCard(
      `<i class="fas fa-hand-holding"></i> <strong>${actor.name}</strong> took <strong>${itemData.name}</strong> from the <strong>${c2.name}</strong> loot crate.`
    );

    app.navigate("view", { crateId });
  }

  static async _removeItem(crateId, itemIdx, app) {
    const ok = await Dialog.confirm({ title: "Remove Item", content: "<p>Remove this item? It will be deleted.</p>" });
    if (!ok) return;

    const crates = this.getCrates();
    const crate  = crates.find(c => c.id === crateId);
    if (!crate) return;
    crate.items.splice(itemIdx, 1);
    await this.saveCrates(crates);
    LootCrateSocket.emit(SocketTypes.CRATE_UPDATED, {});
    app.navigate("view", { crateId });
  }
}
