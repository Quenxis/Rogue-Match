import { placeVault } from '../logic/Vault.js';
import { placeGemsmith } from '../logic/Gemsmith.js';
import { RELICS } from '../data/relics.js';
import { ACTS } from '../data/acts.js';
import { HEROES, ALTERNATES, heroLoadout } from '../data/heroes.js';
import { EventBus } from './EventBus.js';
import { EVENTS } from './Constants.js';
import { planOpportunities } from '../combat/Opportunities.js';
import { newGemBag } from '../logic/GemBag.js';
import { emptyEnchants } from '../logic/SpecialGems.js';

export class RunManager {
    constructor() {
        console.log('[RunManager] Constructor called (Singleton check)');
        if (RunManager.instance) {
            return RunManager.instance;
        }
        RunManager.instance = this;

        this.player = {};
        this.resetRun();
    }

    get currentAct() {
        return ACTS[this.currentActIndex];
    }

    get regularWinsInAct() {
        return this.map.flat().filter(node => node.status === 'COMPLETED' && node.type === 'BATTLE').length;
    }

    resetRun() {
        this.shapeRun = false;
        this.shapeCascades = true;
        this.lastCheckpoint = null;
        this.expectedCheckpoint = undefined;
        this.battles = [];
        this.relicStats = {};
        this.opportunities = [];
        this.debugOpportunity = null;
        this.runOutcome = null;
        this.map = [];
        this.currentNode = null;
        this.currentTier = 0;
        this.currentActIndex = 0;
        this.selectedHeroId = null;
        this.specialization = undefined;
        this.matchMasteries = new Set();
        this.masteryRanks = new Map();
        this.regularWins = 0;
        this.gemBag = newGemBag();
        this.enchanted = emptyEnchants();
        this.campBagUsed = false;
        this.previousDraft = [];
        Object.assign(this.player, {
            currentHP: 0,
            maxHP: 0,
            gold: 0,
            relics: [],
            potions: [],
            deck: []
        });
    }

    startNewRun(heroId = 'warrior', specialization, { shapeRun = true } = {}) {
        this.resetRun();
        this.shapeRun = shapeRun;

        // Store Selected Hero ID
        this.selectedHeroId = heroId;

        const heroData = heroLoadout(heroId, specialization);
        this.specialization = heroData.specialization;

        // Apply Hero Stats (with defaults if missing)
        this.player.maxHP = heroData.maxHP || 60; // Default 60
        this.player.currentHP = this.player.maxHP;
        this.player.gold = (heroData.gold !== undefined) ? heroData.gold : 15; // Default 15

        this.player.deck = [...heroData.skills];
        // Merge starting relics
        const startingRelics = heroData && heroData.startingRelics ? [...heroData.startingRelics] : [];
        startingRelics.forEach(r => this.addRelic(r));

        this.generateMap();
        this.opportunities = planOpportunities();
    }

    // Shape-based runs replace permanent special gems and free setup swaps.
    supportsUpgrade(id) {
        return !this.shapeRun || !['coin_rare_midas_touch', 'twisted_compass', 'phantom_gloves'].includes(id);
    }

    // --- Match Mastery System ---
    unlockMastery(masteryId) {
        if (!this.supportsUpgrade(masteryId)) return false;
        if (!this.matchMasteries.has(masteryId)) {
            this.matchMasteries.add(masteryId);
            console.log(`[RunManager] Mastery Unlocked: ${masteryId}`);
            return true;
        }
        return false;
    }

    removeMastery(masteryId) {
        if (this.matchMasteries.has(masteryId)) {
            this.matchMasteries.delete(masteryId);
            this.masteryRanks.delete(masteryId);
            console.log(`[RunManager] Mastery Removed: ${masteryId}`);
            return true;
        }
        return false;
    }

    hasMastery(masteryId) {
        return this.matchMasteries ? this.matchMasteries.has(masteryId) : false;
    }

