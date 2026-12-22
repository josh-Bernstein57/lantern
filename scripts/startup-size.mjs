// Fails when the code every visit loads before anything shows (what dist/index.html names) grows past its budget.
// Run after `npm run build:production`. If a bigger start is worth it, raise the budget in the same change.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_KB = 1800;
const LISTED = 8;

const html = readFileSync('dist/index.html', 'utf8');
const files = [ ...new Set([ ...html.matchAll(/(?:src|href)="?([^"? >]+\.(?:js|css))/g) ].map(match => match[1])) ]
    .map(name => join('dist', name))
    .filter(path => existsSync(path))
    .map(path => {
        const content = readFileSync(path);
        return { path, size: content.length, compressed: gzipSync(content).length };
    })
    .sort((a, b) => b.size - a.size);

const toKb = bytes => Math.round(bytes / 1000);
const total = toKb(files.reduce((sum, file) => sum + file.size, 0));
const compressed = toKb(files.reduce((sum, file) => sum + file.compressed, 0));

if (!files.length) throw new Error('No startup files found in dist/index.html');
console.log(`Startup: ${total} KB in ${files.length} files (${compressed} KB compressed), budget ${BUDGET_KB} KB`);
for (const { path, size } of files.slice(0, LISTED)) console.log(`  ${String(toKb(size)).padStart(5)} KB  ${path}`);

if (total > BUDGET_KB) {
    console.error(`::error::Startup code is ${total - BUDGET_KB} KB over budget`);
    process.exitCode = 1;
}
