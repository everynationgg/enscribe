import React, { useEffect, useImperativeHandle, useRef } from 'react';
import {
  FuseItCandySpriteId,
  FuseItCompoundPair,
  FuseItMode,
  FuseItOrbSpec,
  FuseItThemeId,
} from '../../../shared/fuseit/types';
import { FUSEIT_COMPOUND_PAIRS } from '../../../shared/fuseit/catalog';
import {
  makeWildOrbSpec,
  resolveFuseItMerge,
  spawnRandomCompoundOrb,
  spawnRandomLadderOrb,
} from '../../../shared/fuseit/engine';
import { fuseItSfx } from '../../services/soundEffects';

export interface FuseItCanvasHandle {
  activateUniversal: () => boolean;
  activateSwap: () => boolean;
  resetBoard: () => void;
}

export interface FuseItCanvasProps {
  resetKey: string;
  mode: FuseItMode;
  themeId: FuseItThemeId;
  activePairs: FuseItCompoundPair[];
  maxSpawnTier?: number;
  isEndless: boolean;
  removeMode: boolean;
  paused: boolean;
  onRemoveConsumed: () => void;
  onNextOrbChange: (orb: FuseItOrbSpec) => void;
  onScoreAndProgress: (delta: {
    score: number;
    highestTier: number;
    compoundsMade: number;
    lastMergeLabel?: string;
    activePairs?: FuseItCompoundPair[];
  }) => void;
  onOverflow: (finalStats: { score: number; highestTier: number; compoundsMade: number }) => void;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
}