    // --- Inventory System ---
    recordRelic(id, field) {
        if (!Object.hasOwn(RELICS, id)) return;
        const stats = this.relicStats[id] ??= { offers: 0, picks: 0 };
        stats[field]++;
    }

    addRelic(relicId, picked = false) {
        if (!this.supportsUpgrade(relicId)) return false;
        if (!this.player.relics.includes(relicId)) {
            if (picked) this.recordRelic(relicId, 'picks');
            this.player.relics.push(relicId);
            console.log(`Relic added: ${relicId}`);

            // Trigger onEquip hook if exists
            const relic = RELICS[relicId];
            if (relic && relic.hooks && relic.hooks.onEquip) {
                console.log(`Triggering onEquip for ${relicId}`);
                relic.hooks.onEquip(this);
            }
            return true;
        }
        return false;
    }

    removeRelic(relicId) {
        const index = this.player.relics.indexOf(relicId);
        if (index > -1) {
            this.player.relics.splice(index, 1);
            console.log(`Relic removed: ${relicId}`);

            // Trigger onUnequip hook if exists (for completeness, though not strictly requested yet)
            const relic = RELICS[relicId];
            if (relic && relic.hooks && relic.hooks.onUnequip) {
                relic.hooks.onUnequip(this);
            }
            return true;
        }
        return false;
    }

    addPotion(potion) {
        if (this.player.potions.length < 3) {
            this.player.potions.push(potion);
            console.log(`Potion added: ${potion.id}`);
            return true;
        }
        console.log('Inventory Full: Cannot add potion');
        return false;
    }

    removePotion(index) {
        if (index >= 0 && index < this.player.potions.length) {
            const removed = this.player.potions.splice(index, 1);
            return removed[0];
        }
        return null;
    }

    hasRelic(relicId) {
        return this.player.relics.includes(relicId);
    }

    addGold(amount) {
        this.player.gold += amount;
    }

    spendGold(amount) {
        if (this.player.gold >= amount) {
            this.player.gold -= amount;
            return true;
        }
        return false;
    }

    getRelics() {
        return this.player.relics;
    }

    /**
     * Returns a list of Relic IDs that are valid for looting.
     * Filter criteria:
     * 1. Not already owned by player.
     * 2. Not marked as heroSpecific (unless bypassed).
     * 3. Not in the excluded list (e.g. starting relics of other heroes).
     */
    getAvailableRelicIds(includeHeroSpecific = false, excludedIds = []) {
        const allIds = Object.keys(RELICS);
        const owned = this.getRelics();

        return allIds.filter(id => {
            // Filter 1: Already Owned
            if (owned.includes(id)) return false;

            // Filter 2: Excluded (Starting Relics)
            if (excludedIds.includes(id)) return false;

            // Filter 3: Hero Specific
            const relic = RELICS[id];
            if (relic.retired || !this.supportsUpgrade(id)) return false;
            const shapeBlasts = this.shapeRun && id === 'blast_buckler';
            if (!shapeBlasts && relic.requiresAny && !relic.requiresAny.some(type => this.enchanted[type] > 0)) {
                return false;
            }
            if (!includeHeroSpecific && relic.heroSpecific) return false;

            return true;
        });
    }

    /**
     * Collects all starting relics from all heroes to exclude them from general loot.
     */
    getAllStartingRelics() {
        const ids = new Set();
        [...Object.values(HEROES), ...Object.values(ALTERNATES)].forEach(hero => {
            if (hero.startingRelics) {
                hero.startingRelics.forEach(r => ids.add(r));
            }
        });
        return Array.from(ids);
    }

