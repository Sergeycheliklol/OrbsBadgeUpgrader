/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { addProfileBadge, BadgePosition, DirectoryBadge, ProfileBadge, removeProfileBadge } from "@api/Badges";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import definePlugin from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";
import { AuthenticationStore, closeAllModals, NavigationRouter, React, UserProfileStore, UserStore } from "@webpack/common";
import type { ComponentType } from "react";

import {
    formatBadgeInfoLabel,
    formatBadgeTitle,
    getBadgeDataUrl,
    getIncomeMultiplier,
    getLevelInfo,
    getNextLevelInfo,
    getNextPrestigeCost,
    getPrestigeRoman,
    getUpgradeCost,
    isPrestige6,
    MAX_LEVEL,
    MAX_PRESTIGE,
    PRESTIGE_6_BADGE_COST,
    PRESTIGE_EFFECT_DESCRIPTIONS,
    UpgradeCrystalIcon
} from "./badges";
import { mountCornerToastOverlay, unmountCornerToastOverlay } from "./cornerToast";
import { registerSyncToggleListener, settings } from "./settings";
import {
    clearOwnBadgeFromCustomStatus,
    clearRemoteBadgeCache,
    readRemoteOrbsBadgeFromPresence,
    scanExistingPresences,
    scheduleOwnBadgeStatusSync,
    startStatusSync,
    stopStatusSync
} from "./statusSync";
import {
    addDevCrystals,
    getActiveDisplayBadge,
    getHappyHourStatus,
    getOrbsUpgraderState,
    initOrbsUpgraderState,
    startActivityTracking,
    stopActivityTracking,
    triggerUnstableShardDrop,
    useOrbsUpgraderState
} from "./store";
import { mountUnstableShardPortal, unmountUnstableShardPortal } from "./UnstableShardPortal";
import {
    checkForPluginUpdates,
    openExternalUrl,
    PLUGIN_VERSION,
    startUpdateChecker,
    stopUpdateChecker,
    usePluginUpdateState
} from "./updateChecker";
import { UpgraderPage } from "./UpgraderPage";

export const ORBS_UPGRADER_ROUTE = "/orbs-upgrader";
const NATIVE_ORB_BADGE_ID = 16;
const NATIVE_ORB_LEGACY_ID = "orb_profile_badge";
const CUSTOM_BADGE_ID_PREFIX = "orbs_upgrader_";

const PrivateChannelLinkButton = findComponentByCodeLazy("nitroHoverGradient", "hoverGradientStart") as ComponentType<{
    route: string;
    selected: boolean;
    icon: ComponentType<{ className?: string; size?: string; color?: string; }>;
    text: string;
    onClick?: () => void;
    children?: React.ReactNode;
}>;

let activeDirectoryState: {
    badge?: DirectoryBadge;
    userId?: string;
    isViewingOtherUser?: boolean;
} = {};

function openOrbsUpgraderPage() {
    try {
        closeAllModals();
    } catch {
        // ignore
    }
    NavigationRouter.transitionTo(ORBS_UPGRADER_ROUTE);
}

function OrbsNavIcon({ className }: { className?: string; size?: string; color?: string; }) {
    return <UpgradeCrystalIcon size={20} className={className} />;
}

