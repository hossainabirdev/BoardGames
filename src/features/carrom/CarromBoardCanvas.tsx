import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  BASELINE_MAX,
  BASELINE_MIN,
  BASELINE_OFFSET,
  BOARD_SIZE,
  COIN_RADIUS,
  INNER_MAX,
  INNER_MIN,
  MAX_SHOT_POWER,
  MIN_SHOT_POWER,
  POCKETS,
  POCKET_RADIUS,
  STRIKER_RADIUS,
  type CarromFrameCoin,
  type CarromShotParams,
} from '../../engines/carrom/carromPhysics';
import type { CarromPlayer } from '../../engines/carrom/carromRules';

interface CarromBoardCanvasProps {
  coins: readonly CarromFrameCoin[];
  strikerPos: { x: number; y: number };
  activeSide: CarromPlayer['baselineSide'];
  interactive: boolean;
  showAimGuide: boolean;
  onTapBaseline: (normalizedOffset: number) => void;
  onShoot: (shot: CarromShotParams) => void;
}

interface AimDragState {
  pointerId: number;
  startX: number;
  startY: number;
  pullX: number;
  pullY: number;
  angleRad: number;
  power: number;
  isValidShot: boolean;
  wasBaselineCandidate: boolean;
  baselineNorm: number;
}

const MAX_PULL_DISTANCE = 175;
const MIN_PULL_DISTANCE = 20;

function clientToBoardCoords(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const scaleX = BOARD_SIZE / Math.max(1, rect.width);
  const scaleY = BOARD_SIZE / Math.max(1, rect.height);
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

interface RaycastResult {
  endX: number;
  endY: number;
  hitCoin: CarromFrameCoin | null;
  targetPathEnd: { x: number; y: number } | null;
  strikerDeflectEnd: { x: number; y: number } | null;
  bounceEnd: { x: number; y: number } | null;
}

function raycastPreview(
  startX: number,
  startY: number,
  angleRad: number,
  coins: readonly CarromFrameCoin[],
): RaycastResult {
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);

  let minT = 760;
  let wallNormalX = 0;
  let wallNormalY = 0;

  const minB = INNER_MIN + STRIKER_RADIUS;
  const maxB = INNER_MAX - STRIKER_RADIUS;
  if (dx > 0.0001) {
    const t = (maxB - startX) / dx;
    if (t < minT) {
      minT = t;
      wallNormalX = -1;
      wallNormalY = 0;
    }
  }
  if (dx < -0.0001) {
    const t = (minB - startX) / dx;
    if (t < minT) {
      minT = t;
      wallNormalX = 1;
      wallNormalY = 0;
    }
  }
  if (dy > 0.0001) {
    const t = (maxB - startY) / dy;
    if (t < minT) {
      minT = t;
      wallNormalX = 0;
      wallNormalY = -1;
    }
  }
  if (dy < -0.0001) {
    const t = (minB - startY) / dy;
    if (t < minT) {
      minT = t;
      wallNormalX = 0;
      wallNormalY = 1;
    }
  }

  let hitCoin: CarromFrameCoin | null = null;
  const combinedR = COIN_RADIUS + STRIKER_RADIUS;

  for (const c of coins) {
    if (c.pocketed || c.kind === 'striker') continue;
    const fx = startX - c.x;
    const fy = startY - c.y;
    const b = 2 * (fx * dx + fy * dy);
    const cVal = fx * fx + fy * fy - combinedR * combinedR;
    const disc = b * b - 4 * cVal;
    if (disc < 0) continue;
    const sqrtD = Math.sqrt(disc);
    const t = (-b - sqrtD) / 2;
    if (t > 0 && t < minT) {
      minT = t;
      hitCoin = c;
    }
  }

  const endX = startX + dx * minT;
  const endY = startY + dy * minT;

  let targetPathEnd: { x: number; y: number } | null = null;
  let strikerDeflectEnd: { x: number; y: number } | null = null;
  let bounceEnd: { x: number; y: number } | null = null;

  if (hitCoin) {
    const nx = hitCoin.x - endX;
    const ny = hitCoin.y - endY;
    const nLen = Math.hypot(nx, ny) || 1;
    const ux = nx / nLen;
    const uy = ny / nLen;
    targetPathEnd = {
      x: hitCoin.x + ux * 190,
      y: hitCoin.y + uy * 190,
    };

    const dot = dx * ux + dy * uy;
    const tx = dx - dot * ux;
    const ty = dy - dot * uy;
    const tLen = Math.hypot(tx, ty);
    if (tLen > 0.12) {
      strikerDeflectEnd = {
        x: endX + (tx / tLen) * 85,
        y: endY + (ty / tLen) * 85,
      };
    }
  } else if (wallNormalX !== 0 || wallNormalY !== 0) {
    const rdx = wallNormalX !== 0 ? -dx : dx;
    const rdy = wallNormalY !== 0 ? -dy : dy;
    bounceEnd = {
      x: endX + rdx * 170,
      y: endY + rdy * 170,
    };
  }

  return {
    endX,
    endY,
    hitCoin,
    targetPathEnd,
    strikerDeflectEnd,
    bounceEnd,
  };
}

