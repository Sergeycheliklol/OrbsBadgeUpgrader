#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Автоустановщик OrbsBadgeUpgrader для Vencord (Windows).
Работает только на стандартной библиотеке Python без внешних зависимостей.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

VENCORD_CLI_URL = "https://github.com/Vencord/Installer/releases/latest/download/VencordInstallerCli.exe"
DISCORD_BRANCHES = (
    ("Discord", "Discord.exe"),
    ("DiscordPTB", "DiscordPTB.exe"),
    ("DiscordCanary", "DiscordCanary.exe"),
)


def configure_console() -> None:
    """Настраивает UTF-8 вывод и заголовок окна консоли Windows."""
    if os.name == "nt":
        try:
            import ctypes
            ctypes.windll.kernel32.SetConsoleTitleW("Автоустановщик OrbsBadgeUpgrader для Vencord")
        except Exception:
            pass
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
        except Exception:
            pass


def print_banner() -> None:
    line = "=" * 62
    print(line)
    print("       Автоустановщик OrbsBadgeUpgrader для Vencord")
    print(line)
    print()


def get_bundled_dist_dir() -> Path:
    """Возвращает путь к вшитой папке dist/ (внутри PyInstaller _MEIPASS или рядом со скриптом)."""
    base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
    dist_dir = base / "dist"
    if dist_dir.is_dir():
        return dist_dir
    raise FileNotFoundError(
        f"Внутри установщика не найдена папка dist/ (ожидалось: {dist_dir})."
    )


def get_vencord_dirs() -> tuple[Path, Path]:
    """Возвращает (%AppData%\\Vencord, %AppData%\\Vencord\\dist)."""
    appdata = os.environ.get("APPDATA")
    if not appdata:
        appdata = str(Path.home() / "AppData" / "Roaming")
    vencord_dir = Path(appdata) / "Vencord"
    return vencord_dir, vencord_dir / "dist"


def is_vencord_installed(vencord_dir: Path, vencord_dist_dir: Path) -> bool:
    """Проверяет, установлен ли Vencord в %AppData%\\Vencord."""
    return (
        (vencord_dist_dir / "patcher.js").is_file()
        or (vencord_dir / "patcher.js").is_file()
    )


