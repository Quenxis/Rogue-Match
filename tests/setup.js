import { beforeEach } from 'vitest';
import { EventBus } from '../src/core/EventBus.js';

if (typeof globalThis.window === 'undefined') {
    globalThis.window = globalThis;
}

beforeEach(() => {
    EventBus.events = {};
});