    /**
     * Generates 3 reward choices for Elite/Boss victory.
     * Choices are Relics (if available) or Gold (+75).
     */
    generateEliteRewards() {
        const startingRelics = this.getAllStartingRelics();
        const available = this.getAvailableRelicIds(false, startingRelics);
        const choices = [];
        while (choices.length < 3) {
            if (available.length > 0) {
                const index = Math.floor(Math.random() * available.length);
                const [relicId] = available.splice(index, 1);
                choices.push({ type: 'RELIC', id: relicId });
            } else {
                choices.push({ type: 'GOLD', value: 75 });
            }
        }

        return choices;
    }

    // --- Map Generation (Reworked for 12 Tiers & Better Pacing) ---
    generateMap() {
        this.map = [];
        const tierCount = this.currentAct.length;

        // 1. Initialize Skeleton (Tiers & Density)
        this._initializeNodes(tierCount);

        // 2. Generate Paths (Anti-Choke & Connectivity)
        if (!this._generatePaths()) {
            console.warn('[RunManager] Map generation failed connectivity check. Retrying...');
            this.generateMap(); // Simple retry recursion
            return;
        }

        // 3. Distribute Room Types (Zones)
        this._distributeRoomTypes();

        // 4. Post-Process & Fairness (Safe nodes in funnels)
        this._ensureFairness();
        this._ensureTreasureAccess();
        placeVault(this.map, this.currentActIndex);
        placeGemsmith(this.map, this.currentActIndex);
    }

    // Cover missing starts with shared reachable nodes in the challenge zone.
    // Keep at least one ordinary room in each funnel and avoid adjacent treasures.
    _ensureTreasureAccess() {
        const reachable = this.map[0].map(start => {
            const nodes = new Set([start]);
            for (const node of nodes) {
                if (node.tier >= 6) continue;
                for (const index of node.next) nodes.add(this.map[node.tier + 1][index]);
            }
            return nodes;
        });
        const safe = node => node.type === 'BATTLE' || node.type === 'EVENT';
        const missing = reachable.filter(nodes => !Array.from(nodes).some(node => node.type === 'TREASURE'));
        const candidates = this.map.slice(3, 7).flat();
        while (missing.length) {
            let best;
            let bestScore = 0;
            for (const node of candidates) {
                const coverage = missing.filter(nodes => nodes.has(node)).length;
                if (!coverage) continue;
                const peers = this.map[node.tier];
                if (!peers.some(other => other !== node && safe(other))) continue;
                const parents = this.map[node.tier - 1].filter(parent => parent.next.includes(node.index));
                if (parents.some(parent => parent.type === 'TREASURE')) continue;
                const score = coverage * 2 + Number(safe(node));
                if (score > bestScore) {
                    best = node;
                    bestScore = score;
                }
            }
            if (!best) {
                // No safe placement. Rebuild only the treasure distribution, preserving all paths.
                // Four challenge tiers cover up to four starts. Work backwards so a new
                // treasure cannot lead to another (that start would already be covered).
                for (const candidate of candidates) {
                    if (candidate.type === 'TREASURE') {
                        candidate.type = 'BATTLE';
                        this._assignEnemyToNode(candidate, candidate.tier, this.currentAct);
                    }
                }
                let tier = 6;
                for (const route of reachable) {
                    const nodes = Array.from(route);
                    if (nodes.some(node => node.type === 'TREASURE')) continue;
                    const target = nodes.find(node => node.tier === tier);
                    target.type = 'TREASURE';
                    const peers = this.map[tier];
                    if (!peers.some(safe)) {
                        const other = peers.find(node => node !== target);
                        other.type = 'BATTLE';
                        this._assignEnemyToNode(other, tier, this.currentAct);
                    }
                    tier--;
                }
                return;
            }
            best.type = 'TREASURE';
            for (let i = missing.length - 1; i >= 0; i--) {
                if (missing[i].has(best)) missing.splice(i, 1);
            }
        }
    }

