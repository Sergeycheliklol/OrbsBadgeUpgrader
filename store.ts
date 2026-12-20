/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { findStoreLazy } from "@webpack";
import { FluxDispatcher, React, UserProfileStore, UserStore, VoiceStateStore } from "@webpack/common";

import {
    clampLevel,
    clampPrestige,
    getActivityReward,
    getNextLevelInfo,
    getNextPrestigeCost,
    getUpgradeCost,
    MAX_LEVEL,
    MAX_PRESTIGE,
    PRESTIGE_6_BADGE_COST
} from "./badges";
import { showAchievementCornerToast, showRewardCornerToast } from "./cornerToast";
import { settings } from "./settings";
import { scheduleOwnBadgeStatusSync } from "./statusSync";

export const DEFAULT_STARTING_CRYSTALS = 1300;
export const BASE_MESSAGE_REWARD = 5;
export const BASE_VOICE_REWARD = 10;
export const BASE_REACTION_REWARD = 2;

export const MESSAGE_COOLDOWN_MS = 10_000;
export const REACTION_COOLDOWN_MS = 5_000;
export const VOICE_TICK_MS = 60_000;

export const HAPPY_HOUR_MULTIPLIER = 2;
export const MINI_BOOST_MULTIPLIER = 1.5;
export const MINI_BOOST_DURATION_MS = 15 * 60 * 1000;
export const MINI_BOOST_COOLDOWN_MS = 24 * 60 * 60 * 1000;

// Случайный «Счастливый час»: появляется в случайное время (через 45 мин — 5 часов) и длится 1–2 часа
const HAPPY_HOUR_MIN_DELAY_MS = 45 * 60 * 1000;
const HAPPY_HOUR_MAX_DELAY_MS = 5 * 60 * 60 * 1000;
const HAPPY_HOUR_MIN_DURATION_MS = 60 * 60 * 1000;
const HAPPY_HOUR_MAX_DURATION_MS = 120 * 60 * 1000;

export const SHARD_MESSAGE_CHANCE = 0.03;
export const SHARD_VOICE_CHANCE = 0.05;
export const SHARD_MAX_DAILY_DROPS = 5;
export const SHARD_DURATION_MS = 5_000;
export const SHARD_CAUGHT_DISPLAY_MS = 1_900;
export const SHARD_BASE_MIN_REWARD = 50;
export const SHARD_BASE_MAX_REWARD = 150;

export type AchievementId = "night_owl" | "life_of_the_party" | "pioneer" | "reaction_collector";

export interface OrbsAchievementDef {
    id: AchievementId;
    title: string;
    description: string;
    reward: number;
    icon: "moon" | "voice" | "prestige" | "heart";
}

export const ORBS_ACHIEVEMENTS: readonly OrbsAchievementDef[] = [
    {
        id: "night_owl",
        title: "Полуночник",
        description: "Написать сообщение или сидеть в войсе после 00:00",
        reward: 250,
        icon: "moon"
    },
    {
        id: "life_of_the_party",
        title: "Душа компании",
        description: "Провести в войсе 1 час (60 мин.) за одну сессию без выхода",
        reward: 400,
        icon: "voice"
    },
    {
        id: "pioneer",
        title: "Первопроходец",
        description: "Достичь первого Престижа",
        reward: 500,
        icon: "prestige"
    },
    {
        id: "reaction_collector",
        title: "Коллекционер реакций",
        description: "Поставить 100 реакций на сообщения",
        reward: 300,
        icon: "heart"
    }
] as const;

export interface ActiveUnstableShard {
    id: number;
    spawnedAt: number;
    expiresAt: number;
    durationMs: number;
    status: "active" | "caught";
    caughtReward?: number;
    caughtEventMultiplier?: number;
    caughtMultiplierLabel?: string;
}

export interface HappyHourStatus {
    active: boolean;
    isRandomHappyHour: boolean;
    isMiniBoostActive: boolean;
    multiplier: number;
    multiplierLabel: string;
    remainingMs: number;
    happyHourRemainingMs: number;
    miniBoostRemainingMs: number;
    canActivateMiniBoost: boolean;
    cooldownRemainingMs: number;
}

const STORAGE_KEY_PREFIX = "OrbsBadgeUpgrader_state_v1";

const BadgeDirectoryStore = findStoreLazy("BadgeDirectoryStore") as {
    emitChange?: () => void;
} | undefined;

