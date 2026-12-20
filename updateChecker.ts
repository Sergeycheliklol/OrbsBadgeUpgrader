/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { React } from "@webpack/common";

import { showUpdateCornerToast } from "./cornerToast";
import { settings } from "./settings";

// Автоматически обновляется в GitHub Actions на номер собираемого релиза (1.0.<run_number>)
export const PLUGIN_VERSION = "1.0.2";

export const REPO_RELEASES_API = "https://api.github.com/repos/Sergeycheliklol/OrbsBadgeUpgrader/releases/latest";
export const REPO_RELEASES_PAGE = "https://github.com/Sergeycheliklol/OrbsBadgeUpgrader/releases/latest";
export const REPO_INSTALLER_DIRECT_URL = "https://github.com/Sergeycheliklol/OrbsBadgeUpgrader/releases/latest/download/OrbsBadgeUpgraderInstaller.exe";

const INITIAL_CHECK_DELAY_MS = 4_000;
const PERIODIC_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000; // 4 часа

export interface PluginUpdateState {
    currentVersion: string;
    latestVersion: string | null;
    hasUpdate: boolean;
    releaseUrl: string;
    downloadUrl: string;
    checking: boolean;
    dismissed: boolean;
    lastCheckedAt: number;
    error: string | null;
}

let updateState: PluginUpdateState = {
    currentVersion: PLUGIN_VERSION,
    latestVersion: null,
    hasUpdate: false,
    releaseUrl: REPO_RELEASES_PAGE,
    downloadUrl: REPO_INSTALLER_DIRECT_URL,
    checking: false,
    dismissed: false,
    lastCheckedAt: 0,
    error: null
};

let checkerRunning = false;
let initialCheckTimer: ReturnType<typeof setTimeout> | null = null;
let periodicCheckInterval: ReturnType<typeof setInterval> | null = null;
let notifiedVersion: string | null = null;

const listeners = new Set<() => void>();

function emitUpdateChange() {
    for (const fn of listeners) fn();
}

export function normalizeVersion(raw: string): string {
    return raw.trim().replace(/^v/i, "");
}

export function compareVersions(aRaw: string, bRaw: string): number {
    const a = normalizeVersion(aRaw).split(".").map(n => parseInt(n, 10) || 0);
    const b = normalizeVersion(bRaw).split(".").map(n => parseInt(n, 10) || 0);
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
        const av = a[i] ?? 0;
        const bv = b[i] ?? 0;
        if (av > bv) return 1;
        if (av < bv) return -1;
    }
    return 0;
}

export function openExternalUrl(url: string) {
    try {
        const nativeOpen = (globalThis as any)?.VencordNative?.native?.openExternal;
        if (typeof nativeOpen === "function") {
            void nativeOpen(url);
            return;
        }
    } catch {
        // fallback below
    }
    try {
        window.open(url, "_blank", "noopener,noreferrer");
    } catch {
        // ignore
    }
}

export async function checkForPluginUpdates(manual = false): Promise<PluginUpdateState> {
    if (!manual && !settings.store.checkUpdates) {
        return updateState;
    }
    if (updateState.checking) {
        return updateState;
    }

    updateState = { ...updateState, checking: true, error: null };
    emitUpdateChange();

    try {
        const res = await fetch(REPO_RELEASES_API, {
            method: "GET",
            headers: {
                Accept: "application/vnd.github+json"
            },
            cache: "no-store"
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json() as {
            tag_name?: string;
            html_url?: string;
            assets?: Array<{ name?: string; browser_download_url?: string; }>;
        };

        const rawTag = typeof data?.tag_name === "string" ? data.tag_name : "";
        const latestVersion = rawTag ? normalizeVersion(rawTag) : null;
        const hasUpdate = latestVersion !== null && compareVersions(latestVersion, PLUGIN_VERSION) > 0;
        const releaseUrl = typeof data?.html_url === "string" && data.html_url ? data.html_url : REPO_RELEASES_PAGE;
        const exeAsset = Array.isArray(data?.assets)
            ? data.assets.find(a => typeof a?.name === "string" && a.name.toLowerCase().endsWith(".exe"))
            : undefined;
        const downloadUrl = exeAsset?.browser_download_url || REPO_INSTALLER_DIRECT_URL;

        const isNewerThanDismissed = latestVersion !== null && latestVersion !== updateState.latestVersion;

        updateState = {
            currentVersion: PLUGIN_VERSION,
            latestVersion,
            hasUpdate,
            releaseUrl,
            downloadUrl,
            checking: false,
            dismissed: manual ? false : (isNewerThanDismissed ? false : updateState.dismissed),
            lastCheckedAt: Date.now(),
            error: null
        };
        emitUpdateChange();

        if (hasUpdate && latestVersion && notifiedVersion !== latestVersion) {
            notifiedVersion = latestVersion;
            showUpdateCornerToast({ latestVersion });
        }
    } catch (err: any) {
        updateState = {
            ...updateState,
            checking: false,
            lastCheckedAt: Date.now(),
            error: manual ? `Не удалось проверить обновления (${err?.message ?? "ошибка сети"})` : null
        };
        emitUpdateChange();
    }

    return updateState;
}

export function dismissUpdateBanner() {
    if (!updateState.dismissed) {
        updateState = { ...updateState, dismissed: true };
        emitUpdateChange();
    }
}

export function startUpdateChecker() {
    if (checkerRunning) return;
    checkerRunning = true;

    initialCheckTimer = setTimeout(() => {
        initialCheckTimer = null;
        if (!checkerRunning) return;
        void checkForPluginUpdates(false);
    }, INITIAL_CHECK_DELAY_MS);

    periodicCheckInterval = setInterval(() => {
        if (!checkerRunning) return;
        void checkForPluginUpdates(false);
    }, PERIODIC_CHECK_INTERVAL_MS);
}

export function stopUpdateChecker() {
    checkerRunning = false;
    if (initialCheckTimer !== null) {
        clearTimeout(initialCheckTimer);
        initialCheckTimer = null;
    }
    if (periodicCheckInterval !== null) {
        clearInterval(periodicCheckInterval);
        periodicCheckInterval = null;
    }
}

export function getPluginUpdateState(): PluginUpdateState {
    return updateState;
}

export function usePluginUpdateState(): PluginUpdateState {
    const [snapshot, setSnapshot] = React.useState<PluginUpdateState>(updateState);

    React.useEffect(() => {
        setSnapshot(updateState);
        const listener = () => setSnapshot({ ...updateState });
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    }, []);

    return snapshot;
}
