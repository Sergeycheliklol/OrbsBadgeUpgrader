/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { createRoot, React, ReactDOM, useEffect, useState } from "@webpack/common";
import type { Root } from "react-dom/client";

import { UpgradeCrystalIcon } from "./badges";
import {
    ActiveUnstableShard,
    catchActiveUnstableShard,
    formatEventMultiplierLabel,
    useOrbsUpgraderState
} from "./store";

const HOST_ID = "vc-orbs-shard-portal-host";

let hostEl: HTMLDivElement | null = null;
let portalRoot: Root | null = null;

function UnstableShardCard({
    shard,
    eventMultiplier
}: {
    shard: ActiveUnstableShard;
    eventMultiplier: number;
}) {
    const [now, setNow] = useState<number>(() => Date.now());
    const [catching, setCatching] = useState(false);

    useEffect(() => {
        setCatching(false);
        setNow(Date.now());
        if (shard.status !== "active") return;

        const timerId = setInterval(() => {
            setNow(Date.now());
        }, 40);

        return () => {
            clearInterval(timerId);
        };
    }, [shard.id, shard.status]);

    const remainingMs = Math.max(0, shard.expiresAt - now);
    const remainingSecText = (remainingMs / 1000).toFixed(1);
    const progressPct = Math.max(0, Math.min(100, (remainingMs / shard.durationMs) * 100));
    const isBoosted = eventMultiplier > 1;
    const multLabel = formatEventMultiplierLabel(eventMultiplier);

    const handleCatch = async () => {
        if (catching || shard.status !== "active") return;
        setCatching(true);
        try {
            await catchActiveUnstableShard();
        } finally {
            setCatching(false);
        }
    };

    const isCaught = shard.status === "caught";

    return (
        <div className="vc-orbs-shard-portal-root" role="region" aria-label="Нестабильный осколок Orbs">
            <div className={`vc-orbs-shard-card${isCaught ? " is-caught" : ""}${isBoosted && !isCaught ? " is-happy-hour" : ""}`}>
                {isCaught ? (
                    <div className="vc-orbs-shard-caught-body">
                        <div className="vc-orbs-shard-check-wrap">
                            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </div>
                        <div className="vc-orbs-shard-text-col">
                            <div className="vc-orbs-shard-caught-title">
                                +{(shard.caughtReward ?? 0).toLocaleString("ru-RU")} кристаллов поймано!
                            </div>
                            <div className="vc-orbs-shard-sub">
                                {(shard.caughtEventMultiplier ?? 1) > 1
                                    ? `С учётом Престижа и буста (${shard.caughtMultiplierLabel})`
                                    : "Зачислено на баланс Кристаллов прокачки"}
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="vc-orbs-shard-row">
                            <div className="vc-orbs-shard-crystal-wrap">
                                <UpgradeCrystalIcon size={30} />
                            </div>
                            <div className="vc-orbs-shard-text-col">
                                <div className="vc-orbs-shard-title-row">
                                    <span className="vc-orbs-shard-title">Нестабильный осколок Orbs</span>
                                    {isBoosted && (
                                        <span className="vc-orbs-shard-x2-pill">{multLabel}</span>
                                    )}
                                </div>
                                <span className="vc-orbs-shard-sub">
                                    Успейте поймать за <b>{remainingSecText} сек.</b>
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="vc-orbs-shard-catch-btn"
                            disabled={catching || remainingMs <= 0}
                            onClick={() => void handleCatch()}
                        >
                            Поймать осколок!
                        </button>

                        <div className="vc-orbs-shard-timer-track">
                            <div
                                className="vc-orbs-shard-timer-fill"
                                style={{ width: `${progressPct}%` }}
                            />
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

function UnstableShardPortalHost() {
    const state = useOrbsUpgraderState();

    if (!state.activeShard || typeof document === "undefined" || !document.body) {
        return null;
    }

    return ReactDOM.createPortal(
        <UnstableShardCard
            key={state.activeShard.id}
            shard={state.activeShard}
            eventMultiplier={state.eventMultiplier}
        />,
        document.body
    );
}

const WrappedShardPortalHost = ErrorBoundary.wrap(UnstableShardPortalHost, { noop: true });

export function mountUnstableShardPortal() {
    if (typeof document === "undefined" || !document.body) return;
    if (portalRoot && hostEl && document.body.contains(hostEl)) return;

    try {
        const existing = document.getElementById(HOST_ID) as HTMLDivElement | null;
        if (existing) existing.remove();

        hostEl = document.createElement("div");
        hostEl.id = HOST_ID;
        hostEl.style.display = "none";
        document.body.appendChild(hostEl);

        portalRoot = createRoot(hostEl);
        portalRoot.render(<WrappedShardPortalHost />);
    } catch {
        // ignore if webpack/DOM is not ready yet
    }
}

export function unmountUnstableShardPortal() {
    if (portalRoot) {
        try {
            portalRoot.unmount();
        } catch {
            // ignore
        }
        portalRoot = null;
    }
    if (hostEl) {
        try {
            hostEl.remove();
        } catch {
            // ignore
        }
        hostEl = null;
    } else if (typeof document !== "undefined") {
        document.getElementById(HOST_ID)?.remove();
    }
}
