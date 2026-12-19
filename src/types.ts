export type Team = { id: string; name: string; players: [string,string]; seed?: number; isHost?: boolean };
// El componente original de sorteo usa zone como identificador visual de destino.
export type ZoneAssignment = { teamId: string; zone: number };
export type Competition = 'principal' | 'segunda';
export type Hand = { a: number; b: number };
export type Match = { id: string; competition: Competition; stage: number; table: number; teamAId: string; teamBId: string; hands: Hand[]; finalScore?: Hand };
export type TournamentPhase = 'setup' | 'draw1' | 'playoffs' | 'podium';

