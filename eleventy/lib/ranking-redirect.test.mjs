import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const script = readFileSync(new URL('../../public/js/404.js', import.meta.url), 'utf8');
const available = {
	ncaaf: { 2027: { weeks: 15, postseason: false } },
	ncaaw: {
		2026: { weeks: 0, regularWeeks: [], postseason: true },
		2027: { weeks: 3, regularWeeks: [1, 3], postseason: false },
	},
};

function redirects(pathname, rankings = available) {
	const replace = vi.fn();
	runInNewContext(script, {
		window: { location: { pathname, replace } },
		document: { getElementById: () => ({ textContent: JSON.stringify(rankings) }) },
	});
	return replace;
}

describe('smart ranking redirects', () => {
	it('redirects a missing ncaaw week or Final to the latest published week', () => {
		for (const week of ['2', 'final']) {
			expect(redirects(`/ncaaw/ranking/d1/2027/${week}/`)).toHaveBeenCalledExactlyOnceWith(
				'/ncaaw/ranking/d1/2027/3/',
			);
		}
	});

	it('redirects to Final for a season with no regular snapshots', () => {
		expect(redirects('/ncaaw/ranking/d1/2026/1/')).toHaveBeenCalledExactlyOnceWith('/ncaaw/ranking/d1/2026/final/');
	});

	it('does not redirect to unpublished ncaaw pages or loop on a published URL', () => {
		expect(redirects('/ncaaw/ranking/d1/2027/3/', { ncaaf: available.ncaaf })).not.toHaveBeenCalled();
		expect(redirects('/ncaaw/ranking/d1/2027/3/')).not.toHaveBeenCalled();
	});

	it('keeps legacy football redirects', () => {
		expect(redirects('/ranking/fbs/2027/final/')).toHaveBeenCalledExactlyOnceWith('/ncaaf/ranking/fbs/2027/15');
	});
});
