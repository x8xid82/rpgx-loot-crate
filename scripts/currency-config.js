import { MODULE_ID } from "./settings.js";
import { discoverActorCurrencyPaths } from "./helpers.js";

export function openCurrencyConfig() {
  const currencies  = foundry.utils.deepClone(game.settings.get(MODULE_ID, "currencies") || []);
  const discovered  = discoverActorCurrencyPaths();
  const datalistId  = "lc-currency-paths-list";

  const datalistOptions = discovered.map(p => `<option value="${p}">`).join("");

  function rowHTML(c, idx) {
    return `
      <tr class="lc-cur-row" data-idx="${idx}">
        <td><input type="text" class="lc-cur-key"  value="${c.key}"        placeholder="key"  maxlength="12"></td>
        <td><input type="text" class="lc-cur-label" value="${c.label}"      placeholder="Label" maxlength="30"></td>
        <td><input type="text" class="lc-cur-abbr"  value="${c.abbr}"       placeholder="abbr" maxlength="6"></td>
        <td>
          <input type="text" class="lc-cur-path" value="${c.systemPath || ""}"
            placeholder="e.g. system.currency.gp" list="${datalistId}">
        </td>
        <td>
          <button class="lc-cur-remove lc-icon-btn danger" data-idx="${idx}" title="Remove">
            <i class="fas fa-times"></i>
          </button>
        </td>
      </tr>`;
  }

  function buildContent(rows) {
    return `
      <style>
        .lc-cur-table { width:100%; border-collapse: collapse; font-size: 0.82rem; }
        .lc-cur-table th { text-align:left; color:#8e9bb5; font-size:0.72rem; text-transform:uppercase;
          letter-spacing:.05em; padding:4px 6px; border-bottom:1px solid #1e2c47; }
        .lc-cur-table td { padding:4px 6px; }
        .lc-cur-table input { width:100%; background:#131c34; border:1px solid #1e2c47;
          border-radius:4px; color:#e2e8f0; padding:4px 6px; font-size:0.8rem; }
        .lc-cur-table input:focus { outline:none; border-color:#d4a017; }
        .lc-cur-hint { font-size:0.75rem; color:#8e9bb5; margin: 8px 0 0 0; }
        .lc-cur-hint strong { color:#d4a017; }
        #lc-cur-add-btn { margin-top:10px; }
      </style>
      <datalist id="${datalistId}">${datalistOptions}</datalist>
      <table class="lc-cur-table">
        <thead>
          <tr>
            <th style="width:70px">Key</th>
            <th style="width:100px">Label</th>
            <th style="width:55px">Abbr</th>
            <th>Character Sheet Path</th>
            <th style="width:32px"></th>
          </tr>
        </thead>
        <tbody id="lc-cur-tbody">
          ${rows.map((c, i) => rowHTML(c, i)).join("")}
        </tbody>
      </table>
      <p class="lc-cur-hint">
        <strong>Path</strong> is the dot-notation field on the actor that holds this currency value.<br>
        dnd5e defaults: <strong>system.currency.gp</strong>, <strong>system.currency.sp</strong>, etc.<br>
        ${discovered.length
          ? `Detected <strong>${discovered.length}</strong> numeric fields on your actors — start typing to see suggestions.`
          : "No actors found — enter paths manually."}
      </p>
      <button id="lc-cur-add-btn" class="lc-btn lc-btn-secondary" style="margin-top:8px">
        <i class="fas fa-plus"></i> Add Currency
      </button>
    `;
  }

  let currentRows = foundry.utils.deepClone(currencies);

  const dialog = new Dialog({
    title: "Currency Configuration",
    content: buildContent(currentRows),
    buttons: {
      save: {
        label: '<i class="fas fa-save"></i> Save',
        callback: async (html) => {
          const saved = [];
          html.find(".lc-cur-row").each(function() {
            const key  = $(this).find(".lc-cur-key").val().trim();
            const label = $(this).find(".lc-cur-label").val().trim();
            const abbr  = $(this).find(".lc-cur-abbr").val().trim();
            const path  = $(this).find(".lc-cur-path").val().trim();
            if (key) saved.push({ key, label: label || key, abbr: abbr || key, systemPath: path || `system.currency.${key}` });
          });
          await game.settings.set(MODULE_ID, "currencies", saved);
          ui.notifications.info("Currency configuration saved.");
        },
      },
      cancel: { label: "Cancel" },
    },
    render: (html) => {
      // Add currency row
      html.find("#lc-cur-add-btn").on("click", () => {
        const newRow = { key: "", label: "", abbr: "", systemPath: "" };
        const tbody  = html.find("#lc-cur-tbody");
        const idx    = tbody.find("tr").length;
        tbody.append(rowHTML(newRow, idx));
        // Re-attach remove handlers
        html.find(".lc-cur-remove").off("click").on("click", function() {
          $(this).closest("tr").remove();
        });
      });
      // Remove row
      html.find(".lc-cur-remove").on("click", function() {
        $(this).closest("tr").remove();
      });
    },
    default: "save",
  }, { width: 590, height: 720, classes: ["rpgx-loot-crate-app", "lc-currency-dialog"] });

  dialog.render(true);
}
