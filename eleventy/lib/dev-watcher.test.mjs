import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, vi } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const entry = 'src/client/ranking.ts';
const waitOptions = { timeout: 8000, interval: 50 };

test('Eleventy serves the new Vite bundle after a client-only edit', async () => {
	const cwd = await mkdtemp(join(tmpdir(), 'stats-web-watch-'));
	const children = [];

	function start(bin, ...args) {
		const child = spawn(process.execPath, [join(root, 'node_modules', bin), ...args], { cwd });
		const watcher = { child, closed: once(child, 'close'), output: '' };
		for (const stream of [child.stdout, child.stderr]) {
			stream.setEncoding('utf8');
			stream.on('data', (chunk) => (watcher.output += chunk));
		}
		children.push(watcher);
		return watcher;
	}

	async function readUrl(url) {
		const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
		expect(response.status).toBe(200);
		return response.text();
	}

	async function bundleUrl() {
		const manifest = JSON.parse(await readFile(join(cwd, 'src/assets/build/.vite/manifest.json'), 'utf8'));
		return `/assets/build/${manifest[entry].file}`;
	}

	try {
		for (const dir of ['eleventy/lib', 'src/client', 'src/_data', 'public']) {
			await mkdir(join(cwd, dir), { recursive: true });
		}
		await symlink(join(root, 'node_modules'), join(cwd, 'node_modules'), 'junction');
		for (const file of [
			'.gitignore',
			'vite.config.mts',
			'eleventy.config.cjs',
			'eleventy/lib/manifest.js',
			'eleventy/lib/serialize.js',
			'src/_data/viteManifest.js',
		]) {
			await copyFile(join(root, file), join(cwd, file));
		}
		await writeFile(join(cwd, 'eleventy/lib/utils.js'), 'exports.clearCaches = () => {};\n');
		for (const name of ['ranking', 'team', 'teams', 'game-count']) {
			await writeFile(join(cwd, `src/client/${name}.ts`), `console.log('${name}-initial');\n`);
		}
		// Exercise both manifest access paths: the global data and the homepage's helper.
		await writeFile(
			join(cwd, 'src/index.11tydata.js'),
			`const { assetPath } = require('../eleventy/lib/manifest');
module.exports = () => ({ homeAsset: assetPath('${entry}') });\n`,
		);
		await writeFile(
			join(cwd, 'src/index.njk'),
			`<script src="/assets/build/{{ viteManifest['${entry}'].file }}"></script>
<a href="{{ homeAsset }}">Bundle</a>\n`,
		);

		start('vite/bin/vite.js', 'build', '--watch');
		const initial = await vi.waitFor(async () => {
			await readFile(join(cwd, '.vite-assets-stamp'));
			return bundleUrl();
		}, waitOptions);
		const eleventy = start('@11ty/eleventy/cmd.cjs', '--serve', '--port=0');
		const server = await vi.waitFor(() => {
			const port = eleventy.output.match(/http:\/\/localhost:(\d+)/)?.[1];
			expect(port).toBeDefined();
			return `http://localhost:${port}`;
		}, waitOptions);
		const html = await readUrl(server);
		expect(html).toContain(`src="${initial}"`);
		expect(html).toContain(`href="${initial}"`);

		await writeFile(join(cwd, entry), "console.log('ranking-rebuilt');\n");
		await vi.waitFor(async () => {
			const current = await bundleUrl();
			expect(current).not.toBe(initial);
			const html = await readUrl(server);
			expect(html).toContain(`src="${current}"`);
			expect(html).toContain(`href="${current}"`);
			// Eleventy can write the HTML before its passthrough copy finishes.
			expect(await readUrl(`${server}${current}`)).toContain('ranking-rebuilt');
		}, waitOptions);
	} catch (error) {
		throw new Error(`Watcher output:\n${children.map(({ output }) => output).join('\n')}`, { cause: error });
	} finally {
		await Promise.all(
			children.map(({ child, closed }) => {
				child.kill();
				return closed;
			}),
		);
		await rm(cwd, { recursive: true, force: true });
	}
}, 30000);
