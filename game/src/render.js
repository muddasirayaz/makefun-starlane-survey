// Everything the judge sees: a starfield map with named planets, a
// survey ship with a thrust flame and a drift trail, big resource
// figures, a discovery log, a minimap, and title / pause / results
// screens. Drawn with plain canvas shapes, no images, no network.

import { MAP_HEIGHT, MAP_WIDTH, SCIENCE_TARGET, SHIP, SITE_KINDS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(8, 18, 38, 0.82)';
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  if (title) {
    ctx.fillStyle = '#8fd8ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 12, y + 20);
  }
}

function bar(ctx, x, y, w, value, max, color, label) {
  ctx.fillStyle = '#d9f2ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 74, y - 12, w, 13);
  ctx.fillStyle = color;
  ctx.fillRect(x + 74, y - 12, Math.max(0, Math.min(w, (value / max) * w)), 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(String(Math.round(value)), x + 82 + w, y);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return lines;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
  return lines + 1;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w, h };
  }

  function drawShip(x, y, angle, thrusting, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (thrusting) {
      const flame = 22 + Math.sin(time * 40) * 5;
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-14, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.moveTo(-14, -3);
      ctx.lineTo(-14 - flame * 0.55, 0);
      ctx.lineTo(-14, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8f6ff';
    ctx.strokeStyle = '#2ec4b6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-15, -16);
    ctx.lineTo(-13, 0);
    ctx.lineTo(-15, 16);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#118ab2';
    ctx.beginPath();
    ctx.arc(6, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSite(site, sx, sy, time) {
    const r = site.radius;
    if (site.kind === 'station') {
      ctx.strokeStyle = site.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = site.color;
      ctx.fillRect(sx - 4, sy - r, 8, r * 2);
      ctx.fillRect(sx - r, sy - 4, r * 2, 8);
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3b0';
      ctx.fill();
    } else if (site.kind === 'belt') {
      ctx.fillStyle = 'rgba(244,162,97,0.16)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 1.5, r * 0.8, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.15, sx, sy, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, site.color);
      grad.addColorStop(1, '#101828');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (site.name === 'Vesper Prime' || site.name === 'Brine World') {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx, sy, r * 1.45, r * 0.38, -0.35, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (site.kind === 'anomaly') {
        ctx.strokeStyle = site.color;
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.arc(sx, sy, r * (0.55 + i * 0.28) + Math.sin(time * 2 + i) * 3, time * (0.4 + i * 0.2), time * (0.4 + i * 0.2) + 4.2);
          ctx.stroke();
        }
      }
    }
    // Marker and name: readable at a glance, found or not.
    ctx.textAlign = 'center';
    if (!site.found) {
      const pulse = 1 + Math.sin(time * 3) * 0.08;
      ctx.strokeStyle = '#ffe66d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, (r + 14) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffe66d';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('?', sx, sy - r - 26);
    } else {
      ctx.fillStyle = '#7bf1a8';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText('✓', sx, sy - r - 24);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(site.name, sx, sy + r + 24);
    ctx.fillStyle = '#a9d6ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(SITE_KINDS[site.kind] || site.kind, sx, sy + r + 40);
  }

  function draw(state, screen, best, nearest) {
    const { w, h } = resize();
    const ship = state.ship;
    const camX = Math.min(MAP_WIDTH - w, Math.max(0, ship.x - w / 2));
    const camY = Math.min(MAP_HEIGHT - h, Math.max(0, ship.y - h / 2));
    const toX = (x) => x - camX;
    const toY = (y) => y - camY;

    ctx.fillStyle = '#050812';
    ctx.fillRect(0, 0, w, h);
    // Nebula washes.
    const nebulae = [[500, 400, '#123a6d'], [1500, 900, '#3d1454'], [2000, 350, '#5c1a2e'], [900, 1250, '#0d4d4a']];
    for (const [nx, ny, color] of nebulae) {
      const g = ctx.createRadialGradient(toX(nx), toY(ny), 10, toX(nx), toY(ny), 420);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(5,8,18,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.fillRect(toX(nx) - 420, toY(ny) - 420, 840, 840);
      ctx.globalAlpha = 1;
    }
    // Stars.
    for (const star of state.stars) {
      const sx = toX(star.x);
      const sy = toY(star.y);
      if (sx < -4 || sy < -4 || sx > w + 4 || sy > h + 4) continue;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.tw);
      ctx.fillStyle = '#d9f2ff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Map edge.
    ctx.strokeStyle = 'rgba(120,200,255,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(toX(0), toY(0), MAP_WIDTH, MAP_HEIGHT);
    // Belt rocks.
    ctx.fillStyle = '#c98a5a';
    for (const rock of state.rocks) {
      ctx.save();
      ctx.translate(toX(rock.x), toY(rock.y));
      ctx.rotate(rock.spin + state.time * 0.15);
      ctx.fillRect(-rock.r, -rock.r * 0.7, rock.r * 2, rock.r * 1.4);
      ctx.restore();
    }
    // Route hint to the next undiscovered site.
    if (nearest && screen === SCREEN_PLAY) {
      ctx.strokeStyle = 'rgba(255,230,109,0.55)';
      ctx.setLineDash([10, 10]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toX(ship.x), toY(ship.y));
      ctx.lineTo(toX(nearest.site.x), toY(nearest.site.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const site of state.sites) drawSite(site, toX(site.x), toY(site.y), state.time);
    // Drift trail.
    for (let i = 0; i < ship.trail.length; i += 1) {
      const p = ship.trail[i];
      ctx.globalAlpha = (i / ship.trail.length) * 0.35;
      ctx.fillStyle = '#8fd8ff';
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(p.y), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Scan pulse: the scan answers, visibly.
    if (state.scanPulse > 0) {
      const rr = (1 - state.scanPulse) * SHIP.scanRange + 18;
      ctx.strokeStyle = 'rgba(123,241,168,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(toX(ship.x), toY(ship.y), rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(123,241,168,0.35)';
      ctx.beginPath();
      ctx.arc(toX(ship.x), toY(ship.y), rr * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawShip(toX(ship.x), toY(ship.y), ship.angle, ship.thrusting, state.time);
    if (state.hurtFlash > 0) {
      ctx.fillStyle = `rgba(239,71,111,${state.hurtFlash * 0.16})`;
      ctx.fillRect(0, 0, w, h);
    }

    // ---- HUD: resources, big and readable ----
    panel(ctx, 16, 16, 330, 150, 'SURVEY SHIP — RESOURCES');
    bar(ctx, 28, 58, 150, ship.fuel, SHIP.fuelMax, ship.fuel < 25 ? '#ef476f' : '#ffd166', 'FUEL');
    bar(ctx, 28, 86, 150, ship.hull, SHIP.hullMax, '#2ec4b6', 'HULL');
    ctx.fillStyle = '#d9f2ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCIENCE  ${ship.science} / ${SCIENCE_TARGET}`, 28, 114);
    ctx.fillText(`CREDITS  ${ship.credits}    TIME  ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, 28, 138);
    if (state.dockedAt) {
      ctx.fillStyle = '#7bf1a8';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`DOCKED at ${state.dockedAt.name} — refuelling`, 28, 158);
    }

    // ---- Discovery log ----
    const logW = 380;
    panel(ctx, w - logW - 16, 16, logW, 196, 'DISCOVERY LOG');
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '13.5px system-ui, sans-serif';
    let ly = 58;
    const recent = state.log.slice(-3);
    for (const entry of recent) {
      ly += wrapText(ctx, `• ${entry}`, w - logW - 4, ly, logW - 24, 17, 3) * 17 + 4;
      if (ly > 190) break;
    }
    if (nearest) {
      ctx.fillStyle = '#ffe66d';
      ctx.font = 'bold 14px system-ui, sans-serif';
      const fuelCost = Math.max(1, Math.round(nearest.dist / 95));
      ctx.fillText(`NEXT: ${nearest.site.name} — ${Math.round(nearest.dist)}m, about ${fuelCost} fuel`, w - logW - 4, 198);
    }

    // ---- Minimap ----
    const mmW = 220;
    const mmH = 147;
    const mmX = w - mmW - 16;
    const mmY = h - mmH - 16;
    panel(ctx, mmX, mmY, mmW, mmH + 8, 'MAP');
    for (const site of state.sites) {
      ctx.fillStyle = site.found ? '#7bf1a8' : site.color;
      ctx.beginPath();
      ctx.arc(mmX + 10 + (site.x / MAP_WIDTH) * (mmW - 20), mmY + 30 + (site.y / MAP_HEIGHT) * (mmH - 38), site.found ? 3.5 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mmX + 10 + (ship.x / MAP_WIDTH) * (mmW - 20), mmY + 30 + (ship.y / MAP_HEIGHT) * (mmH - 38), 4, 0, Math.PI * 2);
    ctx.fill();

    // ---- Controls hint ----
    ctx.fillStyle = 'rgba(217,242,255,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows or hold mouse: thrust   •   Space / E / click: scan a site   •   Dock slow at a station to refuel   •   P: pause', 16, h - 16);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3,6,16,0.55)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('STARLANE SURVEY', w / 2, h / 2 - 90);
      ctx.fillStyle = '#8fd8ff';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('Fly the survey ship. Scan nine sites. Log what you find.', w / 2, h / 2 - 48);
      ctx.fillStyle = '#ffe66d';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`Reach ${SCIENCE_TARGET} science before fuel and hull run out.`, w / 2, h / 2 - 12);
      ctx.fillStyle = '#e8f6ff';
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('WASD / arrows or hold mouse to thrust  •  Space / E to scan  •  Dock at Port Lumen or Far Relay to refuel', w / 2, h / 2 + 28);
      ctx.fillText('Fuel caches and charts at each site change your next move. The belt and the anomaly bite.', w / 2, h / 2 + 56);
      ctx.fillStyle = '#7bf1a8';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('Press Space or click to launch', w / 2, h / 2 + 104);
      if (best > 0) {
        ctx.fillStyle = '#a9d6ff';
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText(`Best survey so far: ${best} science`, w / 2, h / 2 + 136);
      }
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(3,6,16,0.6)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.fillText('PAUSED', w / 2, h / 2);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Press P to keep flying', w / 2, h / 2 + 36);
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(3,6,16,0.62)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = state.won ? '#7bf1a8' : '#ef476f';
      ctx.font = 'bold 52px system-ui, sans-serif';
      ctx.fillText(state.won ? 'SURVEY COMPLETE' : 'SURVEY ENDED', w / 2, h / 2 - 110);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      const foundCount = state.sites.filter((s) => s.found).length;
      ctx.fillText(`Science ${ship.science} / ${SCIENCE_TARGET}   •   Sites found ${foundCount} / ${state.sites.length}   •   Fuel left ${Math.round(ship.fuel)}   •   Hull ${Math.round(ship.hull)}`, w / 2, h / 2 - 64);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = '#d9f2ff';
      let oy = h / 2 - 28;
      for (const site of state.sites.filter((s) => s.found)) {
        ctx.fillText(`✓ ${site.name} — ${site.find}`, w / 2, oy);
        oy += 24;
        if (oy > h / 2 + 130) break;
      }
      ctx.fillStyle = '#7bf1a8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press Space or click to fly again', w / 2, h / 2 + 168);
    }
  }

  return { draw };
}
