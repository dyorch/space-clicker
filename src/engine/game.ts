import { buildAchievementView, evaluateAchievements } from './achievements';
import {
  AUTOSAVE_SEC,
  CLICK_WINDOW_SEC,
  GOAL,
  MAX_FRAME_ACCUM_MS,
  OFFLINE_CAP_SEC,
  OFFLINE_MODAL_MIN_SEC,
  TICK_MS,
} from './constants';
import { bulkCost, clickPower, maxAffordable, productionPerSec } from './economy';
import { UPGRADE_MAP } from './content/upgrades';
import { Emitter } from './events';
import { computeOfflineEarnings } from './offline';
import { SAVE_VERSION, fromPersisted, toPersisted, type SaveFile } from './save/schema';
import { decodeSave, encodeSave, loadSave, persistSave, safeLocalStorage } from './save/storage';
import { createInitialState } from './state';
import { GameStore } from './store';
import type {
  GameEvent,
  GameState,
  GeneratorId,
  Locale,
  OfflineGrant,
  StorageLike,
  UpgradeId,
} from './types';

export interface GameOptions {
  /** Pass null to disable persistence entirely (tests, simulations). */
  storage?: StorageLike | null;
  /** Injectable clock — every test runs deterministically without mocking globals. */
  now?: () => number;
  autosaveSec?: number;
  locale?: Locale;
}

export type ImportResult = { ok: true } | { ok: false; reason: 'invalid' | 'corrupt' };

/**
 * The whole game, framework-free. Logic advances in fixed 100ms ticks driven
 * by an accumulator over requestAnimationFrame; React only ever sees immutable
 * snapshots through `store`. UI side effects (audio, particles, toasts) hang
 * off `events` instead of polling state.
 */
export class Game {
  readonly events = new Emitter<GameEvent>();
  readonly store: GameStore;

  private state: GameState;
  private readonly storage: StorageLike | null;
  private readonly now: () => number;
  private readonly autosaveSec: number;
  private saveTimer: number;

  /** Click timestamps (in playTime seconds) within the rolling window. */
  private clickTimes: number[] = [];
  private lastClickPlayTime: number | null = null;

  private running = false;
  private rafId = 0;
  private lastFrame = 0;
  private accumulatorMs = 0;

  constructor(options: GameOptions = {}) {
    this.storage = options.storage !== undefined ? options.storage : safeLocalStorage();
    this.now = options.now ?? (() => Date.now());
    this.autosaveSec = options.autosaveSec ?? AUTOSAVE_SEC;
    this.saveTimer = this.autosaveSec;
    this.state = createInitialState(this.now(), { locale: options.locale ?? 'en' });
    this.store = new GameStore(() => this.state);
  }

  // ── Boot ──────────────────────────────────────────────────────────────

  /**
   * Restores the save (if any) and applies capped offline earnings.
   * Returns the grant when it is worth showing a "welcome back" modal.
   */
  loadFromStorage(): OfflineGrant | null {
    if (!this.storage) return null;
    const result = loadSave(this.storage);
    if (result.kind === 'none') return null;
    if (result.kind === 'corrupt') {
      this.events.emit({ type: 'saveError', reason: 'corrupt' });
      return null;
    }
    this.state = fromPersisted(result.save.state);
    // The idle clock (zen-master) measures within-session idleness: it starts
    // counting from the moment the save loads, not from the last-ever click.
    this.clickTimes = [];
    this.lastClickPlayTime = this.state.stats.playTimeSec;
    const elapsedSec = (this.now() - result.save.savedAt) / 1000;
    const sps = productionPerSec(this.state.generators);
    const grant = computeOfflineEarnings(sps, elapsedSec, OFFLINE_CAP_SEC);
    this.applyOfflineGrant(grant);
    this.evaluate();
    this.touch();
    return grant.earned >= 1 && grant.elapsedSec >= OFFLINE_MODAL_MIN_SEC ? grant : null;
  }

  // ── Frame loop ────────────────────────────────────────────────────────

