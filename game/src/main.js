// Harbor Lights Cup — the match itself. Boot, the fixed-step loop, the
// state machine (title → play → goal → fulltime), passing and shooting,
// goal detection, and the ?scene= staging used for the screenshots.
// ?scene=start|play|goal|end (with &seed=N) stages that scene deterministically
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BALL_R, GOAL_DEPTH, KICK, MATCH_SECONDS, PITCH, PLAYER_R, SPEEDS, TEAMS, angleTo, clamp, dist } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SPRINT, createInput } from './input.js';
import { createBall, drawBall, kickBall, resetBall, updateBall } from './ball-physics.js';
import {
  attachBallToCarrier,
  createTeam,
  findBallWinner,
  keepInPitch,
  moveToward,
  nearestPlayer,
  separatePlayers,
  updateAiPlayer,
  updateStamina,
} from './players-ai.js';
import { drawPitch, drawPlayer } from './pitch.js';
import { createCrowd, drawCrowd, setCheer, updateCrowd } from './crowd.js';
import { drawBanner, drawFullTime, drawHint, drawScoreboard, drawTitle } from './scoreboard.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const random = createRandom(seed);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);

const state = {
  phase: 'title', // title | play | goal | fulltime | paused
  time: 0,
  elapsed: 0, // match seconds played
  score: { home: 0, away: 0 },
  scorers: [],
  goalBanner: 0, // seconds left of the GOAL! banner
  goalScorer: null,
  shotCharge: 0, // 0..1 while the shot button is held
  shotCharging: false,
  muted: false,
  crowd: createCrowd(random),
  ball: createBall(),
  home: createTeam('home', random),
  away: createTeam('away', random),
  controlled: null,
  pausedFrom: null,
};

function allPlayers() {
  return [...state.home.players, ...state.away.players];
}

