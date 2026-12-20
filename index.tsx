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
import { settings } from "./settings";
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
    const display = getActiveDisplayBadge(state);
    const info = getLevelInfo(display.level, display.prestigeLevel);
    const title = formatBadgeTitle(display.level, display.prestigeLevel);
    const roman = getPrestigeRoman(state.prestigeLevel);
    const selected = typeof selectionPath === "string" && selectionPath.startsWith(ORBS_UPGRADER_ROUTE);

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
                title={title}
                style={{ borderColor: info.accentColor }}
            >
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

function buildUpgradedDirectoryBadge(baseBadge: any, userId: string): DirectoryBadge {
    const state = getOrbsUpgraderState();
    const display = getActiveDisplayBadge(state);
    const info = getLevelInfo(display.level, display.prestigeLevel);
    const title = formatBadgeTitle(display.level, display.prestigeLevel);
    const infoLabel = formatBadgeInfoLabel(display.level, display.prestigeLevel);
    const dataUrl = getBadgeDataUrl(display.level, display.prestigeLevel);

    return {
        ...(baseBadge ?? {}),
        badge_id: baseBadge?.badge_id ?? NATIVE_ORB_BADGE_ID,
        name: title,
        description: getBadgeDescriptionWithPrestige(display.level, display.prestigeLevel),
        info_label: infoLabel,
        rarity: info.rarity,
        simple_icon_url: dataUrl,
        complex_icon_static_url: dataUrl,
        obtained_at: baseBadge?.obtained_at ?? state.obtainedAt,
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
        const currentUserId = AuthenticationStore?.getId?.() ?? UserStore?.getCurrentUser?.()?.id;
        if (!currentUserId || userId !== currentUserId) return [];

        // If user already owns Discord's native orb_profile_badge, we upgrade it in-place to avoid duplicates
        if (hasNativeOrbBadge(userId)) return [];

        const state = getOrbsUpgraderState();
        const display = getActiveDisplayBadge(state);
        const info = getLevelInfo(display.level, display.prestigeLevel);
        const title = formatBadgeTitle(display.level, display.prestigeLevel);
        const infoLabel = formatBadgeInfoLabel(display.level, display.prestigeLevel);
        const dataUrl = getBadgeDataUrl(display.level, display.prestigeLevel);

        return [{
            id: `${CUSTOM_BADGE_ID_PREFIX}p${display.prestigeLevel}_l${display.level}`,
            description: title,
            name: title,
            detail: getBadgeDescriptionWithPrestige(display.level, display.prestigeLevel),
            infoLabel,
            iconSrc: dataUrl,
            largeIconSrc: dataUrl,
            obtainedAt: state.obtainedAt,
            rarity: info.rarity,
            position: BadgePosition.START
        }];
    }
};

export default definePlugin({
    name: "OrbsBadgeUpgrader",
    description: "Локальная прокачка значка Orbs: 5 уровней, 5 Престижей (I–V) с аурами и коронами, фарм кристаллов за активность, выбор облика и статистика.",
    tags: ["Appearance", "Fun", "Customisation"],
    authors: [{ name: "Sergeycheliklol", id: 0n }],
    dependencies: ["BadgeAPI"],
    settings,

    settingsAboutComponent: () => {
        const st = useOrbsUpgraderState();
        return (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "12px 14px", borderRadius: 10, background: "var(--background-secondary, #2b2d31)", border: "1px solid var(--background-modifier-accent, rgba(255,255,255,0.08))" }}>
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
            void initOrbsUpgraderState(true);
        }
    },

    start() {
        addProfileBadge(OrbsProfileBadgeProvider);
        mountCornerToastOverlay();
        mountUnstableShardPortal();
        startActivityTracking();
        void initOrbsUpgraderState();
    },

    stop() {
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
        const currentUserId = AuthenticationStore?.getId?.() ?? UserStore?.getCurrentUser?.()?.id;
        if (!currentUserId || profile.userId !== currentUserId) return badges;

        const state = getOrbsUpgraderState();
        const display = getActiveDisplayBadge(state);
        const title = formatBadgeTitle(display.level, display.prestigeLevel);
        const infoLabel = formatBadgeInfoLabel(display.level, display.prestigeLevel);
        const dataUrl = getBadgeDataUrl(display.level, display.prestigeLevel);

        return badges.map(badge => {
            if (!badge || badge.id !== NATIVE_ORB_LEGACY_ID) return badge;
            return {
                ...badge,
                description: title,
                iconSrc: dataUrl,
                largeIconSrc: dataUrl,
                name: title,
                detail: getBadgeDescriptionWithPrestige(display.level, display.prestigeLevel),
                infoLabel
            };
        });
    },

    mapDirectoryBadges(userId: string, badges: any[]) {
        if (!Array.isArray(badges)) return badges;
        const currentUserId = UserStore?.getCurrentUser?.()?.id;
        if (!currentUserId || userId !== currentUserId) return badges;

        return badges.map(badge => {
            if (!badge) return badge;
            if (badge.badge_id === NATIVE_ORB_BADGE_ID || String(badge.badge_id) === String(NATIVE_ORB_BADGE_ID)) {
                return buildUpgradedDirectoryBadge(badge, userId);
            }
            return badge;
        });
    },

    mapSingleDirectoryBadge(userId: string | undefined, badge: any) {
        if (!badge || !userId) return badge;
        const currentUserId = UserStore?.getCurrentUser?.()?.id;
        if (!currentUserId || userId !== currentUserId) return badge;
        if (badge.badge_id === NATIVE_ORB_BADGE_ID || String(badge.badge_id) === String(NATIVE_ORB_BADGE_ID)) {
            return buildUpgradedDirectoryBadge(badge, userId);
        }
        return badge;
    }
});
