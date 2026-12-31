import { bagTypes } from '../logic/GemBag.js';
import { paintDebugGem } from '../logic/DebugBoard.js';
import { SHAPES } from '../logic/ShapeGems.js';
import { gemTexture } from './SpecialGemArt.js';

function element(parent, tag, text, css) {
    const node = document.createElement(tag);
    node.textContent = text;
    node.style.cssText = css;
    parent.append(node);
    return node;
}

const button = 'background:#102329;color:#def;border:1px solid #33505b;cursor:pointer;padding:0;font:14px Calibri;';

// Keep the editor inside the debug console. It never intercepts input on the Phaser board.
export function renderDebugBoard(debug, scene) {
    const grid = scene.gridLogic;
    const body = element(debug.content, 'div', '', 'display:flex;gap:18px;color:#dbe9eb;font:16px Calibri;');
    const left = element(body, 'div', '', 'flex:none;');
    const tools = element(body, 'div', '', 'flex:1;');
    const columns = 'display:grid;grid-template-columns:repeat(' + grid.cols + ',40px);gap:1px;';
    element(left, 'div', 'Next drop · one per column', 'color:#ffdc91;margin-bottom:4px;');
    const drops = element(left, 'div', '', columns);
    const cells = element(left, 'div', '', columns + 'margin-top:9px;');
    const message = element(tools, 'div', '', 'min-height:41px;color:#ffdc91;');
    let type = '';
    let special = 'bomb';

    function choices(labels, initial, choose, count) {
        const group = element(tools, 'div', '',
            'display:grid;gap:3px;margin:3px 0 8px;grid-template-columns:repeat(' + count + ',1fr);');
        for (const [value, name] of labels) {
            const option = element(group, 'button', name, button + 'height:26px;border-radius:4px;');
            option.dataset.value = value;
            if (!value) option.style.gridColumn = '1 / -1';
            option.onclick = () => {
                choose(value);
                for (const other of group.children) {
                    other.style.background = other === option ? '#167255' : '#102329';
                    other.setAttribute('aria-pressed', String(other === option));
                }
            };
            if (value === initial) option.click();
        }
    }

    element(tools, 'div', 'Gem type', '');
    choices([['', 'Keep gem / random drop'], ...bagTypes.map(id => [id, id[0] + id.slice(1).toLowerCase()])],
        type, value => type = value, 3);
    element(tools, 'div', 'Effect', '');
    choices([['', 'Ordinary'], ...Object.entries(SHAPES).map(([id, spec]) => [id, spec.name])],
        special, value => special = value || false, 1);
    const clear = element(tools, 'button', 'Clear queued drops', button + 'width:100%;height:28px;');
    const done = element(tools, 'button', 'Play   ·   Shift+D', button + 'width:100%;height:32px;margin-top:6px;');
    done.onclick = () => debug.toggle();

    const current = () => debug._getActiveCombatScene()?.gridLogic === grid && !grid.isDestroyed;
    const ready = () => current() && !grid.pendingResolution && scene.combatManager?.canInteract()
        && !scene.combatManager.skillSystem.targetSkill && !scene.combatView?.reservePanel?.active;
    let last;
    function paint(r, c) {
        if (!ready()) return refresh();
        const error = paintDebugGem(grid, r, c, type, special);
        if (error) {
            message.textContent = error;
            return;
        }
        scene.gridView.clearSelection();
        if (r !== null) scene.gridView.handleItemUpdate({ item: grid.grid[r][c], silent: true });
        last = null;
        refresh();
    }

    function draw(parent, gem, r, c) {
        const blocked = gem?.isTrash || gem?.isLocked;
        const label = r === null ? 'Next drop ' + (c + 1) : 'Row ' + (r + 1) + ', column ' + (c + 1);
        const tile = element(parent, 'button', '', button + 'height:40px;');
        tile.title = label;
        tile.setAttribute('aria-label', label);
        tile.onclick = () => paint(r, c);
        if (blocked || !gem?.type) {
            tile.disabled = !!blocked;
            const marks = { row: '↔', column: '↕', bomb: 'Bomb', nova: 'Nova' };
            tile.textContent = blocked ? '×' : marks[gem?.special] ?? '+';
            return;
        }
        const image = element(tile, 'canvas', '', 'width:36px;height:36px;display:block;margin:auto;');
        image.width = 72;
        image.height = 72;
        const source = scene.textures.get(gemTexture(gem)).getSourceImage();
        image.getContext('2d').drawImage(source, 0, 0, 72, 72);
    }

    function refresh() {
        if (!current()) return debug.render();
        const enabled = ready();
        const state = enabled && JSON.stringify([grid.getGridSnapshot(), [...(grid.debugDrops ?? [])]]);
        if (last === state) return;
        last = state;
        message.textContent = enabled ? 'Pick a type and effect, then click a gem or a drop.'
            : 'Wait for your turn. Exit targeting.';
        clear.disabled = !enabled;
        left.style.opacity = enabled ? '1' : '0.4';
        left.style.pointerEvents = enabled ? 'auto' : 'none';
        if (!enabled) return;
        drops.replaceChildren();
        cells.replaceChildren();
        for (let c = 0; c < grid.cols; c++) draw(drops, grid.debugDrops?.get(c), null, c);
        grid.grid.forEach((row, r) => row.forEach((gem, c) => draw(cells, gem, r, c)));
    }
    clear.onclick = () => {
        if (ready()) grid.debugDrops?.clear();
        refresh();
    };
    refresh();
    return refresh;
}
