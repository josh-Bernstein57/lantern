/* eslint-disable sonarjs/no-hardcoded-ip, sonarjs/no-os-command-from-path, sonarjs/hashing --
   a version that looks like an address, the developer's own tools, and the checksum the server asks for */
/**
 * Packs the Lantern plugin with the built web pages (dist/) into a zip that Jellyfin installs, and writes the
 * repository manifest that offers it.
 *
 *   node scripts/pack-plugin.mjs <version> [address of the release's files]
 *
 * Needs the .NET SDK and zip, and a finished `npm run build:production`.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'plugin/dist');
const [ version = '0.0.1', address = '' ] = process.argv.slice(2);
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Not a version: ${version}`);
if (!existsSync(join(root, 'dist/index.html'))) throw new Error('Build the web pages first: npm run build:production');

const fullVersion = `${version}.0`;
const TARGET_ABI = '12.0.0.0';
const about = {
    guid: '6f0b7f52-54d1-4c0e-9d3a-3a5d1c7e8b21',
    name: 'Lantern',
    overview: 'A modern interface for your server',
    description: 'Gives everyone Lantern in place of the usual web pages, without changing the server\'s files. Adds profiles for a household, and, if you set them up: requests through Seerr, search by description, recaps and missing subtitles from your own AI server.',
    owner: 'josh-Bernstein57',
    category: 'General'
};
const timestamp = new Date().toISOString();
const changelog = `Lantern ${version}`;

rmSync(out, { recursive: true, force: true });
const folder = join(out, 'Lantern');
mkdirSync(folder, { recursive: true });
execFileSync('dotnet', [ 'build', join(root, 'plugin/Lantern'), '-c', 'Release', '-nodeReuse:false', '-v', 'quiet', `-p:Version=${version}` ], { stdio: 'inherit' });
cpSync(join(root, 'plugin/Lantern/bin/Release/net10.0/Jellyfin.Plugin.Lantern.dll'), join(folder, 'Jellyfin.Plugin.Lantern.dll'));
cpSync(join(root, 'dist'), join(folder, 'web'), { recursive: true });
writeFileSync(join(folder, 'meta.json'), JSON.stringify({
    ...about, version: fullVersion, targetAbi: TARGET_ABI, timestamp, changelog, status: 'Active', autoUpdate: true,
    // Only the plugin itself is code to load
    assemblies: [ 'Jellyfin.Plugin.Lantern.dll' ]
}, null, 2));

const zip = join(out, 'lantern-plugin.zip');
execFileSync('zip', [ '-qr', zip, '.' ], { cwd: folder });
// The server checks downloads against an MD5 sum; that's its format, not our choice
const checksum = createHash('md5').update(readFileSync(zip)).digest('hex');
writeFileSync(join(out, 'manifest.json'), JSON.stringify([ {
    ...about,
    versions: [ { version: fullVersion, changelog, targetAbi: TARGET_ABI, sourceUrl: `${address}/lantern-plugin.zip`, checksum, timestamp } ]
} ], null, 2));
console.log(`Plugin ${fullVersion}: ${zip}`);
/* eslint-enable sonarjs/no-hardcoded-ip, sonarjs/no-os-command-from-path, sonarjs/hashing */