    _getDensityForTier(tierIndex) {
        // Tier 0 (Start): Random 2-4
        if (tierIndex === 0) {
            const roll = Math.random();
            if (roll < 0.2) return 2;
            if (roll < 0.8) return 3;
            return 4;
        }
        // Tier 1-3 (Expansion): 3-4 (Max 4 for cleaner flow)
        if (tierIndex >= 1 && tierIndex <= 3) {
            return Math.random() < 0.6 ? 3 : 4;
        }
        // Tier 4-5 (Mid-Game Funnel): Strict 3
        if (tierIndex >= 4 && tierIndex <= 5) {
            return 3;
        }
        // Tier 6-8 (Late-Game Freedom): 3-4 (Max 4)
        if (tierIndex >= 6 && tierIndex <= 8) {
            return Math.random() < 0.6 ? 3 : 4;
        }
        // Tier 9 (Pre-Camp): Strict 3
        if (tierIndex === 9) {
            return 3;
        }
        // Tier 10 (Campfire) & 11 (Boss): 1
        if (tierIndex >= 10) {
            return 1;
        }
        return 3; // Fallback
    }

    _initializeNodes(tierCount) {
        for (let i = 0; i < tierCount; i++) {
            const nodes = [];
            const count = this._getDensityForTier(i);

            for (let j = 0; j < count; j++) {
                let type = 'BATTLE'; // Default
                let status = (i === 0) ? 'AVAILABLE' : 'LOCKED';
                let enemyId = 'slime'; // Placeholder

                nodes.push({
                    type,
                    id: `${i}-${j}`,
                    status,
                    enemyId,
                    tier: i,
                    index: j,
                    next: []
                });
            }
            this.map.push(nodes);
        }
    }

    _generatePaths() {
        const tiers = this.map.length;

        // Forward Pass: Connect Tiers
        for (let i = 0; i < tiers - 1; i++) {
            const currentNodes = this.map[i];
            const nextNodes = this.map[i + 1];
            // Track incoming counts for fan-in limit (Max 2 inputs)
            const incomingCounts = new Array(nextNodes.length).fill(0);

            // Helper: Find closest node index by relative position
            const getBestTargetIndex = (currIdx, currLen, nextLen) => {
                const ratio = currIdx / (currLen - 1 || 1);
                return Math.round(ratio * (nextLen - 1));
            };

            currentNodes.forEach(curr => {
                // 1. Identify Ideal 'Straight' Target
                const idealNextIdx = getBestTargetIndex(curr.index, currentNodes.length, nextNodes.length);

                // 2. Identify Candidates (Ideal + Neighbors)
                let candidates = [idealNextIdx];
                if (idealNextIdx > 0) candidates.push(idealNextIdx - 1);
                if (idealNextIdx < nextNodes.length - 1) candidates.push(idealNextIdx + 1);

                // 3. Shuffle/Sort Candidates (Clean Flow: 70% straight bias)
                let potentialTargets = [];

                const tryAddTarget = (idx) => {
                    if (idx >= 0 && idx < nextNodes.length && incomingCounts[idx] < 2) {
                        return true;
                    }
                    return false;
                };

                const wantStraight = Math.random() < 0.7;

                if (wantStraight && tryAddTarget(idealNextIdx)) {
                    potentialTargets.push(idealNextIdx);
                } else {
                    let neighbors = candidates.filter(c => c !== idealNextIdx);
                    if (!potentialTargets.includes(idealNextIdx)) neighbors.push(idealNextIdx);
                    neighbors.sort(() => Math.random() - 0.5);
                    for (let n of neighbors) {
                        if (tryAddTarget(n)) {
                            potentialTargets.push(n);
                            break;
                        }
                    }
                }

                if (potentialTargets.length === 0) {
                    candidates.sort((a, b) => Math.abs(a - idealNextIdx) - Math.abs(b - idealNextIdx));
                    potentialTargets.push(candidates[0]);
                }

                if (potentialTargets.length < 2 && Math.random() < 0.35) {
                    let neighbors = candidates.filter(c => !potentialTargets.includes(c));
                    neighbors.sort(() => Math.random() - 0.5);
                    for (let n of neighbors) {
                        if (tryAddTarget(n)) {
                            potentialTargets.push(n);
                            break;
                        }
                    }
                }

                potentialTargets.forEach(idx => {
                    if (!curr.next.includes(idx)) {
                        curr.next.push(idx);
                        incomingCounts[idx]++;
                    }
                });
            });

            // 2. Backward Pass: Orphan Rescue
            nextNodes.forEach((next, nIdx) => {
                if (incomingCounts[nIdx] === 0) {
                    let bestParent = null;
                    let minDiff = 999;
                    const nextRel = nIdx / (nextNodes.length - 1 || 1);

                    currentNodes.forEach(curr => {
                        const currRel = curr.index / (currentNodes.length - 1 || 1);
                        const diff = Math.abs(currRel - nextRel);
                        if (diff < minDiff) {
                            if (!bestParent || (curr.next.length < 2)) {
                                minDiff = diff;
                                bestParent = curr;
                            }
                        }
                    });

                    if (bestParent) {
                        bestParent.next.push(nIdx);
                        incomingCounts[nIdx]++;
                        // Ensure connection exists (it might already if parent had full usage?? No, incoming is 0)
                        if (!bestParent.next.includes(nIdx)) bestParent.next.push(nIdx);
                    }
                }
            });
        }

        // Final Step: Dedup connections
        this.map.forEach(tier => {
            tier.forEach(node => {
                node.next = [...new Set(node.next)].sort((a, b) => a - b);
            });
        });

        // Integrity Check: Articulation Points (Anti-Choke)
        return this._validateConnectivity();
    }

