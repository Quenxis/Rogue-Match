import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';

export function shotGrid(rows = [['COIN', 'COIN', 'MANA', 'SHIELD', 'COIN']]) {
    const grid = new GridData(rows.length, rows[0].length);
    grid.grid = rows.map((row, r) => row.map((type, c) => new GridItem(type, r + '-' + c)));
    grid.setFastForward(true);
    return grid;
}
