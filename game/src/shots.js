// Screenshot staging: ?shot=play|start|goal|end&seed=1 renders a real,
// deterministic scene of the game itself for screenshots/ and shots.json.

export function parseShotRequest(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  return {
    name: ['play', 'start', 'goal', 'end'].includes(shot) ? shot : 'play',
    seed: Number.isFinite(seed) ? seed : 1,
  };
}

// Aim point that makes staged scenes read well (shot charging at goal).
export function stagedAim(shotName) {
  if (shotName === 'play') return { x: 1184, y: 340 };
  return { x: 900, y: 377 };
}