    _validateConnectivity() {
        // Simple BFS Reachability from T0 to T10
        const startNodes = this.map[0];
        const targetTierIndex = 10; // Campfire

        const getReachable = (excludedNodeId) => {
            let reached = new Set();
            let queue = [];

            // Start nodes (exclude if skipped, though we don't skip T0 usually)
            startNodes.forEach(n => {
                if (n.id !== excludedNodeId) queue.push(n);
            });

            while (queue.length > 0) {
                const curr = queue.shift();
                if (reached.has(curr.id)) continue;
                reached.add(curr.id);

                if (curr.tier === targetTierIndex) return true; // Reached target tier

                curr.next.forEach(nextIdx => {
                    const nextNode = this.map[curr.tier + 1][nextIdx];
                    if (nextNode && nextNode.id !== excludedNodeId) {
                        queue.push(nextNode);
                    }
                });
            }
            return false;
        };

        // 1. Check Baseline
        if (!getReachable(null)) return false;

        // 2. Check each node in Tier 1 to 9
        for (let t = 1; t <= 9; t++) {
            const tierNodes = this.map[t];
            // If tier has 1 node, it IS a choke point. 
            // In our design, Tiers 1-9 should have >= 3 nodes.
            // But if generic generation failed...
            if (tierNodes.length < 2) return false; // Hard fail if tier is too thin (except by design, but design says min 3)

            for (const node of tierNodes) {
                // Temporarily "remove" this node and check path
                if (!getReachable(node.id)) {
                    // console.warn(`[RunManager] Map Choke found at ${node.id}. Regenerating.`);
                    return false;
                }
            }
        }

        return true;
    }

