export const SOCKET_NAME = "module.rpgx-loot-crate";

export const SocketTypes = {
  // Trade
  TRADE_REQUEST:   "TRADE_REQUEST",
  TRADE_ACCEPT:    "TRADE_ACCEPT",
  TRADE_DECLINE:   "TRADE_DECLINE",
  TRADE_UPDATE:    "TRADE_UPDATE",
  TRADE_CONFIRM:   "TRADE_CONFIRM",
  TRADE_CANCEL:    "TRADE_CANCEL",
  TRADE_COMPLETE:  "TRADE_COMPLETE",
  // Craft
  CRAFT_GM_NOTIFY: "CRAFT_GM_NOTIFY",
  CRAFT_APPROVED:  "CRAFT_APPROVED",
  CRAFT_DENIED:    "CRAFT_DENIED",
  REST_REQUEST:    "REST_REQUEST",
  REST_APPROVED:   "REST_APPROVED",
  REST_DENIED:     "REST_DENIED",
  CRAFT_READY:     "CRAFT_READY",
  CRAFT_COMPLETE:  "CRAFT_COMPLETE",
  // Shared state
  CRATE_UPDATED:        "CRATE_UPDATED",
  // GM relay — players emit this to ask GM to perform a world-settings write
  RELAY_SETTINGS_SET:   "RELAY_SETTINGS_SET",
  // Non-GM players relay trade execution to GM who has permission to delete items from any actor
  RELAY_EXECUTE_TRADE:  "RELAY_EXECUTE_TRADE",
};

export class LootCrateSocket {
  static #handlers = {};

  static register() {
    game.socket.on(SOCKET_NAME, (data) => {
      const fn = this.#handlers[data.type];
      if (fn) fn(data);
    });
  }

  static on(type, fn)  { this.#handlers[type] = fn; }
  static off(type)     { delete this.#handlers[type]; }

  static emit(type, payload = {}) {
    game.socket.emit(SOCKET_NAME, { type, ...payload });
  }
}
