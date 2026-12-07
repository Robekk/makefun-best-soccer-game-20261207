// The crowd: four stands of tiny fans around the pitch. Each fan is a dot
// with a home-team or away-team colour; when the cheer level rises (a goal,
// a big save) they bounce in a wave that sweeps along the stand.
import { PITCH, VIEW_H, VIEW_W } from './config.js';

const STAND_COLORS = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f4f1e6', '#ff8c42', '#8ecae6', '#e07a5f'];

export function createCrowd(random) {
  const fans = [];
  const rows = [
    { x0: PITCH.x - 20, x1: PITCH.x + PITCH.w + 20, y: 34, count: 150 }, // top stand
    { x0: PITCH.x - 20, x1: PITCH.x + PITCH.w + 20, y: 62, count: 150 },
    { x0: PITCH.x - 20, x1: PITCH.x + PITCH.w + 20, y: VIEW_H - 34, count: 150 }, // bottom stand
    { x0: PITCH.x - 20, x1: PITCH.x + PITCH.w + 20, y: VIEW_H - 62, count: 150 },
    { x0: 22, x1: 66, y: 0, count: 0 }, // left stand handled by column loop below
  ];
  for (const row of rows.slice(0, 4)) {
    for (let i = 0; i < row.count; i++) {
      const t = i / (row.count - 1);
      fans.push({
        x: row.x0 + t * (row.x1 - row.x0),
        y: row.y + random() * 8,
        color: STAND_COLORS[Math.floor(random() * STAND_COLORS.length)],
        phase: random() * Math.PI * 2,
        wave: t, // position along the stand, for the cheer wave
      });
    }
  }
  // Left and right stands: vertical columns of fans.
  for (const x of [26, 54, VIEW_W - 26, VIEW_W - 54]) {
    for (let i = 0; i < 46; i++) {
      const t = i / 45;
      fans.push({
        x: x + random() * 8,
        y: PITCH.y + t * PITCH.h,
        color: STAND_COLORS[Math.floor(random() * STAND_COLORS.length)],
        phase: random() * Math.PI * 2,
        wave: t,
      });
    }
  }
  return { fans, cheer: 0, cheerTarget: 0 };
}

export function setCheer(crowd, level) {
  crowd.cheerTarget = Math.max(crowd.cheerTarget, level);
}

export function updateCrowd(crowd, dt, time) {
  // Cheer decays back to a low murmur after the moment passes.
  const target = Math.max(0.12, crowd.cheerTarget);
  crowd.cheer += (target - crowd.cheer) * Math.min(1, dt * 2.2);
  crowd.cheerTarget = Math.max(0.12, crowd.cheerTarget - dt * 0.25);
  void time;
}

/** Draw the stands and every fan; the bounce amplitude follows the cheer. */
export function drawCrowd(ctx, crowd, time) {
  // Stand boards.
  ctx.fillStyle = '#1e2a3a';
  ctx.fillRect(0, 0, VIEW_W, 88);
  ctx.fillRect(0, VIEW_H - 88, VIEW_W, 88);
  ctx.fillRect(0, 88, 88, VIEW_H - 176);
  ctx.fillRect(VIEW_W - 88, 88, 88, VIEW_H - 176);
  // Advertising boards between stands and pitch.
  ctx.fillStyle = '#f4f1e6';
  ctx.fillRect(PITCH.x - 8, PITCH.y - 8, PITCH.w + 16, 5);
  ctx.fillRect(PITCH.x - 8, PITCH.y + PITCH.h + 3, PITCH.w + 16, 5);
  ctx.fillStyle = '#0f5132';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOR LIGHTS CUP  •  LANTERN PARK  •  MAKE.FUN', PITCH.x + PITCH.w / 2, PITCH.y - 5.5);

  for (const fan of crowd.fans) {
    // Idle sway plus a cheer wave travelling along the stand.
    const wave = Math.sin(time * 9 - fan.wave * 14) * crowd.cheer * 7;
    const bob = Math.sin(time * 2.4 + fan.phase) * 1.2 + wave;
    const r = 3.4 + crowd.cheer * 0.8;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y + bob * 0.4, r, 0, Math.PI * 2);
    ctx.fill();
    // Arms up when the cheer peaks.
    if (crowd.cheer > 0.55) {
      ctx.strokeStyle = fan.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fan.x - 3, fan.y + bob * 0.4 - 1);
      ctx.lineTo(fan.x - 5, fan.y + bob * 0.4 - 7);
      ctx.moveTo(fan.x + 3, fan.y + bob * 0.4 - 1);
      ctx.lineTo(fan.x + 5, fan.y + bob * 0.4 - 7);
      ctx.stroke();
    }
  }
}