function resetPositions(kickoffTeam) {
  for (const team of [state.home, state.away]) {
    for (const p of team.players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
      p.stamina = 100;
      p.dive = 0;
      p.facing = team.key === 'home' ? 0 : Math.PI;
    }
  }
  const kickoff = kickoffTeam === 'home' ? state.home.players[5] : state.away.players[5];
  resetBall(state.ball, PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  kickoff.hasBall = true;
  state.ball.lastKicker = kickoff;
  attachBallToCarrier(state.ball, kickoff);
  state.controlled = state.home.players[5];
}

function startMatch() {
  state.score = { home: 0, away: 0 };
  state.scorers = [];
  state.elapsed = 0;
  state.goalBanner = 0;
  state.goalScorer = null;
  resetPositions('home');
  state.phase = 'play';
  audio.unlock();
  audio.whistle();
  announce('Kick off! Harbor Lanterns against Ember Rovers.');
}

function onGoal(scoringTeam) {
  const other = scoringTeam === 'home' ? 'away' : 'home';
  state.score[scoringTeam]++;
  const scorer = state.ball.lastKicker;
  const name = scorer ? `${scorer.name} (${TEAMS[scoringTeam].short})` : 'Unknown';
  state.scorers.push(`${name} ${Math.floor((state.elapsed / MATCH_SECONDS) * 90)}'`);
  state.goalScorer = name;
  state.goalBanner = 2.6;
  state.phase = 'goal';
  setCheer(state.crowd, 1);
  audio.cheer(true);
  announce(`Goal! ${name} scores. ${TEAMS.home.short} ${state.score.home}, ${TEAMS.away.short} ${state.score.away}.`);
  // Clear possession so the kick-off reset is clean.
  for (const p of allPlayers()) p.hasBall = false;
}

function fullTime() {
  state.phase = 'fulltime';
  audio.whistle(true);
  setCheer(state.crowd, 0.5);
  const s = state.score;
  announce(
    s.home > s.away
      ? `Full time. Harbor Lanterns win ${s.home} to ${s.away}.`
      : s.home < s.away
        ? `Full time. Ember Rovers win ${s.away} to ${s.home}.`
        : `Full time. A ${s.home} all draw.`,
  );
}

function announce(text) {
  if (status) status.textContent = text;
}

/** Pick the best pass target: the teammate most in the direction faced. */
function pickPassTarget(passer) {
  const team = passer.team === 'home' ? state.home : state.away;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team.players) {
    if (mate === passer) continue;
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    if (d < 40) continue;
    const ang = angleTo(passer.x, passer.y, mate.x, mate.y);
    const facing = Math.cos(ang - passer.facing);
    // Prefer teammates ahead of the passer and upfield, penalise distance.
    const upfield = passer.team === 'home' ? (mate.x - passer.x) / PITCH.w : (passer.x - mate.x) / PITCH.w;
    const score = facing * 2 + upfield * 1.2 - d / 700;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function tryPass(player, origin) {
  const target = pickPassTarget(player);
  if (!target) return false;
  const ang = angleTo(player.x, player.y, target.x, target.y);
  const d = dist(player.x, player.y, target.x, target.y);
  const power = clamp(KICK.pass + d * 0.55, KICK.pass, KICK.passMax);
  kickBall(state.ball, ang, power, 0, player);
  player.hasBall = false;
  audio.pass();
  if (origin === 'human') announce(`${player.name} passes to ${target.name}.`);
  return true;
}

function tryShoot(player, origin, charge = 0.6, aim = null) {
  const goalX = player.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  let aimX = goalX;
  let aimY = goalY;
  if (aim) {
    aimX = aim.x;
    aimY = aim.y;
  } else {
    // Aim for a corner: far post when shooting from an angle.
    const corner = player.y < goalY ? goalY - 52 : goalY + 52;
    aimY = clamp(goalY + (corner - goalY) * 0.8, goalY - 60, goalY + 60);
  }
  const ang = angleTo(player.x, player.y, aimX, aimY);
  const power = KICK.shootMin + (KICK.shootMax - KICK.shootMin) * charge;
  const loft = 60 + charge * 260; // a charged shot rises and lobs
  kickBall(state.ball, ang, power, loft, player);
  player.hasBall = false;
  audio.kick(charge);
  if (origin === 'human') announce(`${player.name} shoots!`);
  return true;
}

/** The human's controlled player: movement, sprint, pass, charged shot. */
function updateControlled(dt) {
  const p = state.controlled;
  if (!p) return;
  const mv = input.moveVector();
  const wantSprint = input.isHeld(ACTION_SPRINT) && (mv.x !== 0 || mv.y !== 0);
  updateStamina(p, wantSprint, dt);
  const speed = (wantSprint && p.stamina > 12 ? SPEEDS.sprint : SPEEDS.walk) * p.speedBoost;
  p.x += mv.x * speed * dt;
  p.y += mv.y * speed * dt;
  if (mv.x !== 0 || mv.y !== 0) p.facing = Math.atan2(mv.y, mv.x);
  keepInPitch(p);

  if (p.hasBall) {
    if (input.wasPressed(ACTION_PASS)) {
      tryPass(p, 'human');
    } else if (input.wasPressed(ACTION_SHOOT) || input.mouse.clicked) {
      state.shotCharging = true;
      state.shotCharge = 0.05;
    }
  }
  if (state.shotCharging) {
    const holding = input.isHeld(ACTION_SHOOT) || input.mouse.down;
    if (holding) {
      state.shotCharge = Math.min(1, state.shotCharge + dt * 1.1);
    } else {
      const aim = input.mouse.clicked || state.shotCharge > 0.05 ? { x: input.mouse.x, y: input.mouse.y } : null;
      // Mouse aim only counts when the click was on the pitch; otherwise shoot at the goal.
      const onPitch = aim && aim.x > PITCH.x && aim.x < PITCH.x + PITCH.w && aim.y > PITCH.y && aim.y < PITCH.y + PITCH.h;
      tryShoot(p, 'human', Math.max(0.25, state.shotCharge), onPitch ? aim : null);
      state.shotCharging = false;
      state.shotCharge = 0;
    }
  }
}

/** One fixed step of the match. */
function update(dt) {
  state.time += dt;
  updateCrowd(state.crowd, dt, state.time);

  if (input.wasPressed(ACTION_MUTE)) {
    state.muted = !state.muted;
    announce(state.muted ? 'Sound muted.' : 'Sound on.');
  }
  if (input.wasPressed(ACTION_PAUSE) && (state.phase === 'play' || state.phase === 'paused')) {
    if (state.phase === 'play') {
      state.pausedFrom = 'play';
      state.phase = 'paused';
    } else {
      state.phase = state.pausedFrom || 'play';
    }
  }

  if (state.phase === 'title') {
    if (input.wasPressed(ACTION_CONFIRM) || input.mouse.clicked) {
      audio.unlock();
      audio.click();
      startMatch();
    }
    input.endFrame();
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.wasPressed(ACTION_CONFIRM)) startMatch();
    input.endFrame();
    return;
  }
  if (state.phase === 'paused') {
    input.endFrame();
    return;
  }
  if (state.phase === 'goal') {
    state.goalBanner -= dt;
    updateBall(state.ball, dt);
    if (state.goalBanner <= 0) {
      state.phase = 'play';
      resetPositions(state.score.home + state.score.away > 0 && state.ball.lastKicker?.team === 'home' ? 'away' : 'home');
    }
    input.endFrame();
    return;
  }

  // phase === 'play'
  state.elapsed += dt;
  if (state.elapsed >= MATCH_SECONDS) {
    state.elapsed = MATCH_SECONDS;
    fullTime();
    input.endFrame();
    return;
  }

  // Who controls the ball: the human's nearest outfield player to it.
  const carrier = allPlayers().find((p) => p.hasBall);
  if (!carrier || carrier.team !== 'home') {
    const next = nearestPlayer(state.home, state.ball.x, state.ball.y, true);
    if (next && next !== state.controlled) state.controlled = next;
  } else {
    state.controlled = carrier;
  }

  updateControlled(dt);

  // AI for everyone except the controlled player.
  for (const p of allPlayers()) {
    if (p === state.controlled) continue;
    updateAiPlayer(p, {
      ball: state.ball,
      controlled: state.controlled,
      myTeam: p.team === 'home' ? state.home : state.away,
      oppTeam: p.team === 'home' ? state.away : state.home,
      tryShoot: (pl) => tryShoot(pl, 'ai'),
      tryPass: (pl) => tryPass(pl, 'ai'),
    }, dt);
    keepInPitch(p);
  }
  separatePlayers(allPlayers());

  // Ball: carried, or free and contestable.
  if (carrier) {
    attachBallToCarrier(state.ball, carrier);
  } else {
    const goal = updateBall(state.ball, dt);
    if (goal === 'goal-home') onGoal('home');
    else if (goal === 'goal-away') onGoal('away');
    if (state.phase === 'play') {
      const winner = findBallWinner(allPlayers(), state.ball);
      if (winner) {
        winner.hasBall = true;
        state.ball.lastKicker = winner;
        state.ball.vx = 0;
        state.ball.vy = 0;
        if (winner.team === 'away') audio.kick(0.3);
      }
    }
  }

  input.endFrame();
}

function render() {
  ctx.clearRect(0, 0, 1280, 720);
  // Sky-blue surround behind the stands.
  ctx.fillStyle = '#274b63';
  ctx.fillRect(0, 0, 1280, 720);
  drawCrowd(ctx, state.crowd, state.time);
  drawPitch(ctx, state.time);

  // Players, sorted so lower ones draw over higher ones.
  const players = [...allPlayers()].sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, { controlled: p === state.controlled && state.phase === 'play' });
  drawBall(ctx, state.ball);

  drawScoreboard(ctx, state);

  if (state.phase === 'title') {
    drawTitle(ctx, state);
  } else if (state.phase === 'goal') {
    drawBanner(ctx, 'GOAL!', state.goalScorer ? `${state.goalScorer} scores` : '', Math.min(1, state.goalBanner));
  } else if (state.phase === 'fulltime') {
    drawFullTime(ctx, state);
  } else if (state.phase === 'paused') {
    drawBanner(ctx, 'PAUSED', 'Press P to resume');
  } else if (state.phase === 'play') {
    if (state.shotCharging) {
      // Shot power bar above the shooter.
      const p = state.controlled;
      const bw = 64;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - bw / 2 - 1, p.y - 34, bw + 2, 10);
      ctx.fillStyle = state.shotCharge > 0.75 ? '#ff5a3c' : '#ffe14d';
      ctx.fillRect(p.x - bw / 2, p.y - 33, bw * state.shotCharge, 8);
    }
    const hint =
      state.elapsed < 6
        ? 'WASD move  •  SPACE pass  •  Hold J / click to charge a shot  •  SHIFT sprint'
        : state.controlled?.hasBall
          ? `${state.controlled.name} has the ball — SPACE to pass, hold J to shoot`
          : 'Win the ball back — your ringed player is the one you control';
    drawHint(ctx, hint);
  }
}

