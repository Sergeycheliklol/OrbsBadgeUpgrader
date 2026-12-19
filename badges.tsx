/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { BadgeRarity } from "@api/Badges";
import { React } from "@webpack/common";

import { PRESTIGE_6_BADGE_DATA_URL } from "./prestige6Asset";

export const MAX_LEVEL = 5;
export const MAX_PRESTIGE = 6;
export const PRESTIGE_6_BADGE_COST = 11000;

export const PRESTIGE_ROMAN = ["", "I", "II", "III", "IV", "V", "VI"] as const;

export const PRESTIGE_COSTS: readonly number[] = [
    0,      // unused (prestige 0)
    2000,   // Престиж I
    3500,   // Престиж II
    5000,   // Престиж III
    7000,   // Престиж IV
    10000,  // Престиж V
    1       // Престиж VI (финальный переход за 1 кристалл)
] as const;

export const PRESTIGE_EFFECT_DESCRIPTIONS: readonly string[] = [
    "Базовая форма кристалла",
    "Светящаяся неоновая аура + 5 уникальных неоновых стихий",
    "Двойное золотое кольцо + 5 редких драгоценных камней",
    "Корона со звёздами + 5 природных и мистических стихий",
    "Двойное орбитальное кольцо + 5 космических и вулканических форм",
    "Императорская корона, вращающееся кольцо + 5 императорских реликвий",
    "Крылатая изумрудная реликвия — финальный эксклюзивный значок Престижа VI"
] as const;

export const PRESTIGE_6_BADGE_INFO: OrbsBadgeLevel = {
    level: 1,
    shortName: "Абсолют",
    baseTitle: "ORBS «АБСОЛЮТ»",
    infoLabel: "Финальная крылатая реликвия • Престиж VI • Получен",
    description: "Легендарная финальная реликвия 6-го Престижа: тёмно-металлические крылья, заострённая корона с бирюзовым кристаллом и пылающее изумрудное сердце Orbs.",
    baseUpgradeCost: PRESTIGE_6_BADGE_COST,
    rarity: BadgeRarity.MYTHIC,
    accentColor: "#2dd4bf",
    glowColor: "rgba(20, 184, 166, 0.72)"
};

export interface OrbsBadgeLevel {
    level: number;
    shortName: string;
    baseTitle: string;
    infoLabel: string;
    description: string;
    baseUpgradeCost: number | null; // Base cost to upgrade TO this level at Prestige 0
    rarity: BadgeRarity;
    accentColor: string;
    glowColor: string;
}

export const ORBS_BADGE_LEVELS: readonly OrbsBadgeLevel[] = [
    {
        level: 1,
        shortName: "Ученик",
        baseTitle: "ORBS УР. «УЧЕНИК»",
        infoLabel: "Это только начало... • Получен",
        description: "Первая ступень эволюции кристалла Orbs. Пастельные розово-сиреневые и мятно-голубые грани хранят мягкое стартовое сияние.",
        baseUpgradeCost: null,
        rarity: BadgeRarity.COMMON,
        accentColor: "#d8a8ff",
        glowColor: "rgba(216, 168, 255, 0.38)"
    },
    {
        level: 2,
        shortName: "Адепт",
        baseTitle: "ORBS УР. «АДЕПТ»",
        infoLabel: "Сила кристаллов пробуждается • Ур. 2 • Получен",
        description: "Насыщенные неоново-голубые, сапфировые и пурпурные грани с мягким внутренним свечением вокруг центрального ромба.",
        baseUpgradeCost: 450,
        rarity: BadgeRarity.RARE,
        accentColor: "#00e5ff",
        glowColor: "rgba(0, 174, 255, 0.56)"
    },
    {
        level: 3,
        shortName: "Мастер",
        baseTitle: "ORBS УР. «МАСТЕР»",
        infoLabel: "Грани отточены до блеска • Ур. 3 • Получен",
        description: "Отточенные грани с тонкой металлической оправой и усиленным внутренним сиянием.",
        baseUpgradeCost: 900,
        rarity: BadgeRarity.EPIC,
        accentColor: "#00e676",
        glowColor: "rgba(16, 185, 129, 0.58)"
    },
    {
        level: 4,
        shortName: "Эксперт",
        baseTitle: "ORBS УР. «ЭКСПЕРТ»",
        infoLabel: "Энергия на пределе • Ур. 4 • Получен",
        description: "Сверхнасыщенные грани с двойным кристаллическим бликом и увеличенной центральной звездой.",
        baseUpgradeCost: 1800,
        rarity: BadgeRarity.EPIC,
        accentColor: "#ff2a4b",
        glowColor: "rgba(255, 56, 36, 0.62)"
    },
    {
        level: 5,
        shortName: "Легенда",
        baseTitle: "ORBS УР. «ЛЕГЕНДА»",
        infoLabel: "Высшая форма кристалла Orbs • Ур. 5 • Получен",
        description: "Максимально яркие переливающиеся грани, благородная оправа и дополнительные искры по углам кристалла.",
        baseUpgradeCost: 3500,
        rarity: BadgeRarity.MYTHIC,
        accentColor: "#ffd700",
        glowColor: "rgba(255, 215, 0, 0.68)"
    }
] as const;

export function clampLevel(level: number): number {
    return Math.max(1, Math.min(MAX_LEVEL, Math.floor(level || 1)));
}

export function clampPrestige(prestigeLevel: number): number {
    return Math.max(0, Math.min(MAX_PRESTIGE, Math.floor(prestigeLevel || 0)));
}

export function getPrestigeRoman(prestigeLevel: number): string {
    return PRESTIGE_ROMAN[clampPrestige(prestigeLevel)] ?? "";
}

export function isPrestige6(prestigeLevel: number): boolean {
    return clampPrestige(prestigeLevel) >= MAX_PRESTIGE;
}

export function getLevelInfo(level: number, prestigeLevel = 0): OrbsBadgeLevel {
    const pr = clampPrestige(prestigeLevel);
    if (pr >= MAX_PRESTIGE) {
        return PRESTIGE_6_BADGE_INFO;
    }
    const lv = clampLevel(level);
    const base = ORBS_BADGE_LEVELS[lv - 1];
    const pal = PRESTIGE_PALETTES[pr]?.[lv];
    if (!pal) return base;
    return {
        ...base,
        accentColor: pal.accentColor ?? base.accentColor,
        glowColor: pal.glowColor ?? base.glowColor
    };
}

export function getNextLevelInfo(level: number): OrbsBadgeLevel | null {
    const lv = clampLevel(level);
    return lv < MAX_LEVEL ? ORBS_BADGE_LEVELS[lv] : null;
}

export function getUpgradeCost(targetLevel: number, prestigeLevel: number): number | null {
    const info = getLevelInfo(targetLevel);
    if (info.baseUpgradeCost === null) return null;
    const p = clampPrestige(prestigeLevel);
    const scaled = info.baseUpgradeCost * (1 + p * 0.35);
    return Math.round(scaled / 50) * 50;
}

export function getNextPrestigeCost(currentPrestige: number): number | null {
    const p = clampPrestige(currentPrestige);
    if (p >= MAX_PRESTIGE) return null;
    return PRESTIGE_COSTS[p + 1] ?? null;
}

export function getIncomeMultiplier(prestigeLevel: number): number {
    return 1 + clampPrestige(prestigeLevel) * 0.25;
}

export function getActivityReward(baseReward: number, prestigeLevel: number): number {
    return Math.ceil(baseReward * getIncomeMultiplier(prestigeLevel));
}

export function formatBadgeTitle(level: number, prestigeLevel: number): string {
    const p = clampPrestige(prestigeLevel);
    if (p >= MAX_PRESTIGE) {
        return `${PRESTIGE_6_BADGE_INFO.baseTitle} • ПРЕСТИЖ VI`;
    }
    const info = getLevelInfo(level, p);
    return p > 0 ? `${info.baseTitle} • ПРЕСТИЖ ${PRESTIGE_ROMAN[p]}` : info.baseTitle;
}

export function formatBadgeInfoLabel(level: number, prestigeLevel: number): string {
    const p = clampPrestige(prestigeLevel);
    if (p >= MAX_PRESTIGE) {
        return "Абсолютный максимум • Престиж VI • Получен";
    }
    const info = getLevelInfo(level, p);
    if (p === 0) return info.infoLabel;
    return `Престиж ${PRESTIGE_ROMAN[p]} • ${info.infoLabel}`;
}

type FacetGradient = [string, string];

