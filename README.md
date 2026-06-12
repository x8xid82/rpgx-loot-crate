Coming Soon - Currently in Early Release (Beta) 



\# RPGX Loot Crate



\*\*A Foundry VTT module by RPGX Studios / X8 Studios\*\*



\[!\[Foundry VTT](https://img.shields.io/badge/Foundry%20VTT-v10+-green?style=flat-square)](https://foundryvtt.com)

\[!\[License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

\[!\[Patreon](https://img.shields.io/badge/Support-Patreon-orange?style=flat-square)](https://www.patreon.com/c/rpgxstudios)

\[!\[Part of RPGX Toolbelt](https://img.shields.io/badge/RPGX-Toolbelt-green?style=flat-square)](https://www.rpgxstudios.com)



\---



RPGX Loot Crate adds a full shared inventory economy to your Foundry VTT table. Manage shared party wealth across multiple chests, negotiate live item trades between characters and NPCs, and run an AI-assisted crafting queue that integrates directly with long rests. Fully system agnostic with configurable currency types — works with any game system.



> \*\*Part of the RPGX Toolbelt suite.\*\* Pro features require \[RPGX Proton](https://www.rpgxstudios.com), the local AI hub for Foundry VTT.



\---



\## Table of Contents



\- \[Features](#features)

&#x20; - \[Free Tier](#free-tier)

&#x20; - \[Pro Tier](#pro-tier)

\- \[Requirements](#requirements)

\- \[Installation](#installation)

\- \[How to Use](#how-to-use)

&#x20; - \[Party Loot Crates](#party-loot-crates)

&#x20; - \[Live Trading](#live-trading)

&#x20; - \[Item Crafting](#item-crafting)

&#x20; - \[Configuring Currencies](#configuring-currencies)

&#x20; - \[Connecting RPGX Proton](#connecting-rpgx-proton)

\- \[Hosting Compatibility](#hosting-compatibility)

\- \[RPGX Toolbelt Suite](#rpgx-toolbelt-suite)

\- \[Support](#support)

\- \[License](#license)



\---



\## Features



\### Free Tier



No account or key required. Install and go.



\- \*\*Up to 3 shared Party Loot Crates\*\* — create named chests for your group to share

\- \*\*Add, remove, and organize items\*\* inside each crate

\- \*\*Configurable currency types\*\* — set your own labels, abbreviations, and system field paths to match any game system

\- \*\*Shared party bank\*\* — track group currency across all denominations in one place

\- \*\*Drag items to actor sheets\*\* — pull items directly from the crate onto any character

\- \*\*Live player-to-player trading\*\* — real-time trade window with up to 3 items per side (free cap)

\- \*\*GM-controlled visibility\*\* — GMs manage crate access and ownership

\- \*\*Chat card notifications\*\* — item pickups and currency withdrawals post to the Foundry chat log

\- \*\*Works on all Foundry hosting types\*\* — local, dedicated server, and Forge-hosted games all supported



\### Pro Tier



Requires \[RPGX Proton](https://www.rpgxstudios.com) ($3/mo via Patreon after a 14-day free trial).



\- \*\*Unlimited Party Loot Crates\*\* — no cap on how many chests your world can have

\- \*\*Unrestricted live trading\*\* — no item cap; offer as many items as needed on either side

\- \*\*Currency exchange in trades\*\* — include gold, credits, or any custom currency in your offer

\- \*\*Confirm and counter-offer UX\*\* — both parties must confirm before a trade executes; either side can back out at any point

\- \*\*AI-assisted item crafting queue\*\* — players submit craft requests with materials and currency; the GM reviews, approves, calls for rolls, and sets the number of rests required

\- \*\*Long rest integration\*\* — craft progress advances automatically when characters take long rests

\- \*\*GM direct currency editor\*\* — set exact party bank amounts directly from the panel without requiring a character

\- \*\*AI item generation\*\* — when a craft is complete, the AI generates an item name and description informed by:

&#x20; - Materials and currency used

&#x20; - Item value and character power level

&#x20; - Campaign genre and setting (pulled from RPGX AI Assistant settings)

&#x20; - World lore context from your RAG knowledge base

\- \*\*Drag-to-award\*\* — drag the finished crafted item directly onto an actor sheet to award it

\- \*\*Public craft completion card\*\* — a chat card is posted to the table when an item is awarded

\- \*\*GM manual award option\*\* — GMs can bypass AI generation and create the item manually if preferred



\---



\## Requirements



| Requirement | Version |

|---|---|

| Foundry VTT | v10+ |

| Game System | Any (system agnostic) |

| RPGX Proton \*(Pro only)\* | Latest |



RPGX Loot Crate has no external dependencies for the free tier. Pro features require RPGX Proton running on the same machine as the GM or accessible via RPGX AI Bridge.



\---



\## Installation



\### Option A — Foundry Module Manager



Search for \*\*RPGX Loot Crate\*\* in the Foundry VTT module browser and install directly.



\### Option B — Manifest URL



1\. Open Foundry VTT and go to \*\*Add-on Modules\*\*

2\. Click \*\*Install Module\*\*

3\. Paste the manifest URL into the field at the bottom:



```

https://github.com/x8xid82/rpgx-loot-crate/releases/latest/download/module.json

```



4\. Click \*\*Install\*\*



\### Option C — Manual Install



1\. Download the latest `rpgx-loot-crate.zip` from the \[Releases](https://github.com/x8xid82/rpgx-loot-crate/releases) page

2\. Extract the zip into your Foundry `Data/modules/` folder

3\. The extracted folder should be named `rpgx-loot-crate`

4\. Restart Foundry and enable the module in your world



\---



\## How to Use



\### Opening Loot Crate



Once the module is enabled in your world, a \*\*chest icon\*\* appears in the Foundry sidebar or scene controls bar. Click it to open the Loot Crate panel. The panel has three tabs: \*\*Crates\*\*, \*\*Trade\*\*, and \*\*Craft\*\*.



\---



\### Party Loot Crates



\*\*Creating a crate (GM)\*\*

1\. Open the Loot Crate panel and go to the \*\*Crates\*\* tab

2\. Click \*\*New Crate\*\* and give it a name

3\. Set which actors have access to the crate

4\. The crate is now visible to all assigned players



\*\*Adding items\*\*

\- Drag any item from an actor sheet, compendium, or item sidebar into an open crate

\- Items are stored in the crate and removed from the source if dragged from an actor sheet



\*\*Taking items\*\*

\- Players drag items from the crate directly onto their own actor sheet

\- A chat card posts publicly confirming what was taken and from which crate



\*\*Party Bank\*\*

\- Each crate has a currency section showing your configured denominations

\- Players can deposit or withdraw currency; all transactions are logged to chat

\- GMs have a direct edit mode to set exact balances without requiring a character



\---



\### Live Trading



\*\*Starting a trade (Free and Pro)\*\*

1\. Go to the \*\*Trade\*\* tab in the Loot Crate panel

2\. Select the character you want to trade with from the dropdown

3\. Click \*\*Initiate Trade\*\* — a live trade window opens for both parties



\*\*The trade window\*\*

\- Both sides see each other's offers update in real time

\- Drag items from your inventory into your offer area (Free: up to 3 items; Pro: unlimited)

\- Add currency to your offer if desired (Pro)

\- When satisfied, click \*\*Confirm Offer\*\*

\- The \*\*Accept Trade\*\* button appears only when both parties have confirmed

\- Either party can click \*\*Unconfirm\*\* to pull back and adjust their offer at any time



\---



\### Item Crafting



\*\*Submitting a craft request (Player)\*\*

1\. Go to the \*\*Craft\*\* tab in the Loot Crate panel

2\. Click \*\*New Craft Request\*\*

3\. Fill in what you are trying to make, drag in your materials, and add any currency

4\. Submit the request — the GM receives a notification with all details



\*\*Reviewing a craft request (GM)\*\*

1\. Open the Loot Crate panel and go to the \*\*Craft\*\* tab

2\. Click any pending craft request to open the GM review window

3\. Review the materials, set the skill check requirements, and set how many long rests the craft requires

4\. Click \*\*Approve\*\* to begin the crafting process — or \*\*Reject\*\* to return materials to the player



\*\*Craft progress\*\*

\- Approved crafts appear in the player's craft queue with a rest counter

\- Progress advances automatically when the character takes a long rest in Foundry

\- Players can also click \*\*Rest\*\* manually to advance a craft if needed

\- When the counter reaches zero, the craft is marked \*\*Ready\*\*



\*\*Awarding the item (GM)\*\*

1\. Click the completed craft in your GM view

2\. Choose \*\*Generate with AI\*\* to let Proton create a name and description based on the craft context, or \*\*Create Manually\*\* to open a standard Foundry item creation dialog

3\. Drag the finished item onto the player's actor sheet to award it

4\. A public chat card posts to the table confirming the award

5\. The craft is removed from the queue automatically



\*\*Canceling a craft\*\*

\- Players and GMs can cancel any pending or submitted craft at any time

\- All materials and currency are refunded to the player on cancellation



\---



\### Configuring Currencies



Loot Crate does not assume any currency system. You configure your own.



1\. Open the Loot Crate panel as GM

2\. Click the \*\*Configure Currencies\*\* button

3\. For each denomination, set:

&#x20;  - \*\*Label\*\* — the display name (e.g. Gold, Credits, Bottle Caps)

&#x20;  - \*\*Abbreviation\*\* — short form shown in the UI (e.g. gp, cr)

&#x20;  - \*\*System Path\*\* — the actor data path Foundry uses for this currency (e.g. `system.currency.gp`). The field suggests discovered paths from your actors as you type.

4\. Save and the currency panel updates immediately across all crates



\---



\### Connecting RPGX Proton



Pro features require RPGX Proton running on the GM's machine.



1\. Install and launch \[RPGX Proton](https://www.rpgxstudios.com) on the GM's computer

2\. Complete the Proton setup (Ollama models download automatically on first run)

3\. In Foundry, go to \*\*Module Settings\*\* and find the RPGX Loot Crate section

4\\. Enter your \\*\\*Proton RAG Auth Token\\*\\* (found in the Proton app settings)

5\\. Set the \\*\\*RAG Server URL\\*\\* if needed (default: `http://127.0.0.1:3033`)

6\\. Set \\*\\*Game System\\*\\* and \\*\\*Campaign Genre\\*\\* to give the AI context for crafted items

7\\. Save settings — Pro features unlock automatically



> \*\*Remote GM setup:\*\* If you run Foundry on a remote server and Proton on your local machine, use \[RPGX AI Bridge](https://www.rpgxstudios.com) to relay AI traffic between them. No additional configuration is needed in Loot Crate once Bridge is active.



\---



\## Hosting Compatibility



RPGX Loot Crate is designed to work in all three common Foundry hosting scenarios.



| Hosting Type | Free Tier | Pro Tier |

|---|---|---|

| Local (GM's machine) | Full support | Proton runs locally, full support |

| Dedicated server (self-hosted) | Full support | Use RPGX AI Bridge to connect Proton |

| Forge (cloud hosted) | Full support | Use RPGX AI Bridge to connect Proton |



All real-time features (trading, craft queue, chat cards) use Foundry's built-in socket system and work across all hosting types without any additional configuration.



\---



\## RPGX Toolbelt Suite



RPGX Loot Crate is one part of a growing suite of tools for Foundry VTT.



| Module | Description | Price |

|---|---|---|

| \[RPGX Proton](https://www.rpgxstudios.com) | Local AI hub for the entire suite. Bundles Ollama, no separate install needed. | $3/mo |

| \[RPGX AI Assistant](https://www.rpgxstudios.com) | Ask your AI anything about your world, rules, or lore — all fully local and private. | Free |

| \[RPGX Quest Log](https://www.rpgxstudios.com) | Shared quest tracking with AI-generated quest content. | Free / Pro |

| \*\*RPGX Loot Crate\*\* | Party inventory, live trading, AI crafting. | Free / Pro |



All AI features across the suite run 100% locally through Proton. No data leaves your machine.



\---



\## Support



Found a bug? Have a question? Here is where to find us.



\- \*\*Website:\*\* \[rpgxstudios.com](https://www.rpgxstudios.com)

\- \*\*Patreon:\*\* \[patreon.com/c/rpgxstudios](https://www.patreon.com/c/rpgxstudios)

\- \*\*GitHub Issues:\*\* \[github.com/x8xid82/rpgx-loot-crate/issues](https://github.com/x8xid82/rpgx-loot-crate/issues)

\- \*\*Facebook:\*\* \[facebook.com/rpgxstudios](https://www.facebook.com/rpgxstudios)

\- \*\*YouTube:\*\* \[RPGX Studios on YouTube](https://www.youtube.com/channel/UCjnNDylAWZcqLoSIKKSA1WQ)



For Pro support and early access, join us on Patreon. Gold Members get new releases two weeks early and direct access for bug reports and feedback.



\---



\## License



MIT License



Copyright (c) 2026 X8 Studios / RPGX Studios



Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:



The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.



THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.



\---



\*RPGX Loot Crate is an independent project and is not affiliated with Foundry Gaming LLC.\*