  start(): void {
    if (this.running || typeof requestAnimationFrame !== 'function') return;
    this.running = true;
    this.lastFrame = performance.now();
    this.accumulatorMs = 0;
    this.rafId = requestAnimationFrame(this.onFrame);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private readonly onFrame = (frameNow: number): void => {
    if (!this.running) return;
    this.accumulatorMs += frameNow - this.lastFrame;
    this.lastFrame = frameNow;

    if (this.accumulatorMs > MAX_FRAME_ACCUM_MS) {
      // The tab was hidden or throttled: rAF stopped firing. Credit the gap
      // through the same capped path as boot-time offline earnings — it must
      // not count as active play time.
      const elapsedSec = this.accumulatorMs / 1000;
      const sps = productionPerSec(this.state.generators);
      const grant = computeOfflineEarnings(sps, elapsedSec, OFFLINE_CAP_SEC);
      this.applyOfflineGrant(grant);
      this.evaluate();
      if (grant.earned >= 1 && grant.elapsedSec >= OFFLINE_MODAL_MIN_SEC) {
        this.events.emit({ type: 'offlineEarnings', grant });
      }
      this.accumulatorMs = 0;
    }

    while (this.accumulatorMs >= TICK_MS) {
      this.tick(TICK_MS / 1000);
      this.accumulatorMs -= TICK_MS;
    }
    this.store.notifyIfDirty();
    this.rafId = requestAnimationFrame(this.onFrame);
  };

  /** One fixed logic step. Public so tests and the balance simulation can drive it directly. */
  tick(dtSec: number): void {
    const sps = productionPerSec(this.state.generators);
    if (sps > 0) this.earn(sps * dtSec, 'generators');
    this.state.stats.playTimeSec += dtSec;
    if (sps > this.state.stats.maxSps) this.state.stats.maxSps = sps;
    this.pruneClicks();
    this.evaluate();
    this.store.markDirty();

    if (this.storage) {
      this.saveTimer -= dtSec;
      if (this.saveTimer <= 0) {
        this.saveTimer = this.autosaveSec;
        this.save();
      }
    }
  }

  // ── Player actions ────────────────────────────────────────────────────

  /** Returns the stardust earned, so the UI can spawn a "+X" effect. */
  click(): number {
    const value = clickPower(this.state.upgrades);
    this.earn(value, 'clicks');
    this.state.stats.totalClicks += 1;

    const t = this.state.stats.playTimeSec;
    this.clickTimes.push(t);
    this.lastClickPlayTime = t;
    this.pruneClicks();
    const burst = this.clickTimes.length;
    if (burst > this.state.stats.maxClicksPerSec) this.state.stats.maxClicksPerSec = burst;

    if (this.state.victory.achieved) this.state.stats.clickedPostVictory = true;

    this.evaluate();
    this.events.emit({ type: 'click', value });
    this.touch();
    return value;
  }

  buyGenerator(id: GeneratorId, qty: 1 | 10 | 'max'): boolean {
    const owned = this.state.generators[id];
    const count = qty === 'max' ? maxAffordable(id, owned, this.state.stardust) : qty;
    if (count <= 0) return false;
    const price = bulkCost(id, owned, count);
    if (this.state.stardust < price) return false;
    this.state.stardust -= price;
    this.state.generators[id] = owned + count;
    this.events.emit({ type: 'purchase', kind: 'generator', id, qty: count });
    this.evaluate();
    this.touch();
    return true;
  }

  buyUpgrade(id: UpgradeId): boolean {
    if (this.state.upgrades.includes(id)) return false;
    const price = UPGRADE_MAP[id].cost;
    if (this.state.stardust < price) return false;
    this.state.stardust -= price;
    this.state.upgrades.push(id);
    this.events.emit({ type: 'purchase', kind: 'upgrade', id, qty: 1 });
    this.evaluate();
    this.touch();
    return true;
  }

  keepPlaying(): void {
    if (!this.state.victory.achieved) return;
    this.state.victory.keptPlaying = true;
    this.save();
    this.touch();
  }

  setLocale(locale: Locale): void {
    if (this.state.settings.locale === locale) return;
    this.state.settings.locale = locale;
    this.save();
    this.touch();
  }

  toggleMute(): void {
    this.state.settings.muted = !this.state.settings.muted;
    this.save();
    this.touch();
  }

  /** Full progress wipe. Locale and mute survive — least surprise. */
  reset(): void {
    const settings = { ...this.state.settings };
    this.state = createInitialState(this.now(), settings);
    this.clickTimes = [];
    this.lastClickPlayTime = null;
    this.saveTimer = this.autosaveSec;
    this.save();
    this.events.emit({ type: 'reset' });
    this.touch();
  }

  // ── Persistence ───────────────────────────────────────────────────────

  save(): void {
    if (!this.storage) return;
    const file: SaveFile = {
      version: SAVE_VERSION,
      savedAt: this.now(),
      state: toPersisted(this.state),
    };
    if (persistSave(this.storage, file)) {
      this.events.emit({ type: 'saved', at: file.savedAt });
    } else {
      this.events.emit({ type: 'saveError', reason: 'quota' });
    }
  }

  exportSave(): string {
    return encodeSave({
      version: SAVE_VERSION,
      savedAt: this.now(),
      state: toPersisted(this.state),
    });
  }

  importSave(text: string): ImportResult {
    const result = decodeSave(text);
    if (!result.ok) return result;
    this.state = fromPersisted(result.save.state);
    this.clickTimes = [];
    this.lastClickPlayTime = this.state.stats.playTimeSec;
    this.evaluate();
    this.save();
    this.touch();
    return { ok: true };
  }

  // ── Internals ─────────────────────────────────────────────────────────

  private earn(amount: number, source: 'clicks' | 'generators'): void {
    this.state.stardust += amount;
    this.state.stats.totalEarned += amount;
    if (source === 'clicks') this.state.stats.earnedByClicks += amount;
    else this.state.stats.earnedByGenerators += amount;
  }

  private applyOfflineGrant(grant: OfflineGrant): void {
    if (grant.earned <= 0) return;
    this.state.stardust += grant.earned;
    this.state.stats.totalEarned += grant.earned;
    this.state.stats.earnedOffline += grant.earned;
    this.state.stats.largestOfflineGrantSec = Math.max(
      this.state.stats.largestOfflineGrantSec,
      grant.effectiveSec,
    );
    this.store.markDirty();
  }

  /** Victory check + achievement pass. Runs after every state-changing operation. */
  private evaluate(): void {
    this.checkVictory();
    const view = buildAchievementView(
      this.state,
      this.clickTimes.length,
      this.lastClickPlayTime,
      this.now(),
    );
    const newly = evaluateAchievements(view, this.state.achievements);
    for (const id of newly) {
      this.state.achievements[id] = this.now();
      this.events.emit({ type: 'achievementUnlocked', id });
    }
    if (newly.length > 0) this.store.markDirty();
  }

  private checkVictory(): void {
    if (this.state.victory.achieved || this.state.stats.totalEarned < GOAL) return;
    this.state.victory.achieved = true;
    this.state.stats.victoryPlayTimeSec = this.state.stats.playTimeSec;
    this.state.stats.victoryClicks = this.state.stats.totalClicks;
    this.events.emit({
      type: 'victory',
      summary: {
        playTimeSec: this.state.stats.playTimeSec,
        totalClicks: this.state.stats.totalClicks,
        maxSps: this.state.stats.maxSps,
      },
    });
    this.save();
  }

  private pruneClicks(): void {
    const cutoff = this.state.stats.playTimeSec - CLICK_WINDOW_SEC;
    while (this.clickTimes.length > 0 && (this.clickTimes[0] ?? Infinity) < cutoff) {
      this.clickTimes.shift();
    }
  }

  /** Mark state changed and push a snapshot to React immediately (user actions shouldn't wait a frame). */
  private touch(): void {
    this.store.markDirty();
    this.store.notifyIfDirty();
  }
}
