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

export const DEFAULT_STARTING_CRYSTALS = 1300;
export const BASE_MESSAGE_REWARD = 5;
export const BASE_VOICE_REWARD = 10;
export const BASE_REACTION_REWARD = 2;

export const MESSAGE_COOLDOWN_MS = 10_000;
export const REACTION_COOLDOWN_MS = 5_000;
export const VOICE_TICK_MS = 60_000;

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
    obtainedAt: string;
    unlockedAchievements: AchievementId[];
    inVoice: boolean;
    voiceSessionMinutes: number;
}

function makeDefaultState(): OrbsUpgraderState {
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
        obtainedAt: new Date().toISOString(),
        unlockedAchievements: [],
        inVoice: false,
        voiceSessionMinutes: 0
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
let trackingActive = false;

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
        return state;
    }

    loadedForUserId = userId;
    const saved = await DataStore.get<Partial<OrbsUpgraderState>>(getStorageKey()).catch(() => undefined);
    let dirty = false;

    if (saved && typeof saved.level === "number" && typeof saved.balance === "number") {
        const level = clampLevel(saved.level);
        const equippedRaw = typeof saved.equippedLevel === "number" ? clampLevel(saved.equippedLevel) : level;
        const prestigeLevel = clampPrestige(saved.prestigeLevel ?? 0);
        const validAchIds = new Set<string>(ORBS_ACHIEVEMENTS.map(a => a.id));
        const savedAchievements = Array.isArray(saved.unlockedAchievements)
            ? saved.unlockedAchievements.filter((id): id is AchievementId => typeof id === "string" && validAchIds.has(id))
            : [];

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
            obtainedAt: typeof saved.obtainedAt === "string" ? saved.obtainedAt : new Date().toISOString(),
            unlockedAchievements: savedAchievements,
            inVoice: isCurrentUserInVoice(),
            voiceSessionMinutes: state.voiceSessionMinutes
        };
    } else {
        state = {
            ...makeDefaultState(),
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
            const reward = getActivityReward(BASE_VOICE_REWARD, state.prestigeLevel);
            state = {
                ...state,
                balance: state.balance + reward,
                totalVoiceMinutes: state.totalVoiceMinutes + 1,
                totalEarned: state.totalEarned + reward,
                inVoice: true,
                voiceSessionMinutes: state.voiceSessionMinutes + 1
            };
            showRewardCornerToast({
                amount: reward,
                source: "Войс (1 мин)"
            });
            grantAchievementsIfEligible({ nightActivity: true });
            void persistState();
            emitStateChange(false);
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

    const reward = getActivityReward(BASE_MESSAGE_REWARD, state.prestigeLevel);
    state = {
        ...state,
        balance: state.balance + reward,
        totalMessages: state.totalMessages + 1,
        totalEarned: state.totalEarned + reward
    };
    showRewardCornerToast({
        amount: reward,
        source: "Сообщение"
    });
    grantAchievementsIfEligible({ nightActivity: true });
    void persistState();
    emitStateChange(false);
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

    const reward = getActivityReward(BASE_REACTION_REWARD, state.prestigeLevel);
    state = {
        ...state,
        balance: state.balance + reward,
        totalReactions: state.totalReactions + 1,
        totalEarned: state.totalEarned + reward
    };
    showRewardCornerToast({
        amount: reward,
        source: "Реакция"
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
}

export function stopActivityTracking() {
    trackingActive = false;
    stopVoiceInterval();
    FluxDispatcher.unsubscribe("MESSAGE_CREATE", handleMessageCreate);
    FluxDispatcher.unsubscribe("VOICE_STATE_UPDATES", handleVoiceStateUpdates);
    FluxDispatcher.unsubscribe("MESSAGE_REACTION_ADD", handleReactionAdd);
    if (state.inVoice || state.voiceSessionMinutes !== 0) {
        state = {
            ...state,
            inVoice: false,
            voiceSessionMinutes: 0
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
        return { ok: false, error: "На Престиже VI доступен один финальный значок — купите его за 11 000 кристаллов." };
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
    emitStateChange(true);
    return { ok: true };
}

export async function resetOrbsProgress(): Promise<void> {
    state = {
        ...makeDefaultState(),
        inVoice: isCurrentUserInVoice()
    };
    await persistState();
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
