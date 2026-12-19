import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Clock3, Download, FileSpreadsheet, Maximize2, Medal, Minimize2, Play, RefreshCcw, Shuffle, Sparkles, Trophy, Users, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import TVView from './components/TVView';
import BallMachine3D from './components/BallMachine3D';
import { roundResults, liveStandings, startTournament, recordFinal, reviseFinal, openingGroups, totals, outcome, stageName, validSize, podium, integerDraft, parseInteger, isDecisiveScore } from './tournament';
import type { Match, Team, TournamentPhase, ZoneAssignment, Competition } from './types';
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const phaseLabels: Record<TournamentPhase, string> = { setup: 'Inscripción', draw1: 'Sorteo', playoffs: 'Competición', podium: 'Premiación' };

function normalizeHeader(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function readCell(row: Record<string, unknown>, aliases: string[]) {
  const normalized = new Map(Object.entries(row).map(([key, value]) => [normalizeHeader(key), value]));
  for (const alias of aliases) {
    const value = normalized.get(normalizeHeader(alias));
    if (value !== undefined && String(value).trim()) return String(value).trim();
  }
  return '';
}

function zoneName(zone: number) {
  return `Mesa ${String(zone).padStart(2, '0')}`;
}

function useTournamentSound() {
  const [enabled, setEnabled] = useState(true);
  const contextRef = useRef<AudioContext | null>(null);

  const unlock = useCallback(async () => {
    if (!contextRef.current) {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) contextRef.current = new AudioContextClass();
    }
    if (contextRef.current?.state === 'suspended') await contextRef.current.resume();
  }, []);

  const play = useCallback((kind: 'spin' | 'reveal' | 'complete' | 'winner') => {
    if (!enabled || !contextRef.current || contextRef.current.state !== 'running') return;

    const patterns = {
      spin: [[210, .08], [270, .08]] as const,
      reveal: [[440, .10], [660, .14], [880, .18]] as const,
      complete: [[523, .12], [659, .14], [784, .22]] as const,
      winner: [[392, .14], [523, .16], [659, .18], [1047, .42]] as const,
    };

    const ctx = contextRef.current;
    const now = ctx.currentTime;
    patterns[kind].forEach(([frequency, duration], index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = frequency;
      osc.type = index % 2 ? 'triangle' : 'sine';
      gain.gain.setValueAtTime(.0001, now + index * .09);
      gain.gain.exponentialRampToValueAtTime(.055, now + index * .09 + .02);
      gain.gain.exponentialRampToValueAtTime(.0001, now + index * .09 + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now + index * .09);
      osc.stop(now + index * .09 + duration + .03);
    });
  }, [enabled]);

  return { enabled, setEnabled, unlock, play };
}


function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  useEffect(() => {
    const update = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen?.();
      } else {
        await document.documentElement.requestFullscreen?.();
      }
    } catch {
      // El navegador puede bloquear Fullscreen API en algunos contextos.
    }
  }, []);

  return { isFullscreen, toggle };
}