function OrbsSidebarTab({ selectionPath }: { selectionPath: string; }) {
    const state = useOrbsUpgraderState();
    const updateInfo = usePluginUpdateState();
    const display = getActiveDisplayBadge(state);
    const info = getLevelInfo(display.level, display.prestigeLevel);
    const title = formatBadgeTitle(display.level, display.prestigeLevel);
    const roman = getPrestigeRoman(state.prestigeLevel);
    const selected = typeof selectionPath === "string" && selectionPath.startsWith(ORBS_UPGRADER_ROUTE);
    const showUpdateDot = updateInfo.hasUpdate && !updateInfo.dismissed;

    const navLabel = isPrestige6(state.prestigeLevel)
        ? (state.prestige6Unlocked ? "Престиж VI" : `VI • ${(PRESTIGE_6_BADGE_COST / 1000).toFixed(1)}к`)
        : (roman ? `Ур. ${state.level} • ${roman}` : `Ур. ${state.level}`);

    return (
        <PrivateChannelLinkButton
            selected={selected}
            route={ORBS_UPGRADER_ROUTE}
            icon={OrbsNavIcon}
            text="Прокачка Orbs"
            onClick={() => NavigationRouter.transitionTo(ORBS_UPGRADER_ROUTE)}
        >
            <span
                className="vc-orbs-nav-badge"
                title={showUpdateDot ? `${title} • Доступно обновление v${updateInfo.latestVersion}!` : title}
                style={{ borderColor: showUpdateDot ? "#fde047" : info.accentColor }}
            >
                {showUpdateDot && <span className="vc-orbs-nav-update-dot" />}
                {navLabel}
            </span>
        </PrivateChannelLinkButton>
    );
}

function isTargetOrbsDirectoryBadge(badge?: DirectoryBadge): boolean {
    if (!badge) return false;
    const raw = badge as any;
    if (raw.badge_id === NATIVE_ORB_BADGE_ID || String(raw.badge_id) === String(NATIVE_ORB_BADGE_ID)) {
        return true;
    }
    if (typeof raw.originalBadgeId === "string" && raw.originalBadgeId.startsWith(CUSTOM_BADGE_ID_PREFIX)) {
        return true;
    }
    if (typeof raw.badge_id === "string" && raw.badge_id.includes(CUSTOM_BADGE_ID_PREFIX)) {
        return true;
    }
    return false;
}

function getBadgeDescriptionWithPrestige(level: number, prestigeLevel: number): string {
    const info = getLevelInfo(level, prestigeLevel);
    if (prestigeLevel <= 0 || isPrestige6(prestigeLevel)) return info.description;
    const roman = getPrestigeRoman(prestigeLevel);
    return `${info.description} Эффект Престижа ${roman}: ${PRESTIGE_EFFECT_DESCRIPTIONS[prestigeLevel]}.`;
}

function resolveUserOrbsBadge(userId: string): { level: number; prestigeLevel: number; isSelf: boolean; } | null {
    const currentUserId = AuthenticationStore?.getId?.() ?? UserStore?.getCurrentUser?.()?.id;
    if (currentUserId && userId === currentUserId) {
        const display = getActiveDisplayBadge(getOrbsUpgraderState());
        return { level: display.level, prestigeLevel: display.prestigeLevel, isSelf: true };
    }
    const remote = readRemoteOrbsBadgeFromPresence(userId);
    if (!remote) return null;
    return { level: remote.tier, prestigeLevel: remote.prestige, isSelf: false };
}

function buildUpgradedDirectoryBadge(baseBadge: any, userId: string, resolved: { level: number; prestigeLevel: number; isSelf: boolean; }): DirectoryBadge {
    const state = getOrbsUpgraderState();
    const info = getLevelInfo(resolved.level, resolved.prestigeLevel);
    const title = formatBadgeTitle(resolved.level, resolved.prestigeLevel);
    const infoLabel = formatBadgeInfoLabel(resolved.level, resolved.prestigeLevel);
    const dataUrl = getBadgeDataUrl(resolved.level, resolved.prestigeLevel);

    return {
        ...(baseBadge ?? {}),
        badge_id: baseBadge?.badge_id ?? NATIVE_ORB_BADGE_ID,
        name: title,
        description: getBadgeDescriptionWithPrestige(resolved.level, resolved.prestigeLevel),
        info_label: infoLabel,
        rarity: info.rarity,
        simple_icon_url: dataUrl,
        complex_icon_static_url: dataUrl,
        obtained_at: baseBadge?.obtained_at ?? (resolved.isSelf ? state.obtainedAt : undefined),
        is_earnable: false,
        owned: true,
        hidden: false,
        tiers: [],
        userId
    } as DirectoryBadge;
}

