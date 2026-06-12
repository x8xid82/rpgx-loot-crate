// Avoid circular import: settings.js → currency-config.js → helpers.js → settings.js
const _MOD = "rpgx-loot-crate";
import { LootCrateSocket, SocketTypes } from "./socket.js";

export function generateId() {
  return foundry.utils.randomID(16);
}

// ── Actor helpers ─────────────────────────────────────────────────────────────

/** Actors owned by this user with tokens in the active scene (deduped). */
export function getOwnedActorsInScene() {
  if (!canvas.scene) return [];
  const seen = new Set();
  return canvas.scene.tokens.reduce((acc, t) => {
    if (t.actor?.isOwner && !seen.has(t.actor.id)) {
      seen.add(t.actor.id);
      acc.push(t.actor);
    }
    return acc;
  }, []);
}

/** ALL actors with tokens in the active scene regardless of ownership (deduped). */
export function getAllActorsInScene() {
  if (!canvas.scene) return [];
  const seen = new Set();
  return canvas.scene.tokens.reduce((acc, t) => {
    if (t.actor && !seen.has(t.actor.id)) {
      seen.add(t.actor.id);
      acc.push(t.actor);
    }
    return acc;
  }, []);
}

/** All character-type actors owned by this user. */
export function getAllOwnedActors() {
  return game.actors.filter(a => a.isOwner && a.type === "character");
}

/** Actors in the scene NOT owned by this user (valid trade targets for non-GM). */
export function getTradeTargetsInScene() {
  if (!canvas.scene) return [];
  const seen = new Set();
  return canvas.scene.tokens.reduce((acc, t) => {
    if (t.actor && !t.actor.isOwner && !seen.has(t.actor.id)) {
      seen.add(t.actor.id);
      acc.push(t.actor);
    }
    return acc;
  }, []);
}

/** Find the first non-GM user who owns an actor.
 * Checks three sources in priority order:
 * 1. Foundry's user character assignment (game.user.character)
 * 2. Explicit OWNER entry in actor.ownership
 * 3. testUserPermission fallback
 */
export function getActorOwnerUser(actor) {
  if (!actor) return null;
  const ownerLevel = CONST.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;

  for (const user of game.users) {
    if (user.isGM) continue;

    // Check 1: user has this actor assigned as their character
    if (user.character?.id === actor.id) return user;

    // Check 2: explicit OWNER entry in the ownership object
    const level = actor.ownership?.[user.id];
    if (typeof level === "number" && level >= ownerLevel) return user;

    // Check 3: testUserPermission fallback
    try {
      if (actor.testUserPermission(user, "OWNER")) return user;
    } catch { /* ignore */ }
  }
  return null;
}

// ── World settings relay ──────────────────────────────────────────────────────

/**
 * Save a world-scoped module setting.
 * GMs write directly; non-GMs relay through the GM via socket.
 * The 300ms pause gives the GM's client time to process before callers continue.
 */
export async function saveWorldSetting(key, value) {
  if (game.user.isGM) {
    await game.settings.set(_MOD, key, value);
    return;
  }
  LootCrateSocket.emit(SocketTypes.RELAY_SETTINGS_SET, { key, value });
  await new Promise(r => setTimeout(r, 300));
}

// ── Currency ──────────────────────────────────────────────────────────────────

/** Format a currency object to a readable string using world currency config. */
export function formatCurrency(obj) {
  const currencies = game.settings.get(_MOD, "currencies") || [];
  const parts = currencies
    .map(c => ({ val: obj?.[c.key] ?? 0, abbr: c.abbr }))
    .filter(c => c.val > 0)
    .map(c => `${c.val} ${c.abbr}`);
  return parts.length ? parts.join(", ") : "Nothing";
}

/** Convert a currency object to a GP-equivalent total using configured rates. */
export function currencyToGP(obj = {}) {
  const rates = { pp: 10, gp: 1, ep: 0.5, sp: 0.1, cp: 0.01 };
  return Math.round(
    Object.entries(obj).reduce((sum, [k, v]) => sum + (v || 0) * (rates[k] ?? 1), 0) * 100
  ) / 100;
}

/** Deduct currency from an actor using the configured system paths. */
export async function deductActorCurrency(actor, obj) {
  const currencies = game.settings.get(_MOD, "currencies") || [];
  const update = {};
  for (const [k, v] of Object.entries(obj)) {
    const config   = currencies.find(c => c.key === k);
    const path     = config?.systemPath || `system.currency.${k}`;
    const current  = foundry.utils.getProperty(actor, path) ?? 0;
    update[path]   = Math.max(0, current - (v || 0));
  }
  await actor.update(update);
}

/** Add currency to an actor using the configured system paths. */
export async function addActorCurrency(actor, obj) {
  const currencies = game.settings.get(_MOD, "currencies") || [];
  const update = {};
  for (const [k, v] of Object.entries(obj)) {
    const config  = currencies.find(c => c.key === k);
    const path    = config?.systemPath || `system.currency.${k}`;
    const current = foundry.utils.getProperty(actor, path) ?? 0;
    update[path]  = current + (v || 0);
  }
  await actor.update(update);
}

// ── Chat cards ────────────────────────────────────────────────────────────────

/** Post a public chat card from the module. Content should be pre-formatted HTML. */
export async function sendChatCard(content) {
  await ChatMessage.create({
    content: `<div class="lc-chat-card">${content}</div>`,
    speaker: { alias: "Loot Crate" },
  });
}

/**
 * Scan the first character actor's system object and return all numeric field paths.
 * Used to populate the system path datalist in currency config.
 */
export function discoverActorCurrencyPaths() {
  const actor = game.actors.find(a => a.type === "character");
  if (!actor) return [];
  // Use toObject() to get a plain JS object — actor.system is a live DataModel
  // with circular Foundry document references that cause infinite recursion.
  const systemData = actor.toObject().system ?? {};
  const paths = [];
  function scan(obj, prefix, depth = 0) {
    if (depth > 4 || !obj || typeof obj !== "object" || Array.isArray(obj)) return;
    for (const [k, v] of Object.entries(obj)) {
      const p = `${prefix}.${k}`;
      if (typeof v === "number") {
        paths.push(p);
      } else if (v && typeof v === "object" && !Array.isArray(v)) {
        scan(v, p, depth + 1);
      }
    }
  }
  scan(systemData, "system");
  return paths;
}