function Timer({ minutes }: { minutes: number }) {
  const [seconds, setSeconds] = useState(minutes * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => setSeconds(minutes * 60), [minutes]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds(current => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  return (
    <div className={`timer ${seconds === 0 ? 'expired' : ''}`}>
      <Clock3 size={18} />
      <strong>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</strong>
      <button onClick={() => setRunning(value => !value)}>{running ? 'Pausar' : 'Iniciar'}</button>
      <button onClick={() => { setRunning(false); setSeconds(minutes * 60); }}>Reiniciar</button>
    </div>
  );
}

function DrawScreen({
  title,
  subtitle,
  assignments,
  teams,
  previousAssignments,
  onComplete,
  playSound,
}: {
  title: string;
  subtitle: string;
  assignments: ZoneAssignment[];
  teams: Team[];
  previousAssignments?: ZoneAssignment[];
  onComplete: () => void;
  playSound: (kind: 'spin' | 'reveal' | 'complete' | 'winner') => void;
}) {
  const reduced = useReducedMotion();
  const teamMap = useMemo(() => new Map(teams.map(team => [team.id, team])), [teams]);
  const sequence = useMemo(
    () => assignments.map(assignment => ({ assignment, team: teamMap.get(assignment.teamId)! })).filter(item => item.team),
    [assignments, teamMap],
  );
  const [cursor, setCursor] = useState(-1);
  const [spinning, setSpinning] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setCursor(-1);
      for (let index = 0; index < sequence.length; index++) {
        if (cancelled) return;
        setSpinning(true);
        playSound('spin');
        await wait(reduced ? 250 : 850);
        if (cancelled) return;

        setCursor(index);
        setSpinning(false);
        playSound('reveal');
        await wait(reduced ? 400 : 1100);
      }

      if (cancelled) return;
      playSound('complete');
      await wait(reduced ? 250 : 700);
      if (!cancelled) onComplete();
    })();

    return () => { cancelled = true; };
  }, [sequence, onComplete, playSound, reduced]);

  const current = cursor >= 0 ? sequence[cursor] : undefined;
  const revealed = sequence.slice(0, cursor + 1);
  const previousZone = current && previousAssignments
    ? previousAssignments.find(item => item.teamId === current.team.id)?.zone
    : undefined;

  return (
    <section className="screen draw-screen">
      <div className="section-heading">
        <div><div className="eyebrow">BOLILLERO DIGITAL · ASIGNACIÓN AUTOMÁTICA</div><h2>{title}</h2><p>{subtitle}</p></div>
        <div className="live-pill"><span /> EN VIVO</div>
      </div>

      <div className="draw-world">
        <div className="machine-stage">
          <BallMachine3D active={spinning} />
          <AnimatePresence mode="wait">
            <motion.div
              key={current?.team.id ?? 'preparing'}
              className="reveal-card"
              initial={{ opacity: 0, y: 18, scale: .96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12 }}
            >
              <small>{spinning ? 'BOLILLERO EN MOVIMIENTO' : 'PAREJA CONFIRMADA'}</small>
              <h3>{current?.team.name ?? 'Preparando sorteo…'}{current?.team.isHost ? <span className="host-badge">ANFITRIONA</span> : null}</h3>
              <p>{current?.team.players.join(' · ') ?? 'Las asignaciones se mostrarán automáticamente.'}</p>
              {current && (
                <div className="assignment-change">
                  {previousZone ? <span>{zoneName(previousZone)} →</span> : null}
                  <strong>{zoneName(current.assignment.zone)}</strong>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="zones-grid">
          {Array.from({ length: Math.max(...assignments.map(a => a.zone), 0) }, (_, index) => index + 1).map(zone => (
            <article className="zone-card" key={zone}>
              <header>{zoneName(zone)}</header>
              {revealed.filter(item => item.assignment.zone === zone).map(item => (
                <motion.div className={`team-pill ${item.team.isHost ? 'host-team-pill' : ''}`} key={item.team.id} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }}>
                  <b>{item.team.name}{item.team.isHost ? ' · ANFITRIONA' : ''}</b>
                  <span>{item.team.players.join(' · ')}</span>
                </motion.div>
              ))}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function PodiumCard({ place, title, team, delay, primary = false }: {
  place: string; title: string; team?: Team; delay: number; primary?: boolean;
}) {
  return (
    <motion.article
      className={`podium-card ${primary ? 'primary-podium' : ''}`}
      initial={{ opacity: 0, y: 100, scale: .75 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, type: 'spring', stiffness: 120, damping: 13 }}
    >
      <span className="place">{place}</span>
      <Trophy size={primary ? 64 : 44} />
      <small>{title}</small>
      <h3>{team?.name}</h3>
      <p>{team?.players.join(' · ')}</p>
    </motion.article>
  );
}



type Correction = { at: string; matchId: string; stage: number; competition: Competition; table: number; teamAId: string; teamBId: string; before: { a: number; b: number }; after: { a: number; b: number }; invalidated: Match[] };
type Saved = { corrections?: Correction[]; teams: Team[]; matches: Match[]; phase: TournamentPhase; minutes: number };
const storageKey = 'code-coffee-burako-v056';
function restore(): Saved { try { const s = JSON.parse(localStorage.getItem(storageKey) || 'null'); if (s && Array.isArray(s.teams) && Array.isArray(s.matches)) return { ...s, phase: s.phase === 'draw1' ? 'playoffs' : s.phase }; } catch { } return { teams: [], matches: [], phase: 'setup', minutes: 30 }; }
// Controlled text inputs intentionally avoid native number steppers and wheel changes.
function IntegerInput({ value, onChange, label, signed = true, required = false, onBlur }: { value: string; onChange: (value: string) => void; label: string; signed?: boolean; required?: boolean; onBlur?: () => void }) {
  return <input aria-label={label} type="text" inputMode={signed ? 'text' : 'numeric'} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} required={required} value={value} onBlur={onBlur}
    onChange={e => { if (integerDraft(e.currentTarget.value, signed)) onChange(e.currentTarget.value); }}
    onPaste={e => { const el = e.currentTarget; const pasted = e.clipboardData.getData('text'); const next = value.slice(0, el.selectionStart ?? value.length) + pasted + value.slice(el.selectionEnd ?? value.length); if (!integerDraft(next, signed)) e.preventDefault(); }}
    onDrop={e => e.preventDefault()} />;
}
function MinuteInput({ minutes, onChange }: { minutes: number; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState(String(minutes));
  return <IntegerInput label="Minutos del temporizador" signed={false} value={draft} onChange={v => { setDraft(v); const n = parseInteger(v, 1, 120); if (n !== undefined) onChange(n); }} onBlur={() => setDraft(String(minutes))} />;
}
function MatchCard({ match, teams, onResult, spectator, locked }: { match: Match; teams: Map<string, Team>; onResult: (id: string, a: number, b: number) => boolean; spectator: boolean; locked: boolean }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [editing, setEditing] = useState(false);

  const result = outcome(match);
  const sum = totals(match);

  const scoreA = parseInteger(a);
  const scoreB = parseInteger(b);

  const valid =
    scoreA !== undefined &&
    scoreB !== undefined &&
    isDecisiveScore(scoreA, scoreB);
  return <motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={`score-card tournament-card ${result ? 'done' : ''}`}>
    <header><b>MESA {String(match.table).padStart(2, '0')}</b><span>{result ? 'FINALIZADO' : 'ESPERANDO PLANILLA'}</span></header>
    {([['A', match.teamAId, sum.a], ['B', match.teamBId, sum.b]] as const).map(([side, id, score]) => <div className={`score-row ${result?.winnerId === id ? 'winning-row' : ''}`} key={side}><div><b>{teams.get(id)?.name}</b><small>{teams.get(id)?.players.join(' · ')}</small><div className="score-progress"><motion.i animate={{ width: `${Math.max(0, Math.min(100, score / 20))}%` }} /></div></div><motion.strong key={score} initial={{ scale: 1.12, opacity: .65 }} animate={{ scale: 1, opacity: 1 }} className="score-total">{result ? score.toLocaleString('es-AR') : '—'}</motion.strong></div>)}
    {result && <div className="card-actions confirmed">✓ {teams.get(result.winnerId)?.name} · {match.stage === 1 ? 'Campeones' : 'Clasificada'}</div>}
    {!spectator && (result || !locked) && (result && !editing ? <button className="secondary result-edit" onClick={() => { setA(String(sum.a)); setB(String(sum.b)); setEditing(true); }}>Editar resultado</button> : <form className="hand-entry" autoComplete="off" onSubmit={e => { e.preventDefault(); if (scoreA !== undefined && scoreB !== undefined && valid && onResult(match.id, scoreA, scoreB)) { setA(''); setB(''); setEditing(false); } }}>
      <label>Puntaje final A<IntegerInput label="Puntaje final pareja A" required value={a} onChange={setA} /></label><label>Puntaje final B<IntegerInput label="Puntaje final pareja B" required value={b} onChange={setB} /></label>
      {scoreA !== undefined && scoreB !== undefined && scoreA === scoreB && <p className="result-hint">Empate: solicitar resultado de desempate a la mesa.</p>}
      <button className="primary" type="submit" disabled={!valid}>{editing ? 'Guardar corrección' : 'Confirmar resultado final'}</button>{editing && <button type="button" className="secondary" onClick={() => setEditing(false)}>Cancelar</button>}</form>)}
  </motion.article>;
}
function RoundResults({ matches, teams, stage }: { matches: Match[]; teams: Map<string, Team>; stage: number }) {
  return <section id="resultados-ronda" className="round-results" aria-label={`Resultados de ${stageName(stage)}`}>
    <div className="competition-heading">
      <div><h3>Resultados · {stageName(stage)}</h3>
        <p>Posiciones por puntos de esta ronda. El acumulado incluye las rondas anteriores, pero no las posteriores. Solo la ganadora de cada mesa avanza.</p>
      </div>
    </div>
    {(['principal', 'segunda'] as const).map(c => {
      const rows = roundResults(matches, c, stage);
      const name = c === 'principal' ? 'Copa Principal' : 'Segunda Chance';
      return <section key={c} id={`resultados-${c}`} className={`competition-section ranking-section ${c}`}>
        <div className="competition-heading"><h3>{name} · {stageName(stage)}</h3><span>{rows.filter(r => r.finished).length / 2} / {rows.length / 2} mesas finalizadas</span></div>
        {!rows.length ? <p className="ranking-note">Esta copa no tiene mesas asignadas en esta ronda.</p> :
          <div className="ranking-scroll"><table className="ranking-table round-results-table">
            <thead><tr><th>Puesto</th><th>Pareja</th><th>Puntos de la ronda</th><th>Acumulado</th><th>Resultado / estado</th><th>Mesa / rival</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r.id}>
              <td className="rank-position">{r.position ?? '—'}</td>
              <td><b>{teams.get(r.id)?.name ?? r.id}</b><small>{teams.get(r.id)?.players.join(' · ')}</small></td>
              <td><strong className="rank-points">{r.score?.toLocaleString('es-AR') ?? '—'}</strong></td>
              <td>{r.accumulated.toLocaleString('es-AR')}</td>
              <td><b className={!r.finished ? 'state-pending' : r.status.startsWith('Eliminada') || r.status === 'Subcampeones' ? 'state-eliminated' : r.status.startsWith('Pasa') ? 'state-transfer' : 'state-qualified'}>{r.status}</b></td>
              <td><b>Mesa {r.table}</b><small>{teams.get(r.rivalId)?.name ?? r.rivalId}</small></td>
            </tr>)}</tbody>
          </table></div>}
      </section>;
    })}
  </section>;
}
function RankingBoard({ matches, teams, activeStage, selectedStage }: { matches: Match[]; teams: Map<string, Team>; activeStage: number; selectedStage: number }) {
  const historical = selectedStage !== activeStage;
  const visibleMatches = matches.filter(m => m.stage >= selectedStage);
  const rows = liveStandings(visibleMatches), groups = openingGroups(visibleMatches);
  const [history, setHistory] = useState(false);
  const panels = [{ title: historical ? 'Copa Principal · clasificación al cierre de la ronda' : 'Copa Principal · clasificación vigente', rows: rows.filter(r => r.cup === 'principal' && !r.eliminated && !r.awaitingOpening), cup: 'principal' }, { title: historical ? 'Segunda Chance · clasificación al cierre de la ronda' : 'Segunda Chance · clasificación vigente', rows: rows.filter(r => r.cup === 'segunda' && !r.eliminated), cup: 'segunda' }, { title: 'Pendientes de clasificación inicial', rows: rows.filter(r => r.awaitingOpening), cup: 'pending' }, { title: 'Parejas eliminadas', rows: rows.filter(r => r.eliminated), cup: 'eliminated' }, { title: 'Ranking general acumulado', rows, cup: 'general' }];
  return <section id="seguimiento" className="ranking-board" aria-label="Seguimiento de parejas"><div className="competition-heading"><div><h3>{historical ? 'Seguimiento histórico' : 'Seguimiento en vivo'} · {stageName(selectedStage)}</h3><p>Puntos acumulados hasta la ronda seleccionada, incluida la primera. Solo ganar la mesa permite avanzar. Los puestos de estas tablas son por puntos, no representan el podio.</p></div></div><div className="live-counts" aria-label={historical ? "Distribución histórica" : "Distribución actual"}>{panels.slice(0, 4).map(p => <div key={p.cup} className={p.cup}><strong>{p.rows.length}</strong><span>{p.title}</span></div>)}</div>
    {panels.map(panel => <section key={panel.cup} className={`competition-section ranking-section ${panel.cup}`}><div className="competition-heading"><h3>{panel.title}</h3><span>{panel.rows.length} parejas</span></div>{!panel.rows.length ? <p className="ranking-note">Sin parejas en esta categoría.</p> : <div className="ranking-scroll"><table className="ranking-table"><thead><tr><th>Puesto</th><th>Pareja</th><th>Acumulado</th><th>Último resultado</th><th>{historical ? 'Estado en esa ronda' : 'Estado actual'}</th><th>Mesa / rival</th></tr></thead><tbody>{panel.rows.map((r, i) => <tr key={r.id}><td className="rank-position">{r.lastScore === undefined ? '—' : panel.cup === 'general' ? r.position : i + 1}</td><td><b>{teams.get(r.id)?.name ?? r.id}</b><small>{teams.get(r.id)?.players.join(' · ')}</small></td><td><strong className="rank-points">{r.lastScore === undefined ? '—' : r.score.toLocaleString('es-AR')}</strong></td><td>{r.lastScore?.toLocaleString('es-AR') ?? '—'}</td><td><b className={r.eliminated ? 'state-eliminated' : r.status.startsWith('Pasa') ? 'state-transfer' : r.finished ? 'state-qualified' : 'state-pending'}>{r.eliminated ? `Eliminada en ${stageName(r.stage)}` : r.status}</b><small>{r.awaitingOpening ? 'Primera ronda' : r.cup === 'principal' ? 'Principal' : 'Segunda Chance'} · {stageName(r.stage)}</small></td><td>{r.opponentId ? <><b>Mesa {r.table}</b><small>{teams.get(r.opponentId)?.name}</small></> : r.status.startsWith('Clasifica') || r.status.startsWith('Pasa') ? historical ? 'Avance desde esta ronda' : 'Esperando cierre de ronda' : '—'}</td></tr>)}</tbody></table></div>}</section>)}
    <button className="secondary" onClick={() => setHistory(v => !v)}>{history ? 'Ocultar' : 'Ver'} distribución inicial e historial</button>{history && <><div className="destination-grid">{(['principal', 'segunda', 'pending'] as const).map(c => <section key={c} className={`destination-card ${c}`}><h4>{c === 'principal' ? 'Clasificadas a Principal' : c === 'segunda' ? 'Transferidas a Segunda Chance' : 'Pendientes iniciales'}</h4>{groups[c].map(r => <p key={r.id}>{teams.get(r.id)?.name} · {r.finished ? r.score.toLocaleString('es-AR') : 'Pendiente'}</p>)}</section>)}</div>{[...new Set(visibleMatches.map(m => m.stage))].sort((a, b) => b - a).map(stage => <details key={stage}><summary>{stageName(stage)} · resultados por mesa</summary>{visibleMatches.filter(m => m.stage === stage).map(m => <p key={m.id}>{m.competition} · Mesa {m.table}: {teams.get(m.teamAId)?.name} / {teams.get(m.teamBId)?.name} · {outcome(m) ? `${totals(m).a} / ${totals(m).b}` : 'Pendiente'}</p>)}</details>)}</>}
  </section>;
}
export default function App() {
  const [saved] = useState(restore); const [corrections, setCorrections] = useState<Correction[]>(saved.corrections ?? []); const [teams, setTeams] = useState(saved.teams), [matches, setMatches] = useState(saved.matches), [phase, setPhase] = useState(saved.phase), [minutes, setMinutes] = useState(saved.minutes);
  const [name, setName] = useState(''), [p1, setP1] = useState(''), [p2, setP2] = useState(''), [message, setMessage] = useState(''), [spectator, setSpectator] = useState(false), [viewStage, setViewStage] = useState<number>(), [showRanking, setShowRanking] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null), sound = useTournamentSound(), fullscreen = useFullscreen();
  const teamMap = useMemo(() => new Map(teams.map(t => [t.id, t])), [teams]);
  const assignments = useMemo(() => matches.filter(m => m.stage === Math.log2(teams.length) && m.competition === 'principal').flatMap(m => [{ teamId: m.teamAId, zone: m.table }, { teamId: m.teamBId, zone: m.table }]), [matches, teams.length]);
  const drawComplete = useCallback(() => setPhase('playoffs'), []);
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify({ teams, matches, phase, minutes, corrections })); } catch { } }, [teams, matches, phase, minutes, corrections]);
  const activeStage = matches.length ? Math.min(...matches.map(m => m.stage)) : Math.log2(teams.length), stage = viewStage !== undefined && matches.some(m => m.stage === viewStage) ? viewStage : activeStage;
  const finished = matches.filter(outcome).length, total = teams.length ? teams.length + teams.length / 2 - 2 : 0;
  const mainPod = podium(matches, 'principal'), secondPod = podium(matches, 'segunda');
  function addTeam() { if (!p1.trim() || !p2.trim()) return; if (teams.length >= 32) { setMessage('Máximo 32 parejas.'); return; } setTeams(t => [...t, { id: crypto.randomUUID(), name: name.trim() || `Pareja ${t.length + 1}`, players: [p1.trim(), p2.trim()] }]); setName(''); setP1(''); setP2(''); setMessage(''); }
  async function begin() { try { const initial = startTournament(teams); await sound.unlock(); setMatches(initial); setViewStage(undefined); setPhase('draw1'); } catch (e) { setMessage(String(e)); } }
  function addResult(id: string, a: number, b: number) {
    try {
      const original = matches.find(m => m.id === id); if (original && outcome(original)) {
        const revised = reviseFinal(matches, id, { a, b }); if (revised.before.a === a && revised.before.b === b) return true;
        if (revised.changedFixtures && !window.confirm(`Esta corrección cambia ${revised.changedFixtures} cruce(s) posterior(es). ${revised.invalidated.length} resultado(s) registrado(s) deberán cargarse nuevamente por cambio de rivales o dependencia de ronda. Los demás resultados compatibles se conservan. ¿Confirmar corrección?`)) return false;
        setCorrections(old => [...old, { at: new Date().toISOString(), matchId: id, stage: original.stage, competition: original.competition, table: original.table, teamAId: original.teamAId, teamBId: original.teamBId, before: revised.before, after: revised.after, invalidated: revised.invalidated }]); setMatches(revised.matches); setViewStage(undefined); setMessage('Resultado corregido. Clasificación y cruces actualizados.'); sound.play('reveal'); return true;
      } const next = recordFinal(matches, id, { a, b }); if (next.length > matches.length) { sound.play('complete'); setViewStage(undefined); } else if (outcome(next.find(m => m.id === id)!)) sound.play('reveal'); setMatches(next); setMessage(''); return true;
    } catch (e) { setMessage(String(e)); return false; }
  }
  async function importExcel(file: File) { try { const workbook = XLSX.read(await file.arrayBuffer()); const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[workbook.SheetNames[0]], { defval: '' }); const parsed: Team[] = rows.map((row, i) => ({ id: crypto.randomUUID(), name: readCell(row, ['Pareja', 'Equipo', 'Nombre de pareja']) || `Pareja ${i + 1}`, players: [readCell(row, ['Jugador 1', 'Jugador1', 'Integrante 1']), readCell(row, ['Jugador 2', 'Jugador2', 'Integrante 2'])] })); if (!parsed.length || parsed.length > 32 || parsed.some(t => !t.players.every(Boolean))) throw new Error('Revisá los nombres y el máximo de 32 parejas'); setTeams(parsed); setMessage(`${parsed.length} parejas importadas`); } catch (e) { setMessage(String(e)); } finally { if (inputRef.current) inputRef.current.value = ''; } }
  function downloadExcelTemplate() {
    const workbook = XLSX.utils.book_new();

    const participantRows = [
      { Pareja: 'Los Cafeteros', 'Jugador 1': 'Ana Pérez', 'Jugador 2': 'Luis Gómez' },
      { Pareja: 'Doble Canasta', 'Jugador 1': 'María Díaz', 'Jugador 2': 'Carlos Ruiz' },
      { Pareja: 'Mesa 13', 'Jugador 1': 'Julia López', 'Jugador 2': 'Martín Soto' },
      { Pareja: 'Los Comodines', 'Jugador 1': 'Rocío Paz', 'Jugador 2': 'Diego Vera' },
    ];

    const participants = XLSX.utils.json_to_sheet(participantRows, {
      header: ['Pareja', 'Jugador 1', 'Jugador 2'],
    });
    participants['!cols'] = [{ wch: 28 }, { wch: 28 }, { wch: 28 }];

    const instructions = XLSX.utils.aoa_to_sheet([
      ['PLANTILLA OFICIAL · TORNEO DE BURAKO · CODE COFFEE'],
      [],
      ['INSTRUCCIONES'],
      ['1.', 'Una fila representa una pareja.'],
      ['2.', 'No cambies los encabezados: Pareja, Jugador 1, Jugador 2.'],
      ['3.', 'Jugador 1 y Jugador 2 son obligatorios.'],
      ['4.', 'Pareja puede quedar vacía: la app generará Pareja 1, Pareja 2, etc.'],
      ['5.', 'Podés agregar o quitar todas las filas que necesites.'],
      ['6.', 'La aplicación calcula automáticamente cantidad de parejas y participantes.'],
      ['7.', 'No agregues títulos, subtotales ni filas combinadas en la hoja Participantes.'],
    ]);
    instructions['!cols'] = [{ wch: 8 }, { wch: 82 }];

    XLSX.utils.book_append_sheet(workbook, participants, 'Participantes');
    XLSX.utils.book_append_sheet(workbook, instructions, 'Instrucciones');
    XLSX.writeFile(workbook, 'plantilla-torneo-burako-code-coffee.xlsx');
  }


  function exportStandings() { const wb = XLSX.utils.book_new(); for (const competition of ['principal', 'segunda'] as const) { const rows = matches.filter(m => m.competition === competition).map(m => ({ Ronda: stageName(m.stage), Mesa: m.table, ParejaA: teamMap.get(m.teamAId)?.name, IntegrantesA: teamMap.get(m.teamAId)?.players.join(' / '), PuntosA: totals(m).a, ParejaB: teamMap.get(m.teamBId)?.name, IntegrantesB: teamMap.get(m.teamBId)?.players.join(' / '), PuntosB: totals(m).b, Ganadora: teamMap.get(outcome(m)?.winnerId || '')?.name, Resultado: outcome(m) ? 'Final' : 'Pendiente' })); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), competition); const rankingRows = liveStandings(matches).filter(r => r.cup === competition && !r.awaitingOpening).map((r, i) => ({ Puesto: i + 1, Pareja: teamMap.get(r.id)?.name, Integrantes: teamMap.get(r.id)?.players.join(' / '), Acumulado: r.score, Ultimo: r.lastScore, Ronda: stageName(r.stage), Estado: r.status, Mesa: r.opponentId ? r.table : undefined, Proximo: r.opponentId ? teamMap.get(r.opponentId)?.name : '' })); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rankingRows), `Ranking ${competition}`); } XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(liveStandings(matches).map(r => ({ Puesto: r.position, Pareja: teamMap.get(r.id)?.name, Acumulado: r.score, Ultimo: r.lastScore, Copa: r.cup, Estado: r.status }))), 'Ranking acumulado'); if (corrections.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(corrections.map(c => ({ Fecha: c.at, Copa: c.competition, Ronda: stageName(c.stage), Mesa: c.table, ParejaA: teamMap.get(c.teamAId)?.name, ParejaB: teamMap.get(c.teamBId)?.name, AnteriorA: c.before.a, AnteriorB: c.before.b, NuevoA: c.after.a, NuevoB: c.after.b, ResultadosSustituidos: c.invalidated.map(m => `${stageName(m.stage)} / ${m.competition} / mesa ${m.table}: ${teamMap.get(m.teamAId)?.name} ${totals(m).a} - ${teamMap.get(m.teamBId)?.name} ${totals(m).b}`).join('; ') }))), 'Correcciones'); XLSX.writeFile(wb, 'resultados-torneo-burako.xlsx'); }
  function reset() { if (!window.confirm('¿Reiniciar el torneo? Se perderán los resultados.')) return; setMatches([]); setCorrections([]); setPhase('setup'); setViewStage(undefined); setSpectator(false); }
  if (spectator && phase === 'playoffs') return <TVView matches={matches} teams={teamMap} onExit={() => setSpectator(false)} onFullscreen={fullscreen.toggle} />;
  return <div className={`app-shell ${spectator ? 'spectator' : ''}`}><header className="topbar"><div className="brand"><img src={`${import.meta.env.BASE_URL}code-coffee-logo.jpg`} alt="Code Coffee" /><div><strong>CODE COFFEE</strong><span>TORNEO DE BURAKO</span></div></div><nav className="phase-line" aria-label="Etapas del torneo">{Object.entries(phaseLabels).map(([key, label], i) => <span key={key} aria-current={phase === key ? 'step' : undefined} className={phase === key ? 'active' : i < Object.keys(phaseLabels).indexOf(phase) ? 'completed' : 'pending'}><b>{i + 1}. {label}</b><small>{phase === key ? 'En curso' : i < Object.keys(phaseLabels).indexOf(phase) ? 'Completada' : 'Pendiente'}</small></span>)}</nav><div className="top-actions"><button className="icon-btn" onClick={() => sound.setEnabled(v => !v)} title="Sonido">{sound.enabled ? <Volume2 /> : <VolumeX />}</button><button className="icon-btn" onClick={fullscreen.toggle} title="Pantalla completa">{fullscreen.isFullscreen ? <Minimize2 /> : <Maximize2 />}</button>{phase === 'playoffs' && <button className="icon-btn" onClick={() => setSpectator(v => !v)}>{spectator ? 'Administrar' : 'Modo TV'}</button>}{!spectator && <button className="icon-btn" onClick={reset} title="Reiniciar"><RefreshCcw /></button>}</div></header><main><AnimatePresence mode="wait">
    {phase === 'setup' && <motion.section className="screen hero-screen" key="setup" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><div className="hero-copy"><div className="eyebrow"><Sparkles size={16} /> ELIMINACIÓN DIRECTA · SEGUNDA CHANCE</div><h1>Torneo de <span>Burako</span></h1><p>Inscribí 8, 16 o 32 parejas. Sorteo automático, partidos a cuatro manos iniciales. La pareja con mayor puntaje acumulado gana la mesa.
      En caso de empate, se realizará un desempate..</p><form className="registration" onSubmit={e => { e.preventDefault(); addTeam(); }}><input placeholder="Nombre de pareja (opcional)" value={name} onChange={e => setName(e.target.value)} /><input placeholder="Jugador 1" required value={p1} onChange={e => setP1(e.target.value)} /><input placeholder="Jugador 2" required value={p2} onChange={e => setP2(e.target.value)} /><button className="primary">Agregar pareja</button></form><div className="registration-list">{teams.map((t, i) => <div key={t.id}><b>{i + 1}. {t.name}</b><span>{t.players.join(' · ')}</span><button className="ghost" onClick={() => setTeams(old => old.filter(x => x.id !== t.id))}>Quitar</button></div>)}</div><label className="minute-setting">Minutos del temporizador <MinuteInput minutes={minutes} onChange={setMinutes} /></label><div className="actions"><button className="primary" disabled={!validSize(teams.length)} onClick={begin}><Play /> Iniciar sorteo</button><button className="secondary" onClick={() => inputRef.current?.click()}><FileSpreadsheet /> Cargar Excel</button><button className="secondary" onClick={downloadExcelTemplate}><Download /> Plantilla</button><input hidden ref={inputRef} type="file" accept=".xlsx,.xls,.csv" onChange={e => e.target.files?.[0] && importExcel(e.target.files[0])} /></div>{message && <div className="notice">{message}</div>}</div><div className="hero-panel"><BallMachine3D active /><div className="metric-strip metric-strip-four"><div><Users /><strong>{teams.length}</strong><span>Parejas</span></div><div><Users /><strong>{teams.length * 2}</strong><span>Jugadores</span></div><div><Shuffle /><strong>{Math.floor(teams.length / 2)}</strong><span>Mesas</span></div><div><Clock3 /><strong>{minutes}</strong><span>Minutos</span></div></div></div></motion.section>}
    {phase === 'draw1' && <DrawScreen key="draw1" title="Sorteo de mesas" subtitle="Cada pareja conserva sus integrantes. Los rivales se asignan al azar." assignments={assignments} teams={teams} onComplete={drawComplete} playSound={sound.play} />}
    {phase === 'playoffs' && <motion.section key="playoffs" className="screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><div className="section-heading"><div><div className="eyebrow">COMPETICIÓN · {finished} / {total} PARTIDOS</div><h2>{stageName(stage)}</h2>{stage !== activeStage && <p className="notice">Vista histórica. Ronda actual: {stageName(activeStage)}.</p>}<p>Cuatro manos · cruces por puntaje acumulado</p></div>{!spectator && <Timer key={activeStage} minutes={minutes} />}</div><div className="global-progress"><motion.i animate={{ width: `${finished / Math.max(1, total) * 100}%` }} /></div><section className="tournament-flow" aria-label="Progreso de cada copa"><h3>¿Dónde estamos?</h3>{(['principal', 'segunda'] as const).map(c => <div className={`flow-cup ${c}`} key={c}><h4>{c === 'principal' ? 'Copa Principal' : 'Segunda Chance'}</h4><div className="flow-steps">{Array.from({ length: Math.max(0, Math.log2(teams.length) - (c === 'segunda' ? 1 : 0)) }, (_, i) => Math.log2(teams.length) - (c === 'segunda' ? 1 : 0) - i).map(n => { const round = matches.filter(m => m.competition === c && m.stage === n), done = round.filter(outcome).length; const status = !round.length ? 'Pendiente' : done === round.length ? 'Completada' : 'En curso'; return <button type="button" key={n} disabled={!round.length} aria-pressed={n === stage && !!round.length} onClick={() => { setViewStage(n === activeStage ? undefined : n); requestAnimationFrame(() => document.getElementById(`resultados-${c}`)?.scrollIntoView({ block: 'start' })); }} className={`flow-step ${status === 'Completada' ? 'completed' : status === 'En curso' ? 'active' : 'pending'}`}><b>{stageName(n)}</b><span>{status}</span><small>{round.length ? `${done} de ${round.length} mesas` : 'Sin asignar'}</small></button> })}</div></div>)}<p>{mainPod && secondPod ? 'Ambas copas finalizadas. Ya se puede presentar la premiación.' : 'Los cruces se generan al completar todas las mesas de la ronda. Solo avanzan las ganadoras; el acumulado ordena las nuevas mesas.'}</p></section><div className="round-nav">{[...new Set(matches.map(m => m.stage))].sort((a, b) => b - a).map(n => <button key={n} aria-pressed={n === stage} className={n === stage ? 'primary' : 'secondary'} onClick={() => { setViewStage(n === activeStage ? undefined : n); requestAnimationFrame(() => document.getElementById('resultados-ronda')?.scrollIntoView({ block: 'start' })); }}>{stageName(n)}</button>)}<button className="secondary" onClick={() => setShowRanking(v => !v)}>{showRanking ? 'Ocultar seguimiento' : 'Seguimiento de parejas'}</button>{showRanking && <a className="secondary jump-link" href="#seguimiento">Ir al seguimiento</a>}<a className="secondary jump-link" href="#resultados-ronda">Ir a resultados de la ronda</a><a className="secondary jump-link" href="#mesas">Ir a las mesas</a>{!spectator && <button className="ghost" onClick={exportStandings}><Download size={16} /> Excel</button>}</div>{message && <div className="notice" role="status">{message}</div>}{!spectator && corrections.length > 0 && <details className="competition-section"><summary>Historial de correcciones ({corrections.length})</summary>{[...corrections].reverse().map((c, i) => <p key={i} className="ranking-note">{new Date(c.at).toLocaleString('es-AR')} · {stageName(c.stage)} · {c.competition === 'principal' ? 'Principal' : 'Segunda Chance'} · Mesa {c.table} · {teamMap.get(c.teamAId)?.name} / {teamMap.get(c.teamBId)?.name}: {c.before.a} / {c.before.b} → {c.after.a} / {c.after.b}{c.invalidated.length > 0 && <> · Resultados sustituidos: {c.invalidated.map(m => `${stageName(m.stage)} mesa ${m.table}: ${teamMap.get(m.teamAId)?.name} ${totals(m).a} / ${teamMap.get(m.teamBId)?.name} ${totals(m).b}`).join('; ')}</>}</p>)}</details>}<RoundResults matches={matches} teams={teamMap} stage={stage} />{showRanking && <RankingBoard matches={matches} teams={teamMap} activeStage={activeStage} selectedStage={stage} />}<div id="mesas" className="match-anchor"><h3>Mesas · {stageName(stage)}</h3></div>{(['principal', 'segunda'] as const).map(c => { const group = matches.filter(m => m.stage === stage && m.competition === c); return group.length > 0 && <section className={`competition-section ${c}`} key={`${c}-${stage}`}><div className="competition-heading"><h3>{c === 'principal' ? 'Torneo principal' : 'Segunda Chance'}</h3><span>{group.filter(outcome).length} / {group.length} mesas finalizadas</span></div><div className="match-grid">{group.map(m => <MatchCard key={`${m.id}-${m.teamAId}-${m.teamBId}`} match={m} teams={teamMap} onResult={addResult} spectator={spectator} locked={stage !== activeStage || matches.filter(x => x.stage === stage).every(outcome)} />)}</div></section>; })}{mainPod && secondPod && <button className="primary podium-trigger" onClick={() => { sound.play('winner'); setPhase('podium'); }}><Medal /> Presentar premiación</button>}</motion.section>}
    {phase === 'podium' && <motion.section className="screen podium-screen" key="podium" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><div className="eyebrow"><Sparkles /> PREMIACIÓN CODE COFFEE</div><h2>Campeones</h2>{([['principal', mainPod], ['segunda', secondPod]] as const).map(([c, p]) => p && <section className={`podium-group ${c}`} key={c}><h3>{c === 'principal' ? 'Torneo principal' : 'Segunda Chance'}</h3><div className="podium"><PodiumCard place="2°" title="SUBCAMPEONES" team={teamMap.get(p.second)} delay={.35} /><PodiumCard place="1°" title="CAMPEONES" team={teamMap.get(p.first)} delay={.8} primary /><PodiumCard place="3°" title="3.er PUESTO" team={teamMap.get(p.third)} delay={0} /></div></section>)}<div className="actions"><button className="secondary" onClick={exportStandings}><Download /> Exportar resultados</button><button className="secondary" onClick={() => setPhase('playoffs')}><ArrowRight /> Ver partidos</button></div></motion.section>}
  </AnimatePresence></main></div>;
}

