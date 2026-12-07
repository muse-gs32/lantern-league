// Match simulation: players, ball physics, team AI, pressing, passing,
// shooting, keeper saves, throw-ins, corners, goals and the match clock.

import { PITCH, MATCH, TEAMS, FORMATION, OPPONENT_NAMES, DIFFICULTY, TUNING } from './config.js';
import { clamp, distance, angleTo, normalizeAngle, range, pick } from './random.js';

const COMMENTARY = {
  kickoff: ['Under the lanterns, we are under way!', 'The crowd is loud for a six-a-side night.'],
  pass: ['Neat triangles in midfield.', 'They are moving it quickly now.', 'One touch, then away.'],
  press: ['The press bites — ball turned over!', 'Hunted down in packs.'],
  shot: ['He lets fly!', 'Struck with real venom!'],
  save: ['What a stop from the keeper!', 'Strong wrists, pushed away!'],
  post: ['Off the woodwork! So close!', 'The post is still shaking!'],
  goal: ['GOAL! The lanterns swing in the stands!', 'Buried in the corner — the crowd erupts!'],
  corner: ['Corner ball, bodies in the box.', 'Whipped in from the flag.'],
  throwin: ['Throw-in, taken quickly.'],
  goalkick: ['Goal kick, time to breathe.'],
};

export class World {
  constructor(rng, audio, onStatus) {
    this.rng = rng;
    this.audio = audio;
    this.onStatus = onStatus || (() => {});
    this.difficultyIndex = 1;
    this.mode = 'title';
    this.players = [];
    this.ball = { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, z: 0, owner: null, lastTouch: 0, spin: 0, trail: [] };
    this.score = [0, 0];
    this.elapsed = 0;
    this.activeIndex = 5;
    this.shotCharge = 0;
    this.charging = false;
    this.modeTimer = 0;
    this.restartTimer = 0;
    this.commentary = 'Lantern League — midnight six-a-side.';
    this.commentaryTimer = 0;
    this.banner = '';
    this.confetti = [];
    this.crowdExcitement = 0.25;
    this.stats = { shots: [0, 0], possession: [0, 0], passes: [0, 0], tackles: [0, 0] };
    this.lastScorer = null;
    this.buildSquads();
    this.resetPositions(0);
  }

  get difficulty() {
    return DIFFICULTY[this.difficultyIndex];
  }

  get clockMinute() {
    return Math.min(90, Math.floor((this.elapsed / MATCH.realSeconds) * 90));
  }

