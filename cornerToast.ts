/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { settings } from "./settings";

const CONTAINER_ID = "vc-orbs-corner-toast-root";
const MAX_VISIBLE_TOASTS = 3;

const activeTimers = new Set<ReturnType<typeof setTimeout>>();
let containerEl: HTMLDivElement | null = null;

function createCrystalIconSvg(): SVGSVGElement {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 28 28");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("aria-hidden", "true");
    svg.style.flexShrink = "0";

    const poly1 = document.createElementNS(ns, "polygon");
    poly1.setAttribute("points", "14,2 23,11 14,26 5,11");
    poly1.setAttribute("fill", "#f59e0b");
    poly1.setAttribute("stroke", "#fef08a");
    poly1.setAttribute("stroke-width", "1.3");
    poly1.setAttribute("stroke-linejoin", "round");

    const poly2 = document.createElementNS(ns, "polygon");
    poly2.setAttribute("points", "14,2 19,11 14,15 9,11");
    poly2.setAttribute("fill", "#fef9c3");
    poly2.setAttribute("fill-opacity", "0.8");

    svg.appendChild(poly1);
    svg.appendChild(poly2);
    return svg;
}

function createTrophyIconSvg(): SVGSVGElement {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("aria-hidden", "true");
    svg.style.flexShrink = "0";

    const path = document.createElementNS(ns, "path");
    path.setAttribute("fill", "#fde047");
    path.setAttribute("d", "M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94A5.01 5.01 0 0 0 11 15.9V19H7v2h10v-2h-4v-3.1a5.01 5.01 0 0 0 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2ZM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8Zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1Z");

    svg.appendChild(path);
    return svg;
}

function ensureContainer(): HTMLDivElement | null {
    if (typeof document === "undefined" || !document.body) return null;
    if (containerEl && document.body.contains(containerEl)) {
        return containerEl;
    }
    const existing = document.getElementById(CONTAINER_ID) as HTMLDivElement | null;
    if (existing) {
        containerEl = existing;
        return containerEl;
    }
    const el = document.createElement("div");
    el.id = CONTAINER_ID;
    el.className = "vc-orbs-toast-stack";
    document.body.appendChild(el);
    containerEl = el;
    return containerEl;
}

export function mountCornerToastOverlay() {
    ensureContainer();
}

export function unmountCornerToastOverlay() {
    for (const timer of activeTimers) {
        clearTimeout(timer);
    }
    activeTimers.clear();
    if (containerEl) {
        containerEl.remove();
        containerEl = null;
    } else if (typeof document !== "undefined") {
        document.getElementById(CONTAINER_ID)?.remove();
    }
}

function scheduleToastRemoval(toastEl: HTMLDivElement, durationMs: number) {
    const fadeOutTimer = setTimeout(() => {
        activeTimers.delete(fadeOutTimer);
        toastEl.classList.add("is-leaving");
        const removeTimer = setTimeout(() => {
            activeTimers.delete(removeTimer);
            toastEl.remove();
        }, 280);
        activeTimers.add(removeTimer);
    }, durationMs);
    activeTimers.add(fadeOutTimer);
}

function pushToastElement(toastEl: HTMLDivElement, durationMs: number) {
    const root = ensureContainer();
    if (!root) return;

    while (root.children.length >= MAX_VISIBLE_TOASTS) {
        root.firstElementChild?.remove();
    }

    root.appendChild(toastEl);
    scheduleToastRemoval(toastEl, durationMs);
}

export function showRewardCornerToast({
    amount,
    source
}: {
    amount: number;
    source: string;
}) {
    if (!settings.store.showCornerToasts) return;

    const toast = document.createElement("div");
    toast.className = "vc-orbs-corner-toast";

    toast.appendChild(createCrystalIconSvg());

    const amountSpan = document.createElement("span");
    amountSpan.className = "vc-orbs-corner-toast-amount";
    amountSpan.textContent = `+${amount.toLocaleString("ru-RU")}`;
    toast.appendChild(amountSpan);

    const sourceSpan = document.createElement("span");
    sourceSpan.className = "vc-orbs-corner-toast-source";
    sourceSpan.textContent = `• ${source}`;
    toast.appendChild(sourceSpan);

    pushToastElement(toast, 2000);
}

export function showAchievementCornerToast({
    title,
    reward
}: {
    title: string;
    reward: number;
}) {
    if (!settings.store.showCornerToasts) return;

    const toast = document.createElement("div");
    toast.className = "vc-orbs-corner-toast is-achievement";

    toast.appendChild(createTrophyIconSvg());

    const textWrap = document.createElement("div");
    textWrap.className = "vc-orbs-corner-toast-col";

    const titleEl = document.createElement("span");
    titleEl.className = "vc-orbs-corner-toast-ach-title";
    titleEl.textContent = `Достижение «${title}»`;

    const subEl = document.createElement("span");
    subEl.className = "vc-orbs-corner-toast-ach-reward";
    subEl.textContent = `+${reward.toLocaleString("ru-RU")} кристаллов`;

    textWrap.appendChild(titleEl);
    textWrap.appendChild(subEl);
    toast.appendChild(textWrap);

    pushToastElement(toast, 3600);
}

export function showUpdateCornerToast({ latestVersion }: { latestVersion: string; }) {
    if (!settings.store.showCornerToasts) return;

    const toast = document.createElement("div");
    toast.className = "vc-orbs-corner-toast is-achievement";

    toast.appendChild(createCrystalIconSvg());

    const textWrap = document.createElement("div");
    textWrap.className = "vc-orbs-corner-toast-col";

    const titleEl = document.createElement("span");
    titleEl.className = "vc-orbs-corner-toast-ach-title";
    titleEl.textContent = `Обновление OrbsBadgeUpgrader v${latestVersion}`;

    const subEl = document.createElement("span");
    subEl.className = "vc-orbs-corner-toast-ach-reward";
    subEl.textContent = "Откройте «Прокачка Orbs», чтобы скачать";

    textWrap.appendChild(titleEl);
    textWrap.appendChild(subEl);
    toast.appendChild(textWrap);

    pushToastElement(toast, 4500);
}