interface LevelPalette {
    facets: [
        FacetGradient,
        FacetGradient,
        FacetGradient,
        FacetGradient,
        FacetGradient,
        FacetGradient,
        FacetGradient,
        FacetGradient
    ];
    diamondOuter: string;
    diamondInner: string;
    diamondStroke: string;
    starFill: string;
    starScale: number;
    innerGlow?: string;
    borderStroke?: [string, string, string];
    borderWidth?: number;
    doubleGlint?: boolean;
    cornerSparks?: boolean;
    ringColors?: [string, string, string];
    accentColor?: string;
    glowColor?: string;
}

// 30 кардинально разных дизайнов (6 Престижей × 5 уровней): внутри КАЖДОГО Престижа 5 разных цветов!
const PRESTIGE_PALETTES: Record<number, Record<number, LevelPalette>> = {
    // Престиж 0 (Базовый): Пастель → Сапфир → Изумруд → Рубин → Радуга
    0: {
        1: {
            facets: [
                ["#fde2f7", "#f2a8e4"],
                ["#daf9fb", "#9ce4f2"],
                ["#b7f0fa", "#7bd3ec"],
                ["#d9d0ff", "#a998f7"],
                ["#f4d0fb", "#d89ef0"],
                ["#cef9ee", "#8ce5cf"],
                ["#c4e8fd", "#87c4f6"],
                ["#fad5f0", "#e69cd6"]
            ],
            diamondOuter: "#1c2348",
            diamondInner: "#121733",
            diamondStroke: "#8b95d6",
            starFill: "#ffffff",
            starScale: 1,
            accentColor: "#d8a8ff",
            glowColor: "rgba(216, 168, 255, 0.40)"
        },
        2: {
            facets: [
                ["#7df9ff", "#00c8ff"],
                ["#00e5ff", "#0077ff"],
                ["#0099ff", "#003cff"],
                ["#2962ff", "#0a1d8f"],
                ["#00b0ff", "#0044cc"],
                ["#18ffff", "#0088cc"],
                ["#40c4ff", "#1565c0"],
                ["#a7ffeb", "#00b8d4"]
            ],
            diamondOuter: "#04245e",
            diamondInner: "#020b24",
            diamondStroke: "#00f5ff",
            starFill: "#e0faff",
            starScale: 1.08,
            innerGlow: "#00e5ff",
            borderStroke: ["#7df9ff", "#00a2ff", "#2962ff"],
            borderWidth: 2.6,
            accentColor: "#00e5ff",
            glowColor: "rgba(0, 174, 255, 0.56)"
        },
        3: {
            facets: [
                ["#fff176", "#f59e0b"],
                ["#69f0ae", "#00c853"],
                ["#00e676", "#00894b"],
                ["#10b981", "#065f46"],
                ["#ffd54f", "#d97706"],
                ["#34d399", "#047857"],
                ["#00ff88", "#059669"],
                ["#b9f6ca", "#00c853"]
            ],
            diamondOuter: "#05382b",
            diamondInner: "#021a14",
            diamondStroke: "#ffd700",
            starFill: "#fffde7",
            starScale: 1.12,
            innerGlow: "#00ff88",
            borderStroke: ["#fef08a", "#fbbf24", "#34d399"],
            borderWidth: 3.6,
            accentColor: "#00e676",
            glowColor: "rgba(16, 185, 129, 0.58)"
        },
        4: {
            facets: [
                ["#ffdd00", "#ff6d00"],
                ["#ff6e40", "#d50000"],
                ["#ff1744", "#9b001c"],
                ["#e11d48", "#7f0019"],
                ["#ff9100", "#dd2c00"],
                ["#ff3d00", "#b71c1c"],
                ["#ff5252", "#c62828"],
                ["#ffab00", "#ff3d00"]
            ],
            diamondOuter: "#3b0612",
            diamondInner: "#170206",
            diamondStroke: "#ffae00",
            starFill: "#fff5d6",
            starScale: 1.24,
            innerGlow: "#ff3d00",
            borderStroke: ["#ffe066", "#ff5500", "#ff0044"],
            borderWidth: 3.8,
            doubleGlint: true,
            accentColor: "#ff2a4b",
            glowColor: "rgba(255, 56, 36, 0.62)"
        },
        5: {
            facets: [
                ["#ff1744", "#ff006e"],
                ["#ff9100", "#ff5500"],
                ["#ffee00", "#ffb300"],
                ["#00ff66", "#00c853"],
                ["#00f5ff", "#0091ea"],
                ["#3d5afe", "#1a237e"],
                ["#b300ff", "#6a00f4"],
                ["#ff00cc", "#d500f9"]
            ],
            diamondOuter: "#1a0738",
            diamondInner: "#070214",
            diamondStroke: "#ffe600",
            starFill: "#ffffff",
            starScale: 1.28,
            innerGlow: "#ffe600",
            borderStroke: ["#fff9c4", "#ffd700", "#ff9100"],
            borderWidth: 5.0,
            doubleGlint: true,
            cornerSparks: true,
            accentColor: "#ffd700",
            glowColor: "rgba(255, 215, 0, 0.68)"
        }
    },

    // Престиж I (Неоновая аура): Крио-Аврора → Неон-Лайм+Бирюза → Синтвейв-Фуксия → Вольт-Плазма → Кибер-Овердрайв
    1: {
        1: {
            // Ледяная Крио-Аврора (циан + арктическая мята + морозная лаванда и сапфир)
            facets: [
                ["#ffffff", "#38bdf8"],
                ["#99f6e4", "#0d9488"],
                ["#7dd3fc", "#1d4ed8"],
                ["#c4b5fd", "#6366f1"],
                ["#a5f3fc", "#0284c7"],
                ["#a7f3d0", "#059669"],
                ["#bae6fd", "#2563eb"],
                ["#e9d5ff", "#7c3aed"]
            ],
            diamondOuter: "#0c244d",
            diamondInner: "#040d24",
            diamondStroke: "#99f6e4",
            starFill: "#ffffff",
            starScale: 1.04,
            innerGlow: "#38bdf8",
            ringColors: ["#99f6e4", "#38bdf8", "#818cf8"],
            accentColor: "#7dd3fc",
            glowColor: "rgba(56, 189, 248, 0.56)"
        },
        2: {
            // Кислотный Лайм + Электрик-Бирюза + Солнечный Неон
            facets: [
                ["#ffff66", "#a3ff00"],
                ["#00f5d4", "#0088a3"],
                ["#76ff03", "#15803d"],
                ["#38e8ff", "#0284c7"],
                ["#d9f99d", "#65a30d"],
                ["#00ff99", "#047857"],
                ["#ffee00", "#84cc16"],
                ["#5eead4", "#0d9488"]
            ],
            diamondOuter: "#0b2e19",
            diamondInner: "#03140b",
            diamondStroke: "#d9ff00",
            starFill: "#f4ff81",
            starScale: 1.1,
            innerGlow: "#a3ff00",
            borderStroke: ["#ffff66", "#a3ff00", "#00f5d4"],
            borderWidth: 2.8,
            ringColors: ["#ffff66", "#a3ff00", "#00e5ff"],
            accentColor: "#a3ff00",
            glowColor: "rgba(163, 255, 0, 0.54)"
        },
        3: {
            // Синтвейв-Фуксия (неон-розовый + коралл + ультрафиолет + голубой неон)
            facets: [
                ["#ff9a76", "#ff1493"],
                ["#ff4da6", "#a21caf"],
                ["#c084fc", "#4c1d95"],
                ["#38e8ff", "#4f46e5"],
                ["#ff77b7", "#be123c"],
                ["#e879f9", "#6b21a8"],
                ["#ff5599", "#9d174d"],
                ["#67e8f9", "#9333ea"]
            ],
            diamondOuter: "#2d073b",
            diamondInner: "#11021a",
            diamondStroke: "#ff80df",
            starFill: "#ffe6f7",
            starScale: 1.14,
            innerGlow: "#ff1493",
            borderStroke: ["#ff9a76", "#ff0099", "#38e8ff"],
            borderWidth: 3.4,
            ringColors: ["#ff9a76", "#ff0099", "#38e8ff"],
            accentColor: "#ff1493",
            glowColor: "rgba(255, 20, 147, 0.58)"
        },
        4: {
            // Электро-Вольт (жёлтая молния + огненный оранж + синие плазменные разряды)
            facets: [
                ["#ffffff", "#ffee00"],
                ["#ff9e00", "#ff3d00"],
                ["#38e8ff", "#1d4ed8"],
                ["#ffd600", "#d97706"],
                ["#ffae00", "#e11d48"],
                ["#ffff8d", "#f59e0b"],
                ["#00d4ff", "#2563eb"],
                ["#fff176", "#ff6d00"]
            ],
            diamondOuter: "#141936",
            diamondInner: "#060814",
            diamondStroke: "#ffee00",
            starFill: "#ffee00",
            starScale: 1.22,
            innerGlow: "#ffee00",
            borderStroke: ["#ffffff", "#ffee00", "#ff5500"],
            borderWidth: 3.8,
            doubleGlint: true,
            ringColors: ["#ffee00", "#ff6d00", "#38e8ff"],
            accentColor: "#ffee00",
            glowColor: "rgba(255, 214, 0, 0.60)"
        },
        5: {
            // Кибер-Овердрайв (Неон Бирюза + Фиолет + Маджента)
            facets: [
                ["#00ffff", "#0088ff"],
                ["#ff00e5", "#7000ff"],
                ["#00f5ff", "#0033ff"],
                ["#ff0099", "#6a00f4"],
                ["#18ffff", "#00b0ff"],
                ["#d500f9", "#3d5afe"],
                ["#00e5ff", "#651fff"],
                ["#ff40d6", "#aa00ff"]
            ],
            diamondOuter: "#12053d",
            diamondInner: "#040117",
            diamondStroke: "#00ffff",
            starFill: "#ffffff",
            starScale: 1.28,
            innerGlow: "#00ffff",
            borderStroke: ["#00ffff", "#ff00e5", "#7c3aed"],
            borderWidth: 4.4,
            doubleGlint: true,
            cornerSparks: true,
            ringColors: ["#00ffff", "#ff00e5", "#7c3aed"],
            accentColor: "#00ffff",
            glowColor: "rgba(0, 255, 255, 0.62)"
        }
    },

    // Престиж II (Двойное золотое кольцо): Платина → Аметист → Аквамарин → Чистое Золото → Чёрный Алмаз
    2: {
        1: {
            // Серебряная Платина / Лунный Кварц
            facets: [
                ["#ffffff", "#e2e8f0"],
                ["#f8fafc", "#94a3b8"],
                ["#cbd5e1", "#64748b"],
                ["#e2e8f0", "#475569"],
                ["#f1f5f9", "#94a3b8"],
                ["#cbd5e1", "#64748b"],
                ["#f8fafc", "#94a3b8"],
                ["#ffffff", "#cbd5e1"]
            ],
            diamondOuter: "#1e293b",
            diamondInner: "#090d16",
            diamondStroke: "#f8fafc",
            starFill: "#ffffff",
            starScale: 1.05,
            innerGlow: "#e2e8f0",
            ringColors: ["#ffffff", "#cbd5e1", "#fde047"],
            accentColor: "#e2e8f0",
            glowColor: "rgba(226, 232, 240, 0.48)"
        },
        2: {
            // Королевский Аметист
            facets: [
                ["#f3e8ff", "#c084fc"],
                ["#d8b4fe", "#9333ea"],
                ["#a855f7", "#581c87"],
                ["#9333ea", "#3b0764"],
                ["#e9d5ff", "#7e22ce"],
                ["#c084fc", "#4c1d95"],
                ["#a855f7", "#6b21a8"],
                ["#f5d0fe", "#a855f7"]
            ],
            diamondOuter: "#26084d",
            diamondInner: "#0e0221",
            diamondStroke: "#e9d5ff",
            starFill: "#faf5ff",
            starScale: 1.1,
            innerGlow: "#c084fc",
            borderStroke: ["#f3e8ff", "#a855f7", "#ffd700"],
            borderWidth: 3.0,
            ringColors: ["#e9d5ff", "#a855f7", "#fbbf24"],
            accentColor: "#c084fc",
            glowColor: "rgba(168, 85, 247, 0.58)"
        },
        3: {
            // Бирюзовый Аквамарин
            facets: [
                ["#ccfbf1", "#2dd4bf"],
                ["#5eead4", "#0d9488"],
                ["#14b8a6", "#115e59"],
                ["#0d9488", "#134e4a"],
                ["#99f6e4", "#0f766e"],
                ["#2dd4bf", "#065f46"],
                ["#64ffda", "#00897b"],
                ["#a7f3d0", "#14b8a6"]
            ],
            diamondOuter: "#042f2e",
            diamondInner: "#011717",
            diamondStroke: "#5eead4",
            starFill: "#f0fdfa",
            starScale: 1.15,
            innerGlow: "#2dd4bf",
            borderStroke: ["#ccfbf1", "#2dd4bf", "#ffd700"],
            borderWidth: 3.6,
            ringColors: ["#99f6e4", "#14b8a6", "#fbbf24"],
            accentColor: "#2dd4bf",
            glowColor: "rgba(45, 212, 191, 0.56)"
        },
        4: {
            // Солнечный Топаз / Чистое Золото
            facets: [
                ["#ffffff", "#ffea00"],
                ["#fff176", "#ffb300"],
                ["#ffd700", "#e65100"],
                ["#ffb300", "#9e3b00"],
                ["#ffe57f", "#f57c00"],
                ["#ffd600", "#b25e00"],
                ["#ffea00", "#ff8f00"],
                ["#ffffcc", "#ffc400"]
            ],
            diamondOuter: "#3b1b00",
            diamondInner: "#170900",
            diamondStroke: "#fff59d",
            starFill: "#ffffff",
            starScale: 1.24,
            innerGlow: "#ffd700",
            borderStroke: ["#ffffff", "#ffd700", "#ff6d00"],
            borderWidth: 4.0,
            doubleGlint: true,
            ringColors: ["#fff9c4", "#ffd700", "#f59e0b"],
            accentColor: "#ffd700",
            glowColor: "rgba(255, 215, 0, 0.64)"
        },
        5: {
            // Чёрный Алмаз и Золото (люкс-обсидиан + литая золотая оправа)
            facets: [
                ["#475569", "#1e293b"],
                ["#334155", "#0f172a"],
                ["#1e293b", "#020617"],
                ["#0f172a", "#000000"],
                ["#3f3f46", "#18181b"],
                ["#27272a", "#09090b"],
                ["#334155", "#0f172a"],
                ["#64748b", "#1e293b"]
            ],
            diamondOuter: "#1a1202",
            diamondInner: "#050300",
            diamondStroke: "#ffd700",
            starFill: "#ffe600",
            starScale: 1.3,
            innerGlow: "#ffd700",
            borderStroke: ["#fff9c4", "#ffd700", "#b45309"],
            borderWidth: 5.0,
            doubleGlint: true,
            cornerSparks: true,
            ringColors: ["#fff9c4", "#ffd700", "#f59e0b"],
            accentColor: "#fbbf24",
            glowColor: "rgba(251, 191, 36, 0.62)"
        }
    },

    // Престиж III (Корона и звёзды): Сакура → Изумруд → Грозовой Ультрамарин → Янтарный Закат → Северное Сияние
    3: {
        1: {
            // Весенняя Сакура
            facets: [
                ["#fff0f5", "#fda4af"],
                ["#fecdd3", "#fb7185"],
                ["#fda4af", "#e11d48"],
                ["#fbcfe8", "#be185d"],
                ["#ffe4e6", "#f43f5e"],
                ["#f9a8d4", "#db2777"],
                ["#fecdd3", "#f43f5e"],
                ["#fff1f2", "#f9a8d4"]
            ],
            diamondOuter: "#4a0721",
            diamondInner: "#21020e",
            diamondStroke: "#fda4af",
            starFill: "#fff1f2",
            starScale: 1.06,
            innerGlow: "#fb7185",
            ringColors: ["#ffe4e6", "#fb7185", "#f59e0b"],
            accentColor: "#fb7185",
            glowColor: "rgba(251, 113, 133, 0.56)"
        },
        2: {
            // Тропический Изумруд
            facets: [
                ["#b9f6ca", "#00e676"],
                ["#69f0ae", "#00c853"],
                ["#00ff88", "#047857"],
                ["#10b981", "#064e3b"],
                ["#76ff03", "#2e7d32"],
                ["#00e676", "#065f46"],
                ["#64ffda", "#00897b"],
                ["#ccff90", "#00c853"]
            ],
            diamondOuter: "#043322",
            diamondInner: "#01170e",
            diamondStroke: "#00ff88",
            starFill: "#f0fdf4",
            starScale: 1.12,
            innerGlow: "#00ff88",
            borderStroke: ["#b9f6ca", "#00e676", "#ffd700"],
            borderWidth: 3.2,
            ringColors: ["#b9f6ca", "#00e676", "#ffd700"],
            accentColor: "#00e676",
            glowColor: "rgba(0, 230, 118, 0.58)"
        },
        3: {
            // Грозовой Ультрамарин (глубокий синий + золотая молния)
            facets: [
                ["#93c5fd", "#2563eb"],
                ["#60a5fa", "#1d4ed8"],
                ["#3b82f6", "#1e3a8a"],
                ["#4f46e5", "#1e1b4b"],
                ["#38bdf8", "#1d4ed8"],
                ["#6366f1", "#312e81"],
                ["#60a5fa", "#1e40af"],
                ["#bfdbfe", "#3b82f6"]
            ],
            diamondOuter: "#0b1240",
            diamondInner: "#03061c",
            diamondStroke: "#fde047",
            starFill: "#fef08a",
            starScale: 1.16,
            innerGlow: "#38bdf8",
            borderStroke: ["#fef08a", "#38bdf8", "#1d4ed8"],
            borderWidth: 3.8,
            ringColors: ["#fef08a", "#38bdf8", "#4f46e5"],
            accentColor: "#3b82f6",
            glowColor: "rgba(59, 130, 246, 0.60)"
        },
        4: {
            // Янтарный Закат (горящий оранжевый + винно-пурпурный)
            facets: [
                ["#fde047", "#f97316"],
                ["#fb923c", "#ea580c"],
                ["#f43f5e", "#9f1239"],
                ["#c026d3", "#701a75"],
                ["#fbbf24", "#dc2626"],
                ["#ec4899", "#831843"],
                ["#fb923c", "#e11d48"],
                ["#fef08a", "#fb923c"]
            ],
            diamondOuter: "#360726",
            diamondInner: "#14020e",
            diamondStroke: "#fbbf24",
            starFill: "#fef9c3",
            starScale: 1.24,
            innerGlow: "#f97316",
            borderStroke: ["#fef08a", "#f97316", "#ec4899"],
            borderWidth: 4.0,
            doubleGlint: true,
            ringColors: ["#fef08a", "#f97316", "#db2777"],
            accentColor: "#f97316",
            glowColor: "rgba(249, 115, 22, 0.62)"
        },
        5: {
            // Северное Сияние (Аврора: неон-зелёный + бирюза + глубокий фиолет)
            facets: [
                ["#a7f3d0", "#00ffaa"],
                ["#00ffaa", "#06b6d4"],
                ["#38bdf8", "#4f46e5"],
                ["#818cf8", "#7c3aed"],
                ["#c084fc", "#a21caf"],
                ["#2dd4bf", "#0284c7"],
                ["#00ff88", "#0d9488"],
                ["#6ee7b7", "#8b5cf6"]
            ],
            diamondOuter: "#0b1a36",
            diamondInner: "#030917",
            diamondStroke: "#00ffaa",
            starFill: "#ffffff",
            starScale: 1.3,
            innerGlow: "#00ffaa",
            borderStroke: ["#a7f3d0", "#00ffaa", "#c084fc"],
            borderWidth: 4.6,
            doubleGlint: true,
            cornerSparks: true,
            ringColors: ["#00ffaa", "#38bdf8", "#c084fc"],
            accentColor: "#00ffaa",
            glowColor: "rgba(0, 255, 170, 0.62)"
        }
    },

    // Престиж IV (Орбитальные кольца): Титановый Пепел → Плазменный Кобальт → Ядовитый Нефрит → Кровавая Магма → Сверхновая
    4: {
        1: {
            // Титановый Пепел с алым ядром
            facets: [
                ["#f1f5f9", "#94a3b8"],
                ["#cbd5e1", "#475569"],
                ["#64748b", "#1e293b"],
                ["#475569", "#0f172a"],
                ["#94a3b8", "#334155"],
                ["#64748b", "#1e293b"],
                ["#cbd5e1", "#475569"],
                ["#e2e8f0", "#64748b"]
            ],
            diamondOuter: "#2b050b",
            diamondInner: "#0f0104",
            diamondStroke: "#ff2a4b",
            starFill: "#ff2a4b",
            starScale: 1.08,
            innerGlow: "#ff2a4b",
            ringColors: ["#e2e8f0", "#ff2a4b", "#991b1b"],
            accentColor: "#f43f5e",
            glowColor: "rgba(244, 63, 94, 0.52)"
        },
        2: {
            // Плазменный Кобальт
            facets: [
                ["#ffffff", "#00d4ff"],
                ["#38e8ff", "#0066ff"],
                ["#0099ff", "#002299"],
                ["#1d4ed8", "#071459"],
                ["#00e5ff", "#0044cc"],
                ["#00b0ff", "#0a1f7a"],
                ["#60a5fa", "#0055ff"],
                ["#e0f2fe", "#00b8ff"]
            ],
            diamondOuter: "#031a4d",
            diamondInner: "#01081c",
            diamondStroke: "#00f5ff",
            starFill: "#ffffff",
            starScale: 1.14,
            innerGlow: "#00d4ff",
            borderStroke: ["#ffffff", "#00d4ff", "#0044ff"],
            borderWidth: 3.4,
            ringColors: ["#ffffff", "#00d4ff", "#2563eb"],
            accentColor: "#00d4ff",
            glowColor: "rgba(0, 212, 255, 0.60)"
        },
        3: {
            // Ядовитый Нефрит и Чёрный Обсидиан
            facets: [
                ["#ccff00", "#00e676"],
                ["#00ff66", "#00695c"],
                ["#00c853", "#042f2e"],
                ["#065f46", "#021410"],
                ["#76ff03", "#047857"],
                ["#00e676", "#022c22"],
                ["#00ff88", "#065f46"],
                ["#d9f99d", "#00c853"]
            ],
            diamondOuter: "#031c10",
            diamondInner: "#010a06",
            diamondStroke: "#ccff00",
            starFill: "#eeff41",
            starScale: 1.18,
            innerGlow: "#00ff66",
            borderStroke: ["#eeff41", "#00ff66", "#047857"],
            borderWidth: 3.8,
            ringColors: ["#eeff41", "#00ff66", "#059669"],
            accentColor: "#00ff66",
            glowColor: "rgba(0, 255, 102, 0.60)"
        },
        4: {
            // Кровавая Магма
            facets: [
                ["#ffea00", "#ff3d00"],
                ["#ff5500", "#b71c1c"],
                ["#ff0033", "#5c0011"],
                ["#b71c1c", "#2b0006"],
                ["#ff9100", "#c62828"],
                ["#ff1744", "#6b000f"],
                ["#ff3d00", "#8e0000"],
                ["#ffd600", "#ff003c"]
            ],
            diamondOuter: "#2b0106",
            diamondInner: "#0d0001",
            diamondStroke: "#ffae00",
            starFill: "#fff5d6",
            starScale: 1.25,
            innerGlow: "#ff1744",
            borderStroke: ["#ffea00", "#ff3d00", "#ff0033"],
            borderWidth: 4.2,
            doubleGlint: true,
            ringColors: ["#ffea00", "#ff3d00", "#e11d48"],
            accentColor: "#ff1744",
            glowColor: "rgba(255, 23, 68, 0.66)"
        },
        5: {
            // Сверхновая (Белое Солнце + Золото + Алое Пламя)
            facets: [
                ["#ffffff", "#fff59d"],
                ["#ffff8d", "#ffd600"],
                ["#ffab00", "#ff3d00"],
                ["#ff5500", "#d50000"],
                ["#ffffff", "#ffab00"],
                ["#ffea00", "#ff1744"],
                ["#fff9c4", "#ff6d00"],
                ["#ffffff", "#ffd700"]
            ],
            diamondOuter: "#3b1000",
            diamondInner: "#140400",
            diamondStroke: "#ffffff",
            starFill: "#ffffff",
            starScale: 1.32,
            innerGlow: "#ffea00",
            borderStroke: ["#ffffff", "#ffea00", "#ff3d00"],
            borderWidth: 4.8,
            doubleGlint: true,
            cornerSparks: true,
            ringColors: ["#ffffff", "#ffea00", "#ff3d00"],
            accentColor: "#ffab00",
            glowColor: "rgba(255, 171, 0, 0.70)"
        }
    },

    // Престиж V (Императорская корона + вращающееся кольцо): Белый Алмаз → Галактика → Нефритовый Император → Кровавый Феникс → Радужная Призма
    5: {
        1: {
            // Белый Бриллиант / Ледяной Хрусталь
            facets: [
                ["#ffffff", "#e0f2fe"],
                ["#f8fafc", "#bae6fd"],
                ["#e0f2fe", "#7dd3fc"],
                ["#f1f5f9", "#94a3b8"],
                ["#ffffff", "#cbd5e1"],
                ["#ecfeff", "#67e8f9"],
                ["#f8fafc", "#93c5fd"],
                ["#ffffff", "#e2e8f0"]
            ],
            diamondOuter: "#172554",
            diamondInner: "#070d24",
            diamondStroke: "#ffffff",
            starFill: "#ffffff",
            starScale: 1.08,
            innerGlow: "#bae6fd",
            borderStroke: ["#ffffff", "#bae6fd", "#e2e8f0"],
            borderWidth: 3.6,
            ringColors: ["#ffffff", "#7dd3fc", "#cbd5e1"],
            accentColor: "#e0f2fe",
            glowColor: "rgba(186, 230, 253, 0.58)"
        },
        2: {
            // Космическая Галактика (Ультра-синий + Индиго + Фиолетовая туманность)
            facets: [
                ["#38e8ff", "#2563eb"],
                ["#6366f1", "#1e1b4b"],
                ["#a855f7", "#3b0764"],
                ["#ec4899", "#4c0519"],
                ["#3b82f6", "#0f172a"],
                ["#8b5cf6", "#2e1065"],
                ["#00c8ff", "#1e3a8a"],
                ["#c084fc", "#4c1d95"]
            ],
            diamondOuter: "#0a0429",
            diamondInner: "#02000d",
            diamondStroke: "#38e8ff",
            starFill: "#f5d0fe",
            starScale: 1.14,
            innerGlow: "#a855f7",
            borderStroke: ["#38e8ff", "#a855f7", "#ec4899"],
            borderWidth: 4.0,
            ringColors: ["#38e8ff", "#8b5cf6", "#ec4899"],
            accentColor: "#a855f7",
            glowColor: "rgba(168, 85, 247, 0.64)"
        },
        3: {
            // Нефритовый Император (Яркий Изумруд + Литое Золото)
            facets: [
                ["#fef08a", "#f59e0b"],
                ["#00ff88", "#059669"],
                ["#00e676", "#064e3b"],
                ["#ffd700", "#b45309"],
                ["#69f0ae", "#047857"],
                ["#10b981", "#022c22"],
                ["#fff176", "#d97706"],
                ["#00ff66", "#059669"]
            ],
            diamondOuter: "#032b1c",
            diamondInner: "#01120b",
            diamondStroke: "#ffd700",
            starFill: "#fef9c3",
            starScale: 1.2,
            innerGlow: "#00ff88",
            borderStroke: ["#fef08a", "#ffd700", "#00ff88"],
            borderWidth: 4.4,
            ringColors: ["#fef08a", "#00ff88", "#f59e0b"],
            accentColor: "#00ff88",
            glowColor: "rgba(0, 255, 136, 0.64)"
        },
        4: {
            // Кровавый Феникс (Рубин + Чёрный Обсидиан + Золотое Пламя)
            facets: [
                ["#ffea00", "#ff3d00"],
                ["#ff1744", "#7f0000"],
                ["#9b001c", "#1f0206"],
                ["#ff003c", "#4a000d"],
                ["#ffd700", "#d50000"],
                ["#b71c1c", "#1a0004"],
                ["#ff5500", "#9b001c"],
                ["#ffab00", "#ff0033"]
            ],
            diamondOuter: "#260005",
            diamondInner: "#0a0001",
            diamondStroke: "#ffd700",
            starFill: "#ffea00",
            starScale: 1.26,
            innerGlow: "#ff1744",
            borderStroke: ["#ffea00", "#ff3d00", "#ff003c"],
            borderWidth: 4.6,
            doubleGlint: true,
            ringColors: ["#ffea00", "#ff3d00", "#ff003c"],
            accentColor: "#ff1744",
            glowColor: "rgba(255, 23, 68, 0.68)"
        },
        5: {
            // Абсолютная Радужная Призма (все 8 чистых цветов спектра + императорское золото)
            facets: [
                ["#ff1744", "#ff006e"],
                ["#ff9100", "#ff5500"],
                ["#ffee00", "#ffb300"],
                ["#00ff66", "#00c853"],
                ["#00f5ff", "#0091ea"],
                ["#3d5afe", "#1a237e"],
                ["#b300ff", "#6a00f4"],
                ["#ff00cc", "#d500f9"]
            ],
            diamondOuter: "#160538",
            diamondInner: "#040112",
            diamondStroke: "#ffe600",
            starFill: "#ffffff",
            starScale: 1.32,
            innerGlow: "#ffffff",
            borderStroke: ["#ffffff", "#ffd700", "#00ffff"],
            borderWidth: 5.0,
            doubleGlint: true,
            cornerSparks: true,
            accentColor: "#ffd700",
            glowColor: "rgba(251, 191, 36, 0.72)"
        }
    }
};