    _distributeRoomTypes() {
        // Zones:
        // Start (0-2): Battle (T0), Battle/Event (T1-2)
        // Challenge (3-6): Elite, Shop, Treasure
        // Prep (7-9): Shop, Event. T9 Safe.
        // Finale (10-11): Rest, Boss.

        const act = ACTS[this.currentActIndex];

        for (let t = 0; t < this.map.length; t++) {
            const nodes = this.map[t];

            if (t === 0) {
                // Always Battle
                nodes.forEach(n => {
                    n.type = 'BATTLE';
                    this._assignEnemyToNode(n, t, act);
                });
                continue;
            }
            if (t === 10) {
                nodes.forEach(n => n.type = 'REST');
                continue;
            }
            if (t === 11) {
                nodes.forEach(n => {
                    n.type = 'BOSS';
                    const bosses = act.bosses || ['crystal_burrower'];
                    n.enemyId = bosses[Math.floor(Math.random() * bosses.length)];
                });
                continue;
            }

            nodes.forEach(node => {
                node.type = 'BATTLE'; // Reset default
                const roll = Math.random();

                // Start Zone (1-2)
                if (t >= 1 && t <= 2) {
                    if (roll < 0.2) node.type = 'EVENT';
                    else node.type = 'BATTLE';
                }

                // Challenge Zone (3-6)
                else if (t >= 3 && t <= 6) {
                    if (roll < 0.25) node.type = 'SHOP';
                    else if (roll < 0.45) node.type = 'ELITE';
                    else if (roll < 0.55) node.type = 'TREASURE';
                    else if (roll < 0.75) node.type = 'EVENT';
                    else node.type = 'BATTLE';
                }

                // Prep Zone (7-9)
                else if (t >= 7 && t <= 9) {
                    if (t === 9) {
                        // Safe: Battle or Shop or Event. NO ELITES.
                        if (roll < 0.3) node.type = 'SHOP';
                        else if (roll < 0.5) node.type = 'EVENT';
                        else node.type = 'BATTLE';
                    } else {
                        if (roll < 0.3) node.type = 'SHOP';
                        else if (roll < 0.45) node.type = 'ELITE';
                        else if (roll < 0.65) node.type = 'EVENT';
                        else node.type = 'BATTLE';
                    }
                }

                if (node.type === 'BATTLE' || node.type === 'ELITE' || node.type === 'BOSS') {
                    this._assignEnemyToNode(node, t, act);
                }
            });
        }
    }

    _assignEnemyToNode(node, tier, act, previousEnemy = null) {
        if (node.type === 'BOSS') {
            // Boss is assigned in loop, but if we need to re-verify/fallback
            const bosses = act.bosses || ['crystal_burrower'];
            // Keep existing if invalid?
            node.enemyId = bosses[Math.floor(Math.random() * bosses.length)];
            return;
        }

        if (node.type === 'ELITE') {
            const elites = act.elites || ['dragon'];
            node.enemyId = elites[Math.floor(Math.random() * elites.length)];
        } else {
            // Act 2+ uses the act's defined enemy pool; Act 1 keeps tiered pacing
            let pool;
            if (act && Array.isArray(act.enemies) && act.enemies.length > 0 && act.id !== 'act_1_dungeon') {
                pool = [...act.enemies];
            } else {
                pool = ['slime', 'rat'];
                if (tier >= 2) pool.push('skeleton');
                if (tier >= 4) pool.push('orc');
            }

            if (previousEnemy && pool.length > 1) pool = pool.filter(id => id !== previousEnemy);
            node.enemyId = pool[Math.floor(Math.random() * pool.length)];
        }
    }

