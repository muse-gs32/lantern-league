// Lantern League — pitch geometry, kits, squads and tuning in one place.

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  left: 96,
  right: 1184,
  top: 118,
  bottom: 636,
  goalTop: 318,
  goalBottom: 436,
  goalDepth: 34,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

export const MATCH = {
  realSeconds: 120, // a full match in two minutes; the clock shows 0' to 90'
  goalCelebration: 2.6,
  kickoffPause: 1.1,
};

export const TEAMS = [
  {
    id: 0,
    name: 'LANTERNS',
    short: 'LAN',
    shirt: '#0fb5a8',
    shirtDark: '#07776f',
    trim: '#ffd166',
    shorts: '#0b2e3d',
    skin: ['#f2c49b', '#c98a5e', '#8a5a3b', '#f7d7b5', '#a96f47', '#e8b088'],
    attackDir: 1, // Lanterns attack the right-hand goal
  },
  {
    id: 1,
    name: 'HARBOUR',
    short: 'HAR',
    shirt: '#ff5d5d',
    shirtDark: '#c73e4e',
    trim: '#ffffff',
    shorts: '#232946',
    skin: ['#e8b088', '#8a5a3b', '#f2c49b', '#a96f47', '#f7d7b5', '#c98a5e'],
    attackDir: -1, // Harbour attack the left-hand goal
  },
];

// Six-a-side: a keeper, two defenders, two midfielders, one striker.
// homeX is measured from the team's own goal line toward halfway (0..0.5).
export const FORMATION = [
  { role: 'GK', name: 'Moss', number: 1, homeX: 0.035, homeY: 0.5, pace: 0.82 },
  { role: 'DF', name: 'Pell', number: 4, homeX: 0.17, homeY: 0.3, pace: 0.95 },
  { role: 'DF', name: 'Rune', number: 5, homeX: 0.17, homeY: 0.7, pace: 0.93 },
  { role: 'MF', name: 'Ivo', number: 8, homeX: 0.33, homeY: 0.36, pace: 1.0 },
  { role: 'MF', name: 'Sable', number: 10, homeX: 0.33, homeY: 0.64, pace: 1.02 },
  { role: 'FW', name: 'Juno', number: 9, homeX: 0.46, homeY: 0.5, pace: 1.06 },
];

export const OPPONENT_NAMES = ['Vex', 'Odo', 'Marl', 'Tarn', 'Bree', 'Kett'];

export const DIFFICULTY = [
  { label: 'Sunday League', aiPace: 0.86, aiPress: 0.7, aiShot: 0.8, keeper: 0.8 },
  { label: 'Lantern Cup', aiPace: 0.97, aiPress: 1.0, aiShot: 1.0, keeper: 1.0 },
  { label: 'Floodlit Final', aiPace: 1.07, aiPress: 1.25, aiShot: 1.15, keeper: 1.18 },
];

export const TUNING = {
  playerSpeed: 238,
  sprintMultiplier: 1.42,
  aiSpeed: 222,
  keeperSpeed: 286,
  dribbleOffset: 17,
  ballFriction: 0.42, // fraction of speed kept after one second
  passSpeed: 520,
  throughSpeed: 610,
  shotMinSpeed: 560,
  shotMaxSpeed: 980,
  tackleRange: 34,
  tackleCooldown: 0.85,
  staminaDrain: 0.34,
  staminaRegen: 0.16,
  controlRadius: 21,
  keeperSaveRadius: 36,
};