export interface OrbsUpgraderState {
    initialized: boolean;
    level: number;
    equippedLevel: number;
    prestigeLevel: number;
    prestige6Unlocked: boolean;
    balance: number;
    totalMessages: number;
    totalVoiceMinutes: number;
    totalReactions: number;
    totalEarned: number;
    totalSpent: number;
    caughtShards: number;
    shardDropsDate: string;
    shardDropsToday: number;
    happyHourStartAt: number;
    happyHourEndAt: number;
    miniBoostEndsAt: number;
    lastMiniBoostAt: number;
    obtainedAt: string;
    unlockedAchievements: AchievementId[];
    inVoice: boolean;
    voiceSessionMinutes: number;
    eventMultiplier: number;
    activeShard: ActiveUnstableShard | null;
}

function rollNextRandomHappyHour(now: number): { happyHourStartAt: number; happyHourEndAt: number; } {
    const delay = HAPPY_HOUR_MIN_DELAY_MS + Math.floor(Math.random() * (HAPPY_HOUR_MAX_DELAY_MS - HAPPY_HOUR_MIN_DELAY_MS + 1));
    const duration = HAPPY_HOUR_MIN_DURATION_MS + Math.floor(Math.random() * (HAPPY_HOUR_MAX_DURATION_MS - HAPPY_HOUR_MIN_DURATION_MS + 1));
    const startAt = now + delay;
    return {
        happyHourStartAt: startAt,
        happyHourEndAt: startAt + duration
    };
}