  get clockText() {
    const total = Math.min(90 * 60, Math.floor((this.elapsed / MATCH.realSeconds) * 90 * 60));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  buildSquads() {
    this.players = [];
    for (const team of TEAMS) {
      FORMATION.forEach((slot, i) => {
        this.players.push({
          team: team.id,
          role: slot.role,
          name: team.id === 0 ? slot.name : OPPONENT_NAMES[i],
          number: team.id === 0 ? slot.number : [1, 2, 3, 6, 7, 11][i],
          homeX: slot.homeX,
          homeY: slot.homeY,
          pace: slot.pace,
          x: 0, y: 0, vx: 0, vy: 0,
          face: team.attackDir > 0 ? 0 : Math.PI,
          runPhase: this.rng() * Math.PI * 2,
          stamina: 1,
          tackleCooldown: 0,
          stumble: 0,
          thinkTimer: this.rng() * 0.2,
          decision: null,
          holdTimer: 0,
        });
      });
    }
  }

  teamPlayers(team) {
    return this.players.filter((p) => p.team === team);
  }

  homePosition(player) {
    const dir = TEAMS[player.team].attackDir;
    const x = dir > 0
      ? PITCH.left + player.homeX * PITCH.width
      : PITCH.right - player.homeX * PITCH.width;
    return { x, y: PITCH.top + player.homeY * PITCH.height };
  }

  resetPositions(kickoffTeam) {
    for (const player of this.players) {
      const home = this.homePosition(player);
      player.x = home.x;
      player.y = home.y;
      player.vx = 0;
      player.vy = 0;
      player.face = TEAMS[player.team].attackDir > 0 ? 0 : Math.PI;
      player.stumble = 0;
      player.holdTimer = 0;
    }
    const striker = this.teamPlayers(kickoffTeam)[5];
    striker.x = PITCH.centerX - TEAMS[kickoffTeam].attackDir * 14;
    striker.y = PITCH.centerY;
    this.ball.x = PITCH.centerX;
    this.ball.y = PITCH.centerY;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.ball.owner = striker;
    this.ball.lastTouch = kickoffTeam;
    this.ball.intended = null;
    this.ball.trail = [];
    if (kickoffTeam === 0) this.activeIndex = 5;
  }

  startMatch() {
    this.score = [0, 0];
    this.elapsed = 0;
    this.stats = { shots: [0, 0], possession: [0, 0], passes: [0, 0], tackles: [0, 0] };
    this.confetti = [];
    this.resetPositions(0);
    this.mode = 'kickoff';
    this.modeTimer = MATCH.kickoffPause;
    this.banner = 'KICK OFF';
    this.say(pick(this.rng, COMMENTARY.kickoff));
    this.audio.whistle(1);
    this.onStatus('Kick off. Lanterns 0, Harbour 0.');
  }

  say(text) {
    this.commentary = text;
    this.commentaryTimer = 4.5;
  }

  activePlayer() {
    return this.teamPlayers(0)[this.activeIndex];
  }

  update(dt, input) {
    this.commentaryTimer = Math.max(0, this.commentaryTimer - dt);
    this.crowdExcitement = Math.max(0.22, this.crowdExcitement - dt * 0.25);
    this.updateConfetti(dt);

    if (this.mode === 'title' || this.mode === 'fulltime') {
      this.idleCelebration(dt);
      return;
    }
    if (this.mode === 'kickoff') {
      this.modeTimer -= dt;
      if (this.modeTimer <= 0) {
        this.mode = 'play';
        this.banner = '';
      }
      return;
    }
    if (this.mode === 'goal') {
      this.modeTimer -= dt;
      this.celebrateScorers(dt);
      this.updateBallLoose(dt, true);
      if (this.modeTimer <= 0) {
        if (this.elapsed >= MATCH.realSeconds) this.finishMatch();
        else {
          this.resetPositions(1 - this.lastScorer);
          this.mode = 'kickoff';
          this.modeTimer = MATCH.kickoffPause * 0.7;
          this.banner = 'KICK OFF';
        }
      }
      return;
    }

    // mode === 'play'
    this.elapsed += dt;
    if (this.ball.owner) this.stats.possession[this.ball.owner.team] += dt;
    if (this.restartTimer > 0) this.restartTimer -= dt;

    this.handlePlayerInput(dt, input);
    for (const player of this.players) {
      player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
      player.stumble = Math.max(0, player.stumble - dt);
      if (player !== this.activePlayer() || this.ball.owner !== player) {
        player.stamina = clamp(player.stamina + TUNING.staminaRegen * dt, 0, 1);
      }
      if (player !== this.activePlayer()) this.updateAiPlayer(player, dt);
    }
    this.updateBall(dt);

    if (this.elapsed >= MATCH.realSeconds && this.mode === 'play') this.finishMatch();
  }

  finishMatch() {
    this.mode = 'fulltime';
    this.banner = 'FULL TIME';
    this.audio.whistle(3);
    this.crowdExcitement = 1;
    const [a, b] = this.score;
    this.say(a > b ? 'The Lanterns take the night!' : a < b ? 'Harbour spoil the party.' : 'Honours even under the lights.');
    this.onStatus(`Full time. Lanterns ${a}, Harbour ${b}.`);
  }

  // ---- human-controlled player -------------------------------------------

  handlePlayerInput(dt, input) {
    const me = this.activePlayer();
    const move = input.moveVector();
    const sprinting = input.sprinting && move.moving && me.stamina > 0.02 && me.stumble <= 0;
    if (sprinting) me.stamina = clamp(me.stamina - TUNING.staminaDrain * dt, 0, 1);
    const speed = TUNING.playerSpeed * me.pace * (sprinting ? TUNING.sprintMultiplier : 1) * (me.stumble > 0 ? 0.35 : 1);
    me.vx = move.x * speed;
    me.vy = move.y * speed;
    me.x = clamp(me.x + me.vx * dt, PITCH.left - 26, PITCH.right + 26);
    me.y = clamp(me.y + me.vy * dt, PITCH.top - 22, PITCH.bottom + 22);
    if (move.moving) {
      me.face = Math.atan2(move.y, move.x);
      me.runPhase += dt * (sprinting ? 15 : 11);
    }

    if (input.wasPressed('q') || input.wasPressed('tab')) this.switchActive();

    const iHaveBall = this.ball.owner === me;
    if (iHaveBall && (input.wasPressed('j') || input.clickPass)) {
      this.passBall(me, input.mouse.x, input.mouse.y, false);
    } else if (iHaveBall && (input.wasPressed('l') || input.clickThrough)) {
      this.passBall(me, input.mouse.x, input.mouse.y, true);
    } else if (!iHaveBall && (input.wasPressed('l') || input.wasPressed('j') || input.clickPass)) {
      this.attemptTackle(me);
    }

    // Hold Space / K to charge, release to shoot at the mouse aim.
    if (iHaveBall && input.chargingShot) {
      this.charging = true;
      this.shotCharge = clamp(this.shotCharge + dt / 0.85, 0, 1);
    } else if (this.charging) {
      if (iHaveBall) this.shoot(me, input.mouse.x, input.mouse.y, 0.25 + this.shotCharge * 0.75);
      this.charging = false;
      this.shotCharge = 0;
    }
  }

  switchActive() {
    const mates = this.teamPlayers(0).filter((p) => p.role !== 'GK');
    let best = null;
    let bestDist = Infinity;
    for (const mate of mates) {
      if (mate === this.activePlayer()) continue;
      const d = distance(mate.x, mate.y, this.ball.x, this.ball.y);
      if (d < bestDist) { bestDist = d; best = mate; }
    }
    if (best) this.activeIndex = this.teamPlayers(0).indexOf(best);
  }

  // ---- ball actions --------------------------------------------------------

  passBall(passer, aimX, aimY, through) {
    const mates = this.teamPlayers(passer.team).filter((p) => p !== passer && p.role !== 'GK');
    const aimAngle = angleTo(passer.x, passer.y, aimX, aimY);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const toMate = angleTo(passer.x, passer.y, mate.x, mate.y);
      const alignment = Math.cos(normalizeAngle(toMate - aimAngle));
      const forward = (mate.x - passer.x) * TEAMS[passer.team].attackDir;
      const score = alignment * 320 + forward * (through ? 0.55 : 0.18) - distance(passer.x, passer.y, mate.x, mate.y) * 0.12;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (!best) return;
    const dir = TEAMS[passer.team].attackDir;
    const lead = through ? 0.55 : 0.22;
    const targetX = best.x + best.vx * lead + (through ? dir * 120 : 0);
    const targetY = best.y + best.vy * lead;
    const dist = Math.max(40, distance(this.ball.x, this.ball.y, targetX, targetY));
    const speed = clamp(dist * 2.1, 330, through ? TUNING.throughSpeed : TUNING.passSpeed);
    const angle = angleTo(this.ball.x, this.ball.y, targetX, targetY);
    this.ball.owner = null;
    this.ball.intended = best;
    this.ball.vx = Math.cos(angle) * speed;
    this.ball.vy = Math.sin(angle) * speed;
    this.ball.z = 0;
    this.ball.lastTouch = passer.team;
    this.stats.passes[passer.team] += 1;
    this.audio.pass();
    if (passer.team === 0 && this.rng() < 0.35) this.say(pick(this.rng, COMMENTARY.pass));
  }

  shoot(shooter, aimX, aimY, power) {
    const goalX = TEAMS[shooter.team].attackDir > 0 ? PITCH.right : PITCH.left;
    // Aim mostly at the mouse, biased toward the far corner of the goal.
    const cornerY = aimY < PITCH.centerY ? PITCH.goalTop + 16 : PITCH.goalBottom - 16;
    const targetX = goalX + TEAMS[shooter.team].attackDir * 10;
    const targetY = clamp(aimY * 0.45 + cornerY * 0.55, PITCH.goalTop + 6, PITCH.goalBottom - 6);
    const angle = angleTo(this.ball.x, this.ball.y, targetX, targetY);
    const speed = TUNING.shotMinSpeed + (TUNING.shotMaxSpeed - TUNING.shotMinSpeed) * power;
    this.ball.owner = null;
    this.ball.intended = null;
    this.ball.isShot = true;
    this.ball.vx = Math.cos(angle) * speed;
    this.ball.vy = Math.sin(angle) * speed;
    this.ball.z = 6 + power * 16;
    this.ball.lastTouch = shooter.team;
    this.stats.shots[shooter.team] += 1;
    this.audio.shoot(power);
    this.say(pick(this.rng, COMMENTARY.shot));
  }

  attemptTackle(player) {
    if (player.tackleCooldown > 0 || player.stumble > 0) return;
    player.tackleCooldown = TUNING.tackleCooldown;
    const carrier = this.ball.owner;
    const lunge = 46;
    player.x += Math.cos(player.face) * lunge * 0.45;
    player.y += Math.sin(player.face) * lunge * 0.45;
    this.audio.tackle();
    if (carrier && carrier.team !== player.team &&
        distance(player.x, player.y, carrier.x, carrier.y) < TUNING.tackleRange + 14) {
      this.stats.tackles[player.team] += 1;
      this.ball.owner = player;
      this.ball.lastTouch = player.team;
      this.ball.isShot = false;
      carrier.stumble = 0.7;
      if (player.team === 0) {
        this.activeIndex = this.teamPlayers(0).indexOf(player);
        this.say(pick(this.rng, COMMENTARY.press));
      }
    } else if (!carrier && distance(player.x, player.y, this.ball.x, this.ball.y) < TUNING.tackleRange) {
      this.gainPossession(player);
    } else {
      player.stumble = 0.45; // lunged and missed: briefly out of the game
    }
  }

  gainPossession(player) {
    this.ball.owner = player;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.ball.isShot = false;
    this.ball.intended = null;
    this.ball.lastTouch = player.team;
    player.holdTimer = player.role === 'GK' ? 0.9 : 0;
    if (player.team === 0 && player.role !== 'GK') {
      this.activeIndex = this.teamPlayers(0).indexOf(player);
    }
  }

  // ---- AI ------------------------------------------------------------------

  updateAiPlayer(player, dt) {
    player.thinkTimer -= dt;
    const ball = this.ball;
    const myTeamHasBall = ball.owner && ball.owner.team === player.team;
    const iHaveBall = ball.owner === player;
    let target = null;
    let speedScale = 0.92;

    if (player.role === 'GK') {
      target = this.keeperTarget(player, dt);
      speedScale = 1.15;
    } else if (iHaveBall) {
      target = this.carrierTarget(player, dt);
      speedScale = 0.94;
    } else if (ball.intended === player) {
      target = { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12 };
      speedScale = 1.05;
    } else if (!ball.owner && this.isClosestToBall(player)) {
      target = { x: ball.x, y: ball.y };
      speedScale = 1.02;
    } else {
      target = this.formationTarget(player, myTeamHasBall);
      // The nearest defender presses the carrier; a second one contains.
      if (ball.owner && ball.owner.team !== player.team) {
        const rank = this.pressRank(player);
        if (rank === 0) { target = { x: ball.owner.x, y: ball.owner.y }; speedScale = 1.04; }
        if (rank === 1) {
          target = {
            x: (ball.owner.x + this.homePosition(player).x) / 2,
            y: (ball.owner.y + this.homePosition(player).y) / 2,
          };
        }
      }
      // Attacking runs: forwards and midfielders break beyond the ball.
      if (myTeamHasBall && (player.role === 'FW' || player.role === 'MF')) {
        const dir = TEAMS[player.team].attackDir;
        target.x += dir * 90;
        target.y += (player.homeY < 0.5 ? -1 : 1) * 26;
      }
    }

    this.movePlayerToward(player, target, dt, speedScale);

    // AI tackles when close enough to the carrier.
    if (ball.owner && ball.owner.team !== player.team && player.role !== 'GK' &&
        player.tackleCooldown <= 0 && player.stumble <= 0 &&
        distance(player.x, player.y, ball.owner.x, ball.owner.y) < TUNING.tackleRange) {
      const aggression = player.team === 1 ? this.difficulty.aiPress : 0.8;
      if (this.rng() < 0.38 * aggression) this.attemptTackle(player);
      else player.tackleCooldown = 0.5;
    }
  }

  formationTarget(player, myTeamHasBall) {
    const home = this.homePosition(player);
    const dir = TEAMS[player.team].attackDir;
    const ballShiftX = (this.ball.x - PITCH.centerX) * 0.3;
    const ballShiftY = (this.ball.y - PITCH.centerY) * 0.2;
    const push = myTeamHasBall ? dir * 64 : -dir * 34;
    return {
      x: clamp(home.x + ballShiftX + push, PITCH.left + 24, PITCH.right - 24),
      y: clamp(home.y + ballShiftY, PITCH.top + 26, PITCH.bottom - 26),
    };
  }

  pressRank(player) {
    const mates = this.teamPlayers(player.team).filter((p) => p.role !== 'GK');
    const sorted = [...mates].sort((a, b) =>
      distance(a.x, a.y, this.ball.x, this.ball.y) - distance(b.x, b.y, this.ball.x, this.ball.y));
    // The human's player does their own pressing; AI fills the next slots.
    const aiOnly = sorted.filter((p) => p !== this.activePlayer());
    return aiOnly.indexOf(player);
  }

  isClosestToBall(player) {
    const mates = this.teamPlayers(player.team).filter((p) => p.role !== 'GK' && p !== this.activePlayer());
    return mates.every((mate) =>
      distance(player.x, player.y, this.ball.x, this.ball.y) <=
      distance(mate.x, mate.y, this.ball.x, this.ball.y));
  }

  carrierTarget(player, dt) {
    const dir = TEAMS[player.team].attackDir;
    const goalX = dir > 0 ? PITCH.right : PITCH.left;
    const distToGoal = Math.abs(goalX - player.x);
    const nearestOpponent = Math.min(...this.teamPlayers(1 - player.team)
      .map((p) => distance(p.x, p.y, player.x, player.y)));

    if (player.thinkTimer <= 0) {
      player.thinkTimer = range(this.rng, 0.22, 0.4);
      if (distToGoal < 265 && Math.abs(player.y - PITCH.centerY) < 210) {
        const power = clamp(1 - distToGoal / 420, 0.45, 0.95) * this.difficulty.aiShot;
        this.shoot(player, goalX, PITCH.centerY + range(this.rng, -46, 46), power);
        return { x: player.x, y: player.y };
      }
      if (nearestOpponent < 78 && this.rng() < 0.72) {
        this.passBall(player, player.x + dir * 260, player.y + range(this.rng, -150, 150), this.rng() < 0.3);
        return { x: player.x, y: player.y };
      }
      if (this.rng() < 0.16) {
        this.passBall(player, player.x + dir * 200, player.y + range(this.rng, -220, 220), false);
        return { x: player.x, y: player.y };
      }
    }
    // Dribble toward goal, veering away from the closest presser.
    const weave = Math.sin(this.elapsed * 2.1 + player.number) * 52;
    return { x: player.x + dir * 180, y: clamp(PITCH.centerY + weave, PITCH.top + 50, PITCH.bottom - 50) };
  }

  keeperTarget(player, dt) {
    const dir = TEAMS[player.team].attackDir;
    const lineX = dir > 0 ? PITCH.left + 30 : PITCH.right - 30;
    if (this.ball.owner === player) {
      player.holdTimer -= dt;
      if (player.holdTimer <= 0) {
        const mates = this.teamPlayers(player.team).filter((p) => p.role === 'MF' || p.role === 'DF');
        const target = pick(this.rng, mates);
        this.passBall(player, target.x, target.y, false);
      }
      return { x: lineX + dir * 16, y: PITCH.centerY };
    }
    // A shot on its way: dive toward where it will cross the line.
    if (this.ball.isShot && !this.ball.owner &&
        Math.sign(this.ball.vx) === -dir && Math.abs(this.ball.vx) > 60) {
      const secondsToLine = Math.abs((lineX - this.ball.x) / this.ball.vx);
      if (secondsToLine < 1.1) {
        return {
          x: lineX + dir * 10,
          y: clamp(this.ball.y + this.ball.vy * secondsToLine,
            PITCH.goalTop - 20, PITCH.goalBottom + 20),
        };
      }
    }
    // Track the ball's height, step out as it gets closer.
    const ballDist = Math.abs(this.ball.x - lineX);
    const stepOut = clamp(120 - ballDist * 0.12, 0, 64);
    const y = clamp(
      PITCH.centerY + (this.ball.y - PITCH.centerY) * 0.8,
      PITCH.goalTop - 26, PITCH.goalBottom + 26,
    );
    return { x: lineX + dir * stepOut, y };
  }

  movePlayerToward(player, target, dt, speedScale) {
    if (!target) return;
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);
    const aiBoost = player.team === 1 ? this.difficulty.aiPace : 1;
    const base = player.role === 'GK' ? TUNING.keeperSpeed : TUNING.aiSpeed;
    const speed = base * player.pace * speedScale * aiBoost * (player.stumble > 0 ? 0.35 : 1);
    if (dist < 4) {
      player.vx *= 0.8;
      player.vy *= 0.8;
    } else {
      const step = Math.min(dist, speed * dt);
      player.vx = (dx / dist) * speed;
      player.vy = (dy / dist) * speed;
      player.x += (dx / dist) * step;
      player.y += (dy / dist) * step;
      player.face = Math.atan2(dy, dx);
      player.runPhase += dt * 11;
    }
    player.x = clamp(player.x, PITCH.left - 30, PITCH.right + 30);
    player.y = clamp(player.y, PITCH.top - 24, PITCH.bottom + 24);
  }

