> Historická zpráva zapsaná v době auditu (před pozdějšími opravami); čísla označená `ESTIMATED` jsou odhady odvozené z kódu, nikoli z hraní.

# Design fáze — 1. kolo: Datová analýza (Read-Only)

> **Režim:** Striktně read-only datová analýza z kódu a dat bez jakýchkoli úprav souborů, bez návrhů redesignu a bez nového obsahu.
> Každé tvrzení je označeno jako **`[MEASURED]`** (přímo z kódu/dat) nebo **`[ESTIMATED]`** (odvozeno výpočtem z naměřených hodnot). Na konci jsou uvedeny metriky, které bez spuštění hry / simulace nelze určit.

---

## 1. Power Curve (Hráč vs. Nepřátelé)

### 1.1 Základní parametry hrdinů `[MEASURED]`
Všichni hrdinové začínají s **`10` Gold**, **`0` Mana** (reset na začátku každého boje v [CombatManager.js:40](src/combat/CombatManager.js#L40)) a **`0` Masteries** ([RunManager.js:79](src/core/RunManager.js#L79)):
- **Warrior** ([heroes.js:2-11](src/data/heroes.js#L2-L11)): `80 HP`, skill `SHIELD_SLAM` (`8 Mana` + `6 Block` → `14 DMG`; v [SkillSystem.js:76-81](src/combat/skills/SkillSystem.js#L76-L81) bere jen `6` Blocku, ne celý Block jak tvrdí popis), startovní relikvie `enduring_guard` (ponechá `Math.floor(block / 2)` na začátku tahu hráče, [CombatManager.js:982-985](src/combat/CombatManager.js#L982-L985)).
- **Huntress** ([heroes.js:12-21](src/data/heroes.js#L12-L21)): `70 HP`, skill `AIMED_SHOT` (`5 Mana`, podmínka `<= 9` non-trash `SWORD` na desce → `12` Piercing DMG + `1 Vulnerable`, [SkillSystem.js:83-91](src/combat/skills/SkillSystem.js#L83-L91)), relikvie `quiver_of_plenty` (Match-4+ `BOW` vrací `+1 Move`, [CombatManager.js:603-607](src/combat/CombatManager.js#L603-L607)).
- **Plague Doctor** ([heroes.js:22-31](src/data/heroes.js#L22-L31)): `65 HP`, **2 skilly**: `EXTRACTION` (`3 Mana`, min. `1 TOXIN` → spotřebuje všechen `TOXIN`, udělí `1 * stacks` DMG a vyléčí `200 %` pre-mitigation DMG, [SkillSystem.js:93-107](src/combat/skills/SkillSystem.js#L93-L107)) + `OUTBREAK` (`8 Mana`, změní 3 gemy na `POTION`, při `>= 6 TOXIN` vrátí `+1 Move`, [SkillSystem.js:109-151](src/combat/skills/SkillSystem.js#L109-L151)); relikvie `corrupted_flask` (Potion místo léčení dává `TOXIN`, při `12+ TOXIN` udělí `25` Piercing True DMG, [CombatManager.js:481-517,719-744](src/combat/CombatManager.js#L481-L517)).

### 1.2 Základní výstup 8×8 Match-3 desky (0 relikvií, 0 Masteries)
Deska je `8×8` (`64` polí), **`6` typů gemů se stejnou pravděpodobností `1/6` (`16,67 %`)**, očekávaný počet od každého typu = **`10,67`** (`SD = 2,98`), `MAX_MOVES = 3`, `REFILL_MATCH_CHANCE = 0.5`, **`MANA` nemá horní limit** (`[MEASURED]`, [Constants.js:158-176](src/core/Constants.js#L158-L176), [GridData.js:106,600,623](src/logic/GridData.js#L600-L623), [Player.js:17-19](src/combat/entities/Player.js#L17-L19)):

| Gem `[MEASURED]` | Match-3 | Match-4 | Match-5 | Poznámka z kódu |
|---|---|---|---|---|
| `SWORD` | `6 DMG` | `8 DMG` | `10 DMG` | `size * (2 + p.strength + sm.STRENGTH)`; `sm.STRENGTH` se spotřebuje na 1. Sword matchi |
| `SHIELD` | `6 Block` | `8 Block` | `10 Block` | `size * 2` |
| `POTION` (běžná) | `3 HP` | `4 HP` | `5 HP` | `size * 1` |
| `POTION` (`corrupted_flask`) | `3 TOXIN` | `5 TOXIN` | `5 TOXIN` | `[MEASURED]` chýbí Match-5 `+8`; `[ESTIMATED]` `6,25 / 10,42` efekt. True DMG (25/12) |
| `MANA` | `3 Mana` | `4 Mana` | `5 Mana` | `size` (uncapped) |
| `COIN` | `3 Gold` | `4 Gold` | `5 Gold` | `size` |
| `BOW` | `3 Pierce` | `4 Pierce` | `5 Pierce` | Poloviční škálování oproti `SWORD`, nenastavuje `damageDealt` |

- **`[ESTIMATED]` Výstup hráče na 3 tahy (bez kaskád a Match-4+):** `18 DMG/tah` nebo `18 Block/tah` nebo `9 HP/tah` (u Plague Doctora `~18,75` efekt. True DMG/tah).
- **`[ESTIMATED]` Efektivita startovních skillů:** `SHIELD_SLAM` (`3,82 DMG/tah` při ceně ~3,67 tahů) je slabší než `SWORD` (`6,0 DMG/tah`), pokud není živený z kaskád/Focusu/zadrženého Blocku. `AIMED_SHOT` (`7,2 DMG/tah` + `Vulnerable`) má na rovnoměrné desce (`E = 10,67` mečů) dostupnost jen **`~35 %` tahů**. `EXTRACTION` při `10 Toxin` dává `10 DMG + 20 HP` za `1` Mana match.

### 1.3 Nepřátelé a Bossové — Act 1 a Act 2 `[MEASURED]`
`RunManager.js:249` natvrdo generuje **`12` pater (`T0–11`) v obou aktech** (`acts.js:5` `length: 10` se ignoruje). **Neexistuje žádné tierové škálování HP ani DMG** ([CombatManager.js:45-55](src/combat/CombatManager.js#L45-L55)). Nepřátelská `STRENGTH` funguje binárně jako počet kol s fixním bonusem **`+5`** (`crystal_burrower`: **`+10`**, [Enemy.js:10-17](src/combat/entities/Enemy.js#L10-L17)) a po `BuffStrength` vynutí `2` útoky ([CombatManager.js:804-813](src/combat/CombatManager.js#L804-L813)).

| Akt / Patra `[MEASURED]` | Nepřítel | HP | Gold | Def / Block | E[DMG/tah] (vč. Str) | Max Hit |
|---|---|---:|---:|---|---|---:|
| A1 T0–9 | `slime` | `40` | `15` | `0` | `3,60` `[MEASURED]` | `6` |
| A1 T0–9 | `rat` | `30` | `10` | `12` (20 %) | `4,00` `[MEASURED]` | `10` |
| A1 T2–9 | `skeleton` | `60` | `20` | `10` (30 %) | `9,60` `[MEASURED]` | `18` |
| A1 T4–9 | `orc` | `80` | `25` | `12` (30 %) | `10,50` `[MEASURED]` | `15` |
| A1 Elite (T3–8) | `dragon` | `100` | `70` | `0` | `~11,43` `[ESTIMATED]` | `20` |
| A1 Boss (T11) | `crystal_burrower` | `200` | `100` | `0` | `7,50` `[MEASURED smyčka]` | `22` |
| A2 T0–9 | `spider` | `55` | `18` | `0` | `4,00` `[MEASURED]` | `8` |
| A2 T0–9 | `wolf` | `75` | `22` | `0` | `13,11` `[ESTIMATED]` | `19` |
| A2 T0–9 **& Elite** | `ent` | `110` | `28` | `15` (40 %) | `4,00` `[MEASURED]` | `10` |
| A2 Boss (T11) | `corrupted_treant` | `300` | `150` | `0` | `~14,60` `[ESTIMATED]` | `25` |

### 1.4 Kde a proč hráč přeroste nepřátele
- **`[ESTIMATED]` Již od Tier 0 má hráč navrch:** `18 DMG/tah` zabije `slime`/`rat` za 2–3 kola a `18 Block/tah` **přesahuje průměrné DMG/tah každého nepřítele i bosse ve hře** (včetně `corrupted_treant` `~14,6 DMG/tah`).
- **`[ESTIMATED]` Bod zlomu — Act 1 Tier 3–6:** Přibývají první relikvie (T3–6 Elity/Shopy/Poklady), 3–5 Masteries a od `tier >= 5` se odemykají `EPIC` traity v 3. slotu ([RewardService.js:39](src/logic/RewardService.js#L39)). Síla běžných nepřátel v Act 1 vrcholí na **T4 (`orc`)** a dál neroste.
- **`[ESTIMATED]` Anomálie v Act 2:** Průměrné HP běžných nepřátel stoupne z `52,5` (A1 T4–9) na `80,0` (`+52 %`), ale **průměrné DMG/tah stoupne jen z `6,93` na `7,04` (`+1,6 %`)**. Act 2 Elite (`ent`: `4,0 DMG/tah`, `28G`) je slabší a platí o `60 %` méně než Act 1 Elite (`dragon`: `~11,43 DMG/tah`, `70G`).
- **`[MEASURED]` Strukturální příčiny přerůstání:**
  1. Nulové tierové škálování nepřátel.
  2. **Kumulativní spouštění triggerů:** jeden Match-5 spustí `PASSIVE` + `MATCH_3` + `MATCH_4` + `MATCH_5` najednou ([CombatManager.js:372-430](src/combat/CombatManager.js#L372-L430)).
  3. **Neomezená Mana** + nulové cooldowny skillů.
  4. **Neomezené vracení tahů** (`Blade Waltz`, `Quiver of Plenty`, `Outbreak`), přičemž `Crimson Hourglass` trestá `6 BLEED` jen **1× za tah** ([relics.js:80-87](src/data/relics.js#L80-L87)).
  5. Volné kaskády (`REFILL_MATCH_CHANCE = 0.5`) spouštějící všechny Masteries a relikvie v každé vlně.

---

## 2. Zdroje růstu síly a jejich frekvence za run

Každý akt má `12` pater (`T0` = `100 % BATTLE`, `T10` = `100 % REST`, `T11` = `100 % BOSS`, celkem **24 pater za run**). Pravidla `_ensureFairness` ([RunManager.js:611-709](src/core/RunManager.js#L611-L709)): max `2` Shopy na cestu za akt, žádné 2 Elity nebo 2 Shopy za sebou, 80 % šance přerušit 2× `EVENT`/`TREASURE` (zákaz 3×).

| Zdroj růstu `[MEASURED mechanika]` | Odhad / akt `[ESTIMATED]` | Odhad / celý run `[ESTIMATED]` | Získaná síla `[MEASURED]` |
|---|---|---|---|
| `BATTLE` | `~5,8–6,3` | `~11,6–12,6` | Base gold + 3-karetní Mastery/Utilita draft (`RewardScene`) |
| `ELITE` | `~0,8–1,0` | `~1,6–2,0` | Base gold + **3-Relic draft** + **3-Mastery draft** |
| `BOSS` | `1,0` | `2,0` (**`1` použitelný**) | Odměna po A2 Bossovi se už nepoužije (konec hry na `MapScene:63`) |
| **Použitelné souboje celkem** | `~7,6–8,3` (A1) / `~6,6–7,3` (A2) | **`~14,2–15,6`** | **`~14–16` Mastery/Utilita draftů**, **`~2,6–3,0` Relic draftů** |
| `SHOP` | `~1,1–1,4` (max 2) | `~2,2–2,8` (max 4) | 3 relikvie za `100G` + 3 fixní lektvary (`30G`/`40G`/`50G`, max 3 v kapse) |
| `TREASURE` | `~0,35–0,40` | `~0,7–0,8` | 1 náhodná obecná relikvie (nebo `50G` fallback) |
| `EVENT` | `~1,4–1,6` | `~2,8–3,2` | 50/50 `shrine_01` (`+20 HP` nebo `+50G/-5 HP`) vs `mysterious_stranger` (`-20G → 50 % relikvie` nebo `slime`) |
| `REST` | `1,0` | `2,0` | Pouze léčení `Math.floor(maxHP * 0.30)` (`24`/`21`/`19` HP) |

- **Slot 1 v `RewardScene`** ([RewardService.js:47-71](src/logic/RewardService.js#L47-L71)): `40 %` Gold (`20 + tier*5`, tj. `20–75G`), `30 %` Heal (`15 HP`), `30 %` Max HP (`+2`).
- **Ekonomika zlata `[ESTIMATED]`:** Pouhé základní zlato ze soubojů (`~258G` A1 + `~161G` použitelného A2 + `10G` start ≈ **`~429G`**) stačí na nákup **4 relikvií v Shopu (`400G`)** i bez `COIN` matchů, `shrine_01` (`+50G`), `Golden Idol` (`+5G`/výhra) či `Investment`.

---

## 3. Audit variability

### 3.1 Velikosti poolů `[MEASURED]`
- **Hrdinové:** `3` (+1 zamčený slot). **Skilly:** `6` definovaných, ale jen **`4` dostupné** (`FIREBALL` a `HEAL` jsou nedosažitelné; nulové draftování skillů).
- **Gem Masteries (`25` celkem):** `SWORD: 8` (2U/4R/2E), `SHIELD: 5` (1U/2R/2E), `POTION: 4` (1U/3R/0E), `MANA: 3` (1U/1R/1E), `COIN: 5` (2U/3R/0E), **`BOW: 0`**. Rarity: `7` Uncommon, `13` Rare, `5` Epic, `0` Legendary ([MasteryManager.js:32-370](src/logic/MasteryManager.js#L32-L370)).
- **Relikvie (`15` celkem):** `3` startovní (`heroSpecific: true`) + **`12` obecných** v loot poolu ([relics.js:1-247](src/data/relics.js#L1-L247)).
- **Lektvary:** `3` (v každém Shopu identické). **Eventy:** `2`. **Běžní nepřátelé:** `7` (`4` A1, `3` A2). **Elity:** `2` (`dragon`, `ent`). **Bossové:** `2`.

### 3.2 Opakování a vyčerpání nabídek `[ESTIMATED]`
- **Obecné relikvie (`12`):** za run hráč uvidí **`~17–22+` slotů** (Shopy + Elity/Boss + Treasure + Event) bez ochrany proti opakování nekoupených kusů. Běžně vlastní **`6–8` z `12` (`50–67 %` celého poolu v každém runu)**; při vysokém zlatě pool vyčerpá na `+50G`/`+75G` fallbacky.
- **Masteries (`25`):** v `~15` draftech hráč vezme až **`~60 %` všech traitů ve hře**. Protože `RunManager.js:771` resetuje `currentTier = 0` při vstupu do Act 2, je **Slot 3 zamčený jen na `RARE` (`13` traitů) v cca polovině runu** (A1 T0–4 a A2 T0–4) a `EPIC` (`5` traitů) se objevují jen v `~7–8` bojích (pravděpodobnost Epic v 1. takovém draftu je `28,84 %`, hráč uvidí jen `~2–3` Epicy za run).
- **Lektvary / Eventy / Bossové:** Lektvary se opakují `100 %`, Eventy (`2`) se při `~3` návštěvách zaručeně duplikují, Elity a Bossové jsou identičtí každý run.

### 3.3 Počet smysluplně odlišných buildů na hrdinu `[MEASURED z kombinací]`
- **Warrior:** `1` unikátní (*Block-Retain / Thorns Tank*) + generický *Sword Bruiser*.
- **Huntress:** **`0` úplných unikátních buildů** (`BOW` nemá žádné Masteries; `AIMED_SHOT` s podmínkou `<= 9` mečů navíc koliduje s deskou podporující meče).
- **Plague Doctor:** `1` unikátní (*Toxin Overdose / Outbreak Engine*) + generické clustery (3 ze 4 Potion Masteries se na Toxin vůbec nepřevádějí).
- **3 sdílené generické clustery napříč hrdiny:** *Sword Match-4/5 Engine*, *Mana Surge Hoarder*, *Coin/Greed Economy*.

### 3.4 Gemy a mechaniky bez build podpory / s vadou `[MEASURED]`
- **`BOW` gem:** `0` Masteries (`TODO` v `CombatManager.js:609`), poloviční DMG oproti `SWORD`, `6` z `10` nepřátel nemá žádný Block (piercing je v většině bojů bezcenný), nezapočítává se do `damageDealt` pro `Tortoise Shell`.
- **`RestScene`:** 1 akce bez rozhodování.
- **Rozpory text vs. kód:** `Parry` (`Match-3` vs `MATCH_4`), `Corrupted Flask` (`Match-5 +8` a reset na `0` vs `5` a odečet `12`), `Strength Potion` (`+2 Str for Combat` vs spotřebování na 1. Sword matchi), `SHIELD_SLAM` (`Spend your block` vs `-6` Block), `INVULNERABLE` (`max: 1` přepsáno na `99` v `StatusEffectManager.js:17,22`), `FIREBALL`/`HEAL` nedosažitelné.

---

## 4. Dominantní strategie (doloženo z kódu)

1. **`Corrupted Flask` + `Larger Flasks` + `OUTBREAK` + `EXTRACTION` (+ `Healing Herb`, `Deep Focus`) `[MEASURED]`:** `Larger Flasks` přidává `+2 Toxin` (`CombatManager.js:500-503` → `5` / `7` Toxin), takže dva Match-4+ (`14 Toxin`) okamžitě spustí `25` True DMG Overdose. `OUTBREAK` bez cooldownu vyrábí lektvary a při `>= 6 TOXIN` vrací tah; `EXTRACTION` léčí `200 %` pre-mitigation Toxin DMG.
2. **`Mana Surge` + `Essence Flow` + `Deep Focus` + neomezená Mana `[MEASURED]`:** `Mana Surge` (`MasteryManager.js:339-354`) se spouští **po** přičtení Many a dává `2 * player.mana` DMG. Při našetření `20+` Many jeden Match-5 udělí `52+ DMG` (`65+` s `Vulnerable`); `Mana Potion` funguje jako `+20 DMG` burst.
3. **Kumulativní `SWORD` řetězec (`Sharpening Stone` + `Heavy Pommel` + `Parry` + `Blade Waltz` + `Executioner` + `Vampiric Blade`) `[MEASURED]`:** Match-4 dává `15–22 DMG + 2 Bleed + 1 Gold + 1 Move` (za `1 HP`), Match-5 pod 50 % HP dává `36–54 DMG` a léčí `50 %` pre-mitigation DMG (`18–27 HP`) + vrací tah ([CombatManager.js:366-443](src/combat/CombatManager.js#L366-L443)).
4. **`Quiver of Plenty` + `Crimson Hourglass` (+ `Blade Waltz` / `OUTBREAK`) `[MEASURED]`:** `Crimson Hourglass` aplikuje `6 BLEED` pouze při přechodu `1 → 0` tahů jednou za kolo ([relics.js:80-87](src/data/relics.js#L80-L87)); další vrácené tahy jsou bez trestu a `BLEED` na začátku tahu pohltí zbylý Block.
5. **`Enduring Guard` + `Barricade` + `Phalanx` + `Fortress` + `Spiked Rim` / `Spiked Shield` `[MEASURED]`:** Match-4 `SHIELD` = `13` Block (`19` s `Cracked Shield`) + `3 Thorns`; Match-5 = 100 % retence Blocku (`Barricade`) + `INVULNERABLE` (až `99` stacků kvůli bugu na `StatusEffectManager.js:22`), zatímco pasivní odraz zabíjí nepřítele.
6. **`Greed Pact` + `Deep Pockets` + `Midas Touch` `[MEASURED]`:** `Deep Pockets` se násobí `3×` (`12/15/18 Gold` za match), trest `5 DMG` je ne-piercing (stačí `5` Blocku) a vykupuje celý 12-relikviový obchod.

---

## 5. Stávající mechaniky vhodné pro další stavění `[MEASURED]`
1. **Relikvie měnící pravidla desky:** `corrupted_flask`, `quiver_of_plenty`, `enduring_guard`, `greed_pact`, `crimson_hourglass`, `phantom_gloves`.
2. **Kontextový systém gem triggerů (`PASSIVE` / `MATCH_3` / `MATCH_4` / `MATCH_5`)** v `MasteryManager` a `CombatManager` (připravený na kombinatoriku dle tvaru/velikosti matche).
3. **Aktivní skilly s podmínkami na stav desky a statusů:** `Focus` slevy (`50 %`/`0 %`), `AIMED_SHOT` (hlídání složení desky), `EXTRACTION`/`OUTBREAK` (transakce status ↔ deska).
4. **12-statusový framework** (`StatusEffectManager`) a **board-disruption mechaniky bossů** (`LOCK`, `TRASH`, `SHUFFLE`, `MANA_CONVERT`, `MANA_DEVOUR`).
5. **Dvoufázový `RewardScene` (Relikvie + Mastery)** a anti-choke generátor mapy (`RunManager`).

---

## Co nelze určit bez běhu hry / simulace
1. Skutečnou průměrnou velikost matche (`> 3`) a frekvenci kaskád při `REFILL_MATCH_CHANCE = 0.5`.
2. Průměrný počet platných tahů na desce a reálnou dostupnost `AIMED_SHOT` (`<= 9` mečů) během boje.
3. Průměrný počet kol na souboj podle hrdiny a skutečný příjem zlata z `COIN` matchů.
4. Přesné DAG pravděpodobnosti návštěvy `SHOP`/`ELITE`/`EVENT`/`TREASURE` při optimálním výběru cesty hráčem.

---

## Rozhodnutí o dalším směru (na tobě před 2. kolem)
Na základě těchto dat potřebuji před návrhem změn (2. kolo) znát tvou prioritu:
1. **Hlavní příčina nízké variability:** chceš v první řadě **rozšířit a přepracovat pooly nabídek** (skilly jako draftovatelná „ruka“, více Masteries/Relikvií, podpora `BOW`), nebo nejprve **upravit strukturu draftů a synergií** (méně položek za run, vzájemné vylučování / tagy / bohové-patroni ve stylu *Hades*)?
2. **Tempo růstu síly & obtížnost:** chceš zasáhnout primárně na straně **hráče** (zrušit kumulativní Match-3+4+5 stackování, zastropovat Manu / extra tahy, zpřísnit odměny), na straně **nepřátel** (škálování podle patra a aktu, agresivnější Act 2), nebo **obojí**?
3. **Role hrdinů:** má mít každý hrdina pevnou „ruku“ 1–2 startovních skillů po celý run, nebo chceš během runu **draftovat a měnit aktivní skilly** (a např. zapojit i `FIREBALL`/`HEAL` a další nové skilly)?
4. **Rozsah tohoto designového kola:** chceš mířit na **cílený rebalanc a prohloubení stávajících 2 aktů + 3 hrdinů**, nebo rovnou plánovat **větší rozšíření systémů** (např. runy/modifikace desky, duální synergie à la *Hades* Duo Boons, volby na Rest site)?
