/**
 * systems.mjs - which system a run was built in: UEFN, Unreal, or whatever the AI picked when it was free to choose (2026-12-29). Worked out from
 * the run's own engine and engine_version, so old runs need no change: `other` with "Web: three.js" is AI's choice, shown as "Web: three.js".
 * A run that never said is unknown.
 */
export const SYSTEMS = ['uefn', 'unreal', 'ai-choice', 'unknown'];
export const SYSTEM_NAME = { uefn: 'UEFN', unreal: 'Unreal', 'ai-choice': "AI's choice", unknown: 'Unknown' };
const NAMED = { unity: 'Unity', godot: 'Godot' };

/** { id, name, label }: the id to filter by, the system's name, and the name with its version or what the AI chose. */
export function systemOf(run) {
  const engine = String((run && run.engine) || '').trim().toLowerCase(), version = String((run && run.engine_version) || '').trim();
  if (!engine) return { id: 'unknown', name: SYSTEM_NAME.unknown, label: SYSTEM_NAME.unknown };
  const id = engine === 'uefn' || engine === 'unreal' ? engine : 'ai-choice', word = NAMED[engine] || (id === 'ai-choice' ? '' : SYSTEM_NAME[id]);
  if (!word) return { id, name: SYSTEM_NAME[id], label: version || 'Unknown (not UEFN or Unreal)' };
  return { id, name: SYSTEM_NAME[id], label: !version ? word : version.toLowerCase().startsWith(word.toLowerCase()) ? version : `${word} ${version}` };
}