interface ActiveOrb extends FuseItOrbSpec {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  age: number;
  popTimer: number;
  spawnScale: number;
  squashX: number;
  squashY: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const ALL_SPRITES: FuseItCandySpriteId[] = [
  'candy-1-drop',
  'candy-2-mint',
  'candy-3-gummy',
  'candy-4-tart',
  'candy-5-bonbon',
  'candy-6-donut',
  'candy-7-cake',
  'candy-8-feast',
  'candy-wild',
];

const SPRITE_VERSION = 'v3';
const spriteCache: Record<string, HTMLImageElement> = {};

function getOrLoadSprite(id: FuseItCandySpriteId): HTMLImageElement {
  let img = spriteCache[id];
  if (!img) {
    img = new Image();
    img.src = `/art/fuseit/${id}.png?${SPRITE_VERSION}`;
    spriteCache[id] = img;
  }
  return img;
}

function preloadSprites(extraIds: FuseItCandySpriteId[] = []): void {
  for (const id of ALL_SPRITES) getOrLoadSprite(id);
  for (const id of extraIds) getOrLoadSprite(id);
}

const jarOverlayImg: HTMLImageElement | null =
  typeof Image !== 'undefined'
    ? (() => {
        const img = new Image();
        img.src = '/art/fuseit/glass-jar.png';
        return img;
      })()
    : null;

// Compensate visual draw size for non-square candy silhouettes so candies touch snugly with zero floating gaps!
const SPRITE_DRAW_SCALE: Record<string, number> = {
  'candy-2-mint': 2.75,
  'candy-5-bonbon': 2.75,
  'compounds/root-milk': 2.85,
  'compounds/root-cone': 2.7,
  'compounds/root-pie': 2.65,
  'compounds/root-gum': 2.65,
  'compounds/root-jelly': 2.65,
  'compounds/root-cup': 2.6,
  'compounds/root-honey': 2.6,
  'compounds/root-straw': 2.6,
  'compounds/root-comb': 2.55,
  'compounds/root-pan': 2.55,
  'compounds/root-drop': 2.5,
  'compounds/res-milkshake': 2.9,
  'compounds/res-icecream': 2.9,
  'compounds/res-candycane': 2.75,
  'compounds/res-snowcone': 2.7,
  'compounds/res-cupcake': 2.65,
  'compounds/res-jellybean': 2.6,
  'compounds/res-popcorn': 2.6,
  'compounds/res-pancake': 2.55,
};

const LOGICAL_W = 376;
const LOGICAL_H = 408;
const JAR_DRAW_X = 14;
const JAR_DRAW_Y = 64;
const JAR_DRAW_W = 348;
const JAR_DRAW_H = 342;
const JAR_L = 40;
const JAR_R = LOGICAL_W - 40;
const JAR_BOTTOM = 388;
const DANGER_Y = 146;
const DROP_Y = 38;
const GRAVITY = 1.15;
const SUBSTEPS = 8;

export const FuseItCanvas = React.forwardRef<FuseItCanvasHandle, FuseItCanvasProps>(
  (
    {
      resetKey,
      mode,
      themeId,
      activePairs,
      maxSpawnTier = 3,
      isEndless,
      removeMode,
      paused,
      onRemoveConsumed,
      onNextOrbChange,
      onScoreAndProgress,
      onOverflow,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Keep latest props in refs so the 60fps loop never tears down on UI state changes
    const propsRef = useRef({
      mode,
      themeId,
      activePairs,
      maxSpawnTier,
      isEndless,
      removeMode,
      paused,
      onRemoveConsumed,
      onNextOrbChange,
      onScoreAndProgress,
      onOverflow,
    });
    propsRef.current = {
      mode,
      themeId,
      activePairs,
      maxSpawnTier,
      isEndless,
      removeMode,
      paused,
      onRemoveConsumed,
      onNextOrbChange,
      onScoreAndProgress,
      onOverflow,
    };

    const simRef = useRef({
      orbs: [] as ActiveOrb[],
      particles: [] as Particle[],
      shockwaves: [] as Shockwave[],
      floaters: [] as Floater[],
      nextId: 1,
      score: 0,
      highestTier: 0,
      compoundsMade: 0,
      currentPairs: activePairs,
      aimX: LOGICAL_W / 2,
      heldOrb: null as FuseItOrbSpec | null,
      nextOrb: null as FuseItOrbSpec | null,
      dropCooldown: 0,
      dangerTimer: 0,
      shakeTime: 0,
      shakeAmp: 0,
      comboCount: 0,
      comboTimer: 0,
      clock: 0,
      overflowed: false,
    });

    const clampAim = (x: number, r: number): number =>
      Math.max(JAR_L + r + 8, Math.min(JAR_R - r - 8, x));

    const spawnOrbSpec = (): FuseItOrbSpec => {
      const p = propsRef.current;
      if (p.mode === 'compound') {
        return spawnRandomCompoundOrb(simRef.current.currentPairs);
      }
      return spawnRandomLadderOrb(p.themeId, Math.random, p.maxSpawnTier);
    };

    const resetInternal = () => {
      const s = simRef.current;
      s.orbs = [];
      s.particles = [];
      s.shockwaves = [];
      s.floaters = [];
      s.score = 0;
      s.highestTier = 0;
      s.compoundsMade = 0;
      s.currentPairs = propsRef.current.activePairs;
      s.aimX = LOGICAL_W / 2;
      s.dropCooldown = 0;
      s.dangerTimer = 0;
      s.shakeTime = 0;
      s.shakeAmp = 0;
      s.comboCount = 0;
      s.comboTimer = 0;
      s.overflowed = false;
      s.heldOrb = spawnOrbSpec();
      s.nextOrb = spawnOrbSpec();
      propsRef.current.onNextOrbChange(s.nextOrb);
      propsRef.current.onScoreAndProgress({
        score: 0,
        highestTier: 0,
        compoundsMade: 0,
        activePairs: s.currentPairs,
      });
    };

    useImperativeHandle(ref, () => ({
      activateUniversal: () => {
        const s = simRef.current;
        if (s.overflowed || (s.heldOrb && s.heldOrb.wild)) return false;
        s.heldOrb = makeWildOrbSpec();
        fuseItSfx.powerUp();
        return true;
      },
      activateSwap: () => {
        const s = simRef.current;
        if (s.overflowed || !s.nextOrb) return false;
        s.heldOrb = s.nextOrb;
        s.nextOrb = spawnOrbSpec();
        propsRef.current.onNextOrbChange(s.nextOrb);
        fuseItSfx.powerUp();
        return true;
      },
      resetBoard: () => {
        resetInternal();
      },
    }));

    const initializedKeyRef = useRef<string | null>(null);

    // Reset ONLY when switching stage/endless session, mode, or theme
    useEffect(() => {
      const compositeKey = `${resetKey}|${mode}|${themeId}`;
      const pairSprites = FUSEIT_COMPOUND_PAIRS.flatMap((p) => [p.spriteA, p.spriteB, p.resultSprite]);
      preloadSprites(pairSprites);
      if (initializedKeyRef.current !== compositeKey) {
        initializedKeyRef.current = compositeKey;
        resetInternal();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resetKey, mode, themeId]);

    useEffect(() => {
      preloadSprites();
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(LOGICAL_W * dpr);
      canvas.height = Math.round(LOGICAL_H * dpr);

      const spawnParticles = (x: number, y: number, color: string, count = 22) => {
        const palette = [color, '#fde047', '#f472b6', '#38bdf8', '#ffffff'];
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + Math.random() * 0.45;
          const spd = 1.6 + Math.random() * 4.5;
          simRef.current.particles.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.3,
            r: 2.4 + Math.random() * 3.4,
            color: palette[i % palette.length],
            life: 1,
          });
        }
      };

      const drawOrbWordLabel = (x: number, y: number, r: number, orb: FuseItOrbSpec, alpha = 1) => {
        if (!orb.word) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = alpha;
        const fs = Math.max(
          9.5,
          Math.min(15, Math.floor((r * 1.52) / Math.max(3, orb.word.length * 0.58)))
        );
        ctx.font = `900 ${fs}px Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(18, 10, 56, 0.94)';
        ctx.strokeText(orb.word, 0, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(orb.word, 0, 1);
        if (orb.charge && orb.charge > 1) {
          ctx.font = '900 10px Nunito, system-ui, sans-serif';
          ctx.strokeText(`x${orb.charge}`, 0, r * 0.56);
          ctx.fillStyle = '#fde047';
          ctx.fillText(`x${orb.charge}`, 0, r * 0.56);
        }
        ctx.restore();
      };

      const drawCandySprite = (
        x: number,
        y: number,
        r: number,
        orb: FuseItOrbSpec,
        opts: {
          angle?: number;
          scale?: number;
          scaleX?: number;
          scaleY?: number;
          alpha?: number;
          showWord?: boolean;
        } = {}
      ) => {
        ctx.save();
        ctx.translate(x, y);
        const sx = (opts.scale ?? 1) * (opts.scaleX ?? 1);
        const sy = (opts.scale ?? 1) * (opts.scaleY ?? 1);
        if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
        if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

        // Soft glowing aura for wild or charged bonbons
        if (orb.wild || (orb.charge && orb.charge > 1)) {
          const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.35);
          glow.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
          glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
          ctx.fill();
        }

        const img = getOrLoadSprite(orb.spriteId);
        const drawScale = SPRITE_DRAW_SCALE[orb.spriteId] ?? 2.38;
        const drawSize = r * drawScale;
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.save();
          if (opts.angle) ctx.rotate(opts.angle);
          ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        } else {
          // Brief fallback while sprite finishes loading
          const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.3, orb.color);
          grad.addColorStop(1, '#1b114d');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        if (opts.showWord) {
          drawOrbWordLabel(x, y, r, orb, opts.alpha ?? 1);
        }
      };

      const drawGlassJarBack = () => {
        // Soft translucent lavender-indigo tint inside the cartoon glass jar
        ctx.save();
        const interior = ctx.createLinearGradient(JAR_L, DANGER_Y - 12, JAR_R, JAR_BOTTOM);
        interior.addColorStop(0, 'rgba(38, 32, 118, 0.22)');
        interior.addColorStop(1, 'rgba(26, 20, 86, 0.32)');
        ctx.fillStyle = interior;
        ctx.beginPath();
        ctx.roundRect(JAR_L - 8, DANGER_Y - 16, JAR_R - JAR_L + 16, JAR_BOTTOM - (DANGER_Y - 16) + 12, 34);
        ctx.fill();
        ctx.restore();
      };

      const drawGlassJarFront = () => {
        if (!jarOverlayImg || !jarOverlayImg.complete || jarOverlayImg.naturalWidth === 0) return;
        ctx.save();
        ctx.globalAlpha = 0.8;
        ctx.drawImage(jarOverlayImg, JAR_DRAW_X, JAR_DRAW_Y, JAR_DRAW_W, JAR_DRAW_H);
        ctx.restore();
      };

      const stepPhysics = (dt: number) => {
        const s = simRef.current;
        const p = propsRef.current;
        s.clock += dt;
        if (p.paused || s.overflowed) return;

        if (s.dropCooldown > 0) s.dropCooldown = Math.max(0, s.dropCooldown - dt);
        if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);
        if (s.comboTimer > 0) {
          s.comboTimer = Math.max(0, s.comboTimer - dt);
          if (s.comboTimer === 0) s.comboCount = 0;
        }

        for (let i = s.orbs.length - 1; i >= 0; i--) {
          const o = s.orbs[i];
          o.age += dt;
          o.spawnScale += (1 - o.spawnScale) * Math.min(1, dt * 11);
          o.squashX += (1 - o.squashX) * Math.min(1, dt * 13);
          o.squashY += (1 - o.squashY) * Math.min(1, dt * 13);

          if (o.vy > 3.8 && Math.random() < 0.45) {
            s.particles.push({
              x: o.x + (Math.random() - 0.5) * o.radius * 0.7,
              y: o.y - o.radius * 0.6,
              vx: (Math.random() - 0.5) * 0.6,
              vy: -0.6 - Math.random() * 0.8,
              r: 1.8 + Math.random() * 2,
              color: '#fef08a',
              life: 0.55,
            });
          }

          if (o.popTimer > 0) {
            o.popTimer -= dt;
            if (o.popTimer <= 0) {
              spawnParticles(o.x, o.y, '#fde047', 30);
              s.shockwaves.push({ x: o.x, y: o.y, r: o.radius * 0.6, maxR: o.radius * 2.5, color: '#fde047', life: 1 });
              fuseItSfx.compoundPop();
              s.orbs.splice(i, 1);
            }
          }
        }

        const subDt = 1 / SUBSTEPS;
        for (let stepIdx = 0; stepIdx < SUBSTEPS; stepIdx++) {
          for (const o of s.orbs) {
            o.vy += GRAVITY * subDt;
            o.x += o.vx * subDt;
            o.y += o.vy * subDt;
            // Gentle tilt only (clamped to +-16deg) & smooth spring back toward upright so candies never flip upside-down
            o.angle = Math.max(-0.28, Math.min(0.28, o.angle + o.vx * 0.008 * subDt));
            o.angle *= 0.992;
            o.vx *= 0.992;
            o.vy *= 0.9995;

            if (o.x - o.radius < JAR_L + 4) {
              o.x = JAR_L + 4 + o.radius;
              o.vx = Math.abs(o.vx) * 0.08;
            }
            if (o.x + o.radius > JAR_R - 4) {
              o.x = JAR_R - 4 - o.radius;
              o.vx = -Math.abs(o.vx) * 0.08;
            }
            if (o.y + o.radius > JAR_BOTTOM - 4) {
              if (o.vy > 2.4) {
                o.squashX = 1.16;
                o.squashY = 0.86;
              }
              o.y = JAR_BOTTOM - 4 - o.radius;
              o.vy = Math.abs(o.vy) > 0.6 ? -Math.abs(o.vy) * 0.08 : 0;
              o.vx *= 0.72;
            }
          }

          const toRemove = new Set<number>();
          const toAdd: ActiveOrb[] = [];

          for (let i = 0; i < s.orbs.length; i++) {
            if (toRemove.has(i)) continue;
            for (let j = i + 1; j < s.orbs.length; j++) {
              if (toRemove.has(j)) continue;
              const a = s.orbs[i];
              const b = s.orbs[j];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const distSq = dx * dx + dy * dy;
              const minDist = (a.radius + b.radius) * 0.92;

              if (distSq < minDist * minDist) {
                const merge =
                  a.popTimer <= 0 && b.popTimer <= 0
                    ? resolveFuseItMerge(a, b, p.mode, p.themeId, s.currentPairs)
                    : null;

                if (merge) {
                  toRemove.add(i);
                  toRemove.add(j);
                  const mx = (a.x + b.x) / 2;
                  const my = (a.y + b.y) / 2;
                  s.score += merge.pts;
                  if (merge.reachedTier !== undefined && merge.reachedTier > s.highestTier) {
                    s.highestTier = merge.reachedTier;
                  }

                  s.comboCount += 1;
                  s.comboTimer = 1.8;
                  const comboBonus = s.comboCount > 1 ? ` x${s.comboCount}` : '';
                  s.shakeTime = 0.16;
                  s.shakeAmp = Math.min(6, 2.5 + (merge.reachedTier ?? 2) * 0.55);

                  if (merge.type === 'replace' && merge.spec) {
                    toAdd.push({
                      ...merge.spec,
                      id: s.nextId++,
                      x: clampAim(mx, merge.spec.radius),
                      y: Math.min(JAR_BOTTOM - 4 - merge.spec.radius, my),
                      vx: (a.vx + b.vx) * 0.24,
                      vy: -2.4,
                      angle: 0,
                      age: 0.45,
                      popTimer: 0,
                      spawnScale: 1.28,
                      squashX: 1.16,
                      squashY: 0.86,
                    });
                    spawnParticles(mx, my, merge.spec.color, 28);
                    s.shockwaves.push({
                      x: mx,
                      y: my,
                      r: merge.spec.radius * 0.45,
                      maxR: merge.spec.radius * 2.4,
                      color: '#fde047',
                      life: 1,
                    });
                    s.floaters.push({
                      x: mx,
                      y: my - 16,
                      text: `${merge.resultWord}! +${merge.pts}${comboBonus}`,
                      color: '#fde047',
                      life: 1,
                    });
                    fuseItSfx.merge(merge.reachedTier ?? 2);
                  } else if (merge.type === 'compound_pop') {
                    s.compoundsMade += 1;
                    // Rotate in fresh compound pairs in Endless Compound mode every 3 compounds
                    if (p.isEndless && s.compoundsMade % 3 === 0) {
                      const nextIdx = (3 + Math.floor(s.compoundsMade / 3)) % FUSEIT_COMPOUND_PAIRS.length;
                      const candidate = FUSEIT_COMPOUND_PAIRS[nextIdx];
                      if (candidate && !s.currentPairs.some((cp) => cp.id === candidate.id)) {
                        s.currentPairs = [...s.currentPairs.slice(1), candidate];
                      }
                    }
                    toAdd.push({
                      kind: 'wild',
                      word: merge.resultWord,
                      spriteId: merge.resultSpriteId ?? 'candy-wild',
                      radius: 42,
                      color: '#facc15',
                      wild: false,
                      id: s.nextId++,
                      x: clampAim(mx, 42),
                      y: Math.min(JAR_BOTTOM - 46, my),
                      vx: 0,
                      vy: -1.6,
                      angle: 0,
                      age: 0.5,
                      popTimer: 0.95,
                      spawnScale: 1.28,
                      squashX: 1.12,
                      squashY: 0.9,
                    });
                    spawnParticles(mx, my, '#fde047', 32);
                    s.shockwaves.push({
                      x: mx,
                      y: my,
                      r: 18,
                      maxR: 96,
                      color: '#f472b6',
                      life: 1,
                    });
                    s.floaters.push({
                      x: mx,
                      y: my - 16,
                      text: `${merge.resultWord}! +${merge.pts}${comboBonus}`,
                      color: '#fde047',
                      life: 1,
                    });
                    fuseItSfx.compoundPop();
                  } else if (merge.type === 'super_pop') {
                    spawnParticles(mx, my, '#fde047', 44);
                    s.shockwaves.push({ x: mx, y: my, r: 24, maxR: 135, color: '#fef08a', life: 1 });
                    s.floaters.push({
                      x: mx,
                      y: my,
                      text: `SUPERNOVA! +${merge.pts}`,
                      color: '#fef08a',
                      life: 1,
                    });
                    fuseItSfx.compoundPop();
                  }

                  p.onScoreAndProgress({
                    score: s.score,
                    highestTier: s.highestTier,
                    compoundsMade: s.compoundsMade,
                    lastMergeLabel: merge.label,
                    activePairs: s.currentPairs,
                  });
                  continue;
                }

                // Firm, settled contact resolution (no endless jittering!)
                const dist = Math.sqrt(distSq) || 0.001;
                const overlap = (minDist - dist) * 0.5;
                const nx = dx / dist;
                const ny = dy / dist;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const vn = rvx * nx + rvy * ny;
                if (vn < 0) {
                  // Low bounce (restitution ~0.08) + tangential friction so stacked candies rest firmly
                  const imp = -vn * 0.54;
                  a.vx -= imp * nx;
                  a.vy -= imp * ny;
                  b.vx += imp * nx;
                  b.vy += imp * ny;
                  // Very light tangential friction so candies roll naturally into empty gaps below instead of sticking in mid-air arches
                  const tx = -ny;
                  const ty = nx;
                  const vt = rvx * tx + rvy * ty;
                  const fric = vt * 0.025;
                  a.vx += fric * tx;
                  a.vy += fric * ty;
                  b.vx -= fric * tx;
                  b.vy -= fric * ty;
                }
              }
            }
          }

          if (toRemove.size > 0) {
            s.orbs = s.orbs.filter((_, idx) => !toRemove.has(idx));
            s.orbs.push(...toAdd);
          }
        }

        // Sleep threshold ONLY on floor-resting candies so suspended candies always roll down into gaps!
        for (const o of s.orbs) {
          const onFloor = o.y + o.radius >= JAR_BOTTOM - 6;
          if (onFloor && Math.abs(o.vx) < 0.06) o.vx = 0;
          if (onFloor && Math.abs(o.vy) < 0.08) o.vy = 0;
        }

        // Danger line overflow check
        const crossing = s.orbs.some(
          (o) => o.age > 1.25 && o.popTimer === 0 && o.y - o.radius < DANGER_Y
        );
        if (crossing) {
          s.dangerTimer += dt;
          if (s.dangerTimer >= 2.2) {
            s.overflowed = true;
            fuseItSfx.overflow();
            p.onOverflow({
              score: s.score,
              highestTier: s.highestTier,
              compoundsMade: s.compoundsMade,
            });
          }
        } else {
          s.dangerTimer = Math.max(0, s.dangerTimer - dt * 2);
        }

        for (let i = s.particles.length - 1; i >= 0; i--) {
          const pt = s.particles[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.vy += 0.12;
          pt.life -= dt * 2.1;
          if (pt.life <= 0) s.particles.splice(i, 1);
        }
        for (let i = s.shockwaves.length - 1; i >= 0; i--) {
          const sw = s.shockwaves[i];
          sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 8.5);
          sw.life -= dt * 2.4;
          if (sw.life <= 0) s.shockwaves.splice(i, 1);
        }
        for (let i = s.floaters.length - 1; i >= 0; i--) {
          const fl = s.floaters[i];
          fl.y -= 0.72;
          fl.life -= dt * 1.05;
          if (fl.life <= 0) s.floaters.splice(i, 1);
        }
      };

      const render = () => {
        const s = simRef.current;
        const p = propsRef.current;
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
        if (s.shakeTime > 0) {
          const sx = (Math.random() - 0.5) * s.shakeAmp * 2;
          const sy = (Math.random() - 0.5) * s.shakeAmp * 2;
          ctx.translate(sx, sy);
        }

        // Curved glossy glass candy jar (back layer)
        drawGlassJarBack();

        // Dashed danger line inside neck
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = s.dangerTimer > 0 ? 3 : 2.2;
        ctx.strokeStyle = s.dangerTimer > 0 ? '#ff4d6d' : 'rgba(251, 113, 133, 0.8)';
        ctx.beginPath();
        ctx.moveTo(JAR_L + 6, DANGER_Y);
        ctx.lineTo(JAR_R - 6, DANGER_Y);
        ctx.stroke();
        ctx.setLineDash([]);
        if (s.dangerTimer > 0) {
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(
            JAR_L + 6,
            DANGER_Y - 5,
            (JAR_R - JAR_L - 12) * Math.min(1, s.dangerTimer / 2.2),
            4
          );
        }

        // Golden dotted aim line
        if (!p.paused && !s.overflowed && !p.removeMode && s.heldOrb) {
          const ax = clampAim(s.aimX, s.heldOrb.radius);
          ctx.setLineDash([4, 6]);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(ax, DROP_Y + s.heldOrb.radius);
          ctx.lineTo(ax, JAR_BOTTOM - 8);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();

        // Pass 1: Draw all candy sprites (sorted larger behind smaller so tiny candies stay visible!)
        const sortedOrbs = [...s.orbs].sort((a, b) => b.radius - a.radius);
        for (const o of sortedOrbs) {
          const pulse = o.popTimer > 0 ? 1 + Math.sin(o.popTimer * 26) * 0.08 : 1;
          drawCandySprite(o.x, o.y, o.radius, o, {
            angle: o.angle,
            scale: o.spawnScale * pulse,
            scaleX: o.squashX,
            scaleY: o.squashY,
            showWord: false,
          });
        }

        // Expanding golden/prismatic merge shockwave rings
        for (const sw of s.shockwaves) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, sw.life);
          ctx.strokeStyle = sw.color;
          ctx.lineWidth = 3.5 * sw.life;
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Glossy glass candy jar foreground (curved rim, reflections & outer edge)
        drawGlassJarFront();

        // Pass 2: Draw all crisp word labels ABOVE sprites & glass sheen so no word is ever cut off!
        for (const o of sortedOrbs) {
          drawOrbWordLabel(o.x, o.y, o.radius, o, 1);
        }

        // Held candy gently bobbing above the jar rim with its word label
        if (!p.paused && !s.overflowed && !p.removeMode && s.heldOrb) {
          const ax = clampAim(s.aimX, s.heldOrb.radius);
          const bobY = Math.sin(s.clock * 4.2) * 3.5;
          drawCandySprite(ax, DROP_Y + bobY, s.heldOrb.radius, s.heldOrb, {
            alpha: s.dropCooldown > 0 ? 0.45 : 1,
            showWord: true,
          });
        }

        // Sugar-stardust particles
        for (const pt of s.particles) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pt.life);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Floating golden word & score callouts
        for (const fl of s.floaters) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, fl.life);
          ctx.font = '900 18px Nunito, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 4.2;
          ctx.strokeStyle = '#3b0764';
          ctx.strokeText(fl.text, fl.x, fl.y);
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, fl.x, fl.y);
          ctx.restore();
        }

        ctx.restore();
      };

      const getLogicalPoint = (e: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / rect.width) * LOGICAL_W,
          y: ((e.clientY - rect.top) / rect.height) * LOGICAL_H,
        };
      };

      const onPointerMove = (e: PointerEvent) => {
        const s = simRef.current;
        if (propsRef.current.paused || s.overflowed || !s.heldOrb) return;
        const pt = getLogicalPoint(e);
        s.aimX = clampAim(pt.x, s.heldOrb.radius);
      };

      const onPointerDown = (e: PointerEvent) => {
        const s = simRef.current;
        const p = propsRef.current;
        if (p.paused || s.overflowed) return;
        const pt = getLogicalPoint(e);

        if (p.removeMode) {
          for (let i = s.orbs.length - 1; i >= 0; i--) {
            const o = s.orbs[i];
            if ((pt.x - o.x) ** 2 + (pt.y - o.y) ** 2 <= (o.radius + 6) ** 2) {
              spawnParticles(o.x, o.y, o.color, 24);
              s.floaters.push({ x: o.x, y: o.y, text: 'POP!', color: '#f472b6', life: 1 });
              s.orbs.splice(i, 1);
              fuseItSfx.powerUp();
              p.onRemoveConsumed();
              return;
            }
          }
          return;
        }

        if (s.dropCooldown > 0 || !s.heldOrb) return;
        s.aimX = clampAim(pt.x, s.heldOrb.radius);
        s.orbs.push({
          ...s.heldOrb,
          id: s.nextId++,
          x: s.aimX,
          y: DROP_Y,
          vx: (Math.random() - 0.5) * 0.35,
          vy: 0,
          angle: 0,
          age: 0,
          popTimer: 0,
          spawnScale: 1,
          squashX: 0.9,
          squashY: 1.12,
        });
        fuseItSfx.drop();
        s.heldOrb = s.nextOrb;
        s.nextOrb = spawnOrbSpec();
        p.onNextOrbChange(s.nextOrb);
        s.dropCooldown = 0.22;
      };

      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerdown', onPointerDown);

      let rafId = 0;
      let lastTs = performance.now();
      const tick = (ts: number) => {
        const dt = Math.min(0.04, (ts - lastTs) / 1000);
        lastTs = ts;
        stepPhysics(dt);
        render();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        className={`fi8-jar-canvas ${removeMode ? 'is-remove-mode' : ''}`}
        aria-label="FuseIt Candy Jar Playfield"
      />
    );
  }
);

FuseItCanvas.displayName = 'FuseItCanvas';