  // ---- ball physics and rules ----------------------------------------------

  updateBall(dt) {
    const ball = this.ball;
    if (ball.owner) {
      const owner = ball.owner;
      const dribble = TUNING.dribbleOffset + Math.hypot(owner.vx, owner.vy) * 0.03;
      ball.x = owner.x + Math.cos(owner.face) * dribble;
      ball.y = owner.y + Math.sin(owner.face) * dribble;
      ball.z = 0;
      ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 0.06;
      ball.trail = [];
      return;
    }
    this.updateBallLoose(dt, false);
  }

  updateBallLoose(dt, inNet) {
    const ball = this.ball;
    if (ball.owner) return;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const friction = Math.pow(TUNING.ballFriction, dt);
    ball.vx *= friction;
    ball.vy *= friction;
    ball.z = Math.max(0, ball.z - dt * 26);
    ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.05;
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 14) ball.trail.shift();
    if (inNet) return;

    this.checkPostsAndGoals();
    if (this.mode !== 'play') return;
    this.checkBallControl();
    if (this.ball.owner) return;
    this.checkOutOfBounds();
  }

  checkPostsAndGoals() {
    const ball = this.ball;
    const posts = [
      { x: PITCH.left, y: PITCH.goalTop }, { x: PITCH.left, y: PITCH.goalBottom },
      { x: PITCH.right, y: PITCH.goalTop }, { x: PITCH.right, y: PITCH.goalBottom },
    ];
    for (const post of posts) {
      if (distance(ball.x, ball.y, post.x, post.y) < 11 && Math.hypot(ball.vx, ball.vy) > 240) {
        ball.vx = -ball.vx * 0.72;
        ball.vy = (ball.y < post.y ? -1 : 1) * Math.abs(ball.vy) * 0.6 + range(this.rng, -60, 60);
        ball.x += ball.vx * 0.016;
        this.audio.post();
        this.say(pick(this.rng, COMMENTARY.post));
        this.crowdExcitement = 0.9;
        return;
      }
    }
    const inMouth = ball.y > PITCH.goalTop + 4 && ball.y < PITCH.goalBottom - 4;
    if (inMouth && ball.x < PITCH.left - 6) this.scoreGoal(1);
    else if (inMouth && ball.x > PITCH.right + 6) this.scoreGoal(0);
  }

  scoreGoal(team) {
    this.score[team] += 1;
    this.lastScorer = team;
    this.mode = 'goal';
    this.modeTimer = MATCH.goalCelebration;
    this.banner = team === 0 ? 'GOAL!' : 'HARBOUR SCORE';
    this.crowdExcitement = 1;
    this.audio.goal(team === 0);
    this.audio.whistle(1);
    this.say(pick(this.rng, COMMENTARY.goal));
    this.onStatus(`Goal. Lanterns ${this.score[0]}, Harbour ${this.score[1]}.`);
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: this.ball.x + range(this.rng, -30, 30),
        y: this.ball.y + range(this.rng, -60, 60),
        vx: range(this.rng, -190, 190),
        vy: range(this.rng, -260, -40),
        size: range(this.rng, 3, 7),
        color: pick(this.rng, ['#ffd166', '#0fb5a8', '#ffffff', '#ff5d5d', '#7ee8fa']),
        spin: range(this.rng, -9, 9),
        angle: this.rng() * Math.PI,
        life: range(this.rng, 1.4, 2.6),
      });
    }
  }

  checkBallControl() {
    const ball = this.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    for (const player of this.players) {
      const dist = distance(player.x, player.y, ball.x, ball.y);
      if (player.role === 'GK') {
        const reach = TUNING.keeperSaveRadius * (player.team === 1 ? this.difficulty.keeper : 1.05);
        if (dist < reach && ball.isShot && ball.lastTouch !== player.team) {
          if (speed > 760 && this.rng() < 0.35) {
            // Parried away into danger.
            ball.vx = -ball.vx * 0.35 + range(this.rng, -90, 90);
            ball.vy = (ball.y < PITCH.centerY ? -1 : 1) * range(this.rng, 160, 300);
            ball.isShot = false;
            this.audio.save();
            this.say(pick(this.rng, COMMENTARY.save));
            this.crowdExcitement = 0.95;
          } else {
            this.gainPossession(player);
            this.audio.save();
            this.say(pick(this.rng, COMMENTARY.save));
            this.crowdExcitement = 0.9;
          }
          return;
        }
        if (dist < TUNING.controlRadius && speed < 420) {
          this.gainPossession(player);
          return;
        }
        continue;
      }
      const isIntended = ball.intended === player;
      const radius = isIntended ? TUNING.controlRadius + 8 : TUNING.controlRadius - 4;
      if (dist < radius && (speed < 640 || isIntended)) {
        const wasInterception = ball.intended && ball.intended.team !== player.team;
        this.gainPossession(player);
        if (wasInterception) this.say('Cut out! The pass is intercepted.');
        return;
      }
      // A fast shot can deflect off a defender.
      if (dist < 15 && ball.isShot && ball.lastTouch !== player.team && speed > 500) {
        ball.vx *= -0.3;
        ball.vy += range(this.rng, -220, 220);
        ball.isShot = false;
        this.audio.bounce();
        this.say('Blocked! Bodies on the line.');
        return;
      }
    }
  }

  checkOutOfBounds() {
    const ball = this.ball;
    if (ball.y < PITCH.top - 8 || ball.y > PITCH.bottom + 8) {
      const throwTeam = 1 - ball.lastTouch;
      ball.y = clamp(ball.y, PITCH.top + 6, PITCH.bottom - 6);
      ball.x = clamp(ball.x, PITCH.left + 30, PITCH.right - 30);
      const taker = this.nearestOutfielder(throwTeam, ball.x, ball.y);
      taker.x = ball.x;
      taker.y = ball.y + (ball.y < PITCH.centerY ? 18 : -18);
      this.gainPossession(taker);
      this.restartTimer = 0.5;
      this.say(pick(this.rng, COMMENTARY.throwin));
      this.audio.whistle(1);
      return;
    }
    if (ball.x < PITCH.left - 10 || ball.x > PITCH.right + 10) {
      const defendingTeam = ball.x < PITCH.left ? 0 : 1;
      const attackingTeam = 1 - defendingTeam;
      if (ball.lastTouch === attackingTeam) {
        const keeper = this.teamPlayers(defendingTeam)[0];
        keeper.x = defendingTeam === 0 ? PITCH.left + 44 : PITCH.right - 44;
        keeper.y = PITCH.centerY;
        this.gainPossession(keeper);
        keeper.holdTimer = 1.0;
        this.say(pick(this.rng, COMMENTARY.goalkick));
      } else {
        const cornerX = ball.x < PITCH.left ? PITCH.left + 12 : PITCH.right - 12;
        const cornerY = ball.y < PITCH.centerY ? PITCH.top + 12 : PITCH.bottom - 12;
        const taker = this.nearestOutfielder(attackingTeam, cornerX, cornerY);
        taker.x = cornerX;
        taker.y = cornerY;
        taker.face = angleTo(cornerX, cornerY, PITCH.centerX, PITCH.centerY);
        this.gainPossession(taker);
        this.say(pick(this.rng, COMMENTARY.corner));
        this.crowdExcitement = 0.75;
      }
      this.restartTimer = 0.5;
      this.audio.whistle(1);
    }
  }

  nearestOutfielder(team, x, y) {
    const mates = this.teamPlayers(team).filter((p) => p.role !== 'GK');
    return mates.reduce((best, p) =>
      distance(p.x, p.y, x, y) < distance(best.x, best.y, x, y) ? p : best, mates[0]);
  }

  // ---- celebration and idle motion ------------------------------------------

  updateConfetti(dt) {
    for (const piece of this.confetti) {
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vy += 330 * dt;
      piece.vx *= 0.985;
      piece.angle += piece.spin * dt;
      piece.life -= dt;
    }
    this.confetti = this.confetti.filter((piece) => piece.life > 0);
  }

  celebrateScorers(dt) {
    for (const player of this.players) {
      if (player.team === this.lastScorer) {
        player.runPhase += dt * 13;
        player.y += Math.sin(player.runPhase) * 26 * dt;
      }
    }
  }

  idleCelebration(dt) {
    for (const player of this.players) {
      player.runPhase += dt * 2.2;
    }
  }

  // ---- staged scenes for screenshots (real renders of this same code) -------

  stageShot(name) {
    this.score = [0, 0];
    this.elapsed = 0;
    this.resetPositions(0);
    if (name === 'start') {
      this.mode = 'title';
      this.banner = '';
      this.say('Lantern League — midnight six-a-side.');
      return;
    }
    if (name === 'play') {
      this.mode = 'play';
      this.score = [2, 1];
      this.elapsed = MATCH.realSeconds * 0.7;
      this.stats = { shots: [7, 5], possession: [52, 41], passes: [64, 58], tackles: [9, 8] };
      const spots = [
        [150, 377], [330, 250], [345, 505], [585, 300], [700, 470], [905, 360],
        [1128, 377], [960, 235], [975, 520], [790, 285], [760, 500], [520, 395],
      ];
      this.players.forEach((player, i) => {
        player.x = spots[i][0];
        player.y = spots[i][1];
        player.face = player.team === 0 ? -0.15 : Math.PI + 0.2;
        player.runPhase = i * 1.3;
      });
      const carrier = this.teamPlayers(0)[5];
      this.ball.owner = carrier;
      this.ball.x = carrier.x + 19;
      this.ball.y = carrier.y - 3;
      this.ball.trail = [];
      this.activeIndex = 5;
      this.activePlayer().stamina = 0.62;
      this.shotCharge = 0.55;
      this.charging = true;
      this.crowdExcitement = 0.72;
      this.say('Juno drives at the last defender — the crowd rises!');
      return;
    }
    if (name === 'goal') {
      this.mode = 'goal';
      this.modeTimer = 2.2;
      this.score = [3, 1];
      this.elapsed = MATCH.realSeconds * 0.82;
      this.lastScorer = 0;
      this.banner = 'GOAL!';
      const spots = [
        [150, 377], [420, 260], [430, 500], [690, 320], [760, 455], [1010, 330],
        [1135, 430], [980, 240], [990, 525], [850, 300], [835, 490], [610, 390],
      ];
      this.players.forEach((player, i) => {
        player.x = spots[i][0];
        player.y = spots[i][1];
        player.face = player.team === 0 ? -0.3 : Math.PI;
        player.runPhase = i * 1.7;
      });
      this.ball.owner = null;
      this.ball.x = PITCH.right + 16;
      this.ball.y = PITCH.goalTop + 34;
      this.ball.vx = 120;
      this.ball.vy = 20;
      this.ball.trail = [
        { x: 1030, y: 335, z: 14 }, { x: 1085, y: 342, z: 12 },
        { x: 1135, y: 348, z: 9 }, { x: 1175, y: 351, z: 6 },
      ];
      for (let i = 0; i < 90; i++) {
        this.confetti.push({
          x: PITCH.right - 40 + range(this.rng, -150, 60),
          y: PITCH.centerY + range(this.rng, -150, 90),
          vx: range(this.rng, -60, 60), vy: range(this.rng, -40, 60),
          size: range(this.rng, 3, 7),
          color: pick(this.rng, ['#ffd166', '#0fb5a8', '#ffffff', '#ff5d5d', '#7ee8fa']),
          spin: 0, angle: this.rng() * Math.PI, life: 2,
        });
      }
      this.crowdExcitement = 1;
      this.say('GOAL! Juno buries it in the top corner!');
      return;
    }
    // end
    this.mode = 'fulltime';
    this.score = [3, 1];
    this.elapsed = MATCH.realSeconds;
    this.stats = { shots: [11, 8], possession: [58, 49], passes: [96, 84], tackles: [14, 12] };
    this.banner = 'FULL TIME';
    this.crowdExcitement = 0.95;
    this.say('The Lanterns take the night!');
  }
}
