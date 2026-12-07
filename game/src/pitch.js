// The pitch: mowing stripes, chalk markings, goals with nets, and the
// players and ball drawn on it. Everything is canvas vector art — no images.
import { GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_R, TEAMS, clamp } from './config.js';

export function drawPitch(ctx, time) {
  const { x, y, w, h } = PITCH;
  const midX = x + w / 2;
  const midY = y + h / 2;

  // Turf with mowing stripes.
  ctx.fillStyle = '#2f9e4f';
  ctx.fillRect(x, y, w, h);
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes, h);
  }
  // Subtle grass speckle.
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 90; i++) {
    const gx = x + ((i * 137.5) % w);
    const gy = y + ((i * 89.3) % h);
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Chalk markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(midX, y);
  ctx.lineTo(midX, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(midX, midY, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    // Penalty box and six-yard box.
    ctx.strokeRect(Math.min(gx, gx + dir * 150), midY - 175, 150, 350);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), midY - 105, 62, 210);
    // Penalty spot and arc.
    const spotX = gx + dir * 108;
    ctx.beginPath();
    ctx.arc(spotX, midY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, midY, 92, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs: only the quarter inside the pitch (canvas y points down).
    const corners =
      side === 0
        ? [
            [gx, y, 0, Math.PI / 2],
            [gx, y + h, -Math.PI / 2, 0],
          ]
        : [
            [gx, y, Math.PI / 2, Math.PI],
            [gx, y + h, Math.PI, (Math.PI * 3) / 2],
          ];
    for (const [cx, cy, a0, a1] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a1);
      ctx.stroke();
    }
  }

  drawGoal(ctx, x - GOAL_DEPTH, midY, -1, time);
  drawGoal(ctx, x + w, midY, 1, time);
}

function drawGoal(ctx, gx, midY, dir, time) {
  const top = midY - GOAL_MOUTH / 2;
  const bottom = midY + GOAL_MOUTH / 2;
  const depth = GOAL_DEPTH;
  // Net: translucent white mesh behind the mouth.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(dir < 0 ? gx : gx, top, depth, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const ny = top + (GOAL_MOUTH / 6) * i;
    ctx.beginPath();
    ctx.moveTo(gx, ny);
    ctx.lineTo(gx + dir * depth, ny);
    ctx.stroke();
  }
  for (let i = 0; i <= 3; i++) {
    const nx = gx + dir * (depth / 3) * i;
    ctx.beginPath();
    ctx.moveTo(nx, top);
    ctx.lineTo(nx, bottom);
    ctx.stroke();
  }
  // Posts and crossbar, bright white with a soft shadow.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx, top);
  ctx.lineTo(gx, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, top);
  ctx.lineTo(gx + dir * depth, top);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(gx, bottom);
  ctx.lineTo(gx + dir * depth, bottom);
  ctx.stroke();
  // Post caps catch the light.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(gx, top, 4, 0, Math.PI * 2);
  ctx.arc(gx, bottom, 4, 0, Math.PI * 2);
  ctx.fill();
  void time;
}

/** Draw one player: shadow, kit circle, number, facing tick, control ring. */
export function drawPlayer(ctx, player, opts = {}) {
  const team = TEAMS[player.team];
  const { x, y } = player;
  const r = PLAYER_R;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.85, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring for the human's player.
  if (opts.controlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(x, y - r - 13);
    ctx.lineTo(x - 5, y - r - 5);
    ctx.lineTo(x + 5, y - r - 5);
    ctx.closePath();
    ctx.fill();
  }
  // Kit: shirt circle with a darker band, then shorts hint.
  ctx.fillStyle = team.shirt;
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.45, r * 0.55, 0, Math.PI);
  ctx.fill();
  // Facing tick so direction reads.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(player.facing) * (r + 4), y + Math.sin(player.facing) * (r + 4));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), x, y - 1);
  // Stamina bar under the controlled player, or a tired one.
  if (opts.controlled || player.stamina < 35) {
    const bw = 30;
    const bx = x - bw / 2;
    const by = y + r + 7;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = player.stamina < 35 ? '#ff5a3c' : '#7ee787';
    ctx.fillRect(bx, by, bw * clamp(player.stamina / 100, 0, 1), 4);
  }
  // Goalkeeper dive tilt.
  if (player.role === 'GK' && player.dive > 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(player.diveDir * 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(player.diveDir * 0, 0);
    ctx.stroke();
    ctx.restore();
  }
}
