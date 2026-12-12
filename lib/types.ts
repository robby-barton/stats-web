/* istanbul ignore file */

export type YearRanks = {
	postseason: boolean;
	regularWeeks: number[];
};

export type AvailRanks = {
	[index: string]: YearRanks;
};

/** Availability for every published division of one sport. */
export type SportAvail = {
	[division: string]: AvailRanks;
};

export type Team = {
	team_id: number;
	name: string;
	logo: string;
	logo_dark: string;
};

export type AvailTeams = {
	[index: string]: Team;
};

export type Rank = {
	team: Team;
	conf: string;
	record: string;
	srs_rank: number;
	sos_rank: number;
	final_raw: number;
	final_rank: number;
};

export type TeamRank = {
	team: Team;
	final_rank: number;
	year: number;
	week: string;
	postseason: number;
};

export type TeamGames = {
	team: Team;
	sun: number;
	mon: number;
	tue: number;
	wed: number;
	thu: number;
	fri: number;
	sat: number;
	total: number;
};

export type RankingPath = {
	sport: string;
	division: string;
	year: string;
	week: string;
};

export type RankingPathParams = {
	params: RankingPath;
};

export type TeamPath = {
	team: string;
};

export type TeamPathParams = {
	params: TeamPath;
};

export type ChartPoint = {
	week: string;
	rank: number;
	fillLevel: number;
};

export type SportTeamData = {
	rankList: ChartPoint[];
	years: number[];
	chartMaxY: number;
};
