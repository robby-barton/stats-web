const postgres = require('postgres');

require('dotenv').config();

function getDatabaseUrl() {
	const url = process.env.DATABASE_URL || process.env.DEV_DATABASE_URL;
	if (!url) {
		throw new Error(
			'Missing database URL: set DATABASE_URL (or DEV_DATABASE_URL for local development) in the environment or .env',
		);
	}
	return url;
}

// Lazily created on first query so importing this module (e.g. from tests that
// use setDb) does not require a database URL.
let sql;
function getSql() {
	if (!sql) {
		sql = postgres(getDatabaseUrl(), {
			idle_timeout: 20,
			max_lifetime: 60 * 30,
			prepare: false,
		});
	}
	return sql;
}

// The women's D1 publication contract reserves week 0 for the Final.
function publishedRankingsFilter(sport) {
	const sql = getSql();
	return sport === 'ncaaw'
		? sql`and fbs and ((postseason = 0 and week > 0) or (postseason = 1 and week = 0))`
		: sql``;
}

// Availability is queried per division so a season's published weeks, Final
// flag, and week numbers are exactly what the ranking page queries for that
// sport/division will return — never a cross-division maximum.
async function availableRankingsDB(sport, fbs) {
	const rankingObjects = await getSql()`
		select
			year,
			max(postseason) as postseason,
			array_agg(distinct week order by week) filter (where postseason = 0) as regular_weeks
		from team_week_results
		where
			sport = ${sport} and
			fbs = ${fbs} and
			(postseason = 1 or (postseason = 0 and week > 0)) ${publishedRankingsFilter(sport)}
		group by
			year
		order by
			year desc
	`;

	return rankingObjects;
}

async function availableTeamsDB(sport) {
	const results = await getSql()`
		select
			team_id,
			name,
			logo,
			logo_dark
		from team_names
		where
			sport = ${sport}
		order by
			name
	`;

	return results;
}

async function getRankingDB(sport, fbs, year, week) {
	const isFinal = week.toLowerCase() === 'final';
	const results = await getSql()`
		select
			team_id,
			conf,
			final_rank,
			final_raw,
			wins,
			losses,
			ties,
			sos_rank,
			srs_rank
		from team_week_results
		where
			sport = ${sport} and
			fbs = ${fbs} and
			year = ${year} and
			${isFinal ? sql`postseason = 1` : sql`week = ${week} and postseason = 0`}
		order by
			final_rank
	`;

	return results;
}

async function getRankingsForYearDB(sport, fbs, year) {
	const results = await getSql()`
		select
			team_id,
			conf,
			final_rank,
			final_raw,
			wins,
			losses,
			ties,
			sos_rank,
			srs_rank,
			week,
			postseason
		from team_week_results
		where
			sport = ${sport} and
			fbs = ${fbs} and
			year = ${year} ${publishedRankingsFilter(sport)}
		order by
			postseason,
			week,
			final_rank
	`;

	return results;
}

async function getRankingsForDivisionDB(sport, fbs) {
	const results = await getSql()`
		select
			team_id,
			conf,
			final_rank,
			final_raw,
			wins,
			losses,
			ties,
			sos_rank,
			srs_rank,
			week,
			postseason,
			year
		from team_week_results
		where
			sport = ${sport} and
			fbs = ${fbs} ${publishedRankingsFilter(sport)}
		order by
			year,
			postseason,
			week,
			final_rank
	`;

	return results;
}

async function getTeamRankingsDB(sport, team) {
	const results = await getSql()`
		select
			team_id,
			final_rank,
			year,
			week,
			postseason
		from team_week_results
		where
			sport = ${sport} and
			team_id = ${team}
		order by
			year,
			postseason,
			week
	`;

	return results;
}

async function getAllTeamRankingsDB(sport) {
	const results = await getSql()`
		select
			team_id,
			final_rank,
			year,
			week,
			postseason
		from team_week_results
		where
			sport = ${sport} ${publishedRankingsFilter(sport)}
		order by
			team_id,
			year,
			postseason,
			week
	`;

	return results;
}

async function getRankedTeamsDB(sport) {
	const results = await getSql()`
		select
			distinct team_id
		from team_week_results
		where
			sport = ${sport}
	`;

	return results;
}

async function allGamesDB(sport) {
	const results = await getSql()`
		with gamesList as (
			(
				select
					home_id as team_id,
					extract(dow from start_time) as dow,
					game_id
				from games
				where
					sport = ${sport}
			) union all (
				select
					away_id as team_id,
					extract(dow from start_time) as dow,
					game_id
				from games
				where
					sport = ${sport}
			)
		)
		select
			team_id,
			sum(case when dow = 0 then 1 else 0 end) as sun,
			sum(case when dow = 1 then 1 else 0 end) as mon,
			sum(case when dow = 2 then 1 else 0 end) as tue,
			sum(case when dow = 3 then 1 else 0 end) as wed,
			sum(case when dow = 4 then 1 else 0 end) as thu,
			sum(case when dow = 5 then 1 else 0 end) as fri,
			sum(case when dow = 6 then 1 else 0 end) as sat,
			count(1) as total
		from gamesList
		group by
			team_id
		order by
			total desc
	`;

	return results;
}

module.exports = {
	availableRankingsDB,
	availableTeamsDB,
	getRankingDB,
	getRankingsForYearDB,
	getRankingsForDivisionDB,
	getTeamRankingsDB,
	getAllTeamRankingsDB,
	getRankedTeamsDB,
	allGamesDB,
};
