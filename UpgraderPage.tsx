/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { React, useEffect, useRef, useState } from "@webpack/common";

import {
    formatBadgeInfoLabel,
    formatBadgeTitle,
    getActivityReward,
    getIncomeMultiplier,
    getLevelInfo,
    getNextLevelInfo,
    getNextPrestigeCost,
    getPrestigeRoman,
    getUpgradeCost,
    isPrestige6,
    MAX_LEVEL,
    MAX_PRESTIGE,
    ORBS_BADGE_LEVELS,
    OrbsBadgeImage,
    PRESTIGE_6_BADGE_COST,
    PRESTIGE_6_BADGE_INFO,
    PRESTIGE_EFFECT_DESCRIPTIONS,
    UpgradeCrystalIcon
} from "./badges";
import {
    activateMiniBoost,
    activatePrestigeRebirth,
    BASE_MESSAGE_REWARD,
    BASE_REACTION_REWARD,
    BASE_VOICE_REWARD,
    equipBadgeLevel,
    getActiveDisplayBadge,
    getDailyShardDropsCount,
    getHappyHourStatus,
    initOrbsUpgraderState,
    ORBS_ACHIEVEMENTS,
    OrbsAchievementDef,
    resetOrbsProgress,
    SHARD_BASE_MAX_REWARD,
    SHARD_BASE_MIN_REWARD,
    SHARD_MAX_DAILY_DROPS,
    unlockPrestige6Badge,
    upgradeBadgeToNextLevel,
    useOrbsUpgraderState
} from "./store";
import { mountUnstableShardPortal } from "./UnstableShardPortal";
import { dismissUpdateBanner, openExternalUrl, usePluginUpdateState } from "./updateChecker";

interface SparkParticle {
    id: number;
    dx: number;
    dy: number;
    color: string;
    delay: number;
}

const SPARK_COLORS = ["#fef08a", "#38bdf8", "#c084fc", "#4ade80", "#fb7185", "#ffffff", "#2dd4bf"];

function createBurstParticles(isRebirth: boolean): SparkParticle[] {
    const count = isRebirth ? 18 : 12;
    const radiusMin = isRebirth ? 78 : 62;
    const radiusMax = isRebirth ? 132 : 104;
    const particles: SparkParticle[] = [];
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const dist = radiusMin + Math.random() * (radiusMax - radiusMin);
        particles.push({
            id: i,
            dx: Math.round(Math.cos(angle) * dist),
            dy: Math.round(Math.sin(angle) * dist),
            color: SPARK_COLORS[i % SPARK_COLORS.length],
            delay: Math.round((i % 4) * 28)
        });
    }
    return particles;
}

function formatNum(value: number): string {
    return value.toLocaleString("ru-RU");
}

function formatCountdown(ms: number): string {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    return hours > 0
        ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
        : `${pad(minutes)}:${pad(seconds)}`;
}

function pluralRu(n: number, one: string, few: string, many: string): string {
    const abs = Math.abs(n) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (last > 1 && last < 5) return few;
    if (last === 1) return one;
    return many;
}

function AchievementGlyph({ kind }: { kind: OrbsAchievementDef["icon"]; }) {
    if (kind === "moon") {
        return (
            <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" />
            </svg>
        );
    }
    if (kind === "voice") {
        return (
            <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                <path d="M12 3a9 9 0 0 0-9 9v7c0 1.1.9 2 2 2h3v-8H5v-1a7 7 0 0 1 14 0v1h-3v8h3c1.1 0 2-.9 2-2v-7a9 9 0 0 0-9-9Z" />
            </svg>
        );
    }
    if (kind === "prestige") {
        return (
            <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                <path d="M5 16L3 6l5.5 4L12 4l3.5 6L21 6l-2 10H5Zm0 2h14v2H5v-2Z" />
            </svg>
        );
    }
    return (
        <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09A5.99 5.99 0 0 1 16.5 3C19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z" />
        </svg>
    );
}

