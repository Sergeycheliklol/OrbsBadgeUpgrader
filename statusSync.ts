/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { getUserSettingLazy } from "@api/UserSettings";
import { findStoreLazy } from "@webpack";
import { AuthenticationStore, FluxDispatcher, PresenceStore, UserProfileStore, UserStore } from "@webpack/common";

import { clampLevel, clampPrestige } from "./badges";
import { settings } from "./settings";

// Невидимая последовательность (5 символов нулевой ширины, не обрезается .trim() в Discord):
// \u200B (ZWSP) + \u200D (ZWJ) + [\uFE00-\uFE06] (Prestige 0..6) + [\uFE01-\uFE05] (Tier 1..5) + \u200C (ZWNJ)
const MARKER_PREFIX = "\u200B\u200D";
const MARKER_SUFFIX = "\u200C";
const VS_BASE = 0xFE00;
const MARKER_LENGTH = 5;
const DISCORD_MAX_CUSTOM_STATUS_LEN = 128;

const MARKER_MATCH_REGEX = /\u200B\u200D([\uFE00-\uFE06])([\uFE01-\uFE05])\u200C/;
const MARKER_STRIP_REGEX = /\u200B\u200D[\uFE00-\uFE06][\uFE01-\uFE05]\u200C/g;

export interface SyncedOrbsBadge {
    tier: number;     // 1..5
    prestige: number; // 0..6
}

interface DiscordCustomStatusSetting {
    text?: string;
    expiresAtMs?: string;
    emojiId?: string;
    emojiName?: string;
    createdAtMs?: string;
}

const CustomStatusSetting = getUserSettingLazy<DiscordCustomStatusSetting | undefined>("status", "customStatus");

const BadgeDirectoryStore = findStoreLazy("BadgeDirectoryStore") as {
    emitChange?: () => void;
} | undefined;

const remoteBadgeCache = new Map<string, SyncedOrbsBadge>();

let statusSyncActive = false;
let writeDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export function encodeOrbsStatusMarker(tier: number, prestige: number): string {
    const t = clampLevel(tier);
    const p = clampPrestige(prestige);
    return `${MARKER_PREFIX}${String.fromCharCode(VS_BASE + p)}${String.fromCharCode(VS_BASE + t)}${MARKER_SUFFIX}`;
}

export function decodeOrbsStatusMarker(text: string | null | undefined): SyncedOrbsBadge | null {
    if (typeof text !== "string" || text.length < MARKER_LENGTH) return null;
    const match = MARKER_MATCH_REGEX.exec(text);
    if (!match) return null;

    const prestige = match[1].charCodeAt(0) - VS_BASE;
    const tier = match[2].charCodeAt(0) - VS_BASE;
    return {
        tier: clampLevel(tier),
        prestige: clampPrestige(prestige)
    };
}

export function stripOrbsStatusMarker(text: string | null | undefined): string {
    if (typeof text !== "string") return "";
    return text.replace(MARKER_STRIP_REGEX, "");
}

function getCurrentUserId(): string | null {
    return AuthenticationStore?.getId?.() ?? UserStore?.getCurrentUser?.()?.id ?? null;
}

function notifyRemoteBadgesUpdated() {
    try {
        (UserProfileStore as any)?.emitChange?.();
    } catch {
        // ignore
    }
    try {
        BadgeDirectoryStore?.emitChange?.();
    } catch {
        // ignore
    }
}

