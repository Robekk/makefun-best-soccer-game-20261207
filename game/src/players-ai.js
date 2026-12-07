// Players: formations, the controlled player, AI teammates that shape moves,
// pressing opponents, dribbling, and goalkeeper AI that tracks the ball and
// rushes a close shot. One player = one job: hold a shape, press, or carry.
import {
  BALL_R,
  FORMATION,
  KICK,
  PITCH,
  PLAYER_NAMES,
  PLAYER_R,
  SPEEDS,
  STAMINA,
  TEAMS,
  angleTo,
  clamp,
  dist,
  lerp,
} from './config.js';

export function createTeam(teamKey, random) {
  const team = TEAMS[teamKey];
  const players = FORMATION.map(([fx, fy], i) => {
    const x = PITCH.x + (team.attackX === 1 ? fx : 1 - fx) * PITCH.w;
    const y = PITCH.y + fy * PITCH.h;
    return {
      team: teamKey,
      index: i,
      role: i === 0 ? 'GK' : i <= 2 ? 'DF' : i <= 4 ? 'MF' : 'FW',
      name: PLAYER_NAMES[teamKey][i],
      number: i + 1,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      facing: team.attackX === 1 ? 0 : Math.PI,
      stamina: STAMINA.max,
      hasBall: false,
      sprinting: false,
      speedBoost: 1,
      dive: 0, // goalkeeper dive timer, 0 = not diving
      diveDir: 0,
    };
  });
  return { key: teamKey, team, players, random };
}

export function formationAnchor(player, ball, teamKey) {
  // Anchors drift toward the ball so the shape stays compact and alive.
  const attackX = TEAMS[teamKey].attackX;
  const pull = 0.22;
  const tx = lerp(player.homeX, ball.x, pull);
  const ty = lerp(player.homeY, ball.y, pull * 0.7);
  // Forwards push up when their team has the ball.
  const push = ball.lastKicker && ball.lastKicker.team === teamKey ? 42 : 0;
  return { x: clamp(tx + attackX * push * (player.role === 'FW' ? 1 : 0.4), PITCH.x + 14, PITCH.x + PITCH.w - 14), y: clamp(ty, PITCH.y + 14, PITCH.y + PITCH.h - 14) };
}

export function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  player.vx = (dx / d) * s;
  player.vy = (dy / d) * s;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.facing = Math.atan2(player.vy, player.vx);
}

