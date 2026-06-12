# RPGX Loot Crate

[![Foundry VTT](https://img.shields.io/badge/Foundry%20VTT-v10+-green?style=flat-square)](https://foundryvtt.com)
[![Verified](https://img.shields.io/badge/Verified-v14-brightgreen?style=flat-square)](https://foundryvtt.com)
[![Version](https://img.shields.io/badge/Version-1.1.0-blue?style=flat-square)](https://github.com/x8xid82/rpgx-loot-crate/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)
[![Patreon](https://img.shields.io/badge/Support-Patreon-orange?style=flat-square)](https://www.patreon.com/c/rpgxstudios)
[![Part of RPGX Toolbelt](https://img.shields.io/badge/RPGX-Toolbelt-green?style=flat-square)](https://www.rpgxstudios.com)

**A Foundry VTT module by RPGX Studios / X8 Studios**

---

RPGX Loot Crate gives your table a full shared inventory economy. The GM creates named loot chests that assigned players can access from a single floating panel. Players negotiate live item trades with each other and with NPCs in real time. Characters submit crafting requests that feed into a GM-reviewed queue, advance through long rests, and finish with an AI-generated item informed by the materials used, the currency invested, the character's level, and your campaign's own genre and lore.

Free to use out of the box. Pro features unlock through RPGX Proton with an active Patreon subscription.

> **Part of the RPGX Toolbelt suite.** All AI features run 100% locally through Proton. No data leaves your machine.

---

## Table of Contents

- [Features](#features)
  - [Free Tier](#free-tier)
  - [Pro Tier](#pro-tier)
- [Requirements](#requirements)
- [Installation](#installation)
- [Settings](#settings)
- [How to Use](#how-to-use)
  - [Party Loot Crates](#party-loot-crates)
  - [Live Trading](#live-trading)
  - [Item Crafting](#item-crafting)
  - [Configuring Currencies](#configuring-currencies)
  - [Connecting RPGX Proton](#connecting-rpgx-proton)
- [Hosting Compatibility](#hosting-compatibility)
- [RPGX Toolbelt Suite](#rpgx-toolbelt-suite)
- [Support](#support)
- [License](#license)

---

## Features

### Free Tier

No account, no key, no setup beyond installing the module.

**Party Loot Crates**
- Create up to 3 shared party loot crates per world
- Add, remove, and organize items inside each crate
- Assign crate access per character and control GM visibility
- Drag items directly from a crate onto any actor sheet to claim them
- Every pickup posts a public chat card to the Foundry chat log
- Rename crates and manage ownership directly from the crate view

**Party Bank**
- Each crate has its own currency bank tracking all configured denominations
- Players deposit and withdraw currency freely from any crate they own
- All transactions post to the chat log
- GMs can set exact bank balances at any time without going through a character

**Live Trading**
- Initiate a real-time trade with any character or NPC in the current scene
- Both sides see each other's offers update live as items are added or removed
- Either party can pull back and adjust their offer at any point before accepting
- The Accept button appears only once both sides have confirmed their offer
- Free tier supports up to 3 items per side per trade

**Currency Configuration**
- Fully configurable currency system: set your own labels, abbreviations, and actor data paths
- Auto-detects numeric fields on your actors and suggests them as you type
- Works with any game system, not just D&D
- Defaults to standard D&D 5E denominations (pp, gp, ep, sp, cp)

**General**
- Fully system agnostic: works with any Foundry game system
- Item inspection on click opens the full item sheet from inside a crate
- Works on all three Foundry hosting types: local, dedicated server, and Forge

---

### Pro Tier

Requires [RPGX Proton](https://www.rpgxstudios.com) running on the GM's machine with an active Patreon subscription. Proton is free to download. Pro features require $3 per month after a 14-day free trial.

**Unlimited Crates**
- No cap on the number of party loot crates per world

**Unrestricted Trading**
- No item cap on either side of a trade
- Include currency alongside items in your offer
- Full confirm and counter-offer flow: both parties must actively confirm before the trade executes

**AI-Assisted Item Crafting**
- Players submit craft requests with materials, currency, and a target item type
- The GM receives a notification with all submitted details and sets how many long rests the craft requires
- Approved crafts enter a rest-based queue that advances automatically on long rests, or manually if the player clicks Rest
- When the counter hits zero, the craft is marked ready and the GM is notified
- At the award step the GM generates the item with AI or creates it manually
- AI generation uses the materials, GP value, character level, game system, and campaign genre
- Genre governs all narrative output: names, descriptions, flavour, and tone
- Game system governs mechanical stat blocks only
- The GM can re-generate as many times as needed before awarding
- The finished item is created from within the award dialog and dragged onto the player's actor sheet
- A public chat card posts to the table confirming the item and who received it
- Materials and currency are fully refunded on cancellation at any stage

---

## Requirements

| Requirement | Detail |
|---|---|
| Foundry VTT | v10 or higher (verified on v14) |
| Game System | Any (fully system agnostic) |
| RPGX Proton | v3.0.0 or higher (Pro features only) |

RPGX Loot Crate has no external dependencies for the free tier. Pro features require RPGX Proton running on the GM's machine or accessible via RPGX AI Bridge.

---

## Installation

### Option A: Foundry Module Browser

Search for **RPGX Loot Crate** in the Foundry VTT module browser and install directly.

### Option B: Manifest URL

1. Open Foundry VTT and go to **Add-on Modules**
2. Click **Install Module**
3. Paste the manifest URL into the field at the bottom:

```
https://github.com/x8xid82/rpgx-loot-crate/releases/latest/download/module.json
```

4. Click **Install**

### Option C: Manual Install

1. Download the latest `rpgx-loot-crate.zip` from the [Releases](https://github.com/x8xid82/rpgx-loot-crate/releases) page
2. Extract the zip into your Foundry `Data/modules/` folder
3. The extracted folder must be named `rpgx-loot-crate`
4. Restart Foundry and enable the module in your world

---

## Settings

All settings are found under **Game Settings > Module Settings > RPGX Loot Crate**.

| Setting | Description |
|---|---|
| AI Language Model | The Ollama model used for AI item generation. Must be installed in Proton. |
| RAG Server URL | The URL of your RPGX Proton RAG server. Default is `http://127.0.0.1:3033`. |
| Proton RAG Auth Token | The auth token shown in your Proton app settings. If RPGX AI Assistant is installed, its token is used automatically. |
| Game System | The rule system your game runs on. Used by AI generation to keep mechanical output accurate. |
| Campaign Genre | The mood and setting of your campaign. Governs all narrative content in AI generation. Genre always wins over game system for descriptions, names, and flavour. |
| Confirm Crate Deletion | Require typing the crate name to confirm when deleting a crate. |

**Supported AI model tiers:**

| Tier | Model | RAM Required |
|---|---|---|
| Lite | phi4-mini | 4 to 6 GB |
| Standard (default) | phi4 | 8 to 12 GB |
| Enhanced | phi4-reasoning | 12 GB or more |
| Premium | phi4-reasoning:plus | 16 GB or more |

Custom model names are supported for any Ollama-compatible model not listed above.

---

## How to Use

### Opening Loot Crate

Once the module is enabled in your world, a chest icon appears floating on the Foundry canvas. Click it to open the Loot Crate panel. The panel has three tabs: **Crates**, **Trade**, and **Craft**.

---

### Party Loot Crates

**Creating a crate (GM only)**
1. Open the Loot Crate panel and go to the **Crates** tab
2. Click **New Crate** and give it a name
3. Add the actors that should have access to this crate
4. The crate is now visible and accessible to all assigned players

**Adding items**
- Drag any item from an actor sheet, compendium, or the item sidebar into an open crate
- Items dragged from an actor sheet are removed from the source automatically

**Taking items**
- Players drag items from the crate directly onto their own actor sheet
- A chat card posts publicly confirming what was taken and from which crate

**Party Bank**
- Each crate shows your full currency setup with deposit and withdraw controls
- All transactions are logged to the Foundry chat
- GMs can use the direct edit mode to set exact balances without a character

---

### Live Trading

**Starting a trade**
1. Go to the **Trade** tab in the Loot Crate panel
2. Select the character or NPC you want to trade with
3. Click **Initiate Trade**: a live trade window opens for both parties

**The trade window**
- Both sides see each other's offers update in real time
- Drag items from your inventory into your offer area (Free: up to 3 items, Pro: unlimited)
- Add currency to your offer if desired (Pro)
- Click **Confirm Offer** when you are satisfied
- The **Accept Trade** button appears only when both parties have confirmed
- Either party can click **Unconfirm** to pull back and adjust their offer at any time before the final accept

---

### Item Crafting

**Submitting a craft request (Player)**
1. Go to the **Craft** tab in the Loot Crate panel
2. Click **New Craft Request**
3. Describe what you are trying to make, drag in your materials, and add any currency you are investing
4. Submit the request: the GM receives a notification with all details

**Reviewing a craft request (GM)**
1. Open the Loot Crate panel and go to the **Craft** tab
2. Click any pending craft request to open the GM review window
3. Review the materials and set how many long rests the craft requires
4. Click **Approve** to start the queue, or **Reject** to return materials and currency to the player

**Craft progress**
- Approved crafts appear in the player's queue with a rest counter
- Progress advances automatically when the character takes a long rest in Foundry
- Players can also click **Rest** manually to advance a craft
- When the counter reaches zero, the craft is marked **Ready**

**Awarding the item (GM)**
1. Click the completed craft in the GM view
2. Choose **Generate with AI** to produce a name and description based on the craft context, or **Create Manually** to build the item yourself
3. Re-generate as many times as needed before committing
4. Create the item from within the award dialog and drag it onto the player's actor sheet
5. A public chat card posts confirming the award
6. The craft is removed from the queue automatically

**Canceling a craft**
- Players and GMs can cancel any pending or in-progress craft at any time
- All materials and currency are refunded to the player on cancellation

---

### Configuring Currencies

1. Open the Loot Crate panel as GM
2. Click the **Configure Currencies** button
3. For each denomination, set:
   - **Label**: the display name (e.g. Gold, Credits, Bottle Caps)
   - **Abbreviation**: short form shown in the UI (e.g. gp, cr)
   - **System Path**: the actor data path Foundry uses for this currency (e.g. `system.currency.gp`). The field suggests detected paths from your actors as you type.
4. Save: the currency panel updates immediately across all crates

---

### Connecting RPGX Proton

1. Download and launch [RPGX Proton](https://www.rpgxstudios.com) on the GM's computer
2. Complete the Proton setup: Ollama models download automatically on first run
3. In Foundry, go to **Module Settings** and find the RPGX Loot Crate section
4. Enter your **Proton RAG Auth Token** (found in the Proton app settings)
5. Set the **RAG Server URL** if needed (default: `http://127.0.0.1:3033`)
6. Set **Game System** and **Campaign Genre** to give the AI context for crafted items
7. Save settings: Pro features unlock automatically

> **Cross-module setup:** If RPGX AI Assistant is already installed and configured, Loot Crate reads its Proton token, Game System, and Campaign Genre automatically. No additional configuration needed in Loot Crate.

> **Remote GM setup:** If Foundry runs on a remote server or Forge and Proton runs on your local machine, use [RPGX AI Bridge](https://www.rpgxstudios.com) to relay AI traffic between them. No additional configuration is needed in Loot Crate once Bridge is active.

---

## Hosting Compatibility

RPGX Loot Crate is designed to work in all three common Foundry hosting scenarios without extra steps.

| Hosting Type | Free Tier | Pro Tier |
|---|---|---|
| Local (GM's machine) | Full support | Proton runs locally, full support |
| Dedicated server (self-hosted) | Full support | Use RPGX AI Bridge to connect Proton |
| Forge (cloud hosted) | Full support | Use RPGX AI Bridge to connect Proton |

All real-time features including trading, the craft queue, and chat card notifications use Foundry's built-in socket system and work across all hosting types without any additional configuration.

---

## RPGX Toolbelt Suite

RPGX Loot Crate is one part of a growing suite of AI-powered tools for Foundry VTT. All AI features across the suite run fully locally through Proton.

| Module | Description | Price |
|---|---|---|
| [RPGX Proton](https://www.rpgxstudios.com) | Local AI hub for the entire suite. Bundles Ollama: no separate install needed. | $3/mo |
| [RPGX AI Assistant](https://www.rpgxstudios.com) | Ask your AI anything about your world, rules, or lore. | Free |
| [RPGX Quest Log](https://www.rpgxstudios.com) | Shared quest tracking with AI-generated quest content. | Free / Pro |
| **RPGX Loot Crate** | Party inventory, live trading, AI-assisted crafting. | Free / Pro |

---

## Support

Found a bug? Have a question? Here is where to find us.

- **Website:** [rpgxstudios.com](https://www.rpgxstudios.com)
- **Discord:** [discord.gg/9PAuuDVUZJ](https://discord.gg/9PAuuDVUZJ)
- **Bug Reports:** [discord.gg/BAXavrCxyT](https://discord.gg/BAXavrCxyT)
- **Patreon:** [patreon.com/c/rpgxstudios](https://www.patreon.com/c/rpgxstudios)
- **GitHub Issues:** [github.com/x8xid82/rpgx-loot-crate/issues](https://github.com/x8xid82/rpgx-loot-crate/issues)
- **Facebook:** [facebook.com/rpgxstudios](https://www.facebook.com/rpgxstudios)
- **YouTube:** [RPGX Studios on YouTube](https://www.youtube.com/channel/UCjnNDylAWZcqLoSIKKSA1WQ)

Gold Members get new releases two weeks early and direct access for bug reports and feedback. Silver Members get releases two weeks before general availability.

---

## License

MIT License

Copyright (c) 2026 X8 Studios / RPGX Studios

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

*RPGX Loot Crate is an independent project and is not affiliated with Foundry Gaming LLC.*