    _ensureFairness() {
        // 1. Prevent back-to-back Elites
        // 2. Prevent Funnel Death (Tier 4-5 check)

        const tiers = this.map.length;

        // Helper: Check parents
        const getParents = (node, tierIdx) => {
            if (tierIdx === 0) return [];
            return this.map[tierIdx - 1].filter(p => p.next.includes(node.index));
        };

        // Initialize Shop Count for Tier 0
        this.map[0].forEach(n => n.shopCount = 0);

        const currentAct = ACTS[this.currentActIndex] || ACTS[0];

        // Run fairness only on variable tiers (1-9)
        // Exclude Tier 10 (Rest) and Tier 11 (Boss)
        for (let t = 1; t < 10; t++) {
            const nodes = this.map[t];

            // Funnel Safety Check (Tier 4, 5)
            // If this tier size <= 3, ensure at least one SAFE node (Battle/Event)
            if (nodes.length <= 3 || nodes.every(node => node.type === 'TREASURE')) {
                const safeNodes = nodes.filter(n => n.type === 'BATTLE' || n.type === 'EVENT');
                if (safeNodes.length === 0) {
                    // Force one random to be BATTLE
                    const rnd = nodes[Math.floor(Math.random() * nodes.length)];
                    rnd.type = 'BATTLE';
                    this._assignEnemyToNode(rnd, t, currentAct);
                }
            }

            nodes.forEach(node => {
                const parents = getParents(node, t);

                // --- PATH SHOP LIMIT LOGIC (Max 2 per line) ---
                const parentMaxShops = parents.reduce((max, p) => Math.max(max, p.shopCount || 0), 0);

                if (node.type === 'SHOP') {
                    if (parentMaxShops >= 2) {
                        node.type = 'BATTLE'; // Force Battle if limit reached
                        node.shopCount = parentMaxShops;
                        this._assignEnemyToNode(node, t, currentAct);
                    } else {
                        node.shopCount = parentMaxShops + 1;
                    }
                } else {
                    node.shopCount = parentMaxShops;
                }

                // No Back-to-Back Elites
                if (node.type === 'ELITE') {
                    if (parents.some(p => p.type === 'ELITE')) {
                        node.type = 'BATTLE';
                        this._assignEnemyToNode(node, t, currentAct);
                    }
                }

                // No Back-to-Back shops
                if (node.type === 'SHOP') {
                    if (parents.some(p => p.type === 'SHOP')) {
                        node.type = 'BATTLE';
                        this._assignEnemyToNode(node, t, currentAct);
                    }
                }

                // Limit Consecutive Events
                // Goal: Max 2 in a row (rare), realistically 1.
                if (node.type === 'EVENT') {
                    const parentEvents = parents.filter(p => p.type === 'EVENT');
                    if (parentEvents.length > 0) {
                        // Check for 3-chain (Grandparents)
                        const isThreeChain = parentEvents.some(p => {
                            const grandParents = getParents(p, t - 1);
                            return grandParents.some(gp => gp.type === 'EVENT');
                        });

                        if (isThreeChain) {
                            node.type = 'BATTLE'; // Hard ban on 3 events in a row
                            this._assignEnemyToNode(node, t, currentAct);
                        } else {
                            // Soft ban on 2 events (User prefers 1)
                            // 80% chance to break chain here to prefer "Event -> Battle"
                            if (Math.random() < 0.8) {
                                node.type = 'BATTLE';
                                this._assignEnemyToNode(node, t, currentAct);
                            }
                        }
                    }
                }

                // Limit Consecutive TREASURE (Relic)
                // Goal: Max 2 in a row (rare), realistically 1.
                if (node.type === 'TREASURE') {
                    const parentTreasures = parents.filter(p => p.type === 'TREASURE');
                    if (parentTreasures.length > 0) {
                        // Check for 3-chain (Grandparents)
                        const isThreeChain = parentTreasures.some(p => {
                            const grandParents = getParents(p, t - 1);
                            return grandParents.some(gp => gp.type === 'TREASURE');
                        });

                        if (isThreeChain) {
                            node.type = 'BATTLE'; // Hard ban on 3 treasures
                            this._assignEnemyToNode(node, t, currentAct);
                        } else {
                            // Soft ban on 2 treasures
                            if (Math.random() < 0.8) {
                                node.type = 'BATTLE';
                                this._assignEnemyToNode(node, t, currentAct);
                            }
                        }
                    }
                }
            });
        }
    }

    getNode(tier, index) {
        if (this.map[tier] && this.map[tier][index]) {
            return this.map[tier][index];
        }
        return null;
    }

    enterNode(node) {
        this.currentNode = node;
    }

