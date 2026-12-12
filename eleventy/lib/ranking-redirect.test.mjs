import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const script = readFileSync(new URL('../../public/js/404.js', import.meta.url), 'utf8');
// Shape produced by src/_data/availableRankings.js: sport -> division -> year.
const available = {
	ncaaf: {
		fbs: { 2027: { postseason: false, regularWeeks: [1, 2] } },
		fcs: { 2026: { postseason: true, regularWeeks: [1, 5, 15] } },
	},
	ncaaw: {
		d1: {
			2026: { regularWeeks: [], postseason: true },
			2027: { regularWeeks: [1, 3], postseason: false },
		},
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

	it('falls back to the division latest year and keeps a published week', () => {
		expect(redirects('/ncaaw/ranking/d1/2025/1/')).toHaveBeenCalledExactlyOnceWith('/ncaaw/ranking/d1/2027/1/');
	});

	it('falls back to the FBS default when the requested division has no published snapshots', () => {
		const fbsOnly = { ncaaf: { fbs: available.ncaaf.fbs } };
		expect(redirects('/ranking/fcs/2027/1/', fbsOnly)).toHaveBeenCalledExactlyOnceWith(
			'/ncaaf/ranking/fbs/2027/1/',
		);
	});

	it('never targets an FBS week the division has not published', () => {
		// FBS 2027 only has weeks 1-2; a stale week-10 URL lands on week 2.
		expect(redirects('/ncaaf/ranking/fbs/2027/10/')).toHaveBeenCalledExactlyOnceWith('/ncaaf/ranking/fbs/2027/2/');
		expect(redirects('/ncaaf/ranking/fbs/2027/final/')).toHaveBeenCalledExactlyOnceWith(
			'/ncaaf/ranking/fbs/2027/2/',
		);
	});

	it('keeps legacy football redirects without a sport prefix', () => {
		expect(redirects('/ranking/fcs/2026/5/')).toHaveBeenCalledExactlyOnceWith('/ncaaf/ranking/fcs/2026/5/');
	});

	it('normalizes historical week spellings to a generated path', () => {
		expect(redirects('/ncaaf/ranking/fcs/2026/05/')).toHaveBeenCalledExactlyOnceWith('/ncaaf/ranking/fcs/2026/5/');
		expect(redirects('/ncaaf/ranking/fcs/2026/FINAL/')).toHaveBeenCalledExactlyOnceWith(
			'/ncaaf/ranking/fcs/2026/final/',
		);
	});

	it('redirects legacy Final URLs to the latest published snapshot', () => {
		expect(redirects('/ranking/fbs/2027/final/')).toHaveBeenCalledExactlyOnceWith('/ncaaf/ranking/fbs/2027/2/');
	});

	it('ignores ranking URLs for sports with no published data and sends sportless ones home', () => {
		expect(redirects('/ncaaw/ranking/d1/2027/3/', { ncaaf: available.ncaaf })).not.toHaveBeenCalled();
		expect(redirects('/ncaam/ranking/d1/2027/3/', { ncaaf: available.ncaaf })).not.toHaveBeenCalled();
		expect(redirects('/ranking/fbs/2027/3/', { ncaaw: available.ncaaw })).toHaveBeenCalledExactlyOnceWith('/');
	});
});