function drawBoard(
  ctx: CanvasRenderingContext2D,
  coins: readonly CarromFrameCoin[],
  strikerPos: { x: number; y: number },
  activeSide: CarromPlayer['baselineSide'],
  interactive: boolean,
  showAimGuide: boolean,
  aim: AimDragState | null,
) {
  ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  // 1. Rich Rosewood Cabinet Outer Frame
  const frameGrad = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
  frameGrad.addColorStop(0, '#4f2414');
  frameGrad.addColorStop(0.45, '#2b1208');
  frameGrad.addColorStop(1, '#472011');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 36);
  ctx.fill();

  // Warm Gold Bevel Edge around Playing Surface
  ctx.strokeStyle = 'rgba(244, 198, 122, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(
    INNER_MIN - 5,
    INNER_MIN - 5,
    INNER_MAX - INNER_MIN + 10,
    INNER_MAX - INNER_MIN + 10,
    22,
  );
  ctx.stroke();

  // 2. Lacquered Amber-Mahogany Playing Surface (matching Carrom Card Art)
  const surfaceGrad = ctx.createRadialGradient(
    BOARD_SIZE / 2,
    BOARD_SIZE / 2,
    40,
    BOARD_SIZE / 2,
    BOARD_SIZE / 2,
    BOARD_SIZE * 0.68,
  );
  surfaceGrad.addColorStop(0, '#d98a4a');
  surfaceGrad.addColorStop(0.55, '#bd642d');
  surfaceGrad.addColorStop(1, '#8d3f18');
  ctx.fillStyle = surfaceGrad;
  ctx.beginPath();
  ctx.roundRect(INNER_MIN, INNER_MIN, INNER_MAX - INNER_MIN, INNER_MAX - INNER_MIN, 18);
  ctx.fill();

  // Subtle Mahogany Wood-Grain Streaks
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(INNER_MIN, INNER_MIN, INNER_MAX - INNER_MIN, INNER_MAX - INNER_MIN, 18);
  ctx.clip();
  ctx.strokeStyle = 'rgba(65, 22, 6, 0.14)';
  ctx.lineWidth = 2;
  for (let y = INNER_MIN + 18; y < INNER_MAX; y += 22) {
    ctx.beginPath();
    ctx.moveTo(INNER_MIN, y);
    ctx.bezierCurveTo(
      BOARD_SIZE * 0.33,
      y + (y % 44 === 0 ? 5 : -5),
      BOARD_SIZE * 0.66,
      y - (y % 44 === 0 ? 5 : -5),
      INNER_MAX,
      y,
    );
    ctx.stroke();
  }
  ctx.restore();

  // 3. Ornate Central Compass Mandala
  const cx = BOARD_SIZE / 2;
  const cy = BOARD_SIZE / 2;

  // Soft amber glow behind Queen pit
  const centerGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 94);
  centerGlow.addColorStop(0, 'rgba(255, 226, 165, 0.38)');
  centerGlow.addColorStop(1, 'rgba(255, 226, 165, 0)');
  ctx.fillStyle = centerGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1f120b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fbe3b5';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 79, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point crimson & obsidian geometric star
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const aNext = a + Math.PI / 8;
    const outerR = i % 2 === 0 ? 78 : 56;
    ctx.fillStyle = i % 2 === 0 ? '#be123c' : '#1f120b';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    ctx.lineTo(cx + Math.cos(aNext) * 20, cy + Math.sin(aNext) * 20);
    ctx.closePath();
    ctx.fill();
  }

  // Radiant Queen Circle
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(cx, cy, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 4. Four Cream-Gold & Obsidian Baselines
  const drawBaseline = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    isHorizontal: boolean,
    isActive: boolean,
  ) => {
    const bandHalf = 14;
    ctx.strokeStyle = isActive ? '#fef08a' : '#26140c';
    ctx.lineWidth = isActive ? 3.2 : 2.2;

    if (isHorizontal) {
      ctx.beginPath();
      ctx.moveTo(x1, y1 - bandHalf);
      ctx.lineTo(x2, y2 - bandHalf);
      ctx.moveTo(x1, y1 + bandHalf);
      ctx.lineTo(x2, y2 + bandHalf);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x1 - bandHalf, y1);
      ctx.lineTo(x2 - bandHalf, y2);
      ctx.moveTo(x1 + bandHalf, y1);
      ctx.lineTo(x2 + bandHalf, y2);
      ctx.stroke();
    }

    for (const pt of [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
    ]) {
      ctx.fillStyle = isActive ? '#facc15' : '#dc2626';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, bandHalf, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isActive ? '#fef9c3' : '#1c0f08';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };

  drawBaseline(BASELINE_MIN, BOARD_SIZE - BASELINE_OFFSET, BASELINE_MAX, BOARD_SIZE - BASELINE_OFFSET, true, activeSide === 'bottom');
  drawBaseline(BASELINE_MIN, BASELINE_OFFSET, BASELINE_MAX, BASELINE_OFFSET, true, activeSide === 'top');
  drawBaseline(BASELINE_OFFSET, BASELINE_MIN, BASELINE_OFFSET, BASELINE_MAX, false, activeSide === 'left');
  drawBaseline(BOARD_SIZE - BASELINE_OFFSET, BASELINE_MIN, BOARD_SIZE - BASELINE_OFFSET, BASELINE_MAX, false, activeSide === 'right');

  // Diagonal arrows pointing toward corner pockets
  ctx.strokeStyle = 'rgba(28, 15, 8, 0.72)';
  ctx.lineWidth = 2;
  for (const p of POCKETS) {
    const dirX = p.x < cx ? -1 : 1;
    const dirY = p.y < cy ? -1 : 1;
    const ax1 = cx + dirX * 145;
    const ay1 = cy + dirY * 145;
    const ax2 = p.x - dirX * 52;
    const ay2 = p.y - dirY * 52;
    ctx.beginPath();
    ctx.moveTo(ax1, ay1);
    ctx.lineTo(ax2, ay2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(ax2, ay2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.strokeStyle = '#1c0f08';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // 5. Four Corner Pockets with Woven Mesh Texture
  for (const p of POCKETS) {
    ctx.fillStyle = '#1d0d06';
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS + 4, 0, Math.PI * 2);
    ctx.fill();

    const pGrad = ctx.createRadialGradient(p.x - 4, p.y - 4, 3, p.x, p.y, POCKET_RADIUS);
    pGrad.addColorStop(0, '#040302');
    pGrad.addColorStop(0.85, '#120a06');
    pGrad.addColorStop(1, '#3a1e12');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Subtle pocket net mesh lines
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(180, 145, 110, 0.22)';
    ctx.lineWidth = 1;
    for (let d = -POCKET_RADIUS; d <= POCKET_RADIUS; d += 7) {
      ctx.beginPath();
      ctx.moveTo(p.x + d, p.y - POCKET_RADIUS);
      ctx.lineTo(p.x + d, p.y + POCKET_RADIUS);
      ctx.moveTo(p.x - POCKET_RADIUS, p.y + d);
      ctx.lineTo(p.x + POCKET_RADIUS, p.y + d);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Lathe-Turned Glossy Coins (Ivory White, Deep Walnut Black, Glowing Ruby Queen)
  for (const c of coins) {
    if (c.pocketed || c.kind === 'striker') continue;

    ctx.fillStyle = 'rgba(15, 7, 3, 0.36)';
    ctx.beginPath();
    ctx.arc(c.x + 2.8, c.y + 4, COIN_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    const coinGrad = ctx.createRadialGradient(
      c.x - 5,
      c.y - 5,
      2,
      c.x,
      c.y,
      COIN_RADIUS,
    );

    if (c.kind === 'white') {
      coinGrad.addColorStop(0, '#ffffff');
      coinGrad.addColorStop(0.6, '#f6e8cb');
      coinGrad.addColorStop(1, '#c8ab77');
    } else if (c.kind === 'black') {
      coinGrad.addColorStop(0, '#5a3d2e');
      coinGrad.addColorStop(0.55, '#2b1911');
      coinGrad.addColorStop(1, '#110905');
    } else {
      coinGrad.addColorStop(0, '#fda4af');
      coinGrad.addColorStop(0.45, '#f43f5e');
      coinGrad.addColorStop(1, '#9f1239');
    }

    ctx.fillStyle = coinGrad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, COIN_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle =
      c.kind === 'white'
        ? '#8f7245'
        : c.kind === 'black'
          ? '#070302'
          : '#ffe4e6';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner lathe rings
    ctx.strokeStyle =
      c.kind === 'white'
        ? 'rgba(160, 120, 68, 0.5)'
        : c.kind === 'black'
          ? 'rgba(214, 178, 134, 0.35)'
          : 'rgba(255, 241, 242, 0.72)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(c.x, c.y, COIN_RADIUS * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(c.x, c.y, COIN_RADIUS * 0.28, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 7. Determine Striker Render Coordinates
  const animatedStriker = coins.find((c) => c.kind === 'striker');
  const shouldDrawStriker = animatedStriker ? !animatedStriker.pocketed : true;
  const sx = animatedStriker ? animatedStriker.x : strikerPos.x;
  const sy = animatedStriker ? animatedStriker.y : strikerPos.y;

  // 8. Carrom-Pool Precision Target Aim & Deflection Preview
  if (aim && interactive) {
    const powerColor =
      aim.power > 0.78 ? '#fb7185' : aim.power > 0.45 ? '#facc15' : '#34d399';

    const gaugeRadius = STRIKER_RADIUS + 20 + aim.power * 26;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sx, sy, gaugeRadius, 0, Math.PI * 2);
    ctx.stroke();

    if (aim.isValidShot) {
      ctx.strokeStyle = powerColor;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(
        sx,
        sy,
        gaugeRadius,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * aim.power,
      );
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    const perpX = -Math.sin(aim.angleRad) * (STRIKER_RADIUS * 0.65);
    const perpY = Math.cos(aim.angleRad) * (STRIKER_RADIUS * 0.65);
    ctx.strokeStyle = aim.isValidShot ? 'rgba(254, 240, 138, 0.75)' : 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx + perpX, sy + perpY);
    ctx.lineTo(aim.pullX, aim.pullY);
    ctx.moveTo(sx - perpX, sy - perpY);
    ctx.lineTo(aim.pullX, aim.pullY);
    ctx.stroke();

    ctx.fillStyle = aim.isValidShot ? powerColor : '#94a3b8';
    ctx.beginPath();
    ctx.arc(aim.pullX, aim.pullY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (aim.isValidShot) {
      if (showAimGuide) {
        const preview = raycastPreview(sx, sy, aim.angleRad, coins);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(preview.endX, preview.endY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = preview.hitCoin
          ? 'rgba(250, 204, 21, 0.22)'
          : 'rgba(255, 255, 255, 0.14)';
        ctx.strokeStyle = preview.hitCoin ? '#facc15' : 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(preview.endX, preview.endY, STRIKER_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (preview.hitCoin && preview.targetPathEnd) {
          const hc = preview.hitCoin;
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(hc.x, hc.y, COIN_RADIUS + 4, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(hc.x, hc.y);
          ctx.lineTo(preview.targetPathEnd.x, preview.targetPathEnd.y);
          ctx.stroke();

          const tAng = Math.atan2(
            preview.targetPathEnd.y - hc.y,
            preview.targetPathEnd.x - hc.x,
          );
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(preview.targetPathEnd.x, preview.targetPathEnd.y);
          ctx.lineTo(
            preview.targetPathEnd.x - Math.cos(tAng - 0.45) * 14,
            preview.targetPathEnd.y - Math.sin(tAng - 0.45) * 14,
          );
          ctx.lineTo(
            preview.targetPathEnd.x - Math.cos(tAng + 0.45) * 14,
            preview.targetPathEnd.y - Math.sin(tAng + 0.45) * 14,
          );
          ctx.closePath();
          ctx.fill();

          if (preview.strikerDeflectEnd) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(preview.endX, preview.endY);
            ctx.lineTo(preview.strikerDeflectEnd.x, preview.strikerDeflectEnd.y);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if (preview.bounceEnd) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(preview.endX, preview.endY);
          ctx.lineTo(preview.bounceEnd.x, preview.bounceEnd.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(
          sx + Math.cos(aim.angleRad) * 78,
          sy + Math.sin(aim.angleRad) * 78,
        );
        ctx.stroke();
      }

      const pct = Math.round(aim.power * 100);
      const badgeX = Math.max(46, Math.min(BOARD_SIZE - 46, sx + Math.cos(aim.angleRad) * 56));
      const badgeY = Math.max(24, Math.min(BOARD_SIZE - 24, sy + Math.sin(aim.angleRad) * 56));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(badgeX - 30, badgeY - 12, 60, 24, 9);
      ctx.fill();
      ctx.strokeStyle = powerColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${pct}%`, badgeX, badgeY);
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.roundRect(sx - 56, sy - STRIKER_RADIUS - 38, 112, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Pull back to shoot', sx, sy - STRIKER_RADIUS - 27);
    }
  }

  // 9. Metallic-Blue Pearl Tournament Striker (matching Carrom Card Art)
  if (shouldDrawStriker) {
    if (interactive && !aim) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, STRIKER_RADIUS + 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(15, 7, 3, 0.38)';
    ctx.beginPath();
    ctx.arc(sx + 3, sy + 4, STRIKER_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    const sGrad = ctx.createRadialGradient(
      sx - 7,
      sy - 7,
      3,
      sx,
      sy,
      STRIKER_RADIUS,
    );
    sGrad.addColorStop(0, '#e0f2fe');
    sGrad.addColorStop(0.5, '#60a5fa');
    sGrad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, STRIKER_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#dbeafe';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, STRIKER_RADIUS * 0.6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#eff6ff';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function CarromBoardCanvas({
  coins,
  strikerPos,
  activeSide,
  interactive,
  showAimGuide,
  onTapBaseline,
  onShoot,
}: CarromBoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [aimState, setAimState] = useState<AimDragState | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPx = Math.round(BOARD_SIZE * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    drawBoard(ctx, coins, strikerPos, activeSide, interactive, showAimGuide, aimState);
    ctx.restore();
  }, [coins, strikerPos, activeSide, interactive, showAimGuide, aimState]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const pt = clientToBoardCoords(canvas, e.clientX, e.clientY);
    const distToStriker = Math.hypot(pt.x - strikerPos.x, pt.y - strikerPos.y);

    const nearBaseline =
      activeSide === 'bottom'
        ? Math.abs(pt.y - (BOARD_SIZE - BASELINE_OFFSET)) < 42 &&
          pt.x >= BASELINE_MIN - 24 &&
          pt.x <= BASELINE_MAX + 24
        : activeSide === 'top'
          ? Math.abs(pt.y - BASELINE_OFFSET) < 42 &&
            pt.x >= BASELINE_MIN - 24 &&
            pt.x <= BASELINE_MAX + 24
          : activeSide === 'right'
            ? Math.abs(pt.x - (BOARD_SIZE - BASELINE_OFFSET)) < 42 &&
              pt.y >= BASELINE_MIN - 24 &&
              pt.y <= BASELINE_MAX + 24
            : Math.abs(pt.x - BASELINE_OFFSET) < 42 &&
              pt.y >= BASELINE_MIN - 24 &&
              pt.y <= BASELINE_MAX + 24;

    const mid = (BASELINE_MIN + BASELINE_MAX) / 2;
    const half = (BASELINE_MAX - BASELINE_MIN) / 2;
    const coord = activeSide === 'bottom' || activeSide === 'top' ? pt.x : pt.y;
    const baselineNorm = Math.max(-1, Math.min(1, (coord - mid) / half));
    const wasBaselineCandidate = nearBaseline && distToStriker > STRIKER_RADIUS * 2.1;

    canvas.setPointerCapture(e.pointerId);
    setAimState({
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      pullX: pt.x,
      pullY: pt.y,
      angleRad: 0,
      power: 0,
      isValidShot: false,
      wasBaselineCandidate,
      baselineNorm,
    });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!aimState || aimState.pointerId !== e.pointerId || !interactive) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = clientToBoardCoords(canvas, e.clientX, e.clientY);

    const distFromStart = Math.hypot(pt.x - aimState.startX, pt.y - aimState.startY);
    const distStartToStriker = Math.hypot(aimState.startX - strikerPos.x, aimState.startY - strikerPos.y);

    let dx: number;
    let dy: number;
    if (distStartToStriker <= 125) {
      dx = strikerPos.x - pt.x;
      dy = strikerPos.y - pt.y;
    } else {
      dx = aimState.startX - pt.x;
      dy = aimState.startY - pt.y;
    }

    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(MAX_PULL_DISTANCE, dist);
    const angleRad = Math.atan2(dy, dx);
    const pullX = strikerPos.x - Math.cos(angleRad) * clampedDist;
    const pullY = strikerPos.y - Math.sin(angleRad) * clampedDist;

    const isValidShot =
      dist >= MIN_PULL_DISTANCE && (!aimState.wasBaselineCandidate || distFromStart >= 18);
    const norm = Math.max(
      0,
      Math.min(1, (dist - MIN_PULL_DISTANCE) / (MAX_PULL_DISTANCE - MIN_PULL_DISTANCE)),
    );
    const power = Math.max(
      MIN_SHOT_POWER,
      Math.min(MAX_SHOT_POWER, MIN_SHOT_POWER + norm * (MAX_SHOT_POWER - MIN_SHOT_POWER)),
    );

    setAimState({
      ...aimState,
      pullX,
      pullY,
      angleRad,
      power,
      isValidShot,
    });
  };

  const handlePointerUpOrCancel = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!aimState || aimState.pointerId !== e.pointerId) return;
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    const pt = canvas ? clientToBoardCoords(canvas, e.clientX, e.clientY) : null;
    const dragMoved = pt ? Math.hypot(pt.x - aimState.startX, pt.y - aimState.startY) : 0;

    if (aimState.wasBaselineCandidate && dragMoved < 16 && interactive) {
      onTapBaseline(aimState.baselineNorm);
    } else if (aimState.isValidShot && interactive) {
      onShoot({
        strikerX: strikerPos.x,
        strikerY: strikerPos.y,
        angleRad: aimState.angleRad,
        power: aimState.power,
      });
    }
    setAimState(null);
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      aria-label="Interactive Carrom Board"
      className="w-full h-full rounded-[20px] shadow-2xl touch-none select-none cursor-crosshair block"
    />
  );
}
