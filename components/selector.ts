import styles from '@components/selector.module.css';
import { SPORTS } from '@lib/constants';
import { AvailRanks, SportAvail, YearRanks } from '@lib/types';

type SelectorProps = {
	availRanks: SportAvail;
	division: string;
	year: number;
	week: string;
	sport: string;
};

export type SelectorInitials = {
	sport: string;
	division: string;
	year: string;
	week: string;
};

function matchWeek({ postseason, regularWeeks }: YearRanks, week: string): string {
	const weeks = regularWeeks.map(String);
	if (postseason) weeks.push('final');
	return weeks.includes(week) ? week : weeks[weeks.length - 1];
}

/** Target URL when the year dropdown changes (within the current division). */
export function yearTargetUrl(availRanks: AvailRanks, initials: SelectorInitials, newYear: string): string {
	const destination = availRanks[newYear];
	if (!destination) return weekTargetUrl(initials, initials.week);
	const week = matchWeek(destination, initials.week);
	return `/${initials.sport}/ranking/${initials.division}/${newYear}/${week}`;
}

/** Target URL when the division dropdown changes. Retains the year when the
 *  destination division published it, otherwise its latest year, and keeps the
 *  selected week only when that division/year published it. */
export function divisionTargetUrl(availRanks: SportAvail, initials: SelectorInitials, newDivision: string): string {
	const destination = availRanks[newDivision];
	const years = Object.keys(destination ?? {})
		.sort()
		.reverse();
	if (!years.length) return weekTargetUrl(initials, initials.week);
	const year = destination[initials.year] ? initials.year : years[0];
	const week = matchWeek(destination[year], initials.week);
	return `/${initials.sport}/ranking/${newDivision}/${year}/${week}`;
}

/** Target URL when the week dropdown changes. */
export function weekTargetUrl(initials: SelectorInitials, newWeek: string): string {
	return `/${initials.sport}/ranking/${initials.division}/${initials.year}/${newWeek}`;
}

export function renderSelector({ availRanks, division, year, week, sport }: SelectorProps): HTMLElement {
	const initials: SelectorInitials = {
		sport,
		division: division.toLowerCase(),
		year: year.toString(),
		week: week.toLowerCase(),
	};

	// Availability for the division currently being viewed.
	const divisionAvail = availRanks[initials.division] ?? {};

	const wrapper = document.createElement('div');
	wrapper.className = styles.selectorStyling;

	// Only offer divisions that actually have published snapshots.
	const publishedDivisions = SPORTS[sport].divisions.filter(
		(opt) => availRanks[opt] && Object.keys(availRanks[opt]).length > 0,
	);
	if (publishedDivisions.length > 1) {
		const divSelect = document.createElement('select');
		divSelect.title = 'division';
		divSelect.className = styles.divisionDropdown;
		divSelect.value = initials.division;
		for (const opt of publishedDivisions) {
			const o = document.createElement('option');
			o.value = opt.toLowerCase();
			o.textContent = opt.toUpperCase();
			divSelect.appendChild(o);
		}
		divSelect.value = initials.division;
		divSelect.addEventListener('change', () => {
			window.location.href = divisionTargetUrl(availRanks, initials, divSelect.value);
		});
		wrapper.appendChild(divSelect);
	}

	// Year dropdown
	const years = Object.keys(divisionAvail).sort().reverse();
	const yearSelect = document.createElement('select');
	yearSelect.title = 'year';
	yearSelect.className = styles.yearDropdown;
	for (const y of years) {
		const o = document.createElement('option');
		o.value = y;
		o.textContent = y;
		yearSelect.appendChild(o);
	}
	yearSelect.value = initials.year;
	yearSelect.addEventListener('change', () => {
		window.location.href = yearTargetUrl(divisionAvail, initials, yearSelect.value);
	});
	wrapper.appendChild(yearSelect);

	// Week dropdown
	const yearRanks = divisionAvail[initials.year];
	const weekSelect = document.createElement('select');
	weekSelect.title = 'week';
	weekSelect.className = styles.weekDropdown;
	for (const publishedWeek of yearRanks?.regularWeeks ?? []) {
		const o = document.createElement('option');
		o.value = publishedWeek.toString();
		o.textContent = 'Week ' + publishedWeek;
		weekSelect.appendChild(o);
	}
	if (yearRanks?.postseason) {
		const o = document.createElement('option');
		o.value = 'final';
		o.textContent = 'Final';
		weekSelect.appendChild(o);
	}
	weekSelect.value = initials.week;
	weekSelect.addEventListener('change', () => {
		window.location.href = weekTargetUrl(initials, weekSelect.value);
	});
	wrapper.appendChild(weekSelect);

	return wrapper;
}