function OrbsDirectoryBottomCard() {
    const state = useOrbsUpgraderState();
    const { badge, userId, isViewingOtherUser } = activeDirectoryState;

    const currentUserId = UserStore.getCurrentUser()?.id;
    const isSelf = !isViewingOtherUser || !userId || userId === currentUserId;

    if (!isSelf || !isTargetOrbsDirectoryBadge(badge)) return null;

    const display = getActiveDisplayBadge(state);
    const title = formatBadgeTitle(display.level, display.prestigeLevel);
    const inPrestige6 = isPrestige6(state.prestigeLevel);
    const next = inPrestige6 ? null : getNextLevelInfo(state.level);
    const nextUpgradeCost = next ? getUpgradeCost(next.level, state.prestigeLevel) : null;
    const nextPrestigeCost = getNextPrestigeCost(state.prestigeLevel);
    const isAbsoluteMax = inPrestige6 && state.prestige6Unlocked;
    const happyHour = getHappyHourStatus(Date.now(), state);
    const mult = (getIncomeMultiplier(state.prestigeLevel) * happyHour.multiplier).toFixed(2);

    return (
        <div className="vc-orbs-directory-card">
            <div className="vc-orbs-directory-row">
                <div className="vc-orbs-directory-meta">
                    <span className="vc-orbs-directory-heading">
                        {inPrestige6 && state.prestige6Unlocked
                            ? title
                            : `${title} • Уровень ${display.level} из ${MAX_LEVEL}`}
                    </span>
                    <span className="vc-orbs-directory-sub">
                        <UpgradeCrystalIcon size={14} />
                        <span>Кристаллы: {state.balance.toLocaleString("ru-RU")} (x{mult})</span>
                        {inPrestige6 ? (
                            isAbsoluteMax
                                ? <span>• Абсолютный максимум достигнут (Престиж VI • Абсолют)</span>
                                : <span>• Финальный значок Престижа VI: {PRESTIGE_6_BADGE_COST.toLocaleString("ru-RU")}</span>
                        ) : next && nextUpgradeCost !== null ? (
                            <span>• До «{next.shortName}»: {nextUpgradeCost.toLocaleString("ru-RU")}</span>
                        ) : nextPrestigeCost !== null ? (
                            <span>• До Престижа {getPrestigeRoman(state.prestigeLevel + 1)}: {nextPrestigeCost.toLocaleString("ru-RU")}</span>
                        ) : null}
                    </span>
                </div>
                <Button size="small" variant="primary" onClick={openOrbsUpgraderPage}>
                    Перейти к прокачке Orbs
                </Button>
            </div>
        </div>
    );
}

function hasNativeOrbBadge(userId: string): boolean {
    try {
        const profile = UserProfileStore.getUserProfile(userId);
        return Array.isArray(profile?.badges) && profile.badges.some(b => b.id === NATIVE_ORB_LEGACY_ID);
    } catch {
        return false;
    }
}

const WrappedOrbsSidebarTab = ErrorBoundary.wrap(OrbsSidebarTab, { noop: true });
const WrappedUpgraderPage = ErrorBoundary.wrap(UpgraderPage, { noop: false });
const WrappedDirectoryCard = ErrorBoundary.wrap(OrbsDirectoryBottomCard, { noop: true });