def download_and_run_vencord_installer() -> None:
    """Скачивает официальный VencordInstallerCli.exe и выполняет первичную установку Vencord."""
    print("[1/4] Установленный Vencord в %AppData%\\Vencord не найден.")
    print("      Скачиваю официальный VencordInstallerCli.exe...")

    tmp_dir = Path(tempfile.mkdtemp(prefix="orbs_vencord_"))
    cli_path = tmp_dir / "VencordInstallerCli.exe"

    try:
        req = urllib.request.Request(
            VENCORD_CLI_URL,
            headers={"User-Agent": "OrbsBadgeUpgraderInstaller/1.0"},
        )
        with urllib.request.urlopen(req, timeout=60) as resp, open(cli_path, "wb") as out:
            total_hdr = resp.headers.get("Content-Length")
            total_bytes = int(total_hdr) if total_hdr and total_hdr.isdigit() else 0
            downloaded = 0
            while True:
                chunk = resp.read(65536)
                if not chunk:
                    break
                out.write(chunk)
                downloaded += len(chunk)
                if total_bytes > 0:
                    pct = min(100, int(downloaded * 100 / total_bytes))
                    print(f"\r      Загрузка: {pct}% ({downloaded // 1024} КБ)", end="", flush=True)
        print("\n      Загрузка завершена. Запускаю установку Vencord...")

        result = subprocess.run(
            [str(cli_path), "-install", "-branch", "auto"],
            check=False,
        )
        if result.returncode != 0:
            print("      Автовыбор ветки Discord не сработал — открываю выбор установки Vencord...")
            result = subprocess.run([str(cli_path), "-install"], check=False)
            if result.returncode != 0:
                raise RuntimeError(
                    f"VencordInstallerCli.exe завершился с кодом {result.returncode}."
                )
        print("      Первичная установка Vencord завершена.")
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Не удалось скачать VencordInstallerCli.exe: {exc}") from exc
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def detect_running_discord_exes() -> list[tuple[str, str]]:
    """Определяет, какие ветки Discord сейчас запущены."""
    running: list[tuple[str, str]] = []
    if os.name != "nt":
        return running

    try:
        output = subprocess.check_output(
            ["tasklist", "/FO", "CSV", "/NH"],
            text=True,
            encoding="utf-8",
            errors="ignore",
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        lower = output.lower()
        for folder, exe in DISCORD_BRANCHES:
            if f'"{exe.lower()}"' in lower:
                running.append((folder, exe))
    except Exception:
        pass
    return running


def stop_discord_processes() -> list[tuple[str, str]]:
    """Закрывает запущенные процессы Discord, чтобы освободить файлы Vencord."""
    running = detect_running_discord_exes()
    to_kill = running if running else [("Discord", "Discord.exe")]

    print("[2/4] Закрываю Discord для безопасного обновления файлов...")
    for _, exe in to_kill:
        subprocess.run(
            ["taskkill", "/F", "/IM", exe],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
    time.sleep(1.5)
    return running


def copy_dist_files(bundled_dist: Path, vencord_dir: Path, vencord_dist_dir: Path) -> int:
    """Копирует вшитые файлы сборки Vencord с OrbsBadgeUpgrader в директорию Vencord с заменой."""
    # Официальный Vencord хранит сборку в %AppData%\Vencord\dist, но на всякий случай поддержим и корень, если patcher.js лежит там
    targets: list[Path] = [vencord_dist_dir]
    if (vencord_dir / "patcher.js").is_file() and vencord_dir != vencord_dist_dir:
        targets.append(vencord_dir)

    copied = 0
    for target_dir in targets:
        target_dir.mkdir(parents=True, exist_ok=True)
        print(f"[3/4] Копирую файлы сборки (OrbsBadgeUpgrader) в: {target_dir}")

        for item in bundled_dist.iterdir():
            dest = target_dir / item.name
            if item.is_dir():
                if dest.exists():
                    shutil.rmtree(dest)
                shutil.copytree(item, dest)
                copied += 1
            else:
                shutil.copy2(item, dest)
                copied += 1

        pkg_json = target_dir / "package.json"
        if not pkg_json.is_file():
            pkg_json.write_text("{}", encoding="utf-8")

    return copied


def find_discord_launch_cmd(folder: str, exe: str) -> list[str] | None:
    """Ищет Update.exe (Squirrel) или прямой Discord.exe в %LocalAppData%."""
    local_appdata = os.environ.get("LOCALAPPDATA") or str(Path.home() / "AppData" / "Local")
    base = Path(local_appdata) / folder
    update_exe = base / "Update.exe"
    if update_exe.is_file():
        return [str(update_exe), "--processStart", exe]

    if base.is_dir():
        app_dirs = sorted(
            (p for p in base.iterdir() if p.is_dir() and p.name.startswith("app-")),
            reverse=True,
        )
        for app_dir in app_dirs:
            direct_exe = app_dir / exe
            if direct_exe.is_file():
                return [str(direct_exe)]
    return None


def relaunch_discord(previously_running: list[tuple[str, str]]) -> bool:
    """Запускает Discord заново в фоновом процессе."""
    print("[4/4] Перезапускаю Discord...")
    candidates = previously_running if previously_running else list(DISCORD_BRANCHES)
    launched = False

    creationflags = (
        getattr(subprocess, "DETACHED_PROCESS", 0)
        | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    )

    for folder, exe in candidates:
        cmd = find_discord_launch_cmd(folder, exe)
        if not cmd:
            continue
        try:
            subprocess.Popen(
                cmd,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                stdin=subprocess.DEVNULL,
                creationflags=creationflags,
                close_fds=True,
            )
            print(f"      Запущен {folder}.")
            launched = True
            if not previously_running:
                break
        except Exception as exc:
            print(f"      Не удалось запустить {folder}: {exc}")

    return launched


def main() -> int:
    configure_console()
    print_banner()

    try:
        bundled_dist = get_bundled_dist_dir()
        vencord_dir, vencord_dist_dir = get_vencord_dirs()

        if is_vencord_installed(vencord_dir, vencord_dist_dir):
            print(f"[1/4] Найден установленный Vencord: {vencord_dir}")
        else:
            download_and_run_vencord_installer()

        previously_running = stop_discord_processes()
        copied_count = copy_dist_files(bundled_dist, vencord_dir, vencord_dist_dir)
        print(f"      Скопировано элементов: {copied_count}")

        if not relaunch_discord(previously_running):
            print("      Не удалось автоматически найти ярлык Discord — запустите Discord вручную.")

        print()
        print("=" * 62)
        print("Готово! Откройте Настройки Discord -> Vencord -> Плагины и включите OrbsBadgeUpgrader")
        print("=" * 62)
        return 0
    except KeyboardInterrupt:
        print("\nУстановка отменена пользователем.")
        return 1
    except Exception as exc:
        print(f"\n[ОШИБКА] {exc}")
        return 1
    finally:
        try:
            input("\nНажмите Enter, чтобы закрыть окно...")
        except EOFError:
            pass


if __name__ == "__main__":
    sys.exit(main())