export function UpgraderPage() {
    const state = useOrbsUpgraderState();
    const updateInfo = usePluginUpdateState();
    const [selectedLevel, setSelectedLevel] = useState<number>(state.equippedLevel);
    const [busy, setBusy] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);
    const [nowTick, setNowTick] = useState<number>(() => Date.now());
    const [burst, setBurst] = useState<{ key: number; isRebirth: boolean; sparks: SparkParticle[]; } | null>(null);
    const burstTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        mountUnstableShardPortal();
        if (!state.initialized) {
            void initOrbsUpgraderState();
        }
    }, [state.initialized]);

    // Live 1-second timer for Happy Hour / Mini-Boost countdowns while the page is open
    useEffect(() => {
        const tickId = setInterval(() => {
            setNowTick(Date.now());
        }, 1000);
        return () => {
            clearInterval(tickId);
        };
    }, []);

    useEffect(() => {
        return () => {
            if (burstTimeoutRef.current !== null) {
                clearTimeout(burstTimeoutRef.current);
            }
        };
    }, []);

    // Keep preview in sync when level/prestige jumps (e.g. rebirth resets level to 1)
    useEffect(() => {
        setSelectedLevel(state.equippedLevel);
    }, [state.equippedLevel, state.prestigeLevel]);

    const triggerBurst = (isRebirth: boolean) => {
        if (burstTimeoutRef.current !== null) {
            clearTimeout(burstTimeoutRef.current);
        }
        setBurst({
            key: Date.now(),
            isRebirth,
            sparks: createBurstParticles(isRebirth)
        });
        burstTimeoutRef.current = setTimeout(() => {
            setBurst(null);
            burstTimeoutRef.current = null;
        }, 950);
    };

    const inPrestige6 = isPrestige6(state.prestigeLevel);
    const isAbsoluteMax = inPrestige6 && state.prestige6Unlocked;
    const activeDisplay = getActiveDisplayBadge(state);
    const happyHour = getHappyHourStatus(nowTick, state);

    const currentInfo = inPrestige6 ? PRESTIGE_6_BADGE_INFO : getLevelInfo(state.level, state.prestigeLevel);
    const previewInfo = inPrestige6 ? PRESTIGE_6_BADGE_INFO : getLevelInfo(selectedLevel, state.prestigeLevel);
    const nextInfo = inPrestige6 ? null : getNextLevelInfo(state.level);
    const nextUpgradeCost = nextInfo ? getUpgradeCost(nextInfo.level, state.prestigeLevel) : null;
    const nextPrestigeCost = getNextPrestigeCost(state.prestigeLevel);
    const nextPrestigeRoman = state.prestigeLevel < MAX_PRESTIGE ? getPrestigeRoman(state.prestigeLevel + 1) : "";
    const currentPrestigeRoman = getPrestigeRoman(state.prestigeLevel);

    const canUpgradeNext = !inPrestige6 && nextInfo !== null && nextUpgradeCost !== null && state.balance >= nextUpgradeCost;
    const canRebirth = !inPrestige6 && state.level >= MAX_LEVEL && state.prestigeLevel < MAX_PRESTIGE && nextPrestigeCost !== null && state.balance >= nextPrestigeCost;
    const canBuyPrestige6 = inPrestige6 && !state.prestige6Unlocked && state.balance >= PRESTIGE_6_BADGE_COST;

    const previewTitle = formatBadgeTitle(inPrestige6 ? 1 : selectedLevel, state.prestigeLevel);
    const previewInfoLabel = formatBadgeInfoLabel(inPrestige6 ? 1 : selectedLevel, state.prestigeLevel);
    const previewCost = inPrestige6 ? PRESTIGE_6_BADGE_COST : getUpgradeCost(selectedLevel, state.prestigeLevel);

    const progressPercent = inPrestige6
        ? (state.prestige6Unlocked ? 100 : 0)
        : ((state.level - 1) / (MAX_LEVEL - 1)) * 100;
    const incomeMultiplier = getIncomeMultiplier(state.prestigeLevel);
    const totalIncomeMultiplier = incomeMultiplier * happyHour.multiplier;
    const incomeBonusPercent = state.prestigeLevel * 25;

    const voiceReward = getActivityReward(BASE_VOICE_REWARD, state.prestigeLevel, happyHour.multiplier);
    const messageReward = getActivityReward(BASE_MESSAGE_REWARD, state.prestigeLevel, happyHour.multiplier);
    const reactionReward = getActivityReward(BASE_REACTION_REWARD, state.prestigeLevel, happyHour.multiplier);
    const shardMinReward = getActivityReward(SHARD_BASE_MIN_REWARD, state.prestigeLevel, happyHour.multiplier);
    const shardMaxReward = getActivityReward(SHARD_BASE_MAX_REWARD, state.prestigeLevel, happyHour.multiplier);
    const shardDropsToday = getDailyShardDropsCount(state, nowTick);
    const unlockedAchSet = new Set(state.unlockedAchievements);

    const activeBoostBadgeTitle = happyHour.isRandomHappyHour && happyHour.isMiniBoostActive
        ? `🔥 СЧАСТЛИВЫЙ ЧАС + БУСТ: ДОХОД ${happyHour.multiplierLabel}`
        : happyHour.isRandomHappyHour
            ? "🔥 СЧАСТЛИВЫЙ ЧАС: ДОХОД x2"
            : "⚡ МИНИ-БУСТ: ДОХОД x1.50";

    // Goal calculations for "До цели" card
    const goalTargetCost = inPrestige6
        ? (state.prestige6Unlocked ? null : PRESTIGE_6_BADGE_COST)
        : (nextInfo && nextUpgradeCost !== null
            ? nextUpgradeCost
            : (nextPrestigeCost !== null ? nextPrestigeCost : null));
    const goalTargetName = inPrestige6
        ? (state.prestige6Unlocked ? null : "финального значка Престижа VI")
        : (nextInfo
            ? `уровня ${nextInfo.level} «${nextInfo.shortName}»`
            : `Престижа ${nextPrestigeRoman}`);
    const missingCrystals = goalTargetCost !== null ? Math.max(0, goalTargetCost - state.balance) : 0;
    const goalProgressPct = goalTargetCost !== null && goalTargetCost > 0
        ? Math.min(100, Math.round((state.balance / goalTargetCost) * 100))
        : 100;
    const neededVoiceMinutes = missingCrystals > 0 ? Math.ceil(missingCrystals / voiceReward) : 0;
    const neededMessages = missingCrystals > 0 ? Math.ceil(missingCrystals / messageReward) : 0;
    const neededReactions = missingCrystals > 0 ? Math.ceil(missingCrystals / reactionReward) : 0;

    const handleUpgrade = async () => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await upgradeBadgeToNextLevel();
            if (res.ok && res.newLevel) {
                setSelectedLevel(res.newLevel);
                triggerBurst(false);
            }
        } finally {
            setBusy(false);
        }
    };

    const handleRebirth = async () => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await activatePrestigeRebirth();
            if (res.ok && res.newPrestige) {
                setSelectedLevel(1);
                triggerBurst(true);
            }
        } finally {
            setBusy(false);
        }
    };

    const handleUnlockPrestige6 = async () => {
        if (busy) return;
        setBusy(true);
        try {
            const res = await unlockPrestige6Badge();
            if (res.ok) {
                triggerBurst(true);
            }
        } finally {
            setBusy(false);
        }
    };

    const handleEquip = async (targetLevel: number) => {
        const res = await equipBadgeLevel(targetLevel);
        if (res.ok) {
            setSelectedLevel(targetLevel);
        }
    };

    const handleActivateMiniBoost = async () => {
        if (!happyHour.canActivateMiniBoost) return;
        await activateMiniBoost();
        setNowTick(Date.now());
    };

    const handleConfirmReset = async () => {
        await resetOrbsProgress();
        setSelectedLevel(1);
        setConfirmReset(false);
    };

    return (
        <div className="vc-orbs-page">
            <div className="vc-orbs-container">
                {/* Баннер доступного обновления плагина с GitHub Releases */}
                {updateInfo.hasUpdate && !updateInfo.dismissed && updateInfo.latestVersion && (
                    <div className="vc-orbs-update-banner" role="status">
                        <div className="vc-orbs-update-meta">
                            <span className="vc-orbs-update-title">
                                Доступно обновление OrbsBadgeUpgrader v{updateInfo.latestVersion} (у вас v{updateInfo.currentVersion})
                            </span>
                            <span className="vc-orbs-update-sub">
                                Скачайте и запустите новый установщик — он автоматически обновит плагин и сохранит весь ваш прогресс.
                            </span>
                        </div>
                        <div className="vc-orbs-update-actions">
                            <Button
                                size="small"
                                variant="primary"
                                onClick={() => openExternalUrl(updateInfo.downloadUrl)}
                            >
                                Скачать установщик (.exe)
                            </Button>
                            <Button
                                size="small"
                                variant="secondary"
                                onClick={() => openExternalUrl(updateInfo.releaseUrl)}
                            >
                                Страница релиза
                            </Button>
                            <button
                                type="button"
                                className="vc-orbs-update-close"
                                title="Скрыть до следующего перезапуска"
                                onClick={dismissUpdateBanner}
                            >
                                ×
                            </button>
                        </div>
                    </div>
                )}

                {/* Верхняя панель с рангом Престижа, Счастливым часом, Мини-бустом и балансом */}
                <div className="vc-orbs-header">
                    <div className="vc-orbs-header-top">
                        <div className="vc-orbs-header-title-wrap">
                            <OrbsBadgeImage level={activeDisplay.level} prestigeLevel={activeDisplay.prestigeLevel} size={46} />
                            <div>
                                <div className="vc-orbs-header-title-row">
                                    <h1 className="vc-orbs-header-title">Прокачка Orbs</h1>
                                    {state.prestigeLevel > 0 && (
                                        <span className="vc-orbs-prestige-pill">
                                            Престиж {currentPrestigeRoman}
                                        </span>
                                    )}
                                </div>
                                <p className="vc-orbs-header-subtitle">
                                    {inPrestige6
                                        ? (state.prestige6Unlocked
                                            ? `Абсолютный максимум • Открыт финальный значок Престижа VI`
                                            : `Финальный Престиж VI • Осталось купить крылатый значок за ${formatNum(PRESTIGE_6_BADGE_COST)} кристаллов`)
                                        : `Открыто: Ур. ${state.level} из ${MAX_LEVEL} • Надет облик: «${getLevelInfo(state.equippedLevel, state.prestigeLevel).shortName}» • Престиж ${state.prestigeLevel} / ${MAX_PRESTIGE}`}
                                </p>
                            </div>
                        </div>

                        <div className="vc-orbs-balance-group">
                            {happyHour.active && (
                                <div
                                    className="vc-orbs-happy-badge"
                                    title={happyHour.isRandomHappyHour && happyHour.isMiniBoostActive
                                        ? "Одновременно активны случайный Счастливый час (x2) и Мини-буст (x1.50)!"
                                        : happyHour.isRandomHappyHour
                                            ? "Случайный Счастливый час: весь доход кристаллов удвоен (x2)!"
                                            : "Активирован Мини-буст x1.50 на 15 минут!"}
                                >
                                    <span>{activeBoostBadgeTitle}</span>
                                    <span className="vc-orbs-happy-timer">{formatCountdown(happyHour.remainingMs)}</span>
                                </div>
                            )}

                            <button
                                type="button"
                                className={`vc-orbs-boost-btn${happyHour.isMiniBoostActive ? " is-active" : ""}`}
                                disabled={!happyHour.canActivateMiniBoost}
                                title="Ручная активация дохода x1.50 на 15 минут (доступна 1 раз в 24 часа)"
                                onClick={() => void handleActivateMiniBoost()}
                            >
                                {happyHour.isMiniBoostActive
                                    ? `⚡ Мини-буст x1.50: ${formatCountdown(happyHour.miniBoostRemainingMs)}`
                                    : happyHour.canActivateMiniBoost
                                        ? "⚡ Мини-буст x1.50 на 15 минут"
                                        : `Мини-буст x1.50 • КД ${formatCountdown(happyHour.cooldownRemainingMs)}`}
                            </button>

                            <div
                                className={`vc-orbs-mult-pill${happyHour.active ? " is-happy-hour" : ""}`}
                                title="Итоговый множитель заработка кристаллов (Престиж + активные бусты)"
                            >
                                Доход x{totalIncomeMultiplier.toFixed(2)}
                                {happyHour.active
                                    ? ` (${happyHour.multiplierLabel})`
                                    : (incomeBonusPercent > 0 ? ` (+${incomeBonusPercent}%)` : "")}
                            </div>

                            <div className="vc-orbs-balance-pill" title="Локальные кристаллы прокачки (зарабатываются активностью в Discord)">
                                <UpgradeCrystalIcon size={22} />
                                <span className="vc-orbs-balance-label">Кристаллы прокачки:</span>
                                <span className="vc-orbs-balance-value">{formatNum(state.balance)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Центральная карточка предпросмотра (в стиле окна «Ваши значки») */}
                <div className={`vc-orbs-hero${inPrestige6 ? " is-prestige-six" : state.prestigeLevel === 5 ? " is-prestige-max" : ""}`}>
                    <div className="vc-orbs-hero-glow" style={{ background: previewInfo.glowColor }} />

                    <div className="vc-orbs-hero-preview-tag">
                        {inPrestige6
                            ? (state.prestige6Unlocked
                                ? "Надет в профиле • Финальный значок • Престиж VI"
                                : `Финальный значок • Престиж VI (требуется покупка за ${formatNum(PRESTIGE_6_BADGE_COST)})`)
                            : selectedLevel === state.equippedLevel
                                ? `Надет в профиле • Уровень ${selectedLevel} из ${MAX_LEVEL}${state.prestigeLevel > 0 ? ` • Престиж ${currentPrestigeRoman}` : ""}`
                                : selectedLevel <= state.level
                                    ? `Открытый облик • Уровень ${selectedLevel} (можно экипировать)`
                                    : `Предпросмотр • Уровень ${selectedLevel} (ещё не открыт)`}
                    </div>

                    <div className="vc-orbs-hero-stage">
                        <div
                            className={`vc-orbs-hero-icon-wrap${burst ? " is-bursting" : ""}`}
                            style={{ boxShadow: `0 14px 40px ${previewInfo.glowColor}` }}
                        >
                            <OrbsBadgeImage
                                level={inPrestige6 ? 1 : previewInfo.level}
                                prestigeLevel={state.prestigeLevel}
                                size={inPrestige6 ? 148 : 136}
                            />
                        </div>

                        {burst && (
                            <div key={burst.key} className="vc-orbs-burst-layer">
                                <div className={`vc-orbs-flash-ring${burst.isRebirth ? " is-rebirth" : ""}`} />
                                {burst.sparks.map(spark => (
                                    <span
                                        key={spark.id}
                                        className="vc-orbs-spark"
                                        style={{
                                            ["--dx" as any]: `${spark.dx}px`,
                                            ["--dy" as any]: `${spark.dy}px`,
                                            ["--spark-color" as any]: spark.color,
                                            animationDelay: `${spark.delay}ms`
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </div>

                    <h2 className="vc-orbs-hero-title">{previewTitle}</h2>
                    <p className="vc-orbs-hero-info">
                        {inPrestige6
                            ? (state.prestige6Unlocked
                                ? previewInfoLabel
                                : `Финальная реликвия Престижа VI • Цена покупки: ${formatNum(PRESTIGE_6_BADGE_COST)} кристаллов`)
                            : selectedLevel <= state.level
                                ? previewInfoLabel
                                : `Требуется улучшение до уровня ${previewInfo.level} • Цена: ${previewCost !== null ? formatNum(previewCost) : "—"} кристаллов`}
                    </p>
                    <p className="vc-orbs-hero-desc">{previewInfo.description}</p>

                    {state.prestigeLevel > 0 && (
                        <div className="vc-orbs-prestige-effect-note">
                            Эффект Престижа {currentPrestigeRoman}: {PRESTIGE_EFFECT_DESCRIPTIONS[state.prestigeLevel]}
                        </div>
                    )}

                    {/* Шкала прогресса: 5 уровней для Престижей 0–V, или финальная 1/1 для Престижа VI */}
                    <div className="vc-orbs-progress-section">
                        <div className="vc-orbs-progress-header">
                            <span>
                                {inPrestige6
                                    ? "Финальная реликвия (Престиж VI)"
                                    : `Прогресс эволюции ${state.prestigeLevel > 0 ? `(Престиж ${currentPrestigeRoman})` : "(Базовый)"}`}
                            </span>
                            <span>
                                {inPrestige6
                                    ? (state.prestige6Unlocked ? "1 / 1 (Абсолют)" : "0 / 1 (Ожидает покупки)")
                                    : `${state.level} / ${MAX_LEVEL} (${currentInfo.shortName})`}
                            </span>
                        </div>
                        <div className="vc-orbs-progress-track">
                            <div className="vc-orbs-progress-line-bg">
                                <div
                                    className="vc-orbs-progress-line-fill"
                                    style={{ width: `${progressPercent}%` }}
                                />
                            </div>
                            {inPrestige6 ? (
                                <>
                                    <span className="vc-orbs-progress-node is-unlocked">V</span>
                                    <span className={`vc-orbs-progress-node${state.prestige6Unlocked ? " is-unlocked is-equipped" : ""}`}>VI</span>
                                </>
                            ) : (
                                ORBS_BADGE_LEVELS.map(lvl => {
                                    const unlocked = lvl.level <= state.level;
                                    const isEquipped = lvl.level === state.equippedLevel;
                                    return (
                                        <button
                                            key={lvl.level}
                                            type="button"
                                            className={`vc-orbs-progress-node${unlocked ? " is-unlocked" : ""}${isEquipped ? " is-equipped" : ""}`}
                                            title={formatBadgeTitle(lvl.level, state.prestigeLevel)}
                                            onClick={() => setSelectedLevel(lvl.level)}
                                        >
                                            {lvl.level}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* Кнопки улучшения / перерождения / покупки Престижа VI / экипировки */}
                    <div className="vc-orbs-hero-actions">
                        {inPrestige6 ? (
                            !state.prestige6Unlocked ? (
                                <Button
                                    size="medium"
                                    variant="primary"
                                    className="vc-orbs-final-buy-btn"
                                    disabled={!canBuyPrestige6 || busy}
                                    onClick={() => void handleUnlockPrestige6()}
                                >
                                    <span className="vc-orbs-upgrade-btn-content">
                                        <span>Купить значок Престижа VI за {formatNum(PRESTIGE_6_BADGE_COST)}</span>
                                        <UpgradeCrystalIcon size={18} />
                                    </span>
                                </Button>
                            ) : (
                                <div className="vc-orbs-max-pill">
                                    <UpgradeCrystalIcon size={18} />
                                    <span>Абсолютный максимум достигнут (Престиж VI • Абсолют)</span>
                                </div>
                            )
                        ) : nextInfo && nextUpgradeCost !== null ? (
                            <Button
                                size="medium"
                                variant={canUpgradeNext ? "primary" : "secondary"}
                                disabled={!canUpgradeNext || busy}
                                onClick={() => void handleUpgrade()}
                            >
                                <span className="vc-orbs-upgrade-btn-content">
                                    <span>Улучшить до «{nextInfo.shortName}» за {formatNum(nextUpgradeCost)}</span>
                                    <UpgradeCrystalIcon size={18} />
                                </span>
                            </Button>
                        ) : nextPrestigeCost !== null ? (
                            <Button
                                size="medium"
                                variant="primary"
                                className="vc-orbs-rebirth-btn"
                                disabled={!canRebirth || busy}
                                onClick={() => void handleRebirth()}
                            >
                                <span className="vc-orbs-upgrade-btn-content">
                                    <span>Переродиться: Престиж {nextPrestigeRoman} за {formatNum(nextPrestigeCost)}</span>
                                    <UpgradeCrystalIcon size={18} />
                                </span>
                            </Button>
                        ) : null}

                        {!inPrestige6 && selectedLevel <= state.level && selectedLevel !== state.equippedLevel && (
                            <Button
                                size="medium"
                                variant="secondary"
                                onClick={() => void handleEquip(selectedLevel)}
                            >
                                Экипировать облик «{previewInfo.shortName}»
                            </Button>
                        )}
                    </div>

                    {!inPrestige6 && state.level >= MAX_LEVEL && state.prestigeLevel < MAX_PRESTIGE && (
                        <p className="vc-orbs-rebirth-hint">
                            {state.prestigeLevel === MAX_PRESTIGE - 1
                                ? `Переход на финальный Престиж VI стоит всего ${formatNum(nextPrestigeCost ?? 1)} кристалл, повышает доход до x${getIncomeMultiplier(MAX_PRESTIGE).toFixed(2)} и открывает покупку эксклюзивного крылатого значка за ${formatNum(PRESTIGE_6_BADGE_COST)} кристаллов.`
                                : `Перерождение сбросит уровень значка до «Ученика», откроет эффект Престижа ${nextPrestigeRoman} и навсегда увеличит доход на +25% (до x${getIncomeMultiplier(state.prestigeLevel + 1).toFixed(2)}).`}
                        </p>
                    )}
                </div>

                {/* На Престиже VI — ОДИН эксклюзивный значок по центру; на Престижах 0–V — сетка из 5 уровней */}
                {inPrestige6 ? (
                    <>
                        <div className="vc-orbs-section-header">
                            <h3 className="vc-orbs-section-heading">Эксклюзивный значок Престижа VI</h3>
                            <span className="vc-orbs-section-hint">
                                Единственная финальная реликвия — вершина эволюции Orbs
                            </span>
                        </div>
                        <div className="vc-orbs-single-card-wrap">
                            <div className={`vc-orbs-card vc-orbs-final-card${state.prestige6Unlocked ? " is-equipped" : ""}`}>
                                <span className="vc-orbs-card-level">Престиж VI • Финал</span>
                                <OrbsBadgeImage level={1} prestigeLevel={MAX_PRESTIGE} size={136} />
                                <span className="vc-orbs-card-name">{formatBadgeTitle(1, MAX_PRESTIGE)}</span>
                                <p className="vc-orbs-final-card-desc">
                                    Крылатый тёмно-изумрудный значок с короной и сияющей звездой.
                                </p>
                                <div className="vc-orbs-card-footer">
                                    {state.prestige6Unlocked ? (
                                        <span className="vc-orbs-card-status is-equipped-badge">Надет</span>
                                    ) : (
                                        <>
                                            <span className="vc-orbs-card-status is-next">
                                                <UpgradeCrystalIcon size={14} />
                                                <span>{formatNum(PRESTIGE_6_BADGE_COST)}</span>
                                            </span>
                                            <Button
                                                size="small"
                                                variant="primary"
                                                className="vc-orbs-final-buy-btn"
                                                disabled={!canBuyPrestige6 || busy}
                                                onClick={() => void handleUnlockPrestige6()}
                                            >
                                                Купить за {formatNum(PRESTIGE_6_BADGE_COST)}
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="vc-orbs-section-header">
                            <h3 className="vc-orbs-section-heading">Все 5 уровней эволюции значка</h3>
                            <span className="vc-orbs-section-hint">
                                Нажмите на любой открытый этап, чтобы осмотреть или экипировать его облик
                            </span>
                        </div>
                        <div className="vc-orbs-grid">
                            {ORBS_BADGE_LEVELS.map(lvl => {
                                const isOwned = lvl.level <= state.level;
                                const isEquipped = lvl.level === state.equippedLevel;
                                const isNext = lvl.level === state.level + 1;
                                const isSelected = lvl.level === selectedLevel;
                                const cost = getUpgradeCost(lvl.level, state.prestigeLevel);
                                const cardTitle = formatBadgeTitle(lvl.level, state.prestigeLevel);

                                return (
                                    <div
                                        key={lvl.level}
                                        role="button"
                                        tabIndex={0}
                                        className={`vc-orbs-card${isSelected ? " is-selected" : ""}${isEquipped ? " is-equipped" : ""}${!isOwned ? " is-locked" : ""}`}
                                        onClick={() => setSelectedLevel(lvl.level)}
                                        onKeyDown={e => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                setSelectedLevel(lvl.level);
                                            }
                                        }}
                                    >
                                        <span className="vc-orbs-card-level">Уровень {lvl.level}</span>
                                        <OrbsBadgeImage level={lvl.level} prestigeLevel={state.prestigeLevel} size={74} />
                                        <span className="vc-orbs-card-name">{cardTitle}</span>

                                        <div className="vc-orbs-card-footer">
                                            {isEquipped ? (
                                                <span className="vc-orbs-card-status is-equipped-badge">Надет</span>
                                            ) : isOwned ? (
                                                <button
                                                    type="button"
                                                    className="vc-orbs-equip-btn"
                                                    onClick={e => {
                                                        e.stopPropagation();
                                                        void handleEquip(lvl.level);
                                                    }}
                                                >
                                                    Экипировать облик
                                                </button>
                                            ) : isNext && cost !== null ? (
                                                <span className="vc-orbs-card-status is-next">
                                                    <UpgradeCrystalIcon size={14} />
                                                    <span>{formatNum(cost)}</span>
                                                </span>
                                            ) : (
                                                <span className="vc-orbs-card-status">
                                                    <UpgradeCrystalIcon size={14} />
                                                    <span>{cost !== null ? formatNum(cost) : "—"}</span>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                {/* Компактная полоска мини-достижений (Ачивок) с автонаградами */}
                <div className="vc-orbs-section-header">
                    <h3 className="vc-orbs-section-heading">Мини-достижения ({state.unlockedAchievements.length} / {ORBS_ACHIEVEMENTS.length})</h3>
                    <span className="vc-orbs-section-hint">
                        Бонусные кристаллы начисляются автоматически сразу при выполнении
                    </span>
                </div>

                <div className="vc-orbs-ach-grid">
                    {ORBS_ACHIEVEMENTS.map(ach => {
                        const done = unlockedAchSet.has(ach.id);
                        let progressText = done ? "Выполнено" : "Ожидает выполнения";
                        let progressPct = done ? 100 : 0;

                        if (!done) {
                            if (ach.id === "life_of_the_party") {
                                const cur = Math.min(60, state.voiceSessionMinutes);
                                progressText = `${cur} / 60 мин. за сессию`;
                                progressPct = Math.round((cur / 60) * 100);
                            } else if (ach.id === "reaction_collector") {
                                const cur = Math.min(100, state.totalReactions);
                                progressText = `${cur} / 100 реакций`;
                                progressPct = cur;
                            } else if (ach.id === "pioneer") {
                                progressText = `${Math.min(1, state.prestigeLevel)} / 1 Престиж`;
                                progressPct = state.prestigeLevel >= 1 ? 100 : 0;
                            } else if (ach.id === "night_owl") {
                                progressText = "Активность с 00:00 до 06:00";
                                progressPct = 0;
                            }
                        }

                        return (
                            <div key={ach.id} className={`vc-orbs-ach-card${done ? " is-done" : ""}`}>
                                <div className="vc-orbs-ach-top">
                                    <div className="vc-orbs-ach-title-wrap">
                                        <span className="vc-orbs-ach-icon">
                                            <AchievementGlyph kind={ach.icon} />
                                        </span>
                                        <span className="vc-orbs-ach-title">{ach.title}</span>
                                    </div>
                                    <span className="vc-orbs-ach-reward">
                                        {done ? "✓" : "+"}
                                        {formatNum(ach.reward)}
                                        <UpgradeCrystalIcon size={12} />
                                    </span>
                                </div>
                                <p className="vc-orbs-ach-desc">{ach.description}</p>
                                <div className="vc-orbs-ach-progress-row">
                                    <div className="vc-orbs-ach-progress-label">
                                        <span>{progressText}</span>
                                        <span>{progressPct}%</span>
                                    </div>
                                    <div className="vc-orbs-ach-bar">
                                        <div className="vc-orbs-ach-bar-fill" style={{ width: `${progressPct}%` }} />
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Подробная нижняя панель фарма и статистики (3 карточки) */}
                <div className="vc-orbs-section-header">
                    <h3 className="vc-orbs-section-heading">Фарм кристаллов и статистика</h3>
                    <span className="vc-orbs-section-hint">
                        Кристаллы начисляются автоматически за вашу активность в Discord
                    </span>
                </div>

                <div className="vc-orbs-info-grid">
                    {/* Карточка 1: До цели */}
                    <div className="vc-orbs-info-card">
                        <div className="vc-orbs-info-card-header">
                            <h4 className="vc-orbs-info-card-title">До цели</h4>
                            <span className="vc-orbs-info-pill">
                                {isAbsoluteMax ? "100%" : `${goalProgressPct}%`}
                            </span>
                        </div>

                        {isAbsoluteMax ? (
                            <p className="vc-orbs-goal-text">
                                <span className="vc-orbs-goal-highlight">Поздравляем с полным прохождением!</span>{" "}
                                Вы достигли абсолютной вершины — <b>Престиж VI • Абсолют</b>. Все 6 Престижей, финальный крылатый значок и множитель дохода <b>x{incomeMultiplier.toFixed(2)}</b> полностью открыты.
                            </p>
                        ) : missingCrystals === 0 ? (
                            <p className="vc-orbs-goal-text">
                                <span className="vc-orbs-goal-ready">Кристаллов достаточно!</span>{" "}
                                Можно прямо сейчас открыть <b>{goalTargetName}</b> (цена: <b>{formatNum(goalTargetCost ?? 0)}</b> {pluralRu(goalTargetCost ?? 0, "кристалл", "кристалла", "кристаллов")}).
                            </p>
                        ) : (
                            <p className="vc-orbs-goal-text">
                                До <b>{goalTargetName}</b> не хватает{" "}
                                <span className="vc-orbs-goal-highlight">{formatNum(missingCrystals)}</span>{" "}
                                {pluralRu(missingCrystals, "кристалла", "кристаллов", "кристаллов")}: это примерно{" "}
                                <b>~{formatNum(neededVoiceMinutes)} мин.</b> в войсе,{" "}
                                <b>~{formatNum(neededMessages)} {pluralRu(neededMessages, "сообщение", "сообщения", "сообщений")}</b> в чате или{" "}
                                <b>~{formatNum(neededReactions)} {pluralRu(neededReactions, "реакция", "реакции", "реакций")}</b>
                                {happyHour.active ? ` (с учётом ${happyHour.multiplierLabel})` : ""}.
                            </p>
                        )}

                        {!isAbsoluteMax && goalTargetCost !== null && (
                            <div className="vc-orbs-mini-bar-wrap">
                                <div className="vc-orbs-mini-bar-label">
                                    <span>Накоплено</span>
                                    <span>{formatNum(Math.min(state.balance, goalTargetCost))} / {formatNum(goalTargetCost)}</span>
                                </div>
                                <div className="vc-orbs-mini-bar">
                                    <div
                                        className="vc-orbs-mini-bar-fill"
                                        style={{ width: `${goalProgressPct}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        {!isAbsoluteMax && missingCrystals > 0 && (
                            <div className="vc-orbs-stat-list">
                                <div className="vc-orbs-stat-row">
                                    <span className="vc-orbs-stat-key">Время в войсе</span>
                                    <span className="vc-orbs-stat-val">~{formatNum(neededVoiceMinutes)} мин.</span>
                                </div>
                                <div className="vc-orbs-stat-row">
                                    <span className="vc-orbs-stat-key">Сообщений в чате</span>
                                    <span className="vc-orbs-stat-val">~{formatNum(neededMessages)}</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Карточка 2: Тарифы фарма и бонус Престижа */}
                    <div className="vc-orbs-info-card">
                        <div className="vc-orbs-info-card-header">
                            <h4 className="vc-orbs-info-card-title">Тарифы фарма</h4>
                            {happyHour.active ? (
                                <span className="vc-orbs-info-pill is-happy">
                                    {happyHour.isRandomHappyHour ? "🔥" : "⚡"} {happyHour.multiplierLabel} • {formatCountdown(happyHour.remainingMs)}
                                </span>
                            ) : state.inVoice ? (
                                <span className="vc-orbs-info-pill is-live">
                                    <span className="vc-orbs-live-dot" />
                                    В войсе
                                </span>
                            ) : (
                                <span className="vc-orbs-info-pill">
                                    Престиж {state.prestigeLevel} / {MAX_PRESTIGE}
                                </span>
                            )}
                        </div>

                        <div className="vc-orbs-stat-list">
                            <div className="vc-orbs-stat-row">
                                <span className="vc-orbs-stat-key">Ранг Престижа</span>
                                <span className="vc-orbs-stat-val is-purple">
                                    {state.prestigeLevel} / {MAX_PRESTIGE}{state.prestigeLevel > 0 ? ` (${currentPrestigeRoman})` : ""}
                                </span>
                            </div>
                            <div className={`vc-orbs-stat-row${happyHour.active ? " is-boosted-row" : ""}`}>
                                <span className="vc-orbs-stat-key">Множитель дохода</span>
                                <span className={`vc-orbs-stat-val ${happyHour.active ? "is-happy-gold" : "is-green"}`}>
                                    x{totalIncomeMultiplier.toFixed(2)}
                                    {happyHour.active
                                        ? <span className="vc-orbs-x2-tag">({happyHour.multiplierLabel})</span>
                                        : ` (+${incomeBonusPercent}%)`}
                                </span>
                            </div>
                            <div className={`vc-orbs-stat-row${happyHour.isRandomHappyHour ? " is-boosted-row" : ""}`}>
                                <span className="vc-orbs-stat-key">Счастливый час</span>
                                <span className={`vc-orbs-stat-val ${happyHour.isRandomHappyHour ? "is-happy-gold" : ""}`}>
                                    {happyHour.isRandomHappyHour
                                        ? `Активен • ${formatCountdown(happyHour.happyHourRemainingMs)}`
                                        : "Случайное время (x2)"}
                                </span>
                            </div>
                            <div className={`vc-orbs-stat-row${happyHour.active ? " is-boosted-row" : ""}`}>
                                <span className="vc-orbs-stat-key">1 мин. в войсе</span>
                                <span className={`vc-orbs-stat-val ${happyHour.active ? "is-happy-gold" : "is-gold"}`}>
                                    +{formatNum(voiceReward)} <UpgradeCrystalIcon size={14} />
                                    {happyHour.active && <span className="vc-orbs-x2-tag">({happyHour.multiplierLabel})</span>}
                                </span>
                            </div>
                            <div className={`vc-orbs-stat-row${happyHour.active ? " is-boosted-row" : ""}`}>
                                <span className="vc-orbs-stat-key">Сообщение (КД 10с)</span>
                                <span className={`vc-orbs-stat-val ${happyHour.active ? "is-happy-gold" : "is-gold"}`}>
                                    +{formatNum(messageReward)} <UpgradeCrystalIcon size={14} />
                                    {happyHour.active && <span className="vc-orbs-x2-tag">({happyHour.multiplierLabel})</span>}
                                </span>
                            </div>
                            <div className={`vc-orbs-stat-row${happyHour.active ? " is-boosted-row" : ""}`}>
                                <span className="vc-orbs-stat-key">Реакция (КД 5с)</span>
                                <span className={`vc-orbs-stat-val ${happyHour.active ? "is-happy-gold" : "is-gold"}`}>
                                    +{formatNum(reactionReward)} <UpgradeCrystalIcon size={14} />
                                    {happyHour.active && <span className="vc-orbs-x2-tag">({happyHour.multiplierLabel})</span>}
                                </span>
                            </div>
                            <div
                                className={`vc-orbs-stat-row${happyHour.active ? " is-boosted-row" : ""}`}
                                title="Шанс выпадения: 3% за сообщение, 5% за минуту в войсе • Максимум 5 осколков в день"
                            >
                                <span className="vc-orbs-stat-key">Осколок ({shardDropsToday}/{SHARD_MAX_DAILY_DROPS} в день)</span>
                                <span className={`vc-orbs-stat-val ${happyHour.active ? "is-happy-gold" : "is-gold"}`}>
                                    +{formatNum(shardMinReward)}–{formatNum(shardMaxReward)} <UpgradeCrystalIcon size={14} />
                                    {happyHour.active && <span className="vc-orbs-x2-tag">({happyHour.multiplierLabel})</span>}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Карточка 3: Ваша статистика за всё время */}
                    <div className="vc-orbs-info-card">
                        <div className="vc-orbs-info-card-header">
                            <h4 className="vc-orbs-info-card-title">Ваша статистика за всё время</h4>
                            <span className="vc-orbs-info-pill">Локально</span>
                        </div>

                        <div className="vc-orbs-stat-list">
                            <div className="vc-orbs-stat-row">
                                <span className="vc-orbs-stat-key">Отправлено сообщений</span>
                                <span className="vc-orbs-stat-val">{formatNum(state.totalMessages)}</span>
                            </div>
                            <div className="vc-orbs-stat-row">
                                <span className="vc-orbs-stat-key">Минут в войсе</span>
                                <span className="vc-orbs-stat-val">{formatNum(state.totalVoiceMinutes)}</span>
                            </div>
                            <div className="vc-orbs-stat-row">
                                <span className="vc-orbs-stat-key">Поставлено реакций</span>
                                <span className="vc-orbs-stat-val">{formatNum(state.totalReactions)}</span>
                            </div>
                            <div className="vc-orbs-stat-row">
                                <span className="vc-orbs-stat-key">Поймано нестабильных осколков</span>
                                <span className="vc-orbs-stat-val is-purple">{formatNum(state.caughtShards)}</span>
                            </div>
                            <div className="vc-orbs-stat-row">
                                <span className="vc-orbs-stat-key">Всего заработано</span>
                                <span className="vc-orbs-stat-val is-green">
                                    +{formatNum(state.totalEarned)} <UpgradeCrystalIcon size={14} />
                                </span>
                            </div>
                            <div className="vc-orbs-stat-row">
                                <span className="vc-orbs-stat-key">Всего потрачено</span>
                                <span className="vc-orbs-stat-val is-gold">
                                    {formatNum(state.totalSpent)} <UpgradeCrystalIcon size={14} />
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Нижняя плашка с расписанием Счастливого часа и подтверждением сброса прогресса */}
                <div className="vc-orbs-footer-note">
                    <span>
                        Счастливый час x2 активируется автоматически в случайное время. Все данные хранятся строго локально.
                    </span>

                    {!confirmReset ? (
                        <Button size="xs" variant="dangerSecondary" onClick={() => setConfirmReset(true)}>
                            Сбросить прогресс
                        </Button>
                    ) : (
                        <div className="vc-orbs-reset-confirm">
                            <span className="vc-orbs-reset-warn">Сбросить уровни, Престиж и статистику?</span>
                            <Button size="xs" variant="dangerPrimary" onClick={() => void handleConfirmReset()}>
                                Да, сбросить
                            </Button>
                            <Button size="xs" variant="secondary" onClick={() => setConfirmReset(false)}>
                                Отмена
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