function writeOwnCustomStatusNow(tier: number, prestige: number) {
    if (!settings.store.syncBadgeViaStatus) return;
    try {
        const setting = CustomStatusSetting;
        if (!setting?.updateSetting) return;

        const current = setting.getSetting?.();
        const currentText = typeof current?.text === "string" ? current.text : "";
        const marker = encodeOrbsStatusMarker(tier, prestige);

        // Если текущий статус уже содержит точно такой же маркер — ничего не отправляем
        const existing = decodeOrbsStatusMarker(currentText);
        if (existing && existing.tier === clampLevel(tier) && existing.prestige === clampPrestige(prestige) && currentText.endsWith(marker)) {
            return;
        }

        const cleanBase = stripOrbsStatusMarker(currentText);
        const maxBaseLen = DISCORD_MAX_CUSTOM_STATUS_LEN - MARKER_LENGTH;
        const safeBase = cleanBase.length > maxBaseLen ? cleanBase.slice(0, maxBaseLen) : cleanBase;
        const nextText = `${safeBase}${marker}`;

        const rawExpires = Number(current?.expiresAtMs ?? 0);
        const expiresAtMs = Number.isFinite(rawExpires) && rawExpires > Date.now() ? String(rawExpires) : "0";
        const createdAtMs = current?.createdAtMs && current.createdAtMs !== "0"
            ? String(current.createdAtMs)
            : String(Date.now());

        void setting.updateSetting({
            text: nextText,
            expiresAtMs,
            emojiId: current?.emojiId ?? "0",
            emojiName: current?.emojiName ?? "",
            createdAtMs
        });
    } catch {
        // ignore if UserSettingsAPI is not ready yet
    }
}

export function scheduleOwnBadgeStatusSync(tier: number, prestige: number, immediate = false) {
    if (writeDebounceTimer !== null) {
        clearTimeout(writeDebounceTimer);
        writeDebounceTimer = null;
    }
    if (!settings.store.syncBadgeViaStatus) return;

    if (immediate) {
        writeOwnCustomStatusNow(tier, prestige);
        return;
    }

    writeDebounceTimer = setTimeout(() => {
        writeDebounceTimer = null;
        writeOwnCustomStatusNow(tier, prestige);
    }, 600);
}

export function clearOwnBadgeFromCustomStatus() {
    if (writeDebounceTimer !== null) {
        clearTimeout(writeDebounceTimer);
        writeDebounceTimer = null;
    }
    try {
        const setting = CustomStatusSetting;
        if (!setting?.updateSetting) return;

        const current = setting.getSetting?.();
        const currentText = typeof current?.text === "string" ? current.text : "";
        if (!decodeOrbsStatusMarker(currentText)) return;

        const cleanText = stripOrbsStatusMarker(currentText);
        const rawExpires = Number(current?.expiresAtMs ?? 0);
        const expiresAtMs = Number.isFinite(rawExpires) && rawExpires > Date.now() ? String(rawExpires) : "0";
        const hasEmoji = Boolean((current?.emojiId && current.emojiId !== "0") || current?.emojiName);

        void setting.updateSetting({
            text: cleanText,
            expiresAtMs: (cleanText.length > 0 || hasEmoji) ? expiresAtMs : "0",
            emojiId: current?.emojiId ?? "0",
            emojiName: current?.emojiName ?? ""
        });
    } catch {
        // ignore
    }
}

function extractCustomStatusFromActivities(activities: any[] | null | undefined): string | null {
    if (!Array.isArray(activities)) return null;
    for (const act of activities) {
        if (!act) continue;
        if (act.type === 4 || act.id === "custom") {
            return typeof act.state === "string" ? act.state : null;
        }
    }
    return null;
}

export function readRemoteOrbsBadgeFromPresence(userId: string): SyncedOrbsBadge | null {
    if (!userId || !settings.store.syncBadgeViaStatus) return null;
    try {
        const customAct = PresenceStore?.findActivity?.(userId, a => a?.type === 4 || a?.id === "custom")
            ?? PresenceStore?.getActivities?.(userId)?.find(a => a?.type === 4 || a?.id === "custom");

        const statusText = typeof customAct?.state === "string" ? customAct.state : null;
        if (statusText !== null) {
            const decoded = decodeOrbsStatusMarker(statusText);
            if (decoded) {
                remoteBadgeCache.set(userId, decoded);
                return decoded;
            }
            // Пользователь онлайн со статусом без маркера — сбрасываем кеш
            remoteBadgeCache.delete(userId);
            return null;
        }

        // Если пользователь онлайн без кастомного статуса — маркера нет; если оффлайн — допускаем кеш текущей сессии
        const onlineStatus = PresenceStore?.getStatus?.(userId);
        if (onlineStatus && onlineStatus !== "offline" && onlineStatus !== "invisible") {
            remoteBadgeCache.delete(userId);
            return null;
        }

        return remoteBadgeCache.get(userId) ?? null;
    } catch {
        return remoteBadgeCache.get(userId) ?? null;
    }
}

