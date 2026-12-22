import { APP_VERSION } from '../core/Version.js';

// Keep the loaded version visible across scene transitions and in screenshots.
export function createVersionWatermark() {
    const versioned = new URL(import.meta.url).pathname.startsWith(`/build/${APP_VERSION}/`);
    const label = versioned ? `v${APP_VERSION}` : `v${APP_VERSION} · static`;
    document.getElementById('game-version').textContent = label;
    document.title = `Rogue-Match · ${label}`;
}