const OrbsProfileBadgeProvider: ProfileBadge = {
    id: "orbs_upgrader_provider",
    position: BadgePosition.START,
    getBadges({ userId }) {
        if (!userId) return [];

        const resolved = resolveUserOrbsBadge(userId);
        if (!resolved) return [];

        // If user already owns Discord's native orb_profile_badge, we upgrade it in-place to avoid duplicates
        if (hasNativeOrbBadge(userId)) return [];

        const state = getOrbsUpgraderState();
        const info = getLevelInfo(resolved.level, resolved.prestigeLevel);
        const title = formatBadgeTitle(resolved.level, resolved.prestigeLevel);
        const infoLabel = formatBadgeInfoLabel(resolved.level, resolved.prestigeLevel);
        const dataUrl = getBadgeDataUrl(resolved.level, resolved.prestigeLevel);

        const badgeId = resolved.isSelf
            ? `${CUSTOM_BADGE_ID_PREFIX}p${resolved.prestigeLevel}_l${resolved.level}`
            : `${CUSTOM_BADGE_ID_PREFIX}remote_${userId}_p${resolved.prestigeLevel}_l${resolved.level}`;

        return [{
            id: badgeId,
            description: title,
            name: title,
            detail: getBadgeDescriptionWithPrestige(resolved.level, resolved.prestigeLevel),
            infoLabel,
            iconSrc: dataUrl,
            largeIconSrc: dataUrl,
            obtainedAt: resolved.isSelf ? state.obtainedAt : undefined,
            rarity: info.rarity,
            position: BadgePosition.START
        }];
    }
};

