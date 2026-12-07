// Canvas rendering: a floodlit night stadium, striped pitch with full
// markings, two readable kits, the ball with its trail, scoreboard, clock,
// stamina and shot-power meters, commentary and match banners.

import { VIEW, PITCH, TEAMS, DIFFICULTY } from './config.js';
import { clamp } from './random.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = this.buildCrowd();
    this.time = 0;
  }

  buildCrowd() {
    // Deterministic crowd dots in the stands around the pitch.
    const dots = [];
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const colors = ['#ffd166', '#0fb5a8', '#f4f1de', '#ff5d5d', '#7ee8fa', '#e07a5f', '#81b29a'];
    for (let i = 0; i < 2600; i++) {
      const side = rand();
      let x;
      let y;
      if (side < 0.42) { x = rand() * VIEW.width; y = 8 + rand() * 92; }
      else if (side < 0.84) { x = rand() * VIEW.width; y = VIEW.height - 66 + rand() * 58; }
      else if (side < 0.92) { x = 6 + rand() * 66; y = 110 + rand() * 530; }
      else { x = VIEW.width - 72 + rand() * 66; y = 110 + rand() * 530; }
      dots.push({ x, y, color: colors[Math.floor(rand() * colors.length)], phase: rand() * Math.PI * 2 });
    }
    return dots;
  }

  resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(VIEW.width * scale * dpr);
    this.canvas.height = Math.round(VIEW.height * scale * dpr);
    this.canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
    this.canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
    this.canvas.style.left = `${Math.round((window.innerWidth - VIEW.width * scale) / 2)}px`;
    this.canvas.style.top = `${Math.round((window.innerHeight - VIEW.height * scale) / 2)}px`;
    this.canvas.style.position = 'fixed';
    this.pixelScale = scale * dpr;
  }

  draw(world, input, paused, muted) {
    this.time += 1 / 60;
    const ctx = this.ctx;
    ctx.setTransform(this.pixelScale, 0, 0, this.pixelScale, 0, 0);
    this.drawStadium(world);
    this.drawPitch();
    this.drawGoals();
    this.drawBallTrail(world);
    const sorted = [...world.players].sort((a, b) => a.y - b.y);
    for (const player of sorted) this.drawPlayer(world, player);
    this.drawBall(world);
    this.drawConfetti(world);
    this.drawScoreboard(world);
    if (world.mode === 'play' || world.mode === 'kickoff' || world.mode === 'goal') {
      this.drawMeters(world, input);
      this.drawCommentary(world);
    }
    if (world.mode === 'title') this.drawTitle(world);
    if (world.mode === 'fulltime') this.drawFullTime(world);
    if (world.banner && world.mode !== 'fulltime') this.drawBanner(world);
    if (paused) this.drawPaused();
    if (muted) this.drawMuted();
  }

  drawStadium(world) {
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#0a1626');
    sky.addColorStop(0.55, '#0d2136');
    sky.addColorStop(1, '#071018');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Stands.
    ctx.fillStyle = '#13273d';
    ctx.fillRect(0, 0, VIEW.width, 108);
    ctx.fillRect(0, VIEW.height - 72, VIEW.width, 72);
    ctx.fillRect(0, 108, 82, 540);
    ctx.fillRect(VIEW.width - 82, 108, 82, 540);
    ctx.fillStyle = 'rgba(255,209,102,0.16)';
    ctx.fillRect(0, 104, VIEW.width, 4);
    ctx.fillRect(0, VIEW.height - 76, VIEW.width, 4);

    // Crowd, bouncing harder as excitement rises.
    const bounce = 1 + world.crowdExcitement * 4.2;
    for (const dot of this.crowd) {
      const lift = Math.abs(Math.sin(this.time * (2.2 + world.crowdExcitement * 5) + dot.phase)) * bounce;
      ctx.fillStyle = dot.color;
      ctx.globalAlpha = 0.55 + world.crowdExcitement * 0.4;
      ctx.fillRect(dot.x, dot.y - lift, 3.4, 4.4);
    }
    ctx.globalAlpha = 1;

    // String lanterns over the stands — the club's namesake.
    for (let row = 0; row < 2; row++) {
      const y = row === 0 ? 26 : VIEW.height - 34;
      ctx.strokeStyle = 'rgba(255,209,102,0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 0; x <= VIEW.width; x += 32) {
        const sag = Math.sin((x / VIEW.width) * Math.PI * 6) * 7;
        if (x === 0) ctx.moveTo(x, y + sag);
        else ctx.lineTo(x, y + sag);
      }
      ctx.stroke();
      for (let x = 42; x < VIEW.width; x += 84) {
        const sag = Math.sin((x / VIEW.width) * Math.PI * 6) * 7;
        const glow = ctx.createRadialGradient(x, y + sag + 9, 1, x, y + sag + 9, 22);
        glow.addColorStop(0, 'rgba(255,190,80,0.85)');
        glow.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y + sag + 9, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffcf7d';
        ctx.beginPath();
        ctx.ellipse(x, y + sag + 9, 5.5, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Floodlight wash over the pitch.
    const wash = ctx.createRadialGradient(PITCH.centerX, PITCH.centerY, 120, PITCH.centerX, PITCH.centerY, 760);
    wash.addColorStop(0, 'rgba(255,244,200,0.13)');
    wash.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  drawPitch() {
    const ctx = this.ctx;
    const { left, right, top, bottom, width, height } = PITCH;
    // Mowing stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d7a4a' : '#196b40';
      ctx.fillRect(left + (width / stripes) * i, top, width / stripes + 1, height);
    }
    // Apron around the pitch.
    ctx.strokeStyle = '#14532f';
    ctx.lineWidth = 14;
    ctx.strokeRect(left - 7, top - 7, width + 14, height + 14);

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(left, top, width, height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, top);
    ctx.lineTo(PITCH.centerX, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [0, 1]) {
      const goalX = side === 0 ? left : right;
      const dir = side === 0 ? 1 : -1;
      // Penalty box and six-yard box.
      ctx.strokeRect(
        side === 0 ? goalX : goalX - 148, PITCH.centerY - 132, 148, 264,
      );
      ctx.strokeRect(
        side === 0 ? goalX : goalX - 58, PITCH.centerY - 66, 58, 132,
      );
      // Penalty spot and arc.
      const spotX = goalX + dir * 104;
      ctx.beginPath();
      ctx.arc(spotX, PITCH.centerY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(spotX, PITCH.centerY, 62, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95);
      ctx.stroke();
    }
    // Corner arcs and flags.
    for (const [cx, cy] of [[left, top], [right, top], [left, bottom], [right, bottom]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 20);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 20);
      ctx.lineTo(cx + 13, cy - 15);
      ctx.lineTo(cx, cy - 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 3;
    }
  }

  drawGoals() {
    const ctx = this.ctx;
    for (const side of [0, 1]) {
      const goalX = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? -1 : 1; // net extends away from the pitch
      const netX = goalX + dir * PITCH.goalDepth;
      // Net box with mesh.
      ctx.fillStyle = 'rgba(240,248,255,0.16)';
      ctx.fillRect(Math.min(goalX, netX), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
      ctx.strokeStyle = 'rgba(240,248,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const x = goalX + (dir * PITCH.goalDepth * i) / 4;
        ctx.beginPath();
        ctx.moveTo(x, PITCH.goalTop);
        ctx.lineTo(x, PITCH.goalBottom);
        ctx.stroke();
      }
      for (let i = 0; i <= 6; i++) {
        const y = PITCH.goalTop + ((PITCH.goalBottom - PITCH.goalTop) * i) / 6;
        ctx.beginPath();
        ctx.moveTo(goalX, y);
        ctx.lineTo(netX, y);
        ctx.stroke();
      }
      // Posts and bar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(goalX, PITCH.goalTop);
      ctx.lineTo(goalX, PITCH.goalBottom);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (const py of [PITCH.goalTop, PITCH.goalBottom]) {
        ctx.beginPath();
        ctx.arc(goalX, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawPlayer(world, player) {
    const ctx = this.ctx;
    const team = TEAMS[player.team];
    const isActive = player === world.activePlayer() && world.mode !== 'title';
    const running = Math.hypot(player.vx, player.vy) > 24;
    const bob = running ? Math.abs(Math.sin(player.runPhase)) * 3 : Math.sin(this.time * 2 + player.number) * 0.8;
    const celebrating = world.mode === 'goal' && player.team === world.lastScorer;
    const jump = celebrating ? Math.abs(Math.sin(player.runPhase)) * 9 : 0;
    const x = player.x;
    const y = player.y - bob - jump;

    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + 15, 15, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active-player ring and name.
    if (isActive) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 14, 19 + Math.sin(this.time * 6) * 2, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(player.x - 7, y - 40);
      ctx.lineTo(player.x + 7, y - 40);
      ctx.lineTo(player.x, y - 30);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(4,20,26,0.72)';
      const label = `${player.number} ${player.name}`;
      const w = ctx.measureText(label).width + 14;
      ctx.beginPath();
      ctx.roundRect(player.x - w / 2, y - 64, w, 19, 9);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(label, player.x, y - 50);
    }

    // Legs in stride.
    const stride = running ? Math.sin(player.runPhase) * 8 : 3;
    ctx.strokeStyle = team.skin[player.number % team.skin.length];
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 6);
    ctx.lineTo(x - 4 + stride, y + 16);
    ctx.moveTo(x + 4, y + 6);
    ctx.lineTo(x + 4 - stride, y + 16);
    ctx.stroke();
    // Boots.
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.ellipse(x - 4 + stride, y + 17, 5, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 4 - stride, y + 17, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shorts.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 2, 20, 11, 4);
    ctx.fill();

    // Shirt with a chest stripe in the trim colour.
    ctx.fillStyle = player.role === 'GK' ? '#ffd166' : team.shirt;
    ctx.beginPath();
    ctx.roundRect(x - 12, y - 20, 24, 21, 8);
    ctx.fill();
    ctx.fillStyle = player.role === 'GK' ? '#0b2e3d' : team.trim;
    ctx.fillRect(x - 12, y - 13, 24, 4.5);
    // Number on the back.
    ctx.fillStyle = player.role === 'GK' ? '#0b2e3d' : '#ffffff';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(player.number), x, y - 3);

    // Arms swinging opposite the legs (keeper gloves in white).
    const armSwing = running ? Math.sin(player.runPhase) * 6 : 2;
    ctx.strokeStyle = player.role === 'GK' ? '#ffd166' : team.shirtDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 16);
    ctx.lineTo(x - 16, y - 4 + armSwing * 0.6);
    ctx.moveTo(x + 11, y - 16);
    ctx.lineTo(x + 16, y - 4 - armSwing * 0.6);
    ctx.stroke();
    if (player.role === 'GK' || celebrating) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x - 16, y - 4 + armSwing * 0.6, 4, 0, Math.PI * 2);
      ctx.arc(x + 16, y - 4 - armSwing * 0.6, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head.
    ctx.fillStyle = team.skin[player.number % team.skin.length];
    ctx.beginPath();
    ctx.arc(x, y - 28, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.team === 0 ? '#263238' : '#4a2c1a';
    ctx.beginPath();
    ctx.arc(x, y - 31, 8.5, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  drawBallTrail(world) {
    const ctx = this.ctx;
    const trail = world.ball.trail;
    trail.forEach((point, i) => {
      const t = (i + 1) / trail.length;
      ctx.fillStyle = `rgba(255,255,255,${0.05 + t * 0.22})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y - point.z, 3 + t * 6, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawBall(world) {
    const ctx = this.ctx;
    const ball = world.ball;
    const y = ball.y - ball.z;
    // Shadow stays on the grass so a rising shot reads clearly.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 7, 9 - clamp(ball.z * 0.12, 0, 4), 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, y, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,40,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Pentagons, rotating with the ball's spin.
    ctx.fillStyle = '#17212b';
    for (let i = 0; i < 5; i++) {
      const angle = ball.spin + (i / 5) * Math.PI * 2;
      const px = ball.x + Math.cos(angle) * 5.6;
      const py = y + Math.sin(angle) * 5.6;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawConfetti(world) {
    const ctx = this.ctx;
    for (const piece of world.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.angle);
      ctx.globalAlpha = clamp(piece.life, 0, 1);
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawScoreboard(world) {
    const ctx = this.ctx;
    const cx = VIEW.width / 2;
    ctx.fillStyle = 'rgba(5,18,28,0.88)';
    ctx.strokeStyle = 'rgba(255,209,102,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 252, 14, 504, 58, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = '#0fb5a8';
    ctx.fillText('LANTERNS', cx - 168, 38);
    ctx.fillStyle = '#ff8a8a';
    ctx.fillText('HARBOUR', cx + 168, 38);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('six-a-side · floodlit', cx - 168, 58);
    ctx.fillText(DIFFICULTY[world.difficultyIndex].label, cx + 168, 58);

    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${world.score[0]} – ${world.score[1]}`, cx, 52);
    // Clock pill.
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.beginPath();
    ctx.roundRect(cx - 30, 54, 60, 17, 8);
    ctx.fillStyle = world.clockMinute >= 85 ? '#ff8a8a' : '#ffd166';
    ctx.fill();
    ctx.fillStyle = '#0b2e3d';
    ctx.fillText(world.clockText, cx, 67);
  }

  drawMeters(world, input) {
    const ctx = this.ctx;
    const me = world.activePlayer();
    const x = 96;
    const y = VIEW.height - 24;
    // Dark strip so meters and hints stay readable over the crowd.
    ctx.fillStyle = 'rgba(5,18,28,0.82)';
    ctx.fillRect(0, VIEW.height - 44, VIEW.width, 44);
    ctx.textAlign = 'left';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`${me.number} ${me.name} · stamina`, x, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(x, y, 190, 10, 5);
    ctx.fill();
    ctx.fillStyle = me.stamina > 0.3 ? '#0fb5a8' : '#ff5d5d';
    ctx.beginPath();
    ctx.roundRect(x, y, 190 * clamp(me.stamina, 0, 1), 10, 5);
    ctx.fill();

    if (world.charging) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText('SHOT POWER', x + 214, y - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.roundRect(x + 214, y, 150, 10, 5);
      ctx.fill();
      const gradient = ctx.createLinearGradient(x + 214, 0, x + 364, 0);
      gradient.addColorStop(0, '#ffd166');
      gradient.addColorStop(1, '#ff5d5d');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(x + 214, y, 150 * world.shotCharge, 10, 5);
      ctx.fill();
    }

    // Aim arrow from the carrier toward the mouse.
    if (world.ball.owner === me && world.mode === 'play') {
      ctx.strokeStyle = 'rgba(255,209,102,0.75)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(world.ball.x, world.ball.y);
      const dx = input.mouse.x - world.ball.x;
      const dy = input.mouse.y - world.ball.y;
      const len = Math.min(120, Math.hypot(dx, dy));
      const angle = Math.atan2(dy, dx);
      ctx.lineTo(world.ball.x + Math.cos(angle) * len, world.ball.y + Math.sin(angle) * len);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.textAlign = 'right';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fillText('WASD move · SHIFT sprint · J pass · L through/tackle · hold SPACE shoot · Q switch', VIEW.width - 96, y + 9);
  }

  drawCommentary(world) {
    if (!world.commentary) return;
    const ctx = this.ctx;
    ctx.font = '600 15px system-ui, sans-serif';
    const w = ctx.measureText(world.commentary).width + 36;
    const x = VIEW.width / 2 - w / 2;
    const y = PITCH.bottom + 6;
    ctx.fillStyle = 'rgba(5,18,28,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(world.commentary, VIEW.width / 2, y + 20);
  }

  drawBanner(world) {
    const ctx = this.ctx;
    const pulse = 1 + Math.sin(this.time * 7) * 0.03;
    ctx.save();
    ctx.translate(VIEW.width / 2, 210);
    ctx.scale(pulse, pulse);
    ctx.font = '900 76px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5,18,28,0.85)';
    ctx.strokeText(world.banner, 0, 0);
    ctx.fillStyle = world.banner === 'GOAL!' ? '#ffd166' : '#ffffff';
    ctx.fillText(world.banner, 0, 0);
    if (world.mode === 'goal') {
      ctx.font = '800 26px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.strokeText(`LANTERNS ${world.score[0]} – ${world.score[1]} HARBOUR`, 0, 44);
      ctx.fillText(`LANTERNS ${world.score[0]} – ${world.score[1]} HARBOUR`, 0, 44);
    }
    ctx.restore();
  }

  drawTitle(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,14,22,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    ctx.textAlign = 'center';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(5,18,28,0.9)';
    ctx.strokeText('LANTERN LEAGUE', cx, 196);
    const gradient = ctx.createLinearGradient(cx - 340, 0, cx + 340, 0);
    gradient.addColorStop(0, '#0fb5a8');
    gradient.addColorStop(0.5, '#ffd166');
    gradient.addColorStop(1, '#ff8a8a');
    ctx.fillStyle = gradient;
    ctx.fillText('LANTERN LEAGUE', cx, 196);
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Midnight six-a-side soccer · Lanterns vs Harbour', cx, 238);

    // Controls card.
    ctx.fillStyle = 'rgba(5,18,28,0.88)';
    ctx.strokeStyle = 'rgba(255,209,102,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 330, 272, 660, 218, 18);
    ctx.fill();
    ctx.stroke();
    const lines = [
      ['WASD / Arrows', 'move the highlighted player'],
      ['Mouse', 'aim passes and shots'],
      ['J or Left click', 'pass to a team-mate'],
      ['L or Right click', 'through ball · tackle when defending'],
      ['Hold SPACE, release', 'charge and shoot'],
      ['SHIFT', 'sprint (watch the stamina bar)'],
      ['Q', 'switch player · P pause · M mute'],
    ];
    ctx.font = '600 17px system-ui, sans-serif';
    lines.forEach(([key, action], i) => {
      const y = 306 + i * 27;
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffd166';
      ctx.fillText(key, cx - 18, y);
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(action, cx + 8, y);
    });

    ctx.textAlign = 'center';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const options = DIFFICULTY.map((d, i) =>
      `${i + 1} ${d.label}${i === world.difficultyIndex ? '  ●' : ''}`).join('      ');
    ctx.fillText(options, cx, 532);
    const blink = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = blink;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', cx, 586);
    ctx.globalAlpha = 1;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('Two real minutes, ninety on the clock. Most goals wins the night.', cx, 620);
  }

  drawFullTime(world) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,14,22,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    const [a, b] = world.score;
    ctx.textAlign = 'center';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5,18,28,0.9)';
    ctx.strokeText('FULL TIME', cx, 188);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('FULL TIME', cx, 188);
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`LANTERNS ${a} – ${b} HARBOUR`, cx, 256);
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillStyle = a > b ? '#0fb5a8' : a < b ? '#ff8a8a' : '#ffffff';
    ctx.fillText(a > b ? 'The Lanterns take the night!' : a < b ? 'Harbour spoil the party.' : 'Honours even under the lights.', cx, 298);

    const possessionTotal = Math.max(1, world.stats.possession[0] + world.stats.possession[1]);
    const rows = [
      ['Shots', world.stats.shots[0], world.stats.shots[1]],
      ['Passes', world.stats.passes[0], world.stats.passes[1]],
      ['Tackles won', world.stats.tackles[0], world.stats.tackles[1]],
      ['Possession', `${Math.round((world.stats.possession[0] / possessionTotal) * 100)}%`,
        `${Math.round((world.stats.possession[1] / possessionTotal) * 100)}%`],
    ];
    ctx.fillStyle = 'rgba(5,18,28,0.9)';
    ctx.strokeStyle = 'rgba(255,209,102,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 280, 332, 560, 196, 18);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 18px system-ui, sans-serif';
    rows.forEach(([label, home, away], i) => {
      const y = 374 + i * 42;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(label, cx, y);
      ctx.fillStyle = '#0fb5a8';
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.fillText(String(home), cx - 190, y);
      ctx.fillStyle = '#ff8a8a';
      ctx.fillText(String(away), cx + 190, y);
      ctx.font = '700 18px system-ui, sans-serif';
    });
    const blink = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = blink;
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER OR R FOR A REMATCH', cx, 592);
    ctx.globalAlpha = 1;
  }

  drawPaused() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,14,22,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 8);
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('P to resume · R to restart · M mute', VIEW.width / 2, VIEW.height / 2 + 34);
  }

  drawMuted() {
    const ctx = this.ctx;
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('MUTED (M)', VIEW.width - 24, 34);
  }
}
