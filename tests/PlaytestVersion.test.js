import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { previewServer, snapshot } from '../tools/serve.mjs';

describe('playtest version', () => {
    let dir;
    let server;
    const write = (name, value) => writeFileSync(join(dir, name), value);

    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'rogue-match-test-'));
        mkdirSync(join(dir, 'src/core'), { recursive: true });
        mkdirSync(join(dir, 'assets'));
        write('index.html', '<head></head>');
        write('style.css', '');
        write('package.json', '{"version":"0.3.57"}');
        write('src/core/Game.js', 'initial\n');
        write('assets/hero.png', Buffer.from([1, 2, 3]));
    });

    afterEach(async () => {
        if (server) {
            server.close();
            await once(server, 'close');
            server = undefined;
        }
        rmSync(dir, { recursive: true, force: true });
    });

    it('increments once per changed playable snapshot, ignoring docs, line endings and repeated loads', () => {
        expect(snapshot(dir).version).toBe('0.3.58');
        write('HANDOFF.md', 'docs');
        write('src/core/Game.js', 'initial\r\n');
        expect(snapshot(dir).version).toBe('0.3.58');
        write('src/core/Game.js', 'changed');
        write('src/items.json', '[]');
        expect(snapshot(dir).version).toBe('0.3.59');
        write('assets/hero.png', Buffer.from([3, 2, 1]));
        expect(snapshot(dir).version).toBe('0.3.60');
        expect(snapshot(dir).version).toBe('0.3.60');
    });

    it('promotes one reviewed preview to the next series and resumes ordinary patch stamping', () => {
        expect(snapshot(dir).version).toBe('0.3.58');
        expect(snapshot(dir, '0.4').version).toBe('0.4.0');
        expect(snapshot(dir, '0.4').version).toBe('0.4.0');
        expect(snapshot(dir).version).toBe('0.4.0');
        expect(() => snapshot(dir, '0.3')).toThrow();
        expect(() => snapshot(dir, '0.6')).toThrow();
        write('src/core/Game.js', 'another change');
        expect(snapshot(dir).version).toBe('0.4.1');
    });

    it('serves scripts and artwork from the same version even across overlapping page loads', async () => {
        server = previewServer(dir);
        server.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const url = 'http://127.0.0.1:' + server.address().port;
        const first = await fetch(url);
        expect(first.headers.get('cache-control')).toBe('no-store');
        expect(await first.text()).toContain('/build/0.3.58/');
        write('src/core/Game.js', 'new');
        write('assets/hero.png', 'changed');
        expect(await (await fetch(url)).text()).toContain('/build/0.3.59/');
        const get = async path => (await fetch(url + path)).text();
        expect(await get('/build/0.3.58/src/core/Game.js')).toBe('initial\n');
        expect(await get('/build/0.3.59/src/core/Game.js')).toBe('new');
        expect(await get('/build/0.3.59/src/core/Version.js')).toContain("'0.3.59'");
        expect(await get('/build/0.3.59/assets/hero.png')).toBe('changed');
        expect((await fetch(url + '/build/0.3.59/package.json')).status).toBe(404);
    });
});