    completeLevel() {
        if (!this.currentNode) {
            console.warn('[RunManager] completeLevel called but currentNode is null. Ignoring.');
            return;
        }

        // Idempotency check: If already completed, do nothing
        if (this.currentNode.status === 'COMPLETED') {
            console.warn(`[RunManager] Node ${this.currentNode.id} already completed. Ignoring duplicate completion.`);
            return;
        }

        this.currentNode.status = 'COMPLETED';
        if (this.currentNode.type === 'BATTLE') this.regularWins++;
        this.currentTier++;

        if (this.map[this.currentTier]) {
            const nextTierNodes = this.map[this.currentTier];
            const connectedIndices = this.currentNode.next || [];
            connectedIndices.forEach(index => {
                const next = nextTierNodes[index];
                if (!next) return;
                // A node can have several parents. Only the route actually taken matters.
                const previous = this.currentNode;
                if (previous.type === 'BATTLE' && next.type === 'BATTLE' && next.enemyId === previous.enemyId) {
                    this._assignEnemyToNode(next, this.currentTier, this.currentAct, previous.enemyId);
                }
                next.status = 'AVAILABLE';
            });
        } else {
            console.log(`[RunManager] No next tier found. Checking Boss condition. CurrentNode Type: ${this.currentNode ? this.currentNode.type : 'null'}`);
            // No next tier? Check if Boss
            if (this.currentNode && this.currentNode.type === 'BOSS') {
                this.handleActCompletion();
            } else {
                console.warn('[RunManager] Level completed at end of map, but not a BOSS node!', this.currentNode);
            }
        }
    }

    handleActCompletion() {
        console.log(`[RunManager] Act ${this.currentActIndex + 1} Completed!`);

        if (this.currentActIndex < ACTS.length - 1) {
            this.startNextAct();
        } else {
            console.log('[RunManager] GAME VICTORY!');
            // Trigger Victory Scene/Screen?
            // For now, maybe loop or just stop. 
            // Ideally notify Game.js or EventBus.
            EventBus.emit(EVENTS.VICTORY_GAME); // Needs to be handled by Scene to show credits
        }
    }

    startNextAct() {
        this.currentActIndex++;
        this.currentTier = 0;
        this.currentNode = null;
        this.map = [];

        console.log(`[RunManager] Starting Act ${this.currentActIndex + 1}: ${ACTS[this.currentActIndex].name}`);

        this.generateMap();

        // Needs to communicate to UI/Scene that new map is ready?
        // MapScene usually checks runManager map on create/update.
        // If we are in RewardScene, the next scene.start('MapScene') will pick up the new map.
    }

    updatePlayerState(hp, gold) {
        // console.log(`[RunManager] Update State Request - HP: ${hp}, Gold: ${gold}`);
        this.player.currentHP = hp;
        this.player.gold = gold;
    }

    applyEffect(effects) {
        let resultLog = [];
        if (effects.heal) {
            const oldHP = this.player.currentHP;
            this.player.currentHP = Math.min(this.player.currentHP + effects.heal, this.player.maxHP);
            resultLog.push(`Healed ${this.player.currentHP - oldHP} HP`);
        }
        if (effects.damage) {
            this.player.currentHP = Math.max(0, this.player.currentHP - effects.damage);
            resultLog.push(`Took ${effects.damage} Damage`);
        }
        if (effects.gold) {
            this.player.gold += effects.gold;
            if (this.player.gold < 0) this.player.gold = 0;
            const sign = effects.gold > 0 ? '+' : '';
            resultLog.push(`${sign}${effects.gold} Gold`);
        }
        if (effects.gamble_relic) {
            if (Math.random() < effects.gamble_relic) {
                resultLog.push("WON RELIC!");
                return { success: true, log: resultLog, gambleWon: true };
            } else {
                resultLog.push("Lost the gamble...");
                return { success: true, log: resultLog, gambleWon: false };
            }
        }
        return { success: true, log: resultLog };
    }
}

export const runManager = new RunManager();
