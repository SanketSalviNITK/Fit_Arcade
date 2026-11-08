// Loads one of FIT-ARCADE's classic browser scripts (js/*.js) into an isolated
// vm context with caller-supplied globals, so its classes and top-level `const`
// singletons can be unit-tested under Node without a browser or a camera.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * @param {string[]} files  paths relative to the repo root, loaded in order
 * @param {object} globals  globals visible to the script(s)
 * @returns {{ ctx: object, get: (expr: string) => any }}
 */
export function loadScripts(files, globals = {}) {
    const ctx = vm.createContext({ console, Math, JSON, Object, Array, Set, Map, ...globals });
    for (const f of files) {
        vm.runInContext(readFileSync(ROOT + f, 'utf8'), ctx, { filename: f });
    }
    // Top-level `const`/`class` live in the script's lexical scope, not on ctx — evaluate to reach them.
    return { ctx, get: (expr) => vm.runInContext(expr, ctx) };
}