export function getLocalDateKey(now = Date.now()): string {
    const d = new Date(now);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

export function getDailyShardDropsCount(st: OrbsUpgraderState = state, now = Date.now()): number {
    return st.shardDropsDate === getLocalDateKey(now) ? st.shardDropsToday : 0;
}

export function formatEventMultiplierLabel(mult: number): string {
    if (mult <= 1) return "";
    return Number.isInteger(mult) ? `x${mult}` : `x${mult.toFixed(2)}`;
}

function makeDefaultState(now = Date.now()): OrbsUpgraderState {
    const schedule = rollNextRandomHappyHour(now);
    return {
        initialized: true,
        level: 1,
        equippedLevel: 1,
        prestigeLevel: 0,
        prestige6Unlocked: false,
        balance: DEFAULT_STARTING_CRYSTALS,
        totalMessages: 0,
        totalVoiceMinutes: 0,
        totalReactions: 0,
        totalEarned: 0,
        totalSpent: 0,
        caughtShards: 0,
        shardDropsDate: getLocalDateKey(now),
        shardDropsToday: 0,
        happyHourStartAt: schedule.happyHourStartAt,
        happyHourEndAt: schedule.happyHourEndAt,
        miniBoostEndsAt: 0,
        lastMiniBoostAt: 0,
        obtainedAt: new Date(now).toISOString(),
        unlockedAchievements: [],
        inVoice: false,
        voiceSessionMinutes: 0,
        eventMultiplier: 1,
        activeShard: null
    };
}

let state: OrbsUpgraderState = {
    ...makeDefaultState(),
    initialized: false
};

let loadedForUserId: string | null = null;
let lastMessageRewardAt = 0;
let lastReactionRewardAt = 0;
let voiceIntervalId: ReturnType<typeof setInterval> | null = null;
let happyHourIntervalId: ReturnType<typeof setInterval> | null = null;
let miniBoostTimeoutId: ReturnType<typeof setTimeout> | null = null;
let shardExpireTimeoutId: ReturnType<typeof setTimeout> | null = null;
let shardDismissTimeoutId: ReturnType<typeof setTimeout> | null = null;
let trackingActive = false;
let shardSequence = 1;

const listeners = new Set<() => void>();

function emitStateChange(refreshDiscordBadges = false) {
    for (const fn of listeners) fn();
    if (refreshDiscordBadges) {
        triggerDiscordBadgeRefresh();
    }
}

function triggerDiscordBadgeRefresh() {
    try {
        BadgeDirectoryStore?.emitChange?.();
    } catch {
        // ignore
    }
    try {
        (UserProfileStore as any)?.emitChange?.();
    } catch {
        // ignore
    }
    try {
        const userId = UserStore?.getCurrentUser?.()?.id;
        if (userId) {
            FluxDispatcher.dispatch({ type: "USER_PROFILE_UPDATE", userId } as any);
        }
    } catch {
        // ignore
    }
}

function getCurrentUserId(): string | null {
    return UserStore?.getCurrentUser?.()?.id ?? null;
}

function getStorageKey(): string {
    const userId = getCurrentUserId() ?? "default";
    return `${STORAGE_KEY_PREFIX}_${userId}`;
}

async function persistState(): Promise<void> {
    try {
        const {
            inVoice: _inVoice,
            voiceSessionMinutes: _voiceSession,
            eventMultiplier: _eventMult,
            activeShard: _activeShard,
            ...persisted
        } = state;
        await DataStore.set(getStorageKey(), persisted);
    } catch {
        // ignore storage errors
    }
}

export function getOrbsUpgraderState(): OrbsUpgraderState {
    return state;
}

export function getHappyHourStatus(now = Date.now(), st: OrbsUpgraderState = state): HappyHourStatus {
    const isRandomHappyHour = st.happyHourStartAt > 0 && now >= st.happyHourStartAt && now < st.happyHourEndAt;
    const isMiniBoostActive = st.miniBoostEndsAt > now;
    const happyHourRemainingMs = isRandomHappyHour ? Math.max(0, st.happyHourEndAt - now) : 0;
    const miniBoostRemainingMs = isMiniBoostActive ? Math.max(0, st.miniBoostEndsAt - now) : 0;
    const active = isRandomHappyHour || isMiniBoostActive;
    const multiplier = (isRandomHappyHour ? HAPPY_HOUR_MULTIPLIER : 1) * (isMiniBoostActive ? MINI_BOOST_MULTIPLIER : 1);
    const remainingMs = isRandomHappyHour && isMiniBoostActive
        ? Math.min(happyHourRemainingMs, miniBoostRemainingMs)
        : Math.max(happyHourRemainingMs, miniBoostRemainingMs);
    const cooldownEndsAt = st.lastMiniBoostAt > 0 ? st.lastMiniBoostAt + MINI_BOOST_COOLDOWN_MS : 0;
    const cooldownRemainingMs = Math.max(0, cooldownEndsAt - now);

    return {
        active,
        isRandomHappyHour,
        isMiniBoostActive,
        multiplier,
        multiplierLabel: formatEventMultiplierLabel(multiplier),
        remainingMs,
        happyHourRemainingMs,
        miniBoostRemainingMs,
        canActivateMiniBoost: cooldownRemainingMs === 0,
        cooldownRemainingMs
    };
}

function clearMiniBoostTimer() {
    if (miniBoostTimeoutId !== null) {
        clearTimeout(miniBoostTimeoutId);
        miniBoostTimeoutId = null;
    }
}

function scheduleMiniBoostExpiry() {
    clearMiniBoostTimer();
    if (!trackingActive) return;
    const now = Date.now();
    const remaining = state.miniBoostEndsAt - now;
    if (remaining > 0) {
        miniBoostTimeoutId = setTimeout(() => {
            miniBoostTimeoutId = null;
            syncHappyHourState();
        }, Math.min(remaining + 60, 2_147_483_647));
    }
}

function syncHappyHourState() {
    const now = Date.now();
    let changed = false;
    let shouldPersist = false;

    // Если случайный Счастливый час закончился или ещё не запланирован — планируем следующее случайное окно
    if (state.initialized && (state.happyHourEndAt <= now || state.happyHourStartAt <= 0 || state.happyHourStartAt >= state.happyHourEndAt)) {
        const next = rollNextRandomHappyHour(now);
        state = {
            ...state,
            happyHourStartAt: next.happyHourStartAt,
            happyHourEndAt: next.happyHourEndAt
        };
        shouldPersist = true;
        changed = true;
    }

    const status = getHappyHourStatus(now, state);
    if (status.multiplier !== state.eventMultiplier) {
        state = {
            ...state,
            eventMultiplier: status.multiplier
        };
        changed = true;
    }

    if (shouldPersist) {
        void persistState();
    }
    if (changed) {
        emitStateChange(false);
    }
}

function startHappyHourWatcher() {
    if (happyHourIntervalId !== null) return;
    syncHappyHourState();
    scheduleMiniBoostExpiry();
    happyHourIntervalId = setInterval(() => {
        if (!trackingActive) {
            stopHappyHourWatcher();
            return;
        }
        syncHappyHourState();
    }, 1_000);
}

function stopHappyHourWatcher() {
    if (happyHourIntervalId !== null) {
        clearInterval(happyHourIntervalId);
        happyHourIntervalId = null;
    }
    clearMiniBoostTimer();
}

function clearShardTimers() {
    if (shardExpireTimeoutId !== null) {
        clearTimeout(shardExpireTimeoutId);
        shardExpireTimeoutId = null;
    }
    if (shardDismissTimeoutId !== null) {
        clearTimeout(shardDismissTimeoutId);
        shardDismissTimeoutId = null;
    }
}

export function triggerUnstableShardDrop(force = false): boolean {
    const now = Date.now();
    if (!force) {
        if (!settings.store.showUnstableShards) {
            return false;
        }
        if (state.activeShard !== null) {
            return false;
        }
        if (getDailyShardDropsCount(state, now) >= SHARD_MAX_DAILY_DROPS) {
            return false;
        }
    }

    clearShardTimers();
    const id = ++shardSequence;
    const shard: ActiveUnstableShard = {
        id,
        spawnedAt: now,
        expiresAt: now + SHARD_DURATION_MS,
        durationMs: SHARD_DURATION_MS,
        status: "active"
    };

    if (!force) {
        const todayKey = getLocalDateKey(now);
        const todayCount = getDailyShardDropsCount(state, now);
        state = {
            ...state,
            shardDropsDate: todayKey,
            shardDropsToday: todayCount + 1,
            activeShard: shard
        };
        void persistState();
    } else {
        state = {
            ...state,
            activeShard: shard
        };
    }
    emitStateChange(false);

    shardExpireTimeoutId = setTimeout(() => {
        shardExpireTimeoutId = null;
        if (state.activeShard && state.activeShard.id === id && state.activeShard.status === "active") {
            state = {
                ...state,
                activeShard: null
            };
            emitStateChange(false);
        }
    }, SHARD_DURATION_MS);

    return true;
}

export async function catchActiveUnstableShard(): Promise<{ ok: boolean; reward?: number; }> {
    const shard = state.activeShard;
    if (!shard || shard.status !== "active") {
        return { ok: false };
    }

    const now = Date.now();
    if (now > shard.expiresAt) {
        clearShardTimers();
        state = { ...state, activeShard: null };
        emitStateChange(false);
        return { ok: false };
    }

    clearShardTimers();
    const baseBonus = SHARD_BASE_MIN_REWARD + Math.floor(Math.random() * (SHARD_BASE_MAX_REWARD - SHARD_BASE_MIN_REWARD + 1));
    const hh = getHappyHourStatus(now, state);
    const reward = getActivityReward(baseBonus, state.prestigeLevel, hh.multiplier);
    const caughtId = shard.id;

    state = {
        ...state,
        balance: state.balance + reward,
        totalEarned: state.totalEarned + reward,
        caughtShards: state.caughtShards + 1,
        eventMultiplier: hh.multiplier,
        activeShard: {
            ...shard,
            status: "caught",
            caughtReward: reward,
            caughtEventMultiplier: hh.multiplier,
            caughtMultiplierLabel: hh.multiplierLabel
        }
    };
    await persistState();
    emitStateChange(false);

    shardDismissTimeoutId = setTimeout(() => {
        shardDismissTimeoutId = null;
        if (state.activeShard && state.activeShard.id === caughtId) {
            state = {
                ...state,
                activeShard: null
            };
            emitStateChange(false);
        }
    }, SHARD_CAUGHT_DISPLAY_MS);

    return { ok: true, reward };
}

export async function activateMiniBoost(): Promise<{ ok: boolean; error?: string; }> {
    const now = Date.now();
    const hh = getHappyHourStatus(now, state);
    if (!hh.canActivateMiniBoost) {
        return { ok: false, error: "Мини-буст x1.50 уже использован — повторная активация доступна раз в 24 часа." };
    }

    const endsAt = now + MINI_BOOST_DURATION_MS;
    const nextState = {
        ...state,
        miniBoostEndsAt: endsAt,
        lastMiniBoostAt: now
    };
    state = {
        ...nextState,
        eventMultiplier: getHappyHourStatus(now, nextState).multiplier
    };
    scheduleMiniBoostExpiry();
    await persistState();
    emitStateChange(false);
    return { ok: true };
}

export async function addDevCrystals(amount = 100_000): Promise<number> {
    const add = Math.max(0, Math.floor(amount));
    state = {
        ...state,
        balance: state.balance + add
    };
    await persistState();
    emitStateChange(false);
    return state.balance;
}

function isAfterMidnightNow(): boolean {
    const hour = new Date().getHours();
    return hour >= 0 && hour < 6;
}

function grantAchievementsIfEligible(triggers: { nightActivity?: boolean; } = {}): boolean {
    const owned = new Set<AchievementId>(state.unlockedAchievements);
    const newlyUnlocked: OrbsAchievementDef[] = [];

    for (const ach of ORBS_ACHIEVEMENTS) {
        if (owned.has(ach.id)) continue;
        let met = false;
        if (ach.id === "night_owl") {
            met = Boolean(triggers.nightActivity) && isAfterMidnightNow();
        } else if (ach.id === "life_of_the_party") {
            met = state.voiceSessionMinutes >= 60;
        } else if (ach.id === "pioneer") {
            met = state.prestigeLevel >= 1;
        } else if (ach.id === "reaction_collector") {
            met = state.totalReactions >= 100;
        }
        if (met) {
            owned.add(ach.id);
            newlyUnlocked.push(ach);
        }
    }

    if (newlyUnlocked.length === 0) return false;

    const totalBonus = newlyUnlocked.reduce((acc, a) => acc + a.reward, 0);
    state = {
        ...state,
        balance: state.balance + totalBonus,
        totalEarned: state.totalEarned + totalBonus,
        unlockedAchievements: Array.from(owned)
    };

    for (const ach of newlyUnlocked) {
        showAchievementCornerToast({ title: ach.title, reward: ach.reward });
    }

    return true;
}

export async function initOrbsUpgraderState(forceReload = false): Promise<OrbsUpgraderState> {
    const userId = getCurrentUserId() ?? "default";
    if (!forceReload && state.initialized && loadedForUserId === userId) {
        syncVoiceTimerState();
        syncHappyHourState();
        return state;
    }

    loadedForUserId = userId;
    const saved = await DataStore.get<Partial<OrbsUpgraderState>>(getStorageKey()).catch(() => undefined);
    const now = Date.now();
    let dirty = false;

    if (saved && typeof saved.level === "number" && typeof saved.balance === "number") {
        const level = clampLevel(saved.level);
        const equippedRaw = typeof saved.equippedLevel === "number" ? clampLevel(saved.equippedLevel) : level;
        const prestigeLevel = clampPrestige(saved.prestigeLevel ?? 0);
        const validAchIds = new Set<string>(ORBS_ACHIEVEMENTS.map(a => a.id));
        const savedAchievements = Array.isArray(saved.unlockedAchievements)
            ? saved.unlockedAchievements.filter((id): id is AchievementId => typeof id === "string" && validAchIds.has(id))
            : [];
        const miniBoostEndsAt = typeof saved.miniBoostEndsAt === "number" && Number.isFinite(saved.miniBoostEndsAt)
            ? Math.max(0, saved.miniBoostEndsAt)
            : 0;
        const lastMiniBoostAt = typeof saved.lastMiniBoostAt === "number" && Number.isFinite(saved.lastMiniBoostAt)
            ? Math.max(0, saved.lastMiniBoostAt)
            : 0;

        let happyHourStartAt = typeof saved.happyHourStartAt === "number" && Number.isFinite(saved.happyHourStartAt)
            ? Math.max(0, saved.happyHourStartAt)
            : 0;
        let happyHourEndAt = typeof saved.happyHourEndAt === "number" && Number.isFinite(saved.happyHourEndAt)
            ? Math.max(0, saved.happyHourEndAt)
            : 0;

        if (happyHourEndAt <= now || happyHourStartAt <= 0 || happyHourStartAt >= happyHourEndAt) {
            const next = rollNextRandomHappyHour(now);
            happyHourStartAt = next.happyHourStartAt;
            happyHourEndAt = next.happyHourEndAt;
            dirty = true;
        }

        const todayKey = getLocalDateKey(now);
        const savedShardDate = typeof saved.shardDropsDate === "string" ? saved.shardDropsDate : todayKey;
        const savedShardToday = savedShardDate === todayKey
            ? Math.max(0, Math.floor(saved.shardDropsToday ?? 0))
            : 0;

        state = {
            initialized: true,
            level,
            equippedLevel: Math.min(equippedRaw, level),
            prestigeLevel,
            prestige6Unlocked: prestigeLevel >= MAX_PRESTIGE ? Boolean(saved.prestige6Unlocked) : false,
            balance: Math.max(0, Math.floor(saved.balance)),
            totalMessages: Math.max(0, Math.floor(saved.totalMessages ?? 0)),
            totalVoiceMinutes: Math.max(0, Math.floor(saved.totalVoiceMinutes ?? 0)),
            totalReactions: Math.max(0, Math.floor(saved.totalReactions ?? 0)),
            totalEarned: Math.max(0, Math.floor(saved.totalEarned ?? 0)),
            totalSpent: Math.max(0, Math.floor(saved.totalSpent ?? 0)),
            caughtShards: Math.max(0, Math.floor(saved.caughtShards ?? 0)),
            shardDropsDate: todayKey,
            shardDropsToday: savedShardToday,
            happyHourStartAt,
            happyHourEndAt,
            miniBoostEndsAt,
            lastMiniBoostAt,
            obtainedAt: typeof saved.obtainedAt === "string" ? saved.obtainedAt : new Date(now).toISOString(),
            unlockedAchievements: savedAchievements,
            inVoice: isCurrentUserInVoice(),
            voiceSessionMinutes: state.voiceSessionMinutes,
            eventMultiplier: 1,
            activeShard: state.activeShard
        };
        state.eventMultiplier = getHappyHourStatus(now, state).multiplier;
    } else {
        state = {
            ...makeDefaultState(now),
            inVoice: isCurrentUserInVoice()
        };
        dirty = true;
    }

    if (grantAchievementsIfEligible({ nightActivity: state.inVoice })) {
        dirty = true;
    }
    if (dirty) {
        await persistState();
    }

    syncVoiceTimerState();
    scheduleMiniBoostExpiry();
    const display = getActiveDisplayBadge(state);
    scheduleOwnBadgeStatusSync(display.level, display.prestigeLevel);
    emitStateChange(true);
    return state;
}

function isCurrentUserInVoice(): boolean {
    try {
        const userId = getCurrentUserId();
        if (!userId) return false;
        const vs = VoiceStateStore?.getVoiceStateForUser?.(userId);
        return Boolean(vs?.channelId);
    } catch {
        return false;
    }
}

function stopVoiceInterval() {
    if (voiceIntervalId !== null) {
        clearInterval(voiceIntervalId);
        voiceIntervalId = null;
    }
}

function syncVoiceTimerState() {
    if (!trackingActive) {
        stopVoiceInterval();
        return;
    }

    const activeInVoice = isCurrentUserInVoice();
    if (activeInVoice !== state.inVoice) {
        state = {
            ...state,
            inVoice: activeInVoice,
            voiceSessionMinutes: activeInVoice ? state.voiceSessionMinutes : 0
        };
        if (activeInVoice && grantAchievementsIfEligible({ nightActivity: true })) {
            void persistState();
        }
        emitStateChange(false);
    }

    if (activeInVoice && voiceIntervalId === null) {
        voiceIntervalId = setInterval(() => {
            if (!trackingActive) {
                stopVoiceInterval();
                return;
            }
            if (!isCurrentUserInVoice()) {
                stopVoiceInterval();
                if (state.inVoice || state.voiceSessionMinutes !== 0) {
                    state = { ...state, inVoice: false, voiceSessionMinutes: 0 };
                    emitStateChange(false);
                }
                return;
            }
            const hh = getHappyHourStatus(Date.now(), state);
            const reward = getActivityReward(BASE_VOICE_REWARD, state.prestigeLevel, hh.multiplier);
            state = {
                ...state,
                balance: state.balance + reward,
                totalVoiceMinutes: state.totalVoiceMinutes + 1,
                totalEarned: state.totalEarned + reward,
                inVoice: true,
                voiceSessionMinutes: state.voiceSessionMinutes + 1,
                eventMultiplier: hh.multiplier
            };
            showRewardCornerToast({
                amount: reward,
                source: hh.active ? `Войс (1 мин • ${hh.multiplierLabel})` : "Войс (1 мин)"
            });
            grantAchievementsIfEligible({ nightActivity: true });
            void persistState();
            emitStateChange(false);

            if (Math.random() < SHARD_VOICE_CHANCE) {
                triggerUnstableShardDrop(false);
            }
        }, VOICE_TICK_MS);
    } else if (!activeInVoice && voiceIntervalId !== null) {
        stopVoiceInterval();
    }
}

function handleMessageCreate(event: any) {
    if (!trackingActive || !state.initialized) return;
    if (event?.optimistic) return;
    const currentUserId = getCurrentUserId();
    if (!currentUserId || event?.message?.author?.id !== currentUserId) return;

    const now = Date.now();
    if (now - lastMessageRewardAt < MESSAGE_COOLDOWN_MS) return;
    lastMessageRewardAt = now;

    const hh = getHappyHourStatus(now, state);
    const reward = getActivityReward(BASE_MESSAGE_REWARD, state.prestigeLevel, hh.multiplier);
    state = {
        ...state,
        balance: state.balance + reward,
        totalMessages: state.totalMessages + 1,
        totalEarned: state.totalEarned + reward,
        eventMultiplier: hh.multiplier
    };
    showRewardCornerToast({
        amount: reward,
        source: hh.active ? `Сообщение • ${hh.multiplierLabel}` : "Сообщение"
    });
    grantAchievementsIfEligible({ nightActivity: true });
    void persistState();
    emitStateChange(false);

    if (Math.random() < SHARD_MESSAGE_CHANCE) {
        triggerUnstableShardDrop(false);
    }
}

function handleVoiceStateUpdates(event: any) {
    if (!trackingActive) return;
    const currentUserId = getCurrentUserId();
    if (!currentUserId) return;
    const updates = Array.isArray(event?.voiceStates) ? event.voiceStates : [];
    if (updates.length === 0 || updates.some((u: any) => u?.userId === currentUserId)) {
        syncVoiceTimerState();
    }
}

function handleReactionAdd(event: any) {
    if (!trackingActive || !state.initialized) return;
    if (event?.optimistic) return;
    const currentUserId = getCurrentUserId();
    if (!currentUserId || event?.userId !== currentUserId) return;

    const now = Date.now();
    if (now - lastReactionRewardAt < REACTION_COOLDOWN_MS) return;
    lastReactionRewardAt = now;

    const hh = getHappyHourStatus(now, state);
    const reward = getActivityReward(BASE_REACTION_REWARD, state.prestigeLevel, hh.multiplier);
    state = {
        ...state,
        balance: state.balance + reward,
        totalReactions: state.totalReactions + 1,
        totalEarned: state.totalEarned + reward,
        eventMultiplier: hh.multiplier
    };
    showRewardCornerToast({
        amount: reward,
        source: hh.active ? `Реакция • ${hh.multiplierLabel}` : "Реакция"
    });
    grantAchievementsIfEligible();
    void persistState();
    emitStateChange(false);
}

export function startActivityTracking() {
    if (trackingActive) return;
    trackingActive = true;
    FluxDispatcher.subscribe("MESSAGE_CREATE", handleMessageCreate);
    FluxDispatcher.subscribe("VOICE_STATE_UPDATES", handleVoiceStateUpdates);
    FluxDispatcher.subscribe("MESSAGE_REACTION_ADD", handleReactionAdd);
    syncVoiceTimerState();
    startHappyHourWatcher();
}

export function stopActivityTracking() {
    trackingActive = false;
    stopVoiceInterval();
    stopHappyHourWatcher();
    clearShardTimers();
    FluxDispatcher.unsubscribe("MESSAGE_CREATE", handleMessageCreate);
    FluxDispatcher.unsubscribe("VOICE_STATE_UPDATES", handleVoiceStateUpdates);
    FluxDispatcher.unsubscribe("MESSAGE_REACTION_ADD", handleReactionAdd);
    if (state.inVoice || state.voiceSessionMinutes !== 0 || state.activeShard !== null) {
        state = {
            ...state,
            inVoice: false,
            voiceSessionMinutes: 0,
            activeShard: null
        };
    }
}

export function getActiveDisplayBadge(st: OrbsUpgraderState = state): {
    level: number;
    prestigeLevel: number;
    isPrestige6Pending: boolean;
} {
    if (st.prestigeLevel >= MAX_PRESTIGE && !st.prestige6Unlocked) {
        return {
            level: MAX_LEVEL,
            prestigeLevel: MAX_PRESTIGE - 1,
            isPrestige6Pending: true
        };
    }
    return {
        level: st.prestigeLevel >= MAX_PRESTIGE ? 1 : st.equippedLevel,
        prestigeLevel: st.prestigeLevel,
        isPrestige6Pending: false
    };
}

export async function upgradeBadgeToNextLevel(): Promise<{ ok: boolean; error?: string; newLevel?: number; }> {
    if (state.prestigeLevel >= MAX_PRESTIGE) {
        return { ok: false, error: `На Престиже VI доступен один финальный значок — купите его за ${PRESTIGE_6_BADGE_COST.toLocaleString("ru-RU")} кристаллов.` };
    }
    const next = getNextLevelInfo(state.level);
    if (!next) {
        return { ok: false, error: "Достигнут максимальный 5-й уровень текущего Престижа!" };
    }

    const cost = getUpgradeCost(next.level, state.prestigeLevel);
    if (cost === null) {
        return { ok: false, error: "Некорректная стоимость улучшения." };
    }

    if (state.balance < cost) {
        return {
            ok: false,
            error: `Недостаточно кристаллов прокачки: нужно ${cost.toLocaleString("ru-RU")}, доступно ${state.balance.toLocaleString("ru-RU")}.`
        };
    }

    state = {
        ...state,
        level: next.level,
        equippedLevel: next.level,
        balance: state.balance - cost,
        totalSpent: state.totalSpent + cost
    };
    await persistState();
    const display = getActiveDisplayBadge(state);
    scheduleOwnBadgeStatusSync(display.level, display.prestigeLevel);
    emitStateChange(true);
    return { ok: true, newLevel: next.level };
}

export async function activatePrestigeRebirth(): Promise<{ ok: boolean; error?: string; newPrestige?: number; }> {
    if (state.level < MAX_LEVEL) {
        return { ok: false, error: "Перерождение доступно только после достижения 5-го уровня «Легенда»." };
    }

    if (state.prestigeLevel >= MAX_PRESTIGE) {
        return { ok: false, error: "Достигнут финальный Престиж VI!" };
    }

    const cost = getNextPrestigeCost(state.prestigeLevel);
    if (cost === null) {
        return { ok: false, error: "Достигнут финальный Престиж VI!" };
    }

    if (state.balance < cost) {
        return {
            ok: false,
            error: `Недостаточно кристаллов для перерождения: нужно ${cost.toLocaleString("ru-RU")}, доступно ${state.balance.toLocaleString("ru-RU")}.`
        };
    }

    const nextPrestige = state.prestigeLevel + 1;
    state = {
        ...state,
        prestigeLevel: nextPrestige,
        level: 1,
        equippedLevel: 1,
        prestige6Unlocked: false,
        balance: state.balance - cost,
        totalSpent: state.totalSpent + cost
    };
    grantAchievementsIfEligible();
    await persistState();
    const display = getActiveDisplayBadge(state);
    scheduleOwnBadgeStatusSync(display.level, display.prestigeLevel);
    emitStateChange(true);
    return { ok: true, newPrestige: nextPrestige };
}

export async function unlockPrestige6Badge(): Promise<{ ok: boolean; error?: string; }> {
    if (state.prestigeLevel < MAX_PRESTIGE) {
        return { ok: false, error: "Сначала перейдите на Престиж VI." };
    }
    if (state.prestige6Unlocked) {
        return { ok: true };
    }
    if (state.balance < PRESTIGE_6_BADGE_COST) {
        return {
            ok: false,
            error: `Недостаточно кристаллов: нужно ${PRESTIGE_6_BADGE_COST.toLocaleString("ru-RU")}, доступно ${state.balance.toLocaleString("ru-RU")}.`
        };
    }

    state = {
        ...state,
        level: 1,
        equippedLevel: 1,
        prestige6Unlocked: true,
        balance: state.balance - PRESTIGE_6_BADGE_COST,
        totalSpent: state.totalSpent + PRESTIGE_6_BADGE_COST
    };
    await persistState();
    const display = getActiveDisplayBadge(state);
    scheduleOwnBadgeStatusSync(display.level, display.prestigeLevel);
    emitStateChange(true);
    return { ok: true };
}

export async function equipBadgeLevel(targetLevel: number): Promise<{ ok: boolean; error?: string; }> {
    const lv = clampLevel(targetLevel);
    if (lv > state.level) {
        return { ok: false, error: "Этот облик ещё не открыт в текущем Престиже." };
    }

    if (state.equippedLevel === lv) {
        return { ok: true };
    }

    state = {
        ...state,
        equippedLevel: lv
    };
    await persistState();
    const display = getActiveDisplayBadge(state);
    scheduleOwnBadgeStatusSync(display.level, display.prestigeLevel);
    emitStateChange(true);
    return { ok: true };
}

export async function resetOrbsProgress(): Promise<void> {
    clearMiniBoostTimer();
    clearShardTimers();
    state = {
        ...makeDefaultState(Date.now()),
        inVoice: isCurrentUserInVoice()
    };
    await persistState();
    const display = getActiveDisplayBadge(state);
    scheduleOwnBadgeStatusSync(display.level, display.prestigeLevel);
    emitStateChange(true);
}

export function subscribeOrbsUpgrader(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function useOrbsUpgraderState(): OrbsUpgraderState {
    const [snapshot, setSnapshot] = React.useState<OrbsUpgraderState>(state);

    React.useEffect(() => {
        setSnapshot(state);
        return subscribeOrbsUpgrader(() => setSnapshot({ ...state }));
    }, []);

    return snapshot;
}
