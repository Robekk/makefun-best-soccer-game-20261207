// The scoreboard and match clock: always on screen, top centre, with the
// two team names, the score, the minute, and a small banner slot for
// GOAL! / FULL TIME / half-time messages.
import { MATCH_MINUTES, MATCH_SECONDS, TEAMS } from './config.js';

export function drawScoreboard(ctx, state) {
  const w = 600;
  const h = 46;
  const x = (1280 - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, sans-serif';
  // Home side, teal chip.
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, 26, 30, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('HAR', x + 21, y + 24);
  ctx.fillStyle = '#f4f1e6';
  ctx.textAlign = 'left';
  ctx.fillText('Lanterns', x + 42, y + 24);

  // Score, big and centred.
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, 1280 / 2, y + 23);

  // Away side, ember chip.
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.beginPath();
  ctx.roundRect(x + w - 34, y + 8, 26, 30, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('EMB', x + w - 21, y + 24);
  ctx.fillStyle = '#f4f1e6';
  ctx.textAlign = 'right';
  ctx.fillText('Rovers', x + w - 42, y + 24);

  // Clock chip, under the scoreboard.
  const minute = Math.min(MATCH_MINUTES, Math.floor((state.elapsed / MATCH_SECONDS) * MATCH_MINUTES));
  const label = state.phase === 'fulltime' ? "FULL TIME" : `${String(minute).padStart(2, '0')}'`;
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  ctx.beginPath();
  ctx.roundRect(1280 / 2 - 52, y + h + 4, 104, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 1280 / 2, y + h + 17);
}

/** A big centred banner: GOAL!, FULL TIME, kick-off countdown, etc. */
export function drawBanner(ctx, text, subtext, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Soft dark plate so the words read over the pitch.
  const w = 560;
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  ctx.beginPath();
  ctx.roundRect(1280 / 2 - w / 2, 300, w, 96, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(text, 1280 / 2, 332);
  if (subtext) {
    ctx.fillStyle = '#f4f1e6';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(subtext, 1280 / 2, 372);
  }
  ctx.restore();
}

/** The title screen: fixture, controls, and the two teams lined up below. */
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('HARBOR LIGHTS CUP  •  LANTERN PARK', 640, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('HARBOR LANTERNS', 640, 215);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#9fd8cf';
  ctx.fillText('vs', 640, 258);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER ROVERS', 640, 305);
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('A 90-minute derby under the lanterns. You are the Lanterns — teal shirts, yellow ring.', 640, 360);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move    •    SPACE — pass    •    Hold J or CLICK — charge & shoot', 640, 398);
  ctx.fillText('SHIFT — sprint (watch stamina)    •    P — pause    •    M — mute', 640, 424);
  const pulse = 0.65 + Math.sin(state.time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', 640, 478);
  ctx.globalAlpha = 1;
}

/** Full-time overlay: result, scorers, and the restart prompt. */
export function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const home = state.score.home;
  const away = state.score.away;
  const result = home > away ? 'THE LANTERNS TAKE THE DERBY!' : home < away ? 'THE ROVERS STEAL IT AT LANTERN PARK' : 'HONOURS EVEN UNDER THE LANTERNS';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(`${home}  -  ${away}`, 640, 280);
  ctx.fillStyle = '#f4f1e6';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(result, 640, 348);
  ctx.font = '17px system-ui, sans-serif';
  const scorers = state.scorers.length > 0 ? state.scorers.join('   •   ') : 'No goals — a goalless derby';
  ctx.fillText(`Scorers: ${scorers}`, 640, 392);
  ctx.fillStyle = '#9fd8cf';
  ctx.fillText('Harbor Lanterns vs Ember Rovers  •  Lantern Park  •  90 minutes', 640, 424);
  const pulse = 0.65 + Math.sin(state.time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER to play it again', 640, 480);
  ctx.globalAlpha = 1;
}

/** Small hint line at the bottom of the screen during play. */
export function drawHint(ctx, text) {
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  ctx.beginPath();
  ctx.roundRect(640 - 300, 692, 600, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#d7e8e2';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, 702);
}