/** Fixed-step loop with a frame cap so a hidden tab never replays minutes. */
let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  acc += elapsed;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  render();
  requestAnimationFrame(frame);
}

// ---- Screenshot staging -------------------------------------------------
// Each scene sets up a deterministic, readable moment and paints it.
function stageScene(name) {
  if (name === 'start') {
    resetPositions('home');
    state.phase = 'title';
    state.elapsed = 0;
  } else if (name === 'play') {
    resetPositions('home');
    state.phase = 'play';
    state.elapsed = 24; // 24th minute
    // A pass in flight: Lanterns midfielder hits a through ball upfield.
    const passer = state.home.players[3];
    const receiver = state.home.players[5];
    passer.x = PITCH.x + PITCH.w * 0.42;
    passer.y = PITCH.y + PITCH.h * 0.62;
    receiver.x = PITCH.x + PITCH.w * 0.66;
    receiver.y = PITCH.y + PITCH.h * 0.4;
    state.away.players[4].x = PITCH.x + PITCH.w * 0.55;
    state.away.players[4].y = PITCH.y + PITCH.h * 0.55;
    state.away.players[2].x = PITCH.x + PITCH.w * 0.6;
    state.away.players[2].y = PITCH.y + PITCH.h * 0.3;
    resetBall(state.ball, passer.x + 30, passer.y - 20);
    kickBall(state.ball, angleTo(state.ball.x, state.ball.y, receiver.x, receiver.y), 560, 0, passer);
    state.controlled = receiver;
    // Let the ball travel so the trail reads.
    for (let i = 0; i < 26; i++) updateBall(state.ball, STEP);
    setCheer(state.crowd, 0.3);
  } else if (name === 'goal') {
    resetPositions('home');
    state.phase = 'goal';
    state.elapsed = 57;
    state.score = { home: 1, away: 0 };
    state.scorers = ["Finn (HAR) 57'"];
    state.goalScorer = 'Finn (HAR)';
    state.goalBanner = 2.6;
    resetBall(state.ball, PITCH.x + PITCH.w + GOAL_DEPTH - 8, PITCH.y + PITCH.h / 2 + 18);
    state.ball.vx = 30;
    state.ball.vy = 0;
    setCheer(state.crowd, 1);
    state.crowd.cheer = 0.95;
    state.home.players[5].x = PITCH.x + PITCH.w * 0.82;
    state.home.players[5].y = PITCH.y + PITCH.h * 0.62;
    state.away.players[0].x = PITCH.x + PITCH.w - 60;
    state.away.players[0].y = PITCH.y + PITCH.h / 2 + 40;
  } else if (name === 'end') {
    resetPositions('home');
    state.phase = 'fulltime';
    state.elapsed = MATCH_SECONDS;
    state.score = { home: 2, away: 1 };
    state.scorers = ["Finn (HAR) 23'", "Wren (HAR) 57'", "Bram (EMB) 71'"];
  }
  render();
  render();
  window.__shotReady = true;
}

resetPositions('home');
state.controlled = state.home.players[5];

// Expose a small read-only handle for the headless play-test.
window.__game = {
  state,
  startMatch,
  get score() {
    return state.score;
  },
  get phase() {
    return state.phase;
  },
  get elapsed() {
    return state.elapsed;
  },
};

if (scene) {
  stageScene(scene);
} else {
  requestAnimationFrame(frame);
}