export function nearestPlayer(team, x, y, excludeGk = false) {
  let best = null;
  let bestD = Infinity;
  for (const p of team.players) {
    if (excludeGk && p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function teamHasBall(ball) {
  return ball.lastKicker ? ball.lastKicker.team : null;
}

/** Steer one AI player for a step. `controlled` is the human's player. */
export function updateAiPlayer(player, ctx, dt) {
  const { ball, controlled, myTeam, oppTeam } = ctx;
  const speed = SPEEDS.ai * player.speedBoost;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);

  if (player.role === 'GK') {
    updateGoalkeeper(player, ctx, dt);
    return;
  }

  const myNearest = nearestPlayer(myTeam, ball.x, ball.y, true);
  const iAmNearest = myNearest === player;
  const weHaveIt = teamHasBall(ball) === player.team;

  if (player.hasBall) {
    // Carry: dribble upfield, pass if a presser is close, shoot if in range.
    const goalX = player.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    const goalY = PITCH.y + PITCH.h / 2;
    const dGoal = dist(player.x, player.y, goalX, goalY);
    const presser = nearestPlayer(oppTeam, player.x, player.y, true);
    const pressD = presser ? dist(presser.x, presser.y, player.x, player.y) : 999;
    if (dGoal < 250 && Math.abs(player.y - goalY) < 170) {
      ctx.tryShoot(player, 'ai');
    } else if (pressD < 46 && Math.random() < 0.06) {
      ctx.tryPass(player, 'ai');
    } else {
      // Dribble toward goal, veering away from the nearest presser.
      let ang = angleTo(player.x, player.y, goalX, goalY);
      if (presser && pressD < 90) ang += (player.y < presser.y ? -1 : 1) * 0.55;
      player.x += Math.cos(ang) * SPEEDS.ai * 0.82 * dt;
      player.y += Math.sin(ang) * SPEEDS.ai * 0.82 * dt;
      player.facing = ang;
      keepInPitch(player);
    }
    return;
  }

  if (weHaveIt) {
    if (iAmNearest) {
      // Nearest outfield teammate supports the carrier: offer a lane.
      const carrier = myTeam.players.find((p) => p.hasBall);
      if (carrier) {
        const tx = clamp(carrier.x + (player.team === 'home' ? 90 : -90), PITCH.x + 14, PITCH.x + PITCH.w - 14);
        const ty = clamp(carrier.y + (player.index % 2 === 0 ? -110 : 110), PITCH.y + 14, PITCH.y + PITCH.h - 14);
        moveToward(player, tx, ty, speed, dt);
      }
    } else {
      const a = formationAnchor(player, ball, player.team);
      moveToward(player, a.x, a.y, speed * 0.85, dt);
    }
    return;
  }

  // We don't have it: nearest presses the carrier, the rest hold a shape
  // that cuts passing lanes between the ball and our goal.
  if (iAmNearest && ballSpeed < 500) {
    const lead = 0.12; // chase where the ball is going, not where it was
    moveToward(player, ball.x + ball.vx * lead, ball.y + ball.vy * lead, speed * 1.06, dt);
  } else {
    const a = formationAnchor(player, ball, player.team);
    const goalX = player.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
    const goalY = PITCH.y + PITCH.h / 2;
    const gx = lerp(a.x, goalX, 0.18);
    const gy = lerp(a.y, goalY, 0.18);
    moveToward(player, gx, gy, speed * 0.9, dt);
  }
  void controlled;
}

export function updateGoalkeeper(gk, ctx, dt) {
  const { ball } = ctx;
  const myGoalX = gk.team === 'home' ? PITCH.x + 10 : PITCH.x + PITCH.w - 10;
  const midY = PITCH.y + PITCH.h / 2;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const dBall = dist(gk.x, gk.y, ball.x, ball.y);

  // Track the ball along the line, staying a step off it.
  const trackY = clamp(midY + (ball.y - midY) * 0.42, midY - 62, midY + 62);
  if (gk.dive > 0) {
    gk.dive -= dt;
    gk.y += gk.diveDir * 320 * dt;
    gk.y = clamp(gk.y, PITCH.y + 12, PITCH.y + PITCH.h - 12);
    return;
  }
  // A fast ball heading for our goal: dive across it.
  const headingAtUs =
    (gk.team === 'home' && ball.vx < -260 && ball.x < PITCH.x + 320) ||
    (gk.team === 'away' && ball.vx > 260 && ball.x > PITCH.x + PITCH.w - 320);
  if (headingAtUs && ballSpeed > 300 && dBall < 330) {
    gk.dive = 0.42;
    gk.diveDir = ball.y > gk.y ? 1 : -1;
    return;
  }
  // Rush out a little when the ball is close and slow.
  if (dBall < 130 && ballSpeed < 240) {
    const rushX = gk.team === 'home' ? myGoalX + 46 : myGoalX - 46;
    moveToward(gk, rushX, ball.y, SPEEDS.gk, dt);
    return;
  }
  moveToward(gk, myGoalX, trackY, SPEEDS.gk * 0.9, dt);
}

export function keepInPitch(player) {
  player.x = clamp(player.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  player.y = clamp(player.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

/** Separate overlapping players so the pack never stacks into one dot. */
export function separatePlayers(allPlayers) {
  for (let i = 0; i < allPlayers.length; i++) {
    for (let j = i + 1; j < allPlayers.length; j++) {
      const a = allPlayers[i];
      const b = allPlayers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 + 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        keepInPitch(a);
        keepInPitch(b);
      }
    }
  }
}

/** The ball sticks to its carrier's feet while dribbled. */
export function attachBallToCarrier(ball, carrier) {
  const ax = Math.cos(carrier.facing);
  const ay = Math.sin(carrier.facing);
  ball.x = carrier.x + ax * (PLAYER_R + BALL_R - 2);
  ball.y = carrier.y + ay * (PLAYER_R + BALL_R - 2);
  ball.vx = carrier.vx * 0.9;
  ball.vy = carrier.vy * 0.9;
  ball.z = 0;
}

/** Who, if anyone, can trap the ball right now. */
export function findBallWinner(allPlayers, ball) {
  if (ball.z > 26) return null; // a lobbed ball flies over heads
  let best = null;
  let bestD = Infinity;
  for (const p of allPlayers) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < PLAYER_R + BALL_R + 4 && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Stamina: sprint drains it, jogging recovers it, exhaustion locks sprint. */
export function updateStamina(player, sprinting, dt) {
  if (sprinting && player.stamina > STAMINA.exhaustedAt) {
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
    player.sprinting = true;
  } else {
    player.sprinting = false;
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.recover * dt);
  }
  player.speedBoost = player.stamina < STAMINA.exhaustedAt ? 0.86 : 1;
}

export { KICK };
