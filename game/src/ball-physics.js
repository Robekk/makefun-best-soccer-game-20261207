// The ball: position, velocity, height (for lobs), spin and a fading trail
// so a fast ball reads at speed. Handles friction, pitch walls, goal posts
// and the net, and reports when it crosses a goal line inside the mouth.
import { BALL_R, GOAL_DEPTH, GOAL_MOUTH, PITCH, POST_R, clamp } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0, // height above the turf; a lobbed shot rises
    vz: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    spinRate: 0,
    trail: [], // recent {x, y} points, newest last
    lastKicker: null,
    restFrames: 0,
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.spinRate = 0;
  ball.trail.length = 0;
  ball.restFrames = 0;
}

export function kickBall(ball, angle, power, loft = 0, kicker = null) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = loft;
  ball.spinRate = (Math.random() - 0.5) * 14 + (power / 900) * 8;
  ball.lastKicker = kicker;
  ball.restFrames = 0;
}

/** Advance the ball one fixed step. Returns 'goal-home' | 'goal-away' | null. */
export function updateBall(ball, dt) {
  const speed = Math.hypot(ball.vx, ball.vy);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= 900 * dt; // gravity pulls a lob back down
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.vx *= 0.55; // landing bounce kills some pace
      ball.vy *= 0.55;
    }
  }
  // Rolling friction on the turf; air drag while lobbed.
  const drag = ball.z > 0 ? 0.35 : 1.15;
  const f = Math.max(0, 1 - drag * dt);
  ball.vx *= f;
  ball.vy *= f;
  if (speed < 8) {
    ball.vx = 0;
    ball.vy = 0;
    ball.restFrames++;
  } else {
    ball.restFrames = 0;
  }
  ball.spin += ball.spinRate * dt;

  // Trail: keep a point every step while moving fast, fade the old ones.
  if (speed > 260) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, life: 1 });
    if (ball.trail.length > 14) ball.trail.shift();
  }
  for (const p of ball.trail) p.life -= dt * 3.2;
  while (ball.trail.length > 0 && ball.trail[0].life <= 0) ball.trail.shift();

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const midY = PITCH.y + PITCH.h / 2;
  const mouthTop = midY - GOAL_MOUTH / 2;
  const mouthBottom = midY + GOAL_MOUTH / 2;
  const inMouth = ball.y > mouthTop + BALL_R && ball.y < mouthBottom - BALL_R;

  // Goal lines: inside the mouth the ball flies into the net; outside it
  // bounces off the wall. Net depth stops the ball inside the goal.
  if (ball.x - BALL_R < left) {
    if (inMouth && ball.z < 26) {
      if (ball.x < left - GOAL_DEPTH) {
        ball.x = left - GOAL_DEPTH;
        ball.vx = Math.abs(ball.vx) * 0.12;
        ball.vy *= 0.3;
      }
      if (ball.x < left - 4) return 'goal-away'; // away scores at the left goal
    } else {
      ball.x = left + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.x + BALL_R > right) {
    if (inMouth && ball.z < 26) {
      if (ball.x > right + GOAL_DEPTH) {
        ball.x = right + GOAL_DEPTH;
        ball.vx = -Math.abs(ball.vx) * 0.12;
        ball.vy *= 0.3;
      }
      if (ball.x > right + 4) return 'goal-home';
    } else {
      ball.x = right - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  // Touchlines always bounce.
  if (ball.y - BALL_R < top) {
    ball.y = top + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_R > bottom) {
    ball.y = bottom - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // Goal posts: small circles the ball pings off.
  for (const [px, py] of [
    [left, mouthTop],
    [left, mouthBottom],
    [right, mouthTop],
    [right, mouthBottom],
  ]) {
    const dx = ball.x - px;
    const dy = ball.y - py;
    const d = Math.hypot(dx, dy);
    const min = BALL_R + POST_R;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = px + nx * min;
      ball.y = py + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.7;
        ball.vy *= 0.7;
      }
    }
  }
  ball.x = clamp(ball.x, left - GOAL_DEPTH - 2, right + GOAL_DEPTH + 2);
  ball.y = clamp(ball.y, top - 4, bottom + 4);
  return null;
}

/** Draw the ball: shadow, trail, spinning pentagons, and a lob arc. */
export function drawBall(ctx, ball) {
  // Trail, oldest faintest.
  for (let i = 0; i < ball.trail.length; i++) {
    const p = ball.trail[i];
    const a = (p.life * 0.28 * (i / ball.trail.length)) || 0;
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.z * 0.6, BALL_R * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ground shadow shrinks as the ball rises.
  const shadowScale = Math.max(0.35, 1 - ball.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R * 0.9, BALL_R * shadowScale, BALL_R * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = ball.y - ball.z * 0.6;
  const r = BALL_R * (1 + ball.z / 500);
  ctx.fillStyle = '#fdfdf8';
  ctx.strokeStyle = '#1d1d26';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Spinning pentagon patches so the ball reads at speed.
  ctx.save();
  ctx.translate(ball.x, by);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#1d1d26';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
