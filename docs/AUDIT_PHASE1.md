> Historická zpráva zapsaná v době auditu (před pozdějšími opravami); čísla označená `ESTIMATED` jsou odhady odvozené z kódu, nikoli z hraní.

# Rogue-Match — Fáze 1: Kompletní Read-Only Audit

> **Režim auditu:** Striktně read-only. Nebyly vytvořeny, změněny, smazány ani přeformátovány žádné zdrojové soubory ani instalovány žádné závislosti (`git status --short` ukazuje pouze původně nesledovaný `new 1.txt`). Audit spojil nezávislá šetření tří specialistů (`game-architect`, `game-designer`, `qa-engineer`), přímé ověření v kódu i živé ověření v prohlížeči (`browser`).

## Shrnutí stavu & Runtime ověření

Projekt je funkční prototyp (větve `setup/agents`, verze `APP_VERSION = '0.3.57'` v [Game.js](src/core/Game.js#L21); badge v [README.md](README.md#L8) uvádí zastaralou `0.3.2`). **Neexistuje `package.json`, bundler, lokální Phaser, CI ani ukládání runu.**

**Skutečně spuštěné ověření (přes `python -m http.server 8765 --bind 127.0.0.1`):**
- **Build:** Není k dispozici (žádný `package.json` ani build skript).
- **Testy** (`http://127.0.0.1:8765/tests/TestRunner.html`):
  - **Výsledek:** **`Tests: 17 | Passed: 10 | Failed: 7`** (20/20 síťových požadavků `200 OK`; 7 chyb v konzoli odpovídajících selhaným testům).
  - **GridData Advanced Logic:** `5/5` prošlo.
  - **RunManager - Map Generation & Logic:** `2/7` prošlo, `5` selhalo:
    - `Expected 10 but got 12` (zastaralé očekávání 10 pater místo 12).
    - `Expected 1 but got 3` (Boss tier index / validace).
    - `Too many Shops: 4 (Max 3)`.
    - `Start Node 0-0 has NO path to a Treasure! Seed: 0`.
    - `Shop Too Close at 6-0 (Grandparent was Shop)`.
  - **CombatManager - Logic & AI:** `3/5` prošlo, `2` selhalo:
    - `Expected 60 but got 80` (Warrior má `80` HP v [heroes.js](src/data/heroes.js#L5)).
    - `TypeError: cm.enemy.addBuff is not a function`.
  - Soubory [ActTransition.test.js](tests/ActTransition.test.js) a [SkillSystem.test.js](tests/SkillSystem.test.js) nejsou v [TestRunner.html](tests/TestRunner.html#L126-L128) vůbec naimportovány.
- **Živý běh hry** (`http://127.0.0.1:8765/index.html`):
  - `50/50` síťových požadavků `200 OK`, **`0` chyb v konzoli** během otestovaného průchodu.
  - Ověřena smyčka: `HeroSelectScene` (výběr **Warrior**) → `MapScene` (12 pater, TopBar, Settings, Mastery Deck, Adventurer's Guide) → `BattleScene` (Warrior vs **Giant Rat**) → swap/match **Shield**, **Bow** (Piercing Shot), T-shape Match-5 **Coin** + kaskáda, neplatný swap (vrácen bez ztráty tahu), konec tahu & útok nepřítele (`Kick Dirt (Trash 3)`, `Enduring Guard` udržel `3` Block), odstranění Trash sousedním matchem, **Mana** match, schopnost **Shield Slam** (i při `0/3` tazích), **Sword** match, vítězství → `RewardScene` (`VITALITY`, `DEEP FOCUS`, `SPIKED RIM`) → návrat do `MapScene` s odemčenými uzly 2. patra a zapsaným `SPIKED RIM` v Mastery Decku.
  - **Nová živě potvrzená chyba:** Při seslání `Shield Slam` Combat Log vypisuje **`> Player gained -6 block.`** (protože [SkillSystem.js](src/combat/skills/SkillSystem.js) volá `addBlock(-shieldCost)`).

**Smírčí poznámky mezi specialisty (ověřeno přímo v kódu):**
1. **`THORNS` nekonečná rekurze:** `qa-engineer` původně označil `Entity.takeDamage() ↔ StatusEffectManager.onHit()` za nekonečnou rekurzi, ale přímým čtením [StatusEffectManager.js](src/combat/StatusEffectManager.js#L125-L133) bylo potvrzeno, že `onHit()` volá `attacker.takeDamage(thorns)` bez parametru `source` (`source = null`), takže k rekurzi **dnes nedochází**. Skutečná chyba je ale **špatné pořadí operací** v [Entity.js](src/combat/entities/Entity.js#L62-L81) (viz B5 níže).
2. **Počet Mastery traitů:** Přímým přepočtem registrací v [MasteryManager.js](src/logic/MasteryManager.js#L32-L360) je přesný počet **`25` traitů** (`8` Sword, `5` Shield, `4` Potion, `3` Mana, `5` Coin, `0` Bow) — údaj `game-designer` byl přesný (`qa-engineer` uvedl 24).
3. **Počet souborů:** `src/` obsahuje **`44`** souborů, `assets/` obsahuje **`37`** souborů (1 audio + 3 pozadí + 10 entit + 6 ikon schopností + 9 UI ikon + 8 itemů).

---

## A. Ověřeně funkční systémy (kód + runtime)
- **Boot & načítání scén:** `BootScene` → `HeroSelectScene` → `MapScene` → `BattleScene` → `RewardScene` → `MapScene` funguje bez runtime výjimek.
- **Základní Match-3 smyčka (`8×8` grid):** detekce Match-3/4/5 a T/L tvarů, gravitace, doplňování, neplatné swapy bez ztráty tahu, mechanika `Trash` (čištění sousedním matchem) i `Lock`, základní kaskády.
- **Tahová smyčka a ekonomika 3 tahů:** odpočet `Moves: 3/3`, přechod na tah nepřítele, provedení AI záměru, reset tahů, `Enduring Guard` (zadržení poloviny Blocku pro Warriora).
- **Aktivní schopnost `Shield Slam`:** použitelnost za `0` tahů, odečtení `6` Block + `8` Mana, udělení `14` DMG, korektní ukončení boje při smrtelném zásahu.
- **Základní UI a překryvy:** TopBar (`HP`, `Gold`, relikvie), Settings modal (`Master Volume`, `Auto End Turn`, `Show Combat Log`), Mastery Deck overlay, Adventurer's Guide modal (po obsahové stránce však zastaralý — viz B15), rozbalovací Combat Log.
- **Odměna po běžném boji:** výběr 1 ze 3 karet (`Mastery` / utilita), přičtení zlata a aktualizace mapy.
- **Perzistence nastavení (částečná):** `SettingsManager` ukládá do `localStorage['rogue_match_settings']` s `try/catch`.

*(Pozn.: `ShopScene`, `EventScene`, `TreasureScene`, `RestScene`, `Huntress`, `Plague Doctor`, Act 2 a konec runu nebyly v tomto průchodu klikány v prohlížeči — jejich nálezy níže jsou staticky ověřeny přímo z kódu.)*

---

## B. Ověřené defekty (potvrzeno v kódu a/nebo runtime)

### Kritické (Critical)
| ID | Soubor / systém | Důkaz & dopad | Reprodukce | Doporučené řešení |
|---|---|---|---|---|
| **B1** | [index.html](index.html#L9) (`Phaser CDN`) | Phaser `3.80.1` se načítá výhradně z `https://cdnjs.cloudflare.com/...` bez lokálního balíku, SRI i fallbacku. Hra se offline / na Steamu nespustí. | Zablokovat `cdnjs.cloudflare.com` a reloadovat `index.html`. | Zavést `package.json`, lokální `phaser` a bundler (Vite). |
| **B2** | [Constants.js](src/core/Constants.js#L23-L25), [CombatManager.js](src/combat/CombatManager.js#L1088), [BattleScene.js](src/scenes/BattleScene.js#L115), [RunManager.js](src/core/RunManager.js#L756) (`EventBus` / `EVENTS`) | `EVENTS.GAME_OVER` a `EVENTS.VICTORY_GAME` jsou `undefined` (existuje jen `DEFEAT: 'game:defeat'`). Všechny nedefinované události sdílejí klíč `'undefined'` — jakýkoli překlep může spustit `handleDefeat()` a smazat run. | Zkontrolovat `EVENTS.GAME_OVER` / `EVENTS.VICTORY_GAME` v konzoli (`undefined`). | Doplnit konstanty do `EVENTS` a ve vývojovém režimu zakázat registraci/emitování neznámých klíčů. |
| **B3** | [CombatManager.js](src/combat/CombatManager.js#L641-L720) (`endTurn`) | Po `checkToxinOverdose()` (smrt nepřítele) ani po `EventBus.emit(EVENTS.TURN_END)` (smrt hráče např. z `greed_pact`) se `endTurn()` neukončí. Řádek 659 přepíše `this.turn = ENTITIES.ENEMY`, což umožní útok mrtvého nepřítele (`800ms` vs `1000ms` `handleVictory`) nebo dvojí spuštění `GAME_OVER`. | `greed_pact` + `HP <= 5` + konec tahu bez mince; nebo zabití nepřítele Toxin Overdose při konci tahu. | Po `checkToxinOverdose()` i `TURN_END` vložit guard `if (this.turn === ENTITIES.ENDED || this.player.isDead || this.enemy.isDead) return;`. |
| **B4** | [BattleScene.js](src/scenes/BattleScene.js#L127-L152) & [RewardScene.js](src/scenes/RewardScene.js#L13-L66) (`Elite/Boss` odměny) | `BattleScene` generuje relikvie přes `runManager.generateEliteRewards()` a posílá je v `data.rewards.choices`, ale `RewardScene` je úplně ignoruje a vždy vygeneruje běžný Mastery draft. | Porazit Elite (`dragon`/`ent`) nebo Bosse (`crystal_burrower`/`corrupted_treant`). | Rozhodnout s vlastníkem (relikvie místo / navíc k Mastery) a vykreslit `data.rewards.choices`. |
| **B5** | [Entity.js](src/combat/entities/Entity.js#L62-L81) & [StatusEffectManager.js](src/combat/StatusEffectManager.js#L125-L133) (`takeDamage` / `onHit`) | `ENTITY_DAMAGED` a `statusManager.onHit(source)` (Thorns) běží **před** odečtením `currentHP` a `die()`. Smrtící zásah do cíle s Thorns může zabít útočníka dřív, než zemře cíl. `onHit` navíc reaguje i na plně zablokovaný útok (`actualDamage === 0`). | Nepřítel `1 HP` + `10 Thorns`, hráč `5 HP` → match 3 Swords zabije hráče dřív než nepřítele. | Nejprve odečíst HP, pak reagovat (`onHit` jen pro kontaktní útoky s `triggerOnHit !== false`), pak vyhodnotit smrt. |
| **B6** | [GridData.js](src/logic/GridData.js#L450-L533) (`reshuffle` ↔ `deadlockPurge`) | Vzájemná neohraničená rekurze: když `reshuffle()` selže 100×, volá `deadlockPurge()`, který vyčistí jen `LOCK`/`TRASH` (nemění běžné gemy) a volá `this.reshuffle(true)` bez hloubkového limitu → `RangeError: Maximum call stack size exceeded`. | Skewnout desku (např. 60 `SWORD`, 4 `SHIELD`) a zavolat `window.grid.reshuffle()`. | Přidat limit pokusů a při selhání přestavět desku přes `initialize()`. |

### Vysoké (High)
| ID | Soubor / systém | Důkaz & dopad | Doporučené řešení |
|---|---|---|---|
| **B7** | [CombatManager.js](src/combat/CombatManager.js#L105-L119) vs [L1114-L1132](src/combat/CombatManager.js#L1114-L1132) (`destroy`) | Duplicitní metoda `destroy()` přepisuje první definici → `this.turnTimer.remove(false)` se nikdy nespustí; `this.autoturnTimer` ani retry timer (L196) se neuklízejí; `window.combat` zůstává po boji ukazovat na zničenou instanci. | Sloučit do jedné `destroy()`, zrušit všechny timery a vyčistit `window.combat`. |
| **B8** | [CombatView.js](src/view/CombatView.js#L104), [L147-L149](src/view/CombatView.js#L147-L149), [CombatLogView.js](src/view/CombatLogView.js#L141), [L230](src/view/CombatLogView.js#L230), [TopBar.js](src/view/TopBar.js#L116-L132), [GridView.js](src/view/GridView.js#L71-L72) | Masivní úniky `EventBus` a input listenerů napříč restarty scén (Phaser instance znovu používá). `BattleScene.shutdown` vůbec nevolá `this.logView.destroy()`. `GridView.js:71-72` registruje `GRID_GRAVITY` **2×** (zdvojené pády). `TopBar.js:63-64` volá `createGuideOverlay()` **2×**. | Zavést `DisposableGroup`/uložené reference pro každý listener, odstranit duplicity, v `BattleScene.shutdown()` volat `logView.destroy()`, použít `.once('shutdown')`. |
| **B9** | [GridData.js](src/logic/GridData.js#L275), [L321](src/logic/GridData.js#L321), [L337](src/logic/GridData.js#L337), [L352](src/logic/GridData.js#L352), [CombatManager.js](src/combat/CombatManager.js#L778), [L842-L899](src/combat/CombatManager.js#L842-L899), [SkillSystem.js](src/combat/skills/SkillSystem.js#L130) | Nezrušitelné raw `setTimeout` a async IIFE (`MANA_DEVOUR`) běží i po ukončení boje, emitují události do další scény nebo padají na `this.enemy === null`. | Nahradit injektovaným zrušitelným schedulerem a přidat `isDestroyed` guard do všech async pokračování. |
| **B10** | [MasteryManager.js](src/logic/MasteryManager.js#L283-L292), [CombatAnimations.js](src/view/CombatAnimations.js#L572), [L663](src/view/CombatAnimations.js#L663), [L872](src/view/CombatAnimations.js#L872), [L1075-L1148](src/view/CombatAnimations.js#L1075-L1148) | `Midas Touch` bez cílů nikdy nezavolá `onComplete()` → **trvalý deadlock** `animationQueue` (`isAnimating === true`). `animateOutbreak`/`PrismaticResonance` volají `onComplete` vícenásobně. `targets[0].id` neexistuje. | Guard pro `targets.length === 0` a `!this.scene`, `once` wrapper na `onComplete`, přidat `id` do výstupu `transmuteRandomGems`. |
| **B11** | [RelicSystem.js](src/combat/RelicSystem.js#L31) & [relics.js](src/data/relics.js#L34-L49) (`spiked_shield`) | Relikvie poslouchá `EVENTS.ENEMY_ATTACK`, který se už nikdy neemituje → **100% mrtvá**. | Napojit na `ENTITY_DAMAGED` (vyhodnotit Block před odečtením poškození). |
| **B12** | [RunManager.js](src/core/RunManager.js#L565-L591), [L615-L699](src/core/RunManager.js#L615-L699), [acts.js](src/data/acts.js#L16) | Act 2 ignoruje `act.enemies` — `spider`, `wolf`, `ent` se nikdy nespawnují jako běžní nepřátelé (a všechny Act 2 sprity jsou stejně placeholdery z Act 1). `_ensureFairness()` mění uzly na `'BATTLE'` bez volání `_assignEnemyToNode()`, takže tam zůstává defaultní `'slime'`. | Číst pool z `act.enemies` a po každé změně typu na `'BATTLE'` znovu přiřadit nepřítele. |
| **B13** | [events.json](src/data/events.json#L48), [EventScene.js](src/scenes/EventScene.js#L113-L166) | Event `mysterious_stranger` spouští neexistujícího nepřítele `'thief'` (tichý fallback na `'slime'`). Event `shrine_01` (`Desecrate`, `-5 HP`) nemá kontrolu smrti → hráč pokračuje s `0 HP`. | Přidat `'thief'` (nebo upravit ID) a přidat Game Over check / non-lethal guard po poškození v eventu. |
| **B14** | [RestScene.js](src/scenes/RestScene.js#L43-L86) | Tlačítko `REST` není při `200ms` yoyo tweenu zakázáno → rychlý dvoj/trojklik vyléčí hráče několikrát (+ vyrobí duplicitní tlačítka `CONTINUE`). | Okamžitě `bg.disableInteractive()` + guard `this.hasActed`. |
| **B15** | [TopBar.js](src/view/TopBar.js#L416-L519), [ShopScene.js](src/scenes/ShopScene.js#L77), [relics.js](src/data/relics.js#L148), [MasteryManager.js](src/logic/MasteryManager.js#L82-L92), [CombatView.js](src/view/CombatView.js#L1242), [enemies.js](src/data/enemies.js#L12-L13) | **Rozpory mezi UI/popisy a kódem:** Adventurer's Guide popisuje odstraněné bonusy Match-4/5, chybí v něm všechny 4 reálné schopnosti hrdinů a odkazuje na nenačtenou `ability_1`; `potion_strength` slibuje `+2 Str for Combat`, ale mizí po 1. Sword matchi; `corrupted_flask` slibuje Match-5 `+8` Toxin a reset na `0`, kód dává `5` a nechává přebytek; `sword_rare_parry` píše `Match-3`, trigger je `MATCH_4`; `Aimed Shot` badge píše `< 9`, pravidlo je `<= 9`; tooltip útoku nepřítele zdvojeně přičítá Strength; `BuffStrength(4)` zobrazuje `"3 Turns"`; `BARRICADE` nemá ikonu statusu; `Enemy.getStrength()` ignoruje `value` a vrací `strengthMagnitude \|\| 5`. | Sjednotit texty s jediným zdrojem pravdy v datech a potvrdit zamýšlený balans. |
| **B16** | [Constants.js](src/core/Constants.js#L182-L190) & [StatusEffectManager.js](src/combat/StatusEffectManager.js#L17-L22) | Duplicitní klíče (`WEAKNESS`, `INVULNERABLE`). Druhý zápis `INVULNERABLE` potichu přepisuje `max: 1` na `max: 99`. | Smazat duplicity a potvrdit zamýšlený cap (`1` vs `99`). |
| **B17** | [relics.js](src/data/relics.js#L75-L105) (`crimson_hourglass`) | Neplatný swap na 4. tahu (při `Bleed 94–99` nebo po refundu tahu přes `quiver_of_plenty`/`blade_waltz`) umí zdarma odečíst `6` Bleed. | Aplikovat cenu relikvie až po potvrzeném platném swapu, případně ukládat přesný `added` počet. |
| **B18** | [SkillSystem.js](src/combat/skills/SkillSystem.js#L88-L102) (`EXTRACTION`) | Léčí z pre-mitigation poškození místo návratové hodnoty `enemy.takeDamage()` (při plném Blocku nepřítele hráč stejně vyléčí plný bonus). | Použít skutečně udělené `actualDmg` (nebo přidat `isPiercing` dle záměru). |
| **B19** | [CombatManager.js](src/combat/CombatManager.js#L950-L959) (`enduring_guard` vs `BARRICADE`) | Větvení `else if` způsobí, že Warriorova startovní relikvie `enduring_guard` zablokuje epický trait `BARRICADE` (místo ponechání 100 % Blocku ho sníží na polovinu). | Vyhodnotit `BARRICADE` s vyšší prioritou před `enduring_guard`. |
| **B20** | [Game.js](src/core/Game.js#L46-L49), [DebugView.js](src/view/DebugView.js#L80-L85), [L125-L129](src/view/DebugView.js#L125-L129), [DebugTools.js](src/core/DebugTools.js#L122-L128) | Debug konzole a `window.cheats` (zkratky `` ` `` / `Shift+D`) jsou vždy aktivní; `DebugView` přepisuje `window.onmousemove`/`onmouseup`; `cheats.unlockMap()` volá neexistující API. | Zamknout za dev flag (`import.meta.env.DEV`) a opravit event listenery. |
| **B21** | [tests/TestRunner.html](tests/TestRunner.html#L117-L133), [RunManager.test.js](tests/RunManager.test.js), [CombatManager.test.js](tests/CombatManager.test.js) | `7/17` testů selhává (živě potvrzeno), `2/5` souborů nejsou spouštěny, mock `window.EventBus` ESM moduly ignorují, souhrn čeká natvrdo `1000ms`. | Migrovat na Vitest, opravit aserce a přidat testy integrity dat. |

### Střední a nízké (výběr nejdůležitějších)
- **Combat Log sign bug (živě potvrzeno):** [Entity.js](src/combat/entities/Entity.js#L97-L100) zaloguje `Player gained -6 block.` při `Shield Slam`. Chybí validace záporného vstupu / metoda `spendBlock()`.
- **`CombatView.js` Focus pulse:** [CombatView.js](src/view/CombatView.js#L1037-L1052) vytvoří `btn.pulseTween` a na dalším řádku jej bez `else` okamžitě zastaví. Dále hledá nepřítele podle **display jména** (L658), přepisuje texturu/pozici při každém `UI_UPDATE` (snapback uprostřed animace), nemá `.padStart(6, '0')` na hex barvě (L1144) a neuvolňuje dočasné `Graphics` v `createMistTexture`/`createGoldGlowTexture`.
- **`GridView.js`:** `createToken()` nevrací `sprite` (nefungují pop-in tweeny); chybí null guardy v `animateSwap*`; `window.combat.endTurnBtn` neexistuje; při každém reshuffle uniká maska `Graphics`.
- **`GridData.js`:** `swapItems()` nekontroluje sousednost; `refill()` používá `Date.now()` pro ID (riziko kolize při fast-forward).
- **`MANA_DEVOUR` async timing ([CombatManager.js](src/combat/CombatManager.js#L716-L719), [L842-L899](src/combat/CombatManager.js#L842-L899)):** běží až po `onTurnEnd()`, takže boss dostane o 1 tah delší Strength a kaskády běží během tahu nepřítele.
- **`corrupted_treant` AI ([CombatManager.js](src/combat/CombatManager.js#L1007)):** navzdory komentářům hraje náhodně místo smyčky 4 tahů.
- **`phoenix_feather` ([CombatManager.js](src/combat/CombatManager.js#L1062-L1093)):** `return` po oživení přeskočí kontrolu smrti nepřítele při oboustranné smrti.
- **`ShopScene.js`:** osiřelý kruh přidaný přímo do scény (L116), přesahující tlačítko `BUY`, neaktualizované barvy cen po nákupu. **`TreasureScene.js`:** duplicitní neanimovaná ikona (L76-84).
- **`MapScene.js` & `TopBar.js`:** lektvar léčení se na mapě spotřebuje i při plném HP (natvrdo `+20` místo `POTION_DATA`); v `Shop`/`Event`/`Treasure`/`Rest` klikání na lektvary nic nedělá; překrývající se modaly; `TopBar` inicializuje hlasitost natvrdo `0.5`.
- **`AudioManager.js`:** přepsání `this.currentKey` před kontrolou znemožňuje změnu skladby; start v mute režimu po odmutování nespustí hudbu.
- **`CombatLogView.js`:** `saveSettings()` bez `try/catch`; `loadSettings()` bez clampingu souřadnic (může odsunout log mimo obrazovku).
- **`RunManager.js`:** neomezená rekurze v `generateMap()`; `resetRun()` nevyčistí relikvie/lektvary/zlato/masteries; `startNewRun()` nečistí combat log; zbytkový testovací `initialState` (`currentHP: 100, maxHP: 60`, `crimson_hourglass`).
- **`MasteryManager.js`:** mrtvá metoda `getTraitsForGem()` volá CommonJS `require()` (L395); `sword_epic` / `shield` / `coin` atd. zčásti ignorují návratové hodnoty.
- **`RelicSystem.js`:** `vampire_ring` započítává i `TRASH` dlaždice zničené sousedním matchem.

---

## C. Neúplné systémy
- **Act 2 (`The Cursed Forest`):** existuje konfigurace, ale nepřátelé používají placeholder textury z Act 1, normální souboje je nespawnují, mezi Act 1 a Act 2 chybí přechodová obrazovka/heal, konec Act 2 končí zástupným textem `'VICTORY ROYALE!'` ([MapScene.js](src/scenes/MapScene.js#L275)).
- **Obsah `Bow` & `Huntress`:** `0` Bow Mastery traitů; nízké základní poškození (`3/4/5`) bez škálování.
- **Eventy:** pouze `2` eventy, místo obrázků box `[ IMAGE ]`.
- **Rest site:** jen 1 tlačítko (`REST +30% Max HP`); ikona `assets/icons/anvil.png` leží ladem.
- **Hero Select:** chybí karty s HP, schopnostmi a relikviemi; 4. slot `'Coming Soon'`; tichý 1s zámek vstupu.
- **Audio:** pouze `1` BGM (`5.43 MB` MP3), **`0` SFX souborů** (`playSFX()` se nikde nevolá).
- **Nepoužité / opuštěné zbytky:** `FIREBALL`, `HEAL` (nedostupné schopnosti, `fireball.png` se ani nenačítá), `src/logic/runes/` (prázdný), `docs/` (prázdný), `new 1.txt` (české poznámky k Match-4 traitům), `AssetFactory.js`.

---

## D. Podezření vyžadující další ověření
1. **Zdvojené `shutdown()` handlery** při opakovaných návštěvách `BattleScene`/`MapScene` (`.on` místo `.once`).
2. **Desynchronizace `1200ms` timerů** (`GridView` Phaser delta clock vs `GridData` `setTimeout`) při throttlingu CPU nebo přepnutí karty (při běžné zátěži v prohlížeči se jen krátce zobrazily prázdné buňky ~1s, bez softlocku).
3. **Závody časovačů** mezi `handleVictory` (`1000ms`), `handleDefeat` (`1500ms`) a async `MANA_DEVOUR`.
4. **`INVULNERABLE` spotřebované self-damage** (Bleed, Greed Curse, Parry) — vyžaduje rozhodnutí vlastníka, zda je to záměr.
5. **Renderování OS emoji + `setTint()`** na Linuxu / Steam Decku (riziko prázdných/zbarvených čtverečků).
6. **Letterboxing a VRAM spotřeba** při `1920×1080 FIT` na `1280×800` (Steam Deck) a masivním `.setResolution(2)` u textů.
7. **`regeneration_stone` fallback `setTimeout`** po konci boje.
8. **Autoplay politika Electron/Chromium** pro `AudioManager.once('unlocked')`.

---

## E. Technický dluh (souhrn)
- **Absence build a QA nástrojů:** žádný `package.json`, bundler, linter, typecheck, `.gitignore` ani CI.
- **Globální měnitelný stav & obrácené závislosti:** `window.game`, `window.grid`, `window.combat`, `window.cheats`, `window.debugView`; logika (`CombatManager`, `SkillSystem`, `MasteryManager`) sahá přímo do globálů a `scene.gridView`/`combatView`.
- **Rozdělená/neversionovaná persistence:** 2 klíče `localStorage` bez verze schématu a migrací.
- **God classes:** `CombatView` (~1 464 ř.), `CombatAnimations` (~1 174 ř.), `CombatManager` (~1 133 ř.), `GridView` (~886 ř.), `RunManager` (~811 ř.), `GridData` (~792 ř.), `TopBar` (~783 ř.).
- **Výkon a assety:** `CombatLogView` přegenerovává až 50 textů při každém záznamu; `RichTextHelper` vytváří/ničí textový objekt pro každé slovo; `~13 MB` tvoří jen 4 soubory (`bgm_main.mp3`, `background2.png`, `map_bg.png`, `background.jpg`); žádné texture atlasy; kruhová závislost `UIHelper` → `Game` → scény.

---

## F. Chybějící systémy pro komerční vydání na Steamu
1. **Offline balení & desktop wrapper** (Electron + lokální Phaser + Steamworks SDK pro overlay, cloud saves, achievementy).
2. **Ukládání a obnova rozehraného runu** (`schemaVersion`, atomický zápis do `userData`, ochrana proti poškození).
3. **Hlavní menu, pauza (`Esc`), souhrnné obrazovky Victory/Defeat** se statistikami runu.
4. **Kompletní SFX a oddělené kanály zvuku** (Music / SFX / Mute), smyčkovatelné `.ogg` místo `.mp3`.
5. **Lokalizace (i18n)** a **náhrada všech herních emoji vlastními ikonami** (nutnost pro Steam Deck/Linux).
6. **Vstup & přístupnost:** drag-to-swap, klávesové zkratky, podpora gamepadu/Steam Decku, colorblind rozlišení gemů, rychlost animací (`1×/2×`), plovoucí čísla poškození/léčení, náhledy tahů.
7. **Znovuhratelnost & obsah:** další eventy (12–20+), volby na Rest site, dokončený Act 2 (příp. Act 3), obtížnosti/Ascension, vyvážení hrdinů.

---

## G. Cenné stávající mechaniky hodné zachování
1. **Alchymie Plague Doctora (`Corrupted Flask` + `Extraction` + `Outbreak`):** originální převod léčení na výbušný `Toxin` a transakční odměnu s deskou.
2. **Boss pracující s deskou (`Crystal Burrower`):** `Prismatic Resonance` + `Mana Devour` ukazují silnou identitu nad rámec běžných HP/DMG soubojů.
3. **Risk/reward relikvie:** `Crimson Hourglass` (4. tah za `6` Bleed s mlhou/krví), `Greed Pact`, `Phantom Gloves`, `Tortoise Shell`.
4. **Systém `Gem Mastery`:** vylepšování chování samotných gemů je skvělá odlišnost od klonů *Slay the Spire*.
5. **Kombinace `Lock` a `Trash` + `deadlockPurge()`**, sekvenční `animationQueue` v `CombatView`, `RichTextHelper` markup a kvalitní koncept `CombatLogView`.
6. **Algoritmus generování mapy** v `RunManager` (zóny, BFS proti choke pointům, záchrana sirotků) — zachovat algoritmus, jen vyčlenit do modulu a opravit parametry/přirazení nepřátel.

---

## Doplňující požadované přehledy (1–9)

### 1. Kompletní přehled architektury
`index.html` (CDN Phaser `3.80.1`) → `src/core/Game.js` (`1920×1080 FIT`, `9` scén) → `src/scenes/` (`Boot`, `HeroSelect`, `Map`, `Battle`, `Reward`, `Shop`, `Event`, `Treasure`, `Rest`) → `src/view/` (`11` view tříd) ↔ `src/core/` (`8` souborů: `RunManager`, `EventBus`, `Constants`, `AudioManager`, `SettingsManager`, `LogManager`, `DebugTools`, `Game`) + `src/combat/` (`7` souborů) + `src/logic/` (`4` soubory) + `src/data/` (`5` souborů).

Většina herní logiky (`GridData`, `CombatManager`, `RunManager`, `MasteryManager`, `SkillSystem`, `StatusEffectManager`, `Entity`) nemá přímý `import` na Phaser, což výrazně usnadní postupnou refaktorizaci — aktuálně ji ale svazují globály (`window.grid`, `window.combat`), `setTimeout` a přímé sahání do `scene.*`.

### 2. Inventář herních systémů
Match-3 (`8×8`, 6 gemů, bez speciálních bomb, kumulativní Match-3/4/5, `Lock`/`Trash`, `deadlockPurge`, žádné kombo násobiče) • Combat (1v1, 3 tahy, aktivní skilly bez ceny tahu, 1 intent) • Masteries (`25` traitů) • Relikvie (`15` celkem, `1` mrtvá) • Statusy (`12` unikátních) • Mapa (`12` pater, `7` typů uzlů) • Ekonomika/Shop (`3` relikvie za 100G, `3` lektvary) • Rest (`1` akce) • Eventy (`2`) • Treasure (`1` relikvie / 50G fallback) • Audio (BGM only) • Debug (`window.cheats` + `DebugView`) • Settings (`localStorage`).

### 3. Inventář obsahu
| Kategorie | Počet | Poznámka |
|---|---:|---|
| Hrdinové | **3** (+1 zamčený) | `warrior`, `huntress`, `plague_doctor` |
| Aktivní schopnosti | **6** (**4** hratelné) | `FIREBALL`, `HEAL` nedostupné |
| Gemy (+ překážky) | **6** (+2) | `SWORD`, `SHIELD`, `POTION`, `MANA`, `COIN`, `BOW` (`LOCKED`, `TRASH`) |
| Mastery traity | **25** | Sword 8, Shield 5, Potion 4, Mana 3, Coin 5, **Bow 0** |
| Relikvie | **15** | 3 startovní + 12 pool (`spiked_shield` mrtvá) |
| Běžní nepřátelé | **7** | Act 1: 4 dostupní; Act 2: 3 nedostupní jako normal |
| Elity / Bossové | **2 / 2** | `dragon`, `ent` / `crystal_burrower`, `corrupted_treant` |
| Lektvary / Eventy | **3 / 2** | `'thief'` v eventu neexistuje |
| Status efekty / Akty | **12 / 2** | 7 buffů, 5 debuffů / Dungeon, Cursed Forest |
| Vizuální / Audio soubory | **36 / 1** | Celkem **37** souborů v `assets/`; `0` SFX |

### 4. Hodnocení pokrytí testy
**Velmi nízké / nespolehlivé.** Ze `5` testovacích souborů se spouštějí jen `3` a `2` z nich selhávají (`10/17` projde). **0 % automatizovaného pokrytí** pro relikvie, statusy a matematiku poškození, masteries, odměny, Shop/Event/Rest/Treasure, persistence, integritu dat i E2E běh.

### 5. Doporučená budoucí architektura
Oddělit vrstvy postupnou migrací (bez přepisu enginu):
1. **Platform / Shell** (`Browser` / `Electron + Steamworks`, `StorageAdapter` s atomickým zápisem).
2. **Application & Persistence** (`SettingsService` v1, `SaveService` s migracemi, `AudioService` BGM/SFX, `LocalizationService`).
3. **Čistá headless doména** (žádný Phaser, `window.*`, DOM): validovaný `EventBus`, seedovatelný `RngProvider`, injektovaný `Scheduler`, `RunManager` + `MapGenerator`, `GridData` + `MatchResolver`, `CombatManager` + `TurnController` + systémy.
4. **Data vrstva** (`src/data/` — jednotný zdroj i pro lektvary a pooly aktů, validovaný v CI).
5. **Prezentační vrstva** (`BattleScene` jako composition root bez globálů, `DisposableGroup`, atlasy místo emoji, dev-only `DebugView`).

### 6. Doporučené technologické změny a zdůvodnění
- **Vite + lokální `phaser` (npm):** řeší offline Steam build, `import.meta.env.DEV` ořízne cheaty, rychlý dev server, žádné přepisování hry.
- **Vitest (+ později Playwright):** využívá stejnou konfiguraci jako Vite, CLI výstup pro CI, opravuje izolaci `EventBus` a fake timery.
- **ESLint + `jsconfig.json` (`checkJs`):** okamžitě zachytí duplicitní klíče/metody a překlepy typu `EVENTS.GAME_OVER`, **bez nutnosti přepisovat projekt do TypeScriptu**.
- **Electron (`electron-builder` + `steamworks.js`)** pro Steam vydání: identické WebGL/audio/fonty na Windows i Steam Decku/Linuxu, zralý ekosystém pro Steam Overlay a Cloud saves (vhodnější než Tauri v2, kde OS WebView komplikuje Steam Deck QA).
- **Nepřepisovat do Unity/Godot:** Phaser `3.80+` je pro 2D Match-3 roguelike plně dostačující.

### 7. Migrační rizika
- **Největší riziko:** oddělení `setTimeout` a globálů v `GridData`/`CombatManager` může dočasně rozbít načasování kaskád, `MANA_DEVOUR`, `OUTBREAK`, `Midas Touch` a `Phantom Gloves`. *Zmírnění:* nejprve zapsat pravidla do Vitest testů a migrovat po malých krocích.
- **Cesty k assetům** při přechodu na Vite (`assets/` → `public/` nebo explicitní importy).
- **Kompatibilita uložených pozic** — zavést `schemaVersion` hned od 1. verze.
- **Linux/Steam Deck kompatibilita** — co nejdříve otestovat náhradu emoji, `.ogg` audio a `1280×800` poměr stran.

### 8. Požadavky na vydání na Steamu
Lokální/offline build bez CDN • odstranění debug cheatů • desktop balíček (Windows + Steam Deck/Linux) • Steamworks (overlay, cloud saves do `userData`, achievementy) • save/resume runu • náhrada emoji vlastními ikonami • plná SFX sada + `.ogg` BGM • podpora myši (včetně drag-swap), klávesnice a controlleru • i18n • colorblind/accessibility nastavení • hlavní menu, pauza, konec runu se statistikami.

### 9. Prioritizovaná roadmapa
1. **P0 — Oprava kritických bugů & stability:** `EVENTS` (`GAME_OVER`/`VICTORY_GAME`), `CombatManager.endTurn()` guardy, `RewardScene` Elite/Boss odměny, `Entity.takeDamage` pořadí, `deadlockPurge` rekurze, duplicitní `destroy()`, úniky `EventBus` (`GridView` double gravity, `TopBar` double guide, `CombatView`, `CombatLogView`), `Midas Touch` deadlock, `spiked_shield`, Act 2 pool & `'thief'`, `RestScene` double-click, `EventScene` 0 HP, `crimson_hourglass`, `BARRICADE` vs `enduring_guard`, `STATUS_TYPES` duplicity, logování `-6 block`, sjednocení textů a Guide.
2. **P1 — Tooling & testy:** `package.json`, lokální `phaser`, Vite, Vitest, ESLint, `.gitignore`, dev-gating `DebugTools`/`DebugView`, oprava všech 5 testů + test integrity dat.
3. **P2 — Architektonické odpojení & perzistence:** `BattleContext` DI bez `window.*`, injektovaný `Scheduler` místo `setTimeout`, extrakce `MapGenerator`, `SaveService` (run save/load) + sjednocený `SettingsService`, centrální `potions` registr.
4. **P3 — Kompletnost herní smyčky & balans:** vyvážení `BOW` + `Huntress`, rozhodnutí o směru (`Gem Mastery` vs `Runes/Board-crafting` vs `Skill-deck`), volby v `RestScene` (`anvil.png`), více eventů, dokončení Act 2 (příp. Act 3), obrazovky Victory/Defeat.
5. **P4 — Steam kvalita & balení:** SFX + `.ogg`, vlastní ikony místo emoji, drag-swap + plovoucí čísla + rychlost animací, i18n, přístupnost, Electron + Steamworks + QA na Steam Decku.

---

## Rozhodnutí potřebná před Fází 2
Abych mohl připravit přesný implementační plán další fáze (zatím **nic neimplementuji**), prosím potvrď:
1. **Schválení Fáze 2:** Chceš začít balíkem **P0 (opravy kritických chyb)** na izolované větvi, nebo nejprve zavést **P1 (Vite + lokální Phaser + Vitest + ESLint)** a opravy dělat už pod automatickými testy? *(Doporučuji nejprve minimal P0 nebo P1+P0 postupně v malých PR.)*
2. **Elite / Boss odměny:** Mají dávat **relikvie místo Mastery**, **relikvie + Mastery**, nebo výběr mezi nimi?
3. **Směr identity hry:**
   - **A:** Prohloubit **Gem Mastery** + unikátní pravidla hrdinů + board-aware bossy *(doporučeno pro rozumný rozsah)*.
   - **B:** Posun k **Board/Rune crafting** (`src/logic/runes/`) a speciálním gemům (4/5/L/T bomby).
   - **C:** Větší důraz na aktivní **skill-deck**.
4. **Rozsah `BOW` gemu & `potion_strength` & `corrupted_flask`:** `BOW` pro všechny hrdiny (buff + Mastery), nebo jen pro Huntress? Má `potion_strength` platit celý boj (podle textu) nebo jen 1 Sword match? Má `corrupted_flask` na Match-5 dávat `+8` a resetovat na `0`?
5. **Cílové platformy & ukládání:** Windows only, nebo Windows + Linux/Steam Deck? Ukládat run jen mezi uzly (na mapě), nebo i uprostřed boje?
6. **Úklid opuštěných souborů a `DebugTools`:** Mám po schválení zapracovat i rozhodnutí o `new 1.txt`, prázdných `docs/` a `src/logic/runes/`, `assets/icons/anvil.png`, `fireball.png` a `AssetFactory.js`?

---

# Nezávislá revize auditu Fáze 1 (`code-reviewer`)

> **Režim:** Striktně read-only (žádné soubory nebyly změněny). Subagent `code-reviewer` neměl shell/grep ani přístup ke `git`/binárkám, takže všechny výroky o zdrojovém kódu ověřoval přímo přes `read_file`. Tři překvapivá zjištění (`GridData.test.js`, `CombatManager.test.js`, `RunManager.test.js:53`) jsem dodatečně ověřil také přímo v kódu.

---

## Spot-check kritických a vysokých defektů (B1–B6, B11, B19)

| ID | Verdikt | Klíčový důkaz a upřesnění |
|---|---|---|
| **B1** | **Potvrzeno** | [index.html](index.html#L9) načítá Phaser `3.80.1` výhradně z CDN bez `integrity`, `crossorigin` i lokálního fallbacku. |
| **B2** | **Potvrzeno (upřesněno)** | [Constants.js](src/core/Constants.js#L23-L24) nemá `GAME_OVER` ani `VICTORY_GAME`; oba kolidují na `this.events['undefined']` v [EventBus.js](src/core/EventBus.js#L9-L56). `EventBus.off()` ale callback spolehlivě odebere, takže kolize nastává jen pokud by `BattleScene` zůstala aktivní. **Upřesnění:** Act 2 závěr *má* zástupnou obrazovku přes [MapScene.js](src/scenes/MapScene.js#L63) (`VICTORY ROYALE!`). |
| **B3** | **Potvrzeno (ještě ostřejší)** | [CombatManager.js](src/combat/CombatManager.js#L641-L721) po `checkToxinOverdose()` (L646) ani po `TURN_END` (L650) neukončí `endTurn()` a na L659 natvrdo přepíše `this.turn = ENTITIES.ENEMY`, čímž přebije `ENTITIES.ENDED` a obejde guardy na L672, L907 i L931. |
| **B4** | **Potvrzeno** | [BattleScene.js](src/scenes/BattleScene.js#L128-L152) posílá `rewards.choices`, ale [RewardScene.js](src/scenes/RewardScene.js#L13-L18) i [L57](src/scenes/RewardScene.js#L57) je ignorují a vždy generují běžný Mastery draft. Navíc `BattleScene` neposílá `tier` (při Tier 0 se použije `1`). |
| **B5** | **Potvrzeno (rekurze vyvrácena)** | [Entity.js](src/combat/entities/Entity.js#L62-L81) skutečně volá `ENTITY_DAMAGED` i `statusManager.onHit(source)` **před** odečtením `currentHP` a `die()`, a `onHit` běží i při `actualDamage === 0` (`INVULNERABLE` se vrací dříve na L27). **Nově odhalený dopad:** při smrtícím útoku na hráče, jehož `Thorns` zabijí nepřítele, se nastaví `ENTITIES.ENDED` dříve než klesne HP hráče na 0 → hra vyhlásí **vítězství při 0 HP**. Vzájemná `THORNS` rekurze je **nepravdivá** (`source` je `null` v [StatusEffectManager.js](src/combat/StatusEffectManager.js#L129-L132)). |
| **B6** | **Potvrzeno (opravena závažnost/příčina)** | [GridData.js](src/logic/GridData.js#L430-L533): `reshuffle()` nemá žádný `await`, takže selhání 100 pokusů synchronně volá `deadlockPurge()` → `reshuffle(true)` bez limitu hloubky (`RangeError` na nevyřešitelných homogenních deskách). Poznámka `game-architect` o „un-awaited“ L532 byla zavádějící — samotné přidání `await` by synchronní rekurzi nezastavilo. |
| **B11** | **Potvrzeno** | [RelicSystem.js](src/combat/RelicSystem.js#L31) i [L40](src/combat/RelicSystem.js#L40) poslouchají `EVENTS.ENEMY_ATTACK`, jehož emitování bylo podle komentářů v [CombatManager.js](src/combat/CombatManager.js#L679) odstraněno (`CombatView.js:140` má také mrtvý listener). |
| **B19** | **Potvrzeno** | [CombatManager.js](src/combat/CombatManager.js#L950-L961): `if (hasRelic('enduring_guard'))` předchází `else if (...BARRICADE > 0)`, takže pro Warriora je `BARRICADE` trvale zablokovaný (a tooltip v `relics.js:156` říká „end of your turn“ místo začátku hráčova tahu). |

---

## 1. Potvrzené mezery v auditu
1. **Chybný rozpis počtů testů v `TestRunner.html` (ověřeno přímo v souborech):**
   - Původní audit tvrdil `GridData: 5/5`, `RunManager: 2/7`, `CombatManager: 3/5`.
   - **Skutečnost:** [GridData.test.js](tests/GridData.test.js#L117-L130) má **`6` testů** (6. test `should identify invalid swaps` je `async`, takže se vypsal až pod `CombatManager`!), [RunManager.test.js](tests/RunManager.test.js) má **`7` testů** (`2/7` prošlo) a [CombatManager.test.js](tests/CombatManager.test.js) má **`4` testy** (`2/4` prošly — **ne** `3/5`!).
2. **Nedostatečně vysvětlená chyba `Expected 1 but got 3`:** Pochází z [RunManager.test.js](tests/RunManager.test.js#L51-L56) (`should ensure Boss is at the end`), kde test natvrdo kontroluje `runManager.map[9]` (po rozšíření na 12 pater jde o 3-uzlové „Pre-Camp“ patro místo `map[11]` s Bossem).
3. **`ActTransition.test.js` a `SkillSystem.test.js` nestačí jen naimportovat:** Nepoužívají `describe`/`it`/`expect`, pouze `console.log`/`console.error` — bez přepisu by se v `TestRunner.html` do souhrnu nezapočítaly.
4. **Slepé místo prohlížečového ověření:** Zachycoval se jen `ConsoleErrors`, ne `console.warn`/`console.log`, takže případná varování (chybějící textury, `RunManager`, `GridData`, `AudioManager`) nebyla vidět.
5. **Neshody v `README.md`:** Badge uvádí `0.3.2` místo `0.3.57` a `README.md:27` slibuje „sound effects“, i když neexistuje žádný SFX soubor.
6. **Živý průchod nepokryl:** `ShopScene`, `EventScene`, `TreasureScene`, `RestScene`, `Huntress`, `Plague Doctor`, `Lock`, `Potion` match, kaskády s `Trash` vs `Lock`, `Act 2`, `Defeat`/`Victory`, ani reload perzistence `localStorage`.

---

## 2. Nesprávné nebo nepodložené závěry
1. **Sekce „A. Ověřeně funkční systémy“ byla výrazně nadsazená:**
   - `Lock` se proti **Giant Rat** v prohlížeči vůbec nemohl stát (moveset nemá `LOCK`).
   - `Match-5`/`T-shape` byl viděn jen částečně (nebyly otestovány všechny větve jako `Potion`, `Reshuffle`/`Deadlock`, zbylých 5 schopností ani ostatní scény).
   - `Shield Slam` a `TopBar`/Guide měly být vedeny jako **„ověřeno se známými vadami“** (log `-6 block`, duplicitní `createGuideOverlay()`, mrtvé listenery `relic_added`/`mastery_updated`, zastaralý Guide Page 1, hlasitost `0.5` natvrdo).
   - Perzistence `SettingsManager` nebyla otestována reloadem stránky.
2. **Neupřesněná formulace u `VICTORY_GAME`:** Konec hry obrazovku *má* (`MapScene.showVictoryScreen()` `'VICTORY ROYALE!'`); skutečný problém je jen nedefinovaný klíč v `EVENTS`.
3. **Test `Dragon Roar` v `CombatManager.test.js:45` neověřuje velikost Strength:** Assertuje jen `toBeGreaterThan(0)`, takže neohlídá tichý `+1` stack kompenzující decay.
4. **Posouzení architektury a Steam plánu:**
   - **Vite + lokální Phaser + Vitest + ESLint/`jsconfig`** jsou rozumné, ale **ne** jako první jednorázový zásah — nejprve stabilizovat baseline testy a opravit kritické runtime chyby (a před přidáním závislostí vyžádat souhlas vlastníka dle `AGENTS.md`). Při přechodu na Vite je nutné řešit runtime cesty `BootScene.js` (`assets/...`, `src/data/events.json`).
   - **DI refaktor** dělat až postupně *po* dopsání charakterizačních testů.
   - **Electron + `steamworks.js`** odsunout až po odladění jádra hry a obsahu Act 1–2.
   - **Steam rozsah** je pro malý tým realistický jen při přísném osekání scope (uzavřít 3 hrdiny + 2 akty s vlastní grafikou + SFX + save/resume před přidáváním dalších mechanik).

---

## 3. Další nálezy & rozpory mezi specialisty

**Skutečně nové defekty nad rámec mé předchozí syntézy:**
- **B5 — Vítězství při 0 HP:** díky pořadí `onHit()` → `currentHP -= actualDamage` může hráč zabít nepřítele Thorns při smrtícím útoku a dostat `VICTORY` při 0 HP.
- **[CombatManager.js:652](src/combat/CombatManager.js#L652):** `if (this.scene.gridView)` nemá null guard `this.scene &&`.
- **[RunManager.js:630-653](src/core/RunManager.js#L630-L653):** `_ensureFairness()` inkrementuje `node.shopCount` před degradací obchodu na `BATTLE` a neodečte ho zpět.
- **[CombatManager.js:734-736](src/combat/CombatManager.js#L734-L736):** `checkToxinOverdose()` emituje `PLAYER_ATTACK` a pak volá `enemy.takeDamage(..., this.player, ...)` → dvojí animace výpadu.
- **[CombatView.js:461,1265](src/view/CombatView.js#L461):** čte `runManager.player.deck` místo `combatManager.player.skills` a v tooltipu schopnosti zobrazuje základní cenu místo ceny snížené přes `Focus`.
- **[CombatAnimations.js:336](src/view/CombatAnimations.js#L336):** odkazuje na neexistující `this.scene.gridView.container` (správně `tokenContainer`).
- **[DebugTools.js:122-128](src/core/DebugTools.js#L122-L128):** `unlockMap()` volá neexistující `map.mapManager.getAllNodes()` a `map.createMapVisuals()`.
- **[CombatManager.test.js:13](tests/CombatManager.test.js#L13):** mutuje globální `window.grid` přímo na top-level úrovni modulu.

*(Pozn. k transparentnosti: další položky, které `code-reviewer` uvedl jako „nové“ — např. `INVULNERABLE max: 99`, duplicitní `CombatManager.destroy()`, úniky `CombatView`/`CombatLogView`, `pulseTween`, `AudioManager.playBGM`, `sword_rare_parry`, `Midas Touch` hang, `getTraitsForGem()` `require()`, `ability_1`, `'thief'`, `ShopScene`/`TreasureScene` — už v plných reportech specialistů a v mém shrnutí Fáze 1 byly, ale v promptu pro revizi nebyly vypsány s ID, takže je reviewer nezávisle znovu potvrdil přímo z kódu.)*

**Rozpory mezi specialisty:**
| Téma | `game-architect` | `game-designer` | `qa-engineer` | Ověřená pravda |
|---|---|---|---|---|
| `THORNS` nekonečná rekurze | Neoznačeno | — | Nadpis C3, uvnitř staženo | **Neexistuje** (`source = null` v `StatusEffectManager.js:130`). |
| Počet Mastery traitů | — | **25** | **24** | **25** (ověřeno v `MasteryManager.js`). |
| Počet assetů | — | 36 vizuálních | — | **36 vizuálních + 1 audio = 37** (`BootScene` načítá 35/37). |
| `reshuffle ↔ deadlockPurge` | „un-awaited“ / minor | — | Critical stack overflow | **Mechanismus QA je správně**; závažnost **High** (deterministický pád na skewnuté desce). |
| Rozpis `TestRunner.html` | — | — | `GridData 5/5`, `CombatManager 3/5` | **Chyba počítání:** `GridData 6/6 (1 async)`, `RunManager 2/7`, `CombatManager 2/4`. |

---

## 4. Doporučené úpravy před Fází 2
1. Opravit v dokumentaci Fáze 1 sekci **A** (přesunout neověřené položky mimo „ověřeno v prohlížeči“), rozpis testů (`6+7+4`), vysvětlení `Expected 1 but got 3` (`map[9]` vs `map[11]`), upřesnění **B2**, **B3**, **B5** (vítězství při 0 HP), **B6** a doplnit nové drobné nálezy.
2. **Bezpečné pořadí Fáze 2:**
   - (1) Potvrdit izolovanou větev (nepracovat na `main`) a rozhodnout o `new 1.txt`.
   - (2) Opravit kritické a vysoké runtime chyby (**B2, B3, B4, B5, B6, B11, B19**, duplicitní `destroy()`, úniky `CombatView`/`TopBar`/`CombatLogView`, `INVULNERABLE` cap, `Shield Slam` `-6 block` log, `ability_1`, `'thief'`, `Shop`/`Treasure`/`Event`/`Rest`).
   - (3) Opravit testy (včetně konverze `ActTransition`/`SkillSystem`) a provést **úplný browser pass** (`console.log`/`warn`/`error`) přes všechny 3 hrdiny, 6 schopností, `Lock`, všechny typy uzlů, Act 2 a konec runu.
   - (4) Teprve po schválení závislostí zavést lokální Phaser + Vite + Vitest/ESLint a postupný DI refaktor.
   - (5) `Electron + steamworks.js` nechat až na balicí milník po uzavření vertical slice.
3. **Mechaniky chráněné při opravách:** `8×8` Match-3 jádro (`findConnectedGroups`, `Trash`, `Lock`), `Enduring Guard` (+ vyřešit prioritu `BARRICADE`), `Corrupted Flask` + `Toxin` + `Extraction` + `Outbreak`, `Aimed Shot` (`<= 9` mečů) + `Quiver of Plenty`, `Crystal Burrower` 4-tahová smyčka a `Dragon Roar`, `Phoenix Feather`, `Greed Pact`, `Crimson Hourglass`, `Focus`, všech `25` Mastery traitů a `RichTextHelper`.

---

## 5. Finální hodnocení spolehlivosti auditu
**Hodnocení kvality původního auditu: `6.5 / 10`.**
- **Silná stránka:** Všechny hlavní defekty (B1–B6, B11, B19, duplicity `destroy()`/`GRID_GRAVITY`/`createGuideOverlay()`, živý `-6 block` log) jsou reálně podloženy zdrojovým kódem.
- **Slabina:** Příliš optimistická sekce A („ověřeno funkční“), chyba rozpisu `TestRunner.html` (`5/5 + 3/5` místo `6 + 4`), nedovysvětlená chyba `Expected 1 but got 3` a nepřesná formulace `B6`/`VICTORY_GAME` z `game-architect` a počtu traitů z `qa-engineer`.

Před zahájením implementace Fáze 2 zůstává klíčové: rozhodnout o směru hry a scope (otázky z konce Fáze 1), potvrdit pořadí oprav vs. zavedení Vite/Vitest a schválit konkrétní rozsah Fáze 2 na izolované větvi.
