import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { after, before, test } from 'node:test';
import { Eleventy } from '@11ty/eleventy';
import { DomUtils, parseDocument } from 'htmlparser2';

const require = createRequire(import.meta.url);
const { setDb } = require('../lib/utils');
const { getManifest } = require('../lib/manifest');
const fixtureDb = require('./fixture-db.cjs');

const publishedRankings = [
	'/ncaaf/ranking/fbs/2026/1/',
	'/ncaaf/ranking/fbs/2026/3/',
	'/ncaaf/ranking/fbs/2026/final/',
	'/ncaam/ranking/d1/2026/2/',
];
const assetPrefix = '/assets/build/';
let output;
const pages = new Map();

before(async () => {
	output = await mkdtemp(join(tmpdir(), 'stats-web-artifacts-'));
	setDb(fixtureDb);
	// Use CLI directory precedence so eleventy.config.cjs cannot override the temp dir.
	await new Eleventy(undefined, output, { source: 'cli', quietMode: true }).write();

	for (const file of await readdir(output, { recursive: true })) {
		if (!file.endsWith('.html')) continue;
		const path = file.split(sep).join('/');
		const route = `/${path.replace(/(^|\/)index\.html$/, '$1')}`;
		const html = await readFile(join(output, file), 'utf8');
		const elements = DomUtils.findAll(() => true, parseDocument(html).children);
		pages.set(route, elements);
	}
});

after(async () => {
	if (output) await rm(output, { recursive: true, force: true });
});

function readProps(route, elements, island) {
	const name = island.attribs['data-island'];
	const propsId = island.attribs['data-props-id'];
	assert.ok(propsId, `${route}: ${name} island has no data-props-id`);
	const [script, duplicate] = elements.filter(({ attribs }) => attribs.id === propsId);
	assert.ok(
		script?.name === 'script' && script.attribs.type === 'application/json',
		`${route}: missing JSON #${propsId}`,
	);
	assert.ok(!duplicate, `${route}: duplicate ID #${propsId}`);
	let props;
	assert.doesNotThrow(() => (props = JSON.parse(DomUtils.textContent(script))), `${route}: invalid JSON #${propsId}`);
	assert.ok(
		props && typeof props === 'object' && !Array.isArray(props),
		`${route}: #${propsId} is not a props object`,
	);
	return props;
}

function propsFor(route, name) {
	const elements = pages.get(route);
	assert.ok(elements, `${route}: page was not built`);
	const island = elements.find(({ attribs }) => attribs['data-island'] === name);
	assert.ok(island, `${route}: missing ${name} island`);
	return readProps(route, elements, island);
}

function rankingTeams(route) {
	const { ranking } = propsFor(route, 'ranking');
	assert.ok(Array.isArray(ranking), `${route}: missing ranking rows`);
	return ranking.map(({ team }) => team.name);
}

test('published ranking routes render, including Final, without inventing missing weeks', () => {
	assert.deepEqual([...pages.keys()].filter((route) => route.includes('/ranking/')).sort(), publishedRankings);
	assert.deepEqual(rankingTeams(publishedRankings[0]), ['Example State', 'Test Tech']);
	assert.deepEqual(rankingTeams(publishedRankings[1]), ['Test Tech', 'Example State']);
	assert.deepEqual(rankingTeams(publishedRankings[2]), ['Test Tech', 'Example State']);
	assert.deepEqual(rankingTeams(publishedRankings[3]), ['Example State']);
	assert.equal(propsFor('/', 'ranking').week, 'final');
	assert.deepEqual(rankingTeams('/'), rankingTeams(publishedRankings[2]));
	assert.ok(!pages.has('/ncaaw/'), 'NCAAW should not have a landing page without published rankings');
});

test('the team, teams, and game-count islands render', () => {
	const team = propsFor('/team/101/', 'team');
	assert.equal(team.team.name, 'Example State');
	assert.deepEqual(Object.keys(team.sports).sort(), ['ncaaf', 'ncaam']);
	propsFor('/teams/', 'teams');
	propsFor('/game-count/', 'game-count');
});

test('sitemap entries resolve and include exactly the published ranking routes', async () => {
	const xml = parseDocument(await readFile(join(output, 'sitemap.xml'), 'utf8'), { xmlMode: true });
	const paths = DomUtils.getElementsByTagName('loc', xml.children).map((loc) => {
		const path = new URL(DomUtils.textContent(loc).trim()).pathname;
		return path.endsWith('/') ? path : `${path}/`;
	});
	assert.deepEqual(paths.filter((route) => route.includes('/ranking/')).sort(), publishedRankings);
	assert.ok(paths.includes('/team/101/'), 'sitemap is missing a published team');
	for (const route of paths) assert.ok(pages.has(route), `sitemap links to an unbuilt page: ${route}`);
});

test('island props and Vite asset references work in the rendered output', async () => {
	const manifest = getManifest();
	const assetUrls = new Set();
	const stylesheet = `${assetPrefix}${manifest['style.css'].file}`;
	for (const [route, elements] of pages) {
		const modules = new Set();
		const stylesheets = new Set();
		for (const { name, attribs } of elements) {
			for (const url of [attribs.href, attribs.src]) {
				if (url?.startsWith(assetPrefix)) assetUrls.add(url);
			}
			if (name === 'script' && attribs.type === 'module') modules.add(attribs.src);
			if (name === 'link' && attribs.rel === 'stylesheet') stylesheets.add(attribs.href);
		}
		for (const island of elements.filter(({ attribs }) => 'data-island' in attribs)) {
			readProps(route, elements, island);
			const entry = `src/client/${island.attribs['data-island']}.ts`;
			assert.ok(manifest[entry], `${route}: no Vite entry for ${entry}`);
			const moduleUrl = `${assetPrefix}${manifest[entry].file}`;
			assert.ok(modules.has(moduleUrl), `${route}: missing module script ${moduleUrl}`);
			assert.ok(stylesheets.has(stylesheet), `${route}: missing stylesheet ${stylesheet}`);
		}
	}
	// Check indirect assets from the manifest too, such as shared chunks and fonts.
	for (const { file, css = [], assets = [] } of Object.values(manifest)) {
		for (const asset of [file, ...css, ...assets]) assetUrls.add(`${assetPrefix}${asset}`);
	}
	for (const url of assetUrls) {
		const { pathname } = new URL(url, 'https://example.test');
		const file = await stat(join(output, pathname)).catch((error) => {
			throw new Error(`Vite asset was not copied into the Eleventy output: ${url}`, { cause: error });
		});
		assert.ok(file.isFile(), `not a file: ${url}`);
	}
});
