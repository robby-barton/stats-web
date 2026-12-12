import styles from '@components/selector.module.css';
import { SPORTS } from '@lib/constants';
import { AvailRanks } from '@lib/types';

type SelectorProps = {
	availRanks: AvailRanks;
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

/** Target URL when the division dropdown changes. */
export function divisionTargetUrl(initials: SelectorInitials, newDivision: string): string {
	return `/${initials.sport}/ranking/${newDivision}/${initials.year}/${initials.week}`;
}

/** Target URL when the year dropdown changes. */
export function yearTargetUrl(availRanks: AvailRanks, initials: SelectorInitials, newYear: string): string {
	const destination = availRanks[newYear];
	if (destination.regularWeeks) {
		// Women's snapshots need not be contiguous. Keep the selected week only
		// if the destination has it, otherwise use that season's latest snapshot.
		const hasWeek =
			initials.week === 'final'
				? destination.postseason
				: destination.regularWeeks.includes(Number(initials.week));
		const week = hasWeek ? initials.week : destination.postseason ? 'final' : destination.weeks.toString();
		return `/${initials.sport}/ranking/${initials.division}/${newYear}/${week}`;
	}
	if (!availRanks[initials.year].postseason && initials.week == availRanks[initials.year].weeks.toString()) {
		return `/${initials.sport}/ranking/${initials.division}/${newYear}/final`;
	}
	return `/${initials.sport}/ranking/${initials.division}/${newYear}/${initials.week}`;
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

	const wrapper = document.createElement('div');
	wrapper.className = styles.selectorStyling;

	const divisions = SPORTS[sport].divisions;
	if (divisions.length > 1) {
		const divSelect = document.createElement('select');
		divSelect.title = 'division';
		divSelect.className = styles.divisionDropdown;
		divSelect.value = initials.division;
		for (const opt of divisions) {
			const o = document.createElement('option');
			o.value = opt.toLowerCase();
			o.textContent = opt.toUpperCase();
			divSelect.appendChild(o);
		}
		divSelect.value = initials.division;
		divSelect.addEventListener('change', () => {
			window.location.href = divisionTargetUrl(initials, divSelect.value);
		});
		wrapper.appendChild(divSelect);
	}

	// Year dropdown
	const years = Object.keys(availRanks).sort().reverse();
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
		window.location.href = yearTargetUrl(availRanks, initials, yearSelect.value);
	});
	wrapper.appendChild(yearSelect);

	// Week dropdown
	const yearRanks = availRanks[year];
	const weekSelect = document.createElement('select');
	weekSelect.title = 'week';
	weekSelect.className = styles.weekDropdown;
	const publishedWeeks = yearRanks.regularWeeks ?? Array.from({ length: yearRanks.weeks }, (_, i) => i + 1);
	for (const publishedWeek of publishedWeeks) {
		const o = document.createElement('option');
		o.value = publishedWeek.toString();
		o.textContent = 'Week ' + publishedWeek;
		weekSelect.appendChild(o);
	}
	if (yearRanks.postseason) {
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