function applyPresenceUpdateEntry(entry: any, currentUserId: string | null): boolean {
    const userId = entry?.user?.id ?? entry?.userId;
    if (!userId || userId === currentUserId) return false;

    const prev = remoteBadgeCache.get(userId);
    const statusText = extractCustomStatusFromActivities(entry?.activities);

    if (statusText !== null) {
        const next = decodeOrbsStatusMarker(statusText);
        if (next) {
            if (!prev || prev.tier !== next.tier || prev.prestige !== next.prestige) {
                remoteBadgeCache.set(userId, next);
                return true;
            }
            return false;
        }
        if (prev) {
            remoteBadgeCache.delete(userId);
            return true;
        }
        return false;
    }

    const status = entry?.status;
    if (status && status !== "offline" && status !== "invisible" && prev) {
        remoteBadgeCache.delete(userId);
        return true;
    }
    return false;
}

function handlePresenceUpdates(event: any) {
    if (!statusSyncActive || !settings.store.syncBadgeViaStatus) return;
    const currentUserId = getCurrentUserId();
    const updates = Array.isArray(event?.updates) ? event.updates : [];
    let anyChanged = false;

    for (const update of updates) {
        if (applyPresenceUpdateEntry(update, currentUserId)) {
            anyChanged = true;
        }
    }

    if (anyChanged) {
        notifyRemoteBadgesUpdated();
    }
}

function handleSinglePresenceUpdate(event: any) {
    if (!statusSyncActive || !settings.store.syncBadgeViaStatus) return;
    const currentUserId = getCurrentUserId();
    if (applyPresenceUpdateEntry(event, currentUserId)) {
        notifyRemoteBadgesUpdated();
    }
}

export function scanExistingPresences() {
    if (!settings.store.syncBadgeViaStatus) return;
    try {
        const currentUserId = getCurrentUserId();
        const users = UserStore?.getUsers?.();
        if (!users) return;
        let foundAny = false;
        for (const userId of Object.keys(users)) {
            if (userId === currentUserId) continue;
            const prev = remoteBadgeCache.get(userId);
            const next = readRemoteOrbsBadgeFromPresence(userId);
            if (next && (!prev || prev.tier !== next.tier || prev.prestige !== next.prestige)) {
                foundAny = true;
            }
        }
        if (foundAny) {
            notifyRemoteBadgesUpdated();
        }
    } catch {
        // ignore
    }
}

export function startStatusSync() {
    if (statusSyncActive) return;
    statusSyncActive = true;
    FluxDispatcher.subscribe("PRESENCE_UPDATES", handlePresenceUpdates);
    FluxDispatcher.subscribe("PRESENCE_UPDATE", handleSinglePresenceUpdate);
    scanExistingPresences();
}

export function stopStatusSync() {
    statusSyncActive = false;
    if (writeDebounceTimer !== null) {
        clearTimeout(writeDebounceTimer);
        writeDebounceTimer = null;
    }
    FluxDispatcher.unsubscribe("PRESENCE_UPDATES", handlePresenceUpdates);
    FluxDispatcher.unsubscribe("PRESENCE_UPDATE", handleSinglePresenceUpdate);
    remoteBadgeCache.clear();
}

export function clearRemoteBadgeCache() {
    remoteBadgeCache.clear();
    notifyRemoteBadgesUpdated();
}