export default definePlugin({
    name: "OrbsBadgeUpgrader",
    description: "Локальная прокачка значка Orbs: 5 уровней, 6 Престижей (I–VI), фарм кристаллов, Счастливый час, осколки и синхронизация значков через статус Discord.",
    tags: ["Appearance", "Fun", "Customisation"],
    authors: [{ name: "Sergeycheliklol", id: 0n }],
    dependencies: ["BadgeAPI", "UserSettingsAPI"],
    settings,

    settingsAboutComponent: () => {
        const st = useOrbsUpgraderState();
        const upd = usePluginUpdateState();
        return (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "12px 14px", borderRadius: 10, background: "var(--background-secondary, #2b2d31)", border: "1px solid var(--background-modifier-accent, rgba(255,255,255,0.08))" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 13, color: "var(--text-normal, #dbdee1)" }}>
                        Версия: <b>v{PLUGIN_VERSION}</b>
                        {upd.hasUpdate && upd.latestVersion
                            ? <span style={{ color: "#fde047", marginLeft: 8 }}>• Доступна v{upd.latestVersion}!</span>
                            : upd.error
                                ? <span style={{ color: "#fca5a5", marginLeft: 8 }}>• {upd.error}</span>
                                : upd.lastCheckedAt > 0
                                    ? <span style={{ color: "#4ade80", marginLeft: 8 }}>• Актуальная версия</span>
                                    : null}
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        {upd.hasUpdate && upd.latestVersion ? (
                            <Button
                                size="small"
                                variant="primary"
                                onClick={() => openExternalUrl(upd.downloadUrl)}
                            >
                                Скачать v{upd.latestVersion}
                            </Button>
                        ) : (
                            <Button
                                size="small"
                                variant="secondary"
                                disabled={upd.checking}
                                onClick={() => void checkForPluginUpdates(true)}
                            >
                                {upd.checking ? "Проверка..." : "Проверить обновления"}
                            </Button>
                        )}
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", paddingTop: 10, borderTop: "1px solid var(--background-modifier-accent, rgba(255,255,255,0.07))" }}>
                    <span style={{ fontSize: 13, color: "var(--text-normal, #dbdee1)" }}>
                        Кристаллы прокачки: <b>{st.balance.toLocaleString("ru-RU")}</b>
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <Button
                            size="small"
                            variant="secondary"
                            onClick={() => {
                                mountUnstableShardPortal();
                                triggerUnstableShardDrop(true);
                            }}
                        >
                            Тест дропа
                        </Button>
                        <Button
                            size="small"
                            variant="primary"
                            onClick={() => {
                                void addDevCrystals(100_000);
                            }}
                        >
                            +100 000 Orbs (Dev)
                        </Button>
                    </div>
                </div>
            </div>
        );
    },

    patches: [
        {
            // 1. Add "/orbs-upgrader" to PrivateChannels active path list and inject "Прокачка Orbs" tab right under "Магазин" (Shop)
            find: 'tutorialId:"direct-messages"',
            replacement: [
                {
                    match: /(\[\i\.\i\.FAMILY_CENTER,\i\.\i\.QUEST_HOME,\i\.\i\.COLLECTIBLES_SHOP,)/,
                    replace: '$1"/orbs-upgrader",'
                },
                {
                    match: /(selected:(\i)\.startsWith\(\i\.\i\.COLLECTIBLES_SHOP\),.{0,240}?NAVIGATION_LINK\}\}\},"discord-shop"\),)/,
                    replace: "$1$self.renderOrbsTab($2),"
                }
            ]
        },
        {
            // 2. Register "/orbs-upgrader" in outer chat-route allowlists so the DM sidebar stays visible
            find: '.COLLECTIBLES_SHOP_COLLECTION_DETAIL(":collectionId")',
            all: true,
            noWarn: true,
            replacement: {
                match: /(\i\.\i\.COLLECTIBLES_SHOP,)(?=\i\.\i\.COLLECTIBLES_SHOP_COLLECTION_DETAIL\(":collectionId"\))/,
                replace: '$1"/orbs-upgrader",'
            }
        },
        {
            // 3. Register "/orbs-upgrader" route in Discord's main content Route Switch
            find: ".QUEST_BAR_PREVIEW,component:",
            replacement: {
                match: /(\(0,(\i\.jsx)\)\((\i\.\i),\{path:\i\.\i\.QUEST_HOME,render:)/,
                replace: '(0,$2)($3,{path:"/orbs-upgrader",render:$self.renderOrbsPage,disableTrack:!0}),$1'
            }
        },
        {
            // 4. Add "/orbs-upgrader" to keyboard navigation order right after Shop
            find: ".hasLibraryApplication()&&!",
            replacement: {
                match: /(\i\.\i\.COLLECTIBLES_SHOP,)/,
                replace: '$1"/orbs-upgrader",'
            }
        },
        {
            // 5. Upgrade native orb_profile_badge in-place on the user's profile if already owned
            find: "getLegacyUsername(){",
            replacement: {
                match: /getBadges\(\)\{return(\[.+?\])\}(?=getLegacyUsername\(\)\{)/,
                replace: "getBadges(){return $self.transformProfileBadges(this,$1)}"
            }
        },
        {
            // 6. Override native Orbs badge (badge_id === 16) in BadgeDirectoryStore ("Ваши значки")
            find: '"BadgeDirectoryStore"',
            replacement: [
                {
                    match: /getBadges\((\i)\)\{let (\i)=(\1\?\?[^;]+);if\(null==\2\)return\[\];let (\i)=(\i)\.get\(\2\);return null!=\4\?Array\.from\(\4\.badges\.values\(\)\):\[\]\}/,
                    replace: "getBadges($1){let $2=$3;if(null==$2)return[];let $4=$5.get($2);return $self.mapDirectoryBadges($2,null!=$4?Array.from($4.badges.values()):[])}"
                },
                {
                    match: /return null!=(\i)\?(\i)\.get\(\1\)\?\.badges\.get\((\i)\):void 0\}/,
                    replace: "return $self.mapSingleDirectoryBadge($1,null!=$1?$2.get($1)?.badges.get($3):void 0)}"
                }
            ]
        },
        {
            // 7. Render the "Перейти к прокачке Orbs" action card in the bottom of the "Ваши значки" preview panel
            find: '"badge-directory-owned"',
            replacement: [
                {
                    match: /(?=null!=(\i)&&(?:\(\i\?)?\(0,\i\.jsx\)\(\i,\{badge:\1,.{0,100}?isViewingOtherUser:(\i),.{0,100}?displayedUserId:(\i))/,
                    replace: "$self.setDirectoryState($1,$3,$2),"
                },
                {
                    match: /(?<=!\i&&\i)(?=(?:,Vencord\.Plugins\.plugins\.BadgeAPI\.renderDirectoryBadgeContent\(\))?\]\}\))/,
                    replace: ",$self.renderDirectoryCard()"
                }
            ]
        }
    ],

    flux: {
        CONNECTION_OPEN() {
            mountUnstableShardPortal();
            scanExistingPresences();
            void initOrbsUpgraderState(true);
        }
    },

    start() {
        addProfileBadge(OrbsProfileBadgeProvider);
        mountCornerToastOverlay();
        mountUnstableShardPortal();
        registerSyncToggleListener(enabled => {
            if (enabled) {
                const display = getActiveDisplayBadge(getOrbsUpgraderState());
                scheduleOwnBadgeStatusSync(display.level, display.prestigeLevel, true);
                scanExistingPresences();
            } else {
                clearOwnBadgeFromCustomStatus();
                clearRemoteBadgeCache();
            }
        });
        startStatusSync();
        startActivityTracking();
        startUpdateChecker();
        void initOrbsUpgraderState();
    },

    stop() {
        stopUpdateChecker();
        registerSyncToggleListener(null);
        stopStatusSync();
        stopActivityTracking();
        unmountUnstableShardPortal();
        unmountCornerToastOverlay();
        removeProfileBadge(OrbsProfileBadgeProvider);
        activeDirectoryState = {};
    },

    renderOrbsTab(selectionPath: string) {
        return <WrappedOrbsSidebarTab key="orbs-badge-upgrader" selectionPath={selectionPath ?? ""} />;
    },

    renderOrbsPage() {
        return <WrappedUpgraderPage />;
    },

    setDirectoryState(badge?: DirectoryBadge, userId?: string, isViewingOtherUser?: boolean) {
        activeDirectoryState = { badge, userId, isViewingOtherUser };
        return null;
    },

    renderDirectoryCard() {
        return <WrappedDirectoryCard key="orbs-badge-upgrader-dir-card" />;
    },

    transformProfileBadges(profile: { userId?: string; } | null, badges: any[]) {
        if (!Array.isArray(badges) || !profile?.userId) return badges;
        const resolved = resolveUserOrbsBadge(profile.userId);
        if (!resolved) return badges;

        const title = formatBadgeTitle(resolved.level, resolved.prestigeLevel);
        const infoLabel = formatBadgeInfoLabel(resolved.level, resolved.prestigeLevel);
        const dataUrl = getBadgeDataUrl(resolved.level, resolved.prestigeLevel);

        return badges.map(badge => {
            if (!badge || badge.id !== NATIVE_ORB_LEGACY_ID) return badge;
            return {
                ...badge,
                description: title,
                iconSrc: dataUrl,
                largeIconSrc: dataUrl,
                name: title,
                detail: getBadgeDescriptionWithPrestige(resolved.level, resolved.prestigeLevel),
                infoLabel
            };
        });
    },

    mapDirectoryBadges(userId: string, badges: any[]) {
        if (!Array.isArray(badges) || !userId) return badges;
        const resolved = resolveUserOrbsBadge(userId);
        if (!resolved) return badges;

        return badges.map(badge => {
            if (!badge) return badge;
            if (badge.badge_id === NATIVE_ORB_BADGE_ID || String(badge.badge_id) === String(NATIVE_ORB_BADGE_ID)) {
                return buildUpgradedDirectoryBadge(badge, userId, resolved);
            }
            return badge;
        });
    },

    mapSingleDirectoryBadge(userId: string | undefined, badge: any) {
        if (!badge || !userId) return badge;
        const resolved = resolveUserOrbsBadge(userId);
        if (!resolved) return badge;
        if (badge.badge_id === NATIVE_ORB_BADGE_ID || String(badge.badge_id) === String(NATIVE_ORB_BADGE_ID)) {
            return buildUpgradedDirectoryBadge(badge, userId, resolved);
        }
        return badge;
    }
});
