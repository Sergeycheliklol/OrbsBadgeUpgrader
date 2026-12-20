/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

export const settings = definePluginSettings({
    showCornerToasts: {
        type: OptionType.BOOLEAN,
        description: "Показывать аккуратное полупрозрачное мини-уведомление в правом верхнем углу Discord при получении кристаллов и достижений",
        default: true
    },
    showUnstableShards: {
        type: OptionType.BOOLEAN,
        description: "Показывать всплывающие «Нестабильные осколки Orbs» в правом верхнем углу Discord при активности",
        default: true
    }
});