export function buildBadgeSvgMarkup(level: number, prestigeLevel = 0, idPrefix = "orbs"): string {
    const lv = clampLevel(level);
    const pr = clampPrestige(prestigeLevel);
    const p = PRESTIGE_PALETTES[pr]?.[lv] ?? PRESTIGE_PALETTES[0][lv];
    const uid = `${idPrefix}_lv${lv}_p${pr}`;

    // Crystal centered at (80, 84) inside 160x160 viewBox so crowns/rings/auras fit cleanly without clipping
    const cx = 80;
    const cy = pr === 3 || pr === 5 ? 88 : 80;

    // 4-point star path centered at (cx, cy)
    const s = p.starScale;
    const starOuter = 20 * s;
    const starCtrl = 6.2 * s;
    const starInner = 2.0 * s;
    const starPath = [
        `M ${cx} ${(cy - starOuter).toFixed(2)}`,
        `C ${(cx + starInner).toFixed(2)} ${(cy - starCtrl).toFixed(2)} ${(cx + starCtrl).toFixed(2)} ${(cy - starInner).toFixed(2)} ${(cx + starOuter).toFixed(2)} ${cy}`,
        `C ${(cx + starCtrl).toFixed(2)} ${(cy + starInner).toFixed(2)} ${(cx + starInner).toFixed(2)} ${(cy + starCtrl).toFixed(2)} ${cx} ${(cy + starOuter).toFixed(2)}`,
        `C ${(cx - starInner).toFixed(2)} ${(cy + starCtrl).toFixed(2)} ${(cx - starCtrl).toFixed(2)} ${(cy + starInner).toFixed(2)} ${(cx - starOuter).toFixed(2)} ${cy}`,
        `C ${(cx - starCtrl).toFixed(2)} ${(cy - starInner).toFixed(2)} ${(cx - starInner).toFixed(2)} ${(cy - starCtrl).toFixed(2)} ${cx} ${(cy - starOuter).toFixed(2)} Z`
    ].join(" ");

    // Diagonal secondary 4-point star for levels 3..5 (creates 8-point crystal starburst)
    const diagOuter = 13.5 * s;
    const diagCtrl = 4.2 * s;
    const diagInner = 1.4 * s;
    const diagStarPath = [
        `M ${cx} ${(cy - diagOuter).toFixed(2)}`,
        `C ${(cx + diagInner).toFixed(2)} ${(cy - diagCtrl).toFixed(2)} ${(cx + diagCtrl).toFixed(2)} ${(cy - diagInner).toFixed(2)} ${(cx + diagOuter).toFixed(2)} ${cy}`,
        `C ${(cx + diagCtrl).toFixed(2)} ${(cy + diagInner).toFixed(2)} ${(cx + diagInner).toFixed(2)} ${(cy + diagCtrl).toFixed(2)} ${cx} ${(cy + diagOuter).toFixed(2)}`,
        `C ${(cx - diagInner).toFixed(2)} ${(cy + diagCtrl).toFixed(2)} ${(cx - diagCtrl).toFixed(2)} ${(cy + diagInner).toFixed(2)} ${(cx - diagOuter).toFixed(2)} ${cy}`,
        `C ${(cx - diagCtrl).toFixed(2)} ${(cy - diagInner).toFixed(2)} ${(cx - diagInner).toFixed(2)} ${(cy - diagCtrl).toFixed(2)} ${cx} ${(cy - diagOuter).toFixed(2)} Z`
    ].join(" ");

    // Helper to offset original 128x128 coordinates (centered at 64,64) into (cx, cy) at 0.90 scale
    const k = pr > 0 ? 0.88 : 0.96;
    const pt = (x: number, y: number) => `${(cx + (x - 64) * k).toFixed(1)},${(cy + (y - 64) * k).toFixed(1)}`;
    const poly = (coords: Array<[number, number]>) => coords.map(([x, y]) => pt(x, y)).join(" ");

    const octPoints = poly([[42, 14], [86, 14], [114, 42], [114, 86], [86, 114], [42, 114], [14, 86], [14, 42]]);
    const dmPoints = poly([[64, 30], [98, 64], [64, 98], [30, 64]]);
    const dmInnerPoints = poly([[64, 36], [92, 64], [64, 92], [36, 64]]);

    const defs: string[] = [
        `<radialGradient id="${uid}_dm" cx="50%" cy="45%" r="60%">`,
        `<stop offset="0%" stop-color="${p.diamondOuter}"/>`,
        `<stop offset="100%" stop-color="${p.diamondInner}"/>`,
        `</radialGradient>`,
        `<linearGradient id="${uid}_sheen" x1="0%" y1="0%" x2="100%" y2="100%">`,
        `<stop offset="0%" stop-color="#ffffff" stop-opacity="${pr >= 4 ? "0.32" : "0.24"}"/>`,
        `<stop offset="45%" stop-color="#ffffff" stop-opacity="0.04"/>`,
        `<stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>`,
        `</linearGradient>`
    ];

    // Unique <linearGradient> per facet for each level & prestige so gradients never collide
    p.facets.forEach(([cStart, cEnd], idx) => {
        const x1 = idx % 2 === 0 ? "0%" : "100%";
        const y1 = idx < 4 ? "0%" : "100%";
        const x2 = idx % 2 === 0 ? "100%" : "0%";
        const y2 = idx < 4 ? "100%" : "0%";
        defs.push(
            `<linearGradient id="${uid}_facet_${idx}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`,
            `<stop offset="0%" stop-color="${cStart}"/>`,
            `<stop offset="100%" stop-color="${cEnd}"/>`,
            `</linearGradient>`
        );
    });

    if (p.innerGlow) {
        defs.push(
            `<radialGradient id="${uid}_glow" cx="50%" cy="50%" r="50%">`,
            `<stop offset="0%" stop-color="${p.innerGlow}" stop-opacity="0.72"/>`,
            `<stop offset="65%" stop-color="${p.innerGlow}" stop-opacity="0.22"/>`,
            `<stop offset="100%" stop-color="${p.innerGlow}" stop-opacity="0"/>`,
            `</radialGradient>`
        );
    }

    if (p.borderStroke) {
        defs.push(
            `<linearGradient id="${uid}_border" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="${p.borderStroke[0]}"/>`,
            `<stop offset="50%" stop-color="${p.borderStroke[1]}"/>`,
            `<stop offset="100%" stop-color="${p.borderStroke[2]}"/>`,
            `</linearGradient>`
        );
    }

    if (lv === 5 || pr === 5) {
        defs.push(
            `<linearGradient id="${uid}_prism" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="#ff6b9d"/>`,
            `<stop offset="25%" stop-color="#fde047"/>`,
            `<stop offset="50%" stop-color="#4ade80"/>`,
            `<stop offset="75%" stop-color="#38bdf8"/>`,
            `<stop offset="100%" stop-color="#c084fc"/>`,
            `</linearGradient>`
        );
    }

    // Prestige-specific gradients & back/front decorations (each level adapts its ring/aura/gems to its unique palette!)
    const backPrestigeLayers: string[] = [];
    const frontPrestigeLayers: string[] = [];
    const [rc0, rc1, rc2] = p.ringColors ?? [p.accentColor ?? "#38bdf8", p.diamondStroke, p.facets[2][0]];

    if (pr === 1) {
        // Престиж I: светящаяся неоновая аура в цвете текущей стихии
        defs.push(
            `<radialGradient id="${uid}_p1_aura" cx="50%" cy="50%" r="50%">`,
            `<stop offset="35%" stop-color="${rc1}" stop-opacity="0.72"/>`,
            `<stop offset="70%" stop-color="${rc2}" stop-opacity="0.45"/>`,
            `<stop offset="100%" stop-color="${rc2}" stop-opacity="0"/>`,
            `</radialGradient>`,
            `<linearGradient id="${uid}_p1_ring" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="${rc0}"/>`,
            `<stop offset="50%" stop-color="${rc1}"/>`,
            `<stop offset="100%" stop-color="${rc2}"/>`,
            `</linearGradient>`
        );
        backPrestigeLayers.push(
            `<circle cx="${cx}" cy="${cy}" r="74" fill="url(#${uid}_p1_aura)" class="breath"/>`,
            `<circle cx="${cx}" cy="${cy}" r="60" fill="none" stroke="url(#${uid}_p1_ring)" stroke-width="2.6" stroke-opacity="0.9" class="breath"/>`
        );
    } else if (pr === 2) {
        // Престиж II: двойное золотое кольцо + внутреннее акцентное свечение под камень уровня
        defs.push(
            `<linearGradient id="${uid}_p2_gold" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="#fef08a"/>`,
            `<stop offset="50%" stop-color="#f59e0b"/>`,
            `<stop offset="100%" stop-color="#fde047"/>`,
            `</linearGradient>`,
            `<linearGradient id="${uid}_p2_inner" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="${rc0}"/>`,
            `<stop offset="100%" stop-color="${rc1}"/>`,
            `</linearGradient>`,
            `<radialGradient id="${uid}_p2_glow" cx="50%" cy="50%" r="50%">`,
            `<stop offset="45%" stop-color="${rc1}" stop-opacity="0.44"/>`,
            `<stop offset="100%" stop-color="${rc1}" stop-opacity="0"/>`,
            `</radialGradient>`
        );
        backPrestigeLayers.push(
            `<circle cx="${cx}" cy="${cy}" r="74" fill="url(#${uid}_p2_glow)" class="breath"/>`,
            `<circle cx="${cx}" cy="${cy}" r="65" fill="none" stroke="url(#${uid}_p2_gold)" stroke-width="3.2"/>`,
            `<circle cx="${cx}" cy="${cy}" r="57.5" fill="none" stroke="url(#${uid}_p2_inner)" stroke-width="2.1" stroke-dasharray="10 4" class="spinSlow"/>`
        );
    } else if (pr === 3) {
        // Престиж III: корона с драгоценным камнем в цвете уровня и мерцающие звёзды
        defs.push(
            `<linearGradient id="${uid}_p3_crown" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="#fef08a"/>`,
            `<stop offset="55%" stop-color="#f59e0b"/>`,
            `<stop offset="100%" stop-color="${rc1}"/>`,
            `</linearGradient>`,
            `<radialGradient id="${uid}_p3_glow" cx="50%" cy="50%" r="50%">`,
            `<stop offset="40%" stop-color="${rc1}" stop-opacity="0.48"/>`,
            `<stop offset="100%" stop-color="${rc1}" stop-opacity="0"/>`,
            `</radialGradient>`
        );
        backPrestigeLayers.push(
            `<circle cx="${cx}" cy="${cy}" r="70" fill="url(#${uid}_p3_glow)" class="breath"/>`
        );
        frontPrestigeLayers.push(
            `<path d="M 52 38 L 48 16 L 65 28 L 80 10 L 95 28 L 112 16 L 108 38 Z" fill="url(#${uid}_p3_crown)" stroke="#fef9c3" stroke-width="2" stroke-linejoin="round"/>`,
            `<rect x="52" y="36" width="56" height="6" rx="3" fill="#f59e0b" stroke="#fef9c3" stroke-width="1.4"/>`,
            `<circle cx="80" cy="27" r="4.2" fill="${rc1}" stroke="#ffffff" stroke-width="1.2"/>`,
            `<circle cx="62" cy="31" r="2.6" fill="${rc0}"/>`,
            `<circle cx="98" cy="31" r="2.6" fill="${rc2}"/>`,
            `<path d="M 18 68 L 20.4 74.6 L 27 77 L 20.4 79.4 L 18 86 L 15.6 79.4 L 9 77 L 15.6 74.6 Z" fill="${rc0}" class="twinkle"/>`,
            `<path d="M 142 68 L 144.4 74.6 L 151 77 L 144.4 79.4 L 142 86 L 139.6 79.4 L 133 77 L 139.6 74.6 Z" fill="${rc1}" class="twinkleAlt"/>`,
            `<path d="M 28 130 L 30 135 L 35 137 L 30 139 L 28 144 L 26 139 L 21 137 L 26 135 Z" fill="${rc2}" class="twinkleAlt"/>`,
            `<path d="M 132 130 L 134 135 L 139 137 L 134 139 L 132 144 L 130 139 L 125 137 L 130 135 Z" fill="${rc0}" class="twinkle"/>`
        );
    } else if (pr === 4) {
        // Престиж IV: двойное орбитальное кольцо в цвете стихии уровня
        defs.push(
            `<linearGradient id="${uid}_p4_orbit" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="${rc0}"/>`,
            `<stop offset="50%" stop-color="${rc1}"/>`,
            `<stop offset="100%" stop-color="${rc2}"/>`,
            `</linearGradient>`,
            `<radialGradient id="${uid}_p4_glow" cx="50%" cy="50%" r="50%">`,
            `<stop offset="35%" stop-color="${rc1}" stop-opacity="0.56"/>`,
            `<stop offset="70%" stop-color="${rc2}" stop-opacity="0.32"/>`,
            `<stop offset="100%" stop-color="${rc2}" stop-opacity="0"/>`,
            `</radialGradient>`
        );
        backPrestigeLayers.push(
            `<circle cx="${cx}" cy="${cy}" r="76" fill="url(#${uid}_p4_glow)" class="breath"/>`,
            `<ellipse cx="${cx}" cy="${cy}" rx="72" ry="30" transform="rotate(-24 ${cx} ${cy})" fill="none" stroke="url(#${uid}_p4_orbit)" stroke-width="3.6" stroke-opacity="0.9"/>`,
            `<ellipse cx="${cx}" cy="${cy}" rx="70" ry="26" transform="rotate(24 ${cx} ${cy})" fill="none" stroke="${rc0}" stroke-width="2" stroke-opacity="0.7" stroke-dasharray="14 6"/>`
        );
        frontPrestigeLayers.push(
            `<circle cx="24" cy="108" r="4.4" fill="${rc0}" class="twinkle"/>`,
            `<circle cx="136" cy="52" r="4.4" fill="${rc1}" class="twinkleAlt"/>`
        );
    } else if (pr === 5) {
        // Престиж V (Финал): императорская корона + вращающееся кольцо (на Ур. 1–4 в цвете реликвии, на Ур. 5 — полная радужная призма!)
        const isFinalPrism = lv === 5;
        const ringStrokeRef = isFinalPrism ? `url(#${uid}_prism)` : `url(#${uid}_p5_ring)`;
        defs.push(
            `<linearGradient id="${uid}_p5_crown" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="${lv === 1 ? "#ffffff" : "#fef9c3"}"/>`,
            `<stop offset="45%" stop-color="${lv === 1 ? "#bae6fd" : "#fbbf24"}"/>`,
            `<stop offset="100%" stop-color="${lv === 1 ? "#e2e8f0" : "#f59e0b"}"/>`,
            `</linearGradient>`,
            `<linearGradient id="${uid}_p5_ring" x1="0%" y1="0%" x2="100%" y2="100%">`,
            `<stop offset="0%" stop-color="${rc0}"/>`,
            `<stop offset="50%" stop-color="${rc1}"/>`,
            `<stop offset="100%" stop-color="${rc2}"/>`,
            `</linearGradient>`,
            `<radialGradient id="${uid}_p5_aura" cx="50%" cy="50%" r="50%">`,
            `<stop offset="30%" stop-color="${isFinalPrism ? "#fde047" : rc1}" stop-opacity="0.58"/>`,
            `<stop offset="65%" stop-color="${isFinalPrism ? "#c084fc" : rc2}" stop-opacity="0.38"/>`,
            `<stop offset="100%" stop-color="${isFinalPrism ? "#38bdf8" : rc0}" stop-opacity="0"/>`,
            `</radialGradient>`
        );
        backPrestigeLayers.push(
            `<circle cx="${cx}" cy="${cy}" r="75" fill="url(#${uid}_p5_aura)" class="breath"/>`,
            `<g class="spinPrism">`,
            `<circle cx="${cx}" cy="${cy}" r="66" fill="none" stroke="${ringStrokeRef}" stroke-width="4.2" stroke-dasharray="18 6 8 6"/>`,
            `<circle cx="${cx}" cy="${cy}" r="59" fill="none" stroke="${ringStrokeRef}" stroke-width="2" stroke-opacity="0.82"/>`,
            `</g>`
        );
        frontPrestigeLayers.push(
            `<polygon points="${octPoints}" fill="none" stroke="${isFinalPrism ? `url(#${uid}_prism)` : `url(#${uid}_p5_ring)`}" stroke-width="4.2" stroke-linejoin="round" class="breath"/>`,
            // Императорская корона с камнями цвета уровня
            `<path d="M 46 40 L 40 16 L 57 26 L 68 9 L 80 22 L 92 9 L 103 26 L 120 16 L 114 40 Z" fill="url(#${uid}_p5_crown)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>`,
            `<rect x="46" y="37" width="68" height="7" rx="3.5" fill="url(#${uid}_p5_crown)" stroke="#ffffff" stroke-width="1.3"/>`,
            `<circle cx="80" cy="29" r="4.2" fill="${isFinalPrism ? "#e11d48" : rc1}" stroke="#fef08a" stroke-width="1.2"/>`,
            `<circle cx="62" cy="31" r="3" fill="${isFinalPrism ? "#38bdf8" : rc0}" stroke="#ffffff" stroke-width="1"/>`,
            `<circle cx="98" cy="31" r="3" fill="${isFinalPrism ? "#4ade80" : rc2}" stroke="#ffffff" stroke-width="1"/>`,
            `<circle cx="80" cy="8" r="3.4" fill="#fef08a"/>`,
            `<circle cx="68" cy="7" r="2.6" fill="#ffffff"/>`,
            `<circle cx="92" cy="7" r="2.6" fill="#ffffff"/>`,
            // Искры вокруг
            `<path d="M 16 56 L 18.6 63.4 L 26 66 L 18.6 68.6 L 16 76 L 13.4 68.6 L 6 66 L 13.4 63.4 Z" fill="${isFinalPrism ? "#fef08a" : rc0}" class="twinkle"/>`,
            `<path d="M 144 56 L 146.6 63.4 L 154 66 L 146.6 68.6 L 144 76 L 141.4 68.6 L 134 66 L 141.4 63.4 Z" fill="#ffffff" class="twinkleAlt"/>`,
            `<path d="M 22 134 L 24 139.5 L 29.5 141.5 L 24 143.5 L 22 149 L 20 143.5 L 14.5 141.5 L 20 139.5 Z" fill="${isFinalPrism ? "#38bdf8" : rc1}" class="twinkleAlt"/>`,
            `<path d="M 138 134 L 140 139.5 L 145.5 141.5 L 140 143.5 L 138 149 L 136 143.5 L 130.5 141.5 L 136 139.5 Z" fill="${isFinalPrism ? "#f472b6" : rc2}" class="twinkle"/>`
        );
    }

    const extraLayers: string[] = [];
    if (lv === 5 && (pr === 0 || pr === 5)) {
        extraLayers.push(`<polygon points="${octPoints}" fill="url(#${uid}_prism)" fill-opacity="0.2"/>`);
    }
    if (p.doubleGlint || pr >= 4) {
        extraLayers.push(
            `<polygon points="${poly([[24, 32], [52, 14], [66, 14], [14, 66], [14, 52]])}" fill="#ffffff" fill-opacity="0.34"/>`,
            `<polygon points="${poly([[104, 96], [76, 114], [64, 114], [114, 64], [114, 76]])}" fill="#ffffff" fill-opacity="0.24"/>`
        );
    }
    if (p.borderStroke && pr !== 5) {
        extraLayers.push(
            `<polygon points="${octPoints}" fill="none" stroke="url(#${uid}_border)" stroke-width="${p.borderWidth ?? 3.2}" stroke-linejoin="round"/>`
        );
    }
    if (p.innerGlow) {
        extraLayers.push(`<circle cx="${cx}" cy="${cy}" r="${(35 * k).toFixed(1)}" fill="url(#${uid}_glow)"/>`);
    }

    const sparksLayer = p.cornerSparks
        ? [
            `<path d="M ${cx - 40} ${cy - 44} l 2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 z" fill="#fef08a" class="twinkle"/>`,
            `<path d="M ${cx + 40} ${cy - 44} l 1.8 5.2 5.2 1.8 -5.2 1.8 -1.8 5.2 -1.8 -5.2 -5.2 -1.8 5.2 -1.8 z" fill="#ffffff" class="twinkleAlt"/>`,
            `<path d="M ${cx + 42} ${cy + 34} l 1.6 4.6 4.4 1.4 -4.4 1.4 -1.6 4.6 -1.6 -4.6 -4.4 -1.4 4.4 -1.4 z" fill="#fde047" class="twinkle"/>`,
            `<path d="M ${cx - 42} ${cy + 36} l 1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 z" fill="#e0f2fe" class="twinkleAlt"/>`
        ].join("")
        : "";

    const svgStyle = `
.twinkle{transform-box:fill-box;transform-origin:center;animation:orbTw 2.2s ease-in-out infinite}
.twinkleAlt{transform-box:fill-box;transform-origin:center;animation:orbTw 2.6s ease-in-out 0.9s infinite}
.starPulse{transform-box:fill-box;transform-origin:center;animation:orbStar 2.8s ease-in-out infinite}
.breath{transform-box:fill-box;transform-origin:center;animation:orbBr 3.2s ease-in-out infinite}
.spinSlow{transform-origin:${cx}px ${cy}px;animation:orbSpin 18s linear infinite}
.spinPrism{transform-origin:${cx}px ${cy}px;animation:orbSpin 9s linear infinite}
@keyframes orbTw{0%,100%{opacity:0.45;transform:scale(0.85)}50%{opacity:1;transform:scale(1.15)}}
@keyframes orbStar{0%,100%{opacity:0.86;transform:scale(0.95)}50%{opacity:1;transform:scale(1.08)}}
@keyframes orbBr{0%,100%{opacity:0.78}50%{opacity:1}}
@keyframes orbSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
`.trim();

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
<defs>
<style>${svgStyle}</style>
${defs.join("")}
</defs>
${backPrestigeLayers.join("\n")}
<g>
  <polygon points="${poly([[42, 14], [86, 14], [64, 30]])}" fill="url(#${uid}_facet_0)"/>
  <polygon points="${poly([[86, 14], [114, 42], [98, 64], [64, 30]])}" fill="url(#${uid}_facet_1)"/>
  <polygon points="${poly([[114, 42], [114, 86], [98, 64]])}" fill="url(#${uid}_facet_2)"/>
  <polygon points="${poly([[114, 86], [86, 114], [64, 98], [98, 64]])}" fill="url(#${uid}_facet_3)"/>
  <polygon points="${poly([[86, 114], [42, 114], [64, 98]])}" fill="url(#${uid}_facet_4)"/>
  <polygon points="${poly([[42, 114], [14, 86], [30, 64], [64, 98]])}" fill="url(#${uid}_facet_5)"/>
  <polygon points="${poly([[14, 86], [14, 42], [30, 64]])}" fill="url(#${uid}_facet_6)"/>
  <polygon points="${poly([[14, 42], [42, 14], [64, 30], [30, 64]])}" fill="url(#${uid}_facet_7)"/>
  <polygon points="${octPoints}" fill="url(#${uid}_sheen)"/>
  <g stroke="#ffffff" stroke-opacity="0.34" stroke-width="1.1">
    <line x1="${pt(42, 14).split(",")[0]}" y1="${pt(42, 14).split(",")[1]}" x2="${pt(64, 30).split(",")[0]}" y2="${pt(64, 30).split(",")[1]}"/>
    <line x1="${pt(86, 14).split(",")[0]}" y1="${pt(86, 14).split(",")[1]}" x2="${pt(64, 30).split(",")[0]}" y2="${pt(64, 30).split(",")[1]}"/>
    <line x1="${pt(114, 42).split(",")[0]}" y1="${pt(114, 42).split(",")[1]}" x2="${pt(98, 64).split(",")[0]}" y2="${pt(98, 64).split(",")[1]}"/>
    <line x1="${pt(114, 86).split(",")[0]}" y1="${pt(114, 86).split(",")[1]}" x2="${pt(98, 64).split(",")[0]}" y2="${pt(98, 64).split(",")[1]}"/>
    <line x1="${pt(86, 114).split(",")[0]}" y1="${pt(86, 114).split(",")[1]}" x2="${pt(64, 98).split(",")[0]}" y2="${pt(64, 98).split(",")[1]}"/>
    <line x1="${pt(42, 114).split(",")[0]}" y1="${pt(42, 114).split(",")[1]}" x2="${pt(64, 98).split(",")[0]}" y2="${pt(64, 98).split(",")[1]}"/>
    <line x1="${pt(14, 86).split(",")[0]}" y1="${pt(14, 86).split(",")[1]}" x2="${pt(30, 64).split(",")[0]}" y2="${pt(30, 64).split(",")[1]}"/>
    <line x1="${pt(14, 42).split(",")[0]}" y1="${pt(14, 42).split(",")[1]}" x2="${pt(30, 64).split(",")[0]}" y2="${pt(30, 64).split(",")[1]}"/>
  </g>
  ${extraLayers.join("\n  ")}
  <polygon points="${dmPoints}" fill="url(#${uid}_dm)" stroke="${p.diamondStroke}" stroke-width="2.2" stroke-linejoin="round"/>
  ${lv >= 2 ? `<polygon points="${dmInnerPoints}" fill="none" stroke="${p.diamondStroke}" stroke-opacity="0.48" stroke-width="1.1"/>` : ""}
  ${lv >= 3 ? `<path d="${diagStarPath}" fill="${p.diamondStroke}" fill-opacity="0.72" transform="rotate(45 ${cx} ${cy})" class="starPulse"/>` : ""}
  <path d="${starPath}" fill="${p.starFill}" class="starPulse"/>
  ${lv >= 4 ? `<circle cx="${cx}" cy="${cy}" r="${lv === 5 ? "5.2" : "4.2"}" fill="#ffffff" fill-opacity="0.78" class="starPulse"/>` : ""}
  ${sparksLayer}
</g>
${frontPrestigeLayers.join("\n")}
</svg>`;
}

const DATA_URL_CACHE = new Map<string, string>();

export function getBadgeDataUrl(level: number, prestigeLevel = 0): string {
    const pr = clampPrestige(prestigeLevel);
    if (pr >= MAX_PRESTIGE) {
        return PRESTIGE_6_BADGE_DATA_URL;
    }
    const lv = clampLevel(level);
    const key = `${lv}_${pr}`;
    let url = DATA_URL_CACHE.get(key);
    if (!url) {
        const svg = buildBadgeSvgMarkup(lv, pr, "orbsurl");
        url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        DATA_URL_CACHE.set(key, url);
    }
    return url;
}

export function OrbsBadgeImage({
    level,
    prestigeLevel = 0,
    size = 24,
    className
}: {
    level: number;
    prestigeLevel?: number;
    size?: number;
    className?: string;
}) {
    const title = formatBadgeTitle(level, prestigeLevel);
    return (
        <img
            src={getBadgeDataUrl(level, prestigeLevel)}
            alt={title}
            width={size}
            height={size}
            className={className}
            draggable={false}
            style={{ width: size, height: size, objectFit: "contain", display: "block" }}
        />
    );
}

/**
 * Unique golden-neon faceted crystal icon with sparkle for local "Кристаллы прокачки" currency.
 */
export function UpgradeCrystalIcon({ size = 20, className }: { size?: number; className?: string; }) {
    const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const mainGradId = `vcOrbsCrystalMain_${uid}`;
    const facetGradId = `vcOrbsCrystalFacet_${uid}`;

    return (
        <svg
            aria-hidden="true"
            role="img"
            width={size}
            height={size}
            viewBox="0 0 28 28"
            className={className}
            style={{ display: "inline-block", flexShrink: 0 }}
        >
            <defs>
                <linearGradient id={mainGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="48%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
                <linearGradient id={facetGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.55" />
                </linearGradient>
            </defs>
            <polygon
                points="14,2 23,11 14,26 5,11"
                fill={`url(#${mainGradId})`}
                stroke="#fef9c3"
                strokeWidth="1.2"
                strokeLinejoin="round"
            />
            <polygon points="14,2 19,11 14,15 9,11" fill={`url(#${facetGradId})`} />
            <polygon points="5,11 9,11 14,26" fill="#000000" fillOpacity="0.16" />
            <polygon points="23,11 19,11 14,26" fill="#ffffff" fillOpacity="0.18" />
            <path d="M22.5 2 L23.5 5 L26.5 6 L23.5 7 L22.5 10 L21.5 7 L18.5 6 L21.5 5 Z" fill="#fef08a" />
        </svg>
    );
}
