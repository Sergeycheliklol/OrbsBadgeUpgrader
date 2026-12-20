/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

let syncToggleListener: ((enabled: boolean) => void) | null = null;

export function registerSyncToggleListener(listener: ((enabled: boolean) => void) | null) {
    syncToggleListener = listener;
}

export const settings = definePluginSettings({
    syncBadgeViaStatus: {
        type: OptionType.BOOLEAN,
        description: "Синхронизировать значок через статус Discord",
        default: true,
        onChange(value: boolean) {
            syncToggleListener?.(value);
        }
    },
    showCornerToasts: {
        type: OptionType.BOOLEAN,
        description: "Показывать аккуратное полупрозрачное мини-уведомление в правом верхнем углу Discord при получении кристаллов и достижений",
        default: true
    },
    showUnstableShards: {
        type: OptionType.BOOLEAN,
        description: "Показывать всплывающие «Нестабильные осколки Orbs» в правом верхнем углу Discord при активности",
        default: true
    },
    checkUpdates: {
        type: OptionType.BOOLEAN,
        description: "Автоматически проверять обновления плагина на GitHub",
        default: true
    }
});
