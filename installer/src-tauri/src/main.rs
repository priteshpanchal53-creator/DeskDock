#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::fs;
use std::os::windows::ffi::OsStrExt;
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::webview::PageLoadEvent;
use tauri::window::Color;
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};

const INSTALLER_BG: Color = Color(8, 10, 15, 255);

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const PRODUCT_NAME: &str = "DeskDock Studio";
const PRODUCT_VERSION: &str = "0.2.0";
const REQUIRED_MB: u64 = 40;
const UNINST_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\DeskDock Studio";

static PAYLOAD: &[u8] = include_bytes!("../payload/deskdock-payload.exe");

#[cfg(target_os = "windows")]
#[link(name = "kernel32")]
extern "system" {
    fn GetDiskFreeSpaceExW(
        lp_directory_name: *const u16,
        lp_free_bytes_available_to_caller: *mut u64,
        lp_total_number_of_bytes: *mut u64,
        lp_total_number_of_free_bytes: *mut u64,
    ) -> i32;
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct InstallerInfo {
    version: String,
    required_mb: u64,
    default_dir: String,
    free_gb: f64,
    already_installed: bool,
    existing_version: String,
    existing_dir: String,
    desktop_shortcut_exists: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ProgressState {
    active: bool,
    percent: u32,
    status: String,
    logs: Vec<String>,
    done: bool,
    error: Option<String>,
    mode: String,
}

struct SharedProgress(Arc<Mutex<ProgressState>>);

impl Default for ProgressState {
    fn default() -> Self {
        Self {
            active: false,
            percent: 0,
            status: "Preparing installation…".to_string(),
            logs: Vec::new(),
            done: false,
            error: None,
            mode: "install".to_string(),
        }
    }
}

fn default_install_dir() -> String {
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        PathBuf::from(local)
            .join(PRODUCT_NAME)
            .to_string_lossy()
            .into_owned()
    } else {
        format!(r"C:\Program Files\{PRODUCT_NAME}")
    }
}

fn desktop_shortcut_path() -> Option<PathBuf> {
    std::env::var("USERPROFILE")
        .ok()
        .map(|p| PathBuf::from(p).join("Desktop").join(format!("{PRODUCT_NAME}.lnk")))
}

fn ps_single_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

fn query_reg_value(value_name: &str) -> Option<String> {
    let out = Command::new("reg")
        .args(["query", UNINST_KEY, "/v", value_name])
        .creation_flags(CREATE_NO_WINDOW)
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.to_ascii_lowercase().starts_with(&value_name.to_ascii_lowercase()) {
            let parts: Vec<&str> = trimmed.splitn(3, "    ").collect();
            if parts.len() == 3 {
                let raw = parts[2].trim().trim_matches('"');
                if !raw.is_empty() {
                    return Some(raw.to_string());
                }
            }
            if let Some(idx) = trimmed.find("REG_SZ") {
                let raw = trimmed[idx + 6..].trim().trim_matches('"');
                if !raw.is_empty() {
                    return Some(raw.to_string());
                }
            }
        }
    }
    None
}

fn free_space_gb(path_str: &str) -> f64 {
    let mut check = PathBuf::from(path_str);
    while !check.exists() {
        if let Some(parent) = check.parent() {
            if parent == check {
                break;
            }
            check = parent.to_path_buf();
        } else {
            break;
        }
    }
    let wide: Vec<u16> = check
        .as_os_str()
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut free_avail: u64 = 0;
    let mut total: u64 = 0;
    let mut total_free: u64 = 0;
    let ok = unsafe {
        GetDiskFreeSpaceExW(
            wide.as_ptr(),
            &mut free_avail,
            &mut total,
            &mut total_free,
        )
    };
    if ok != 0 {
        free_avail as f64 / (1024.0 * 1024.0 * 1024.0)
    } else {
        0.0
    }
}

fn stop_running_deskdock() {
    for proc_name in ["deskdock-desktop.exe", "deskdock-agent.exe", "DeskDockAgent.exe"] {
        let _ = Command::new("taskkill")
            .args(["/F", "/IM", proc_name])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}

fn update_progress(
    app: &AppHandle,
    shared: &Arc<Mutex<ProgressState>>,
    mode: &str,
    percent: u32,
    status: &str,
    detail: Option<&str>,
    done: bool,
    error: Option<String>,
) {
    let snapshot = {
        let mut guard = shared.lock().unwrap_or_else(|e| e.into_inner());
        guard.active = true;
        guard.mode = mode.to_string();
        guard.percent = percent;
        guard.status = status.to_string();
        guard.done = done;
        guard.error = error;
        if let Some(d) = detail {
            if guard.logs.last().map(|s| s.as_str()) != Some(d) {
                guard.logs.push(d.to_string());
            }
        }
        guard.clone()
    };
    let _ = app.emit("install-progress", snapshot);
}

fn sync_desktop_shortcut(install_dir: &str, create: bool) -> Result<(), String> {
    let Some(lnk_path) = desktop_shortcut_path() else {
        return Ok(());
    };
    if !create {
        if lnk_path.exists() {
            let _ = fs::remove_file(&lnk_path);
        }
        return Ok(());
    }
    let exe_path = PathBuf::from(install_dir).join("deskdock-desktop.exe");
    if !exe_path.exists() {
        return Ok(());
    }
    let script = format!(
        "$ws = New-Object -ComObject WScript.Shell; \
         $s = $ws.CreateShortcut({}); \
         $s.TargetPath = {}; \
         $s.WorkingDirectory = {}; \
         $s.IconLocation = {}; \
         $s.Description = 'DeskDock Studio'; \
         $s.Save()",
        ps_single_quote(&lnk_path.to_string_lossy()),
        ps_single_quote(&exe_path.to_string_lossy()),
        ps_single_quote(install_dir),
        ps_single_quote(&format!("{},0", exe_path.to_string_lossy())),
    );
    let status = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &script])
        .creation_flags(CREATE_NO_WINDOW)
        .status()
        .map_err(|e| format!("Failed to update desktop shortcut: {e}"))?;
    if !status.success() {
        return Err("Could not create desktop shortcut.".into());
    }
    Ok(())
}

#[tauri::command]
async fn get_installer_info() -> InstallerInfo {
    tauri::async_runtime::spawn_blocking(|| {
        let existing_dir_opt = query_reg_value("InstallLocation");
        let existing_ver = query_reg_value("DisplayVersion").unwrap_or_default();
        let fallback_dir = default_install_dir();
        let existing_dir = existing_dir_opt.unwrap_or_else(|| {
            if Path::new(&fallback_dir).join("deskdock-desktop.exe").exists() {
                fallback_dir.clone()
            } else {
                String::new()
            }
        });
        let already_installed = !existing_dir.is_empty()
            && Path::new(&existing_dir).join("deskdock-desktop.exe").exists();
        let default_dir = if already_installed {
            existing_dir.clone()
        } else {
            fallback_dir
        };
        let free_gb = free_space_gb(&default_dir);
        let desktop_shortcut_exists = desktop_shortcut_path()
            .map(|p| p.exists())
            .unwrap_or(false);

        InstallerInfo {
            version: PRODUCT_VERSION.to_string(),
            required_mb: REQUIRED_MB,
            default_dir,
            free_gb,
            already_installed,
            existing_version: if existing_ver.is_empty() {
                PRODUCT_VERSION.to_string()
            } else {
                existing_ver
            },
            existing_dir,
            desktop_shortcut_exists,
        }
    })
    .await
    .unwrap_or_else(|_| InstallerInfo {
        version: PRODUCT_VERSION.to_string(),
        required_mb: REQUIRED_MB,
        default_dir: default_install_dir(),
        free_gb: 0.0,
        already_installed: false,
        existing_version: PRODUCT_VERSION.to_string(),
        existing_dir: String::new(),
        desktop_shortcut_exists: true,
    })
}

#[tauri::command]
fn get_progress_state(progress: State<SharedProgress>) -> ProgressState {
    progress.0.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

#[tauri::command]
fn get_free_space_gb(path: String) -> f64 {
    free_space_gb(&path)
}

#[tauri::command]
async fn browse_install_dir(current_dir: String) -> Option<String> {
    tauri::async_runtime::spawn_blocking(move || {
        let initial = if Path::new(&current_dir).exists() {
            current_dir
        } else {
            std::env::var("LOCALAPPDATA").unwrap_or_else(|_| r"C:\".to_string())
        };
        let script = format!(
            "Add-Type -AssemblyName System.Windows.Forms; \
             [System.Windows.Forms.Application]::EnableVisualStyles(); \
             $dlg = New-Object System.Windows.Forms.FolderBrowserDialog; \
             $dlg.Description = 'Choose where to install DeskDock Studio'; \
             $dlg.SelectedPath = {}; \
             $dlg.ShowNewFolderButton = $true; \
             $owner = New-Object System.Windows.Forms.Form; \
             $owner.TopMost = $true; \
             if ($dlg.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {{ \
               Write-Output $dlg.SelectedPath \
             }}",
            ps_single_quote(&initial)
        );
        let out = Command::new("powershell")
            .args(["-NoProfile", "-STA", "-WindowStyle", "Hidden", "-Command", &script])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .output()
            .ok()?;
        let picked = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if picked.is_empty() {
            None
        } else {
            let p = PathBuf::from(&picked);
            let final_dir = if p
                .file_name()
                .map(|n| n.to_string_lossy().eq_ignore_ascii_case(PRODUCT_NAME))
                .unwrap_or(false)
            {
                p
            } else {
                p.join(PRODUCT_NAME)
            };
            Some(final_dir.to_string_lossy().into_owned())
        }
    })
    .await
    .ok()
    .flatten()
}

#[tauri::command]
fn start_install(
    app: AppHandle,
    progress: State<SharedProgress>,
    install_dir: String,
    create_shortcut: bool,
) -> Result<(), String> {
    let target_dir = install_dir.trim().trim_end_matches(['\\', '/']).to_string();
    if target_dir.is_empty() {
        return Err("Please choose a valid installation folder.".into());
    }

    let shared = Arc::clone(&progress.0);
    {
        let mut guard = shared.lock().unwrap_or_else(|e| e.into_inner());
        *guard = ProgressState {
            active: true,
            percent: 4,
            status: "Preparing installation…".to_string(),
            logs: vec!["Starting DeskDock Studio setup".to_string()],
            done: false,
            error: None,
            mode: "install".to_string(),
        };
    }

    thread::spawn(move || {
        update_progress(
            &app,
            &shared,
            "install",
            8,
            "Preparing installation…",
            Some("Stopping any running DeskDock processes"),
            false,
            None,
        );
        stop_running_deskdock();
        thread::sleep(Duration::from_millis(240));

        update_progress(
            &app,
            &shared,
            "install",
            18,
            "Unpacking installer payload…",
            Some(&format!("Destination: {target_dir}")),
            false,
            None,
        );
        let temp_payload = std::env::temp_dir().join(format!("DeskDock-Payload-{}.exe", std::process::id()));
        if let Err(e) = fs::write(&temp_payload, PAYLOAD) {
            update_progress(
                &app,
                &shared,
                "install",
                18,
                "Installation failed",
                Some(&e.to_string()),
                true,
                Some(format!("Could not write temporary installer: {e}")),
            );
            return;
        }

        update_progress(
            &app,
            &shared,
            "install",
            30,
            "Installing DeskDock Studio…",
            Some("Running silent installer core"),
            false,
            None,
        );
        // NSIS requires /D=<path> unquoted as the final argument
        let mut cmd = Command::new(&temp_payload);
        cmd.arg("/S");
        cmd.raw_arg(format!("/D={target_dir}"));
        cmd.creation_flags(CREATE_NO_WINDOW);

        let mut child = match cmd.spawn() {
            Ok(c) => c,
            Err(e) => {
                let _ = fs::remove_file(&temp_payload);
                update_progress(
                    &app,
                    &shared,
                    "install",
                    30,
                    "Installation failed",
                    Some(&e.to_string()),
                    true,
                    Some(format!("Could not start installer: {e}")),
                );
                return;
            }
        };

        let target_path = PathBuf::from(&target_dir);
        let app_exe = target_path.join("deskdock-desktop.exe");
        let agent_exe = target_path.join("deskdock-agent.exe");
        let uninst_exe = target_path.join("uninstall.exe");
        let started = Instant::now();
        let mut last_pct = 30u32;

        loop {
            match child.try_wait() {
                Ok(Some(status)) => {
                    let _ = fs::remove_file(&temp_payload);
                    if !status.success() {
                        update_progress(
                            &app,
                            &shared,
                            "install",
                            last_pct,
                            "Installation failed",
                            Some(&format!("Exit code {:?}", status.code())),
                            true,
                            Some("Setup did not finish cleanly. Close any open DeskDock windows and try again.".into()),
                        );
                        return;
                    }
                    break;
                }
                Ok(None) => {
                    let elapsed = started.elapsed().as_secs_f32();
                    let (pct, msg, detail) = if uninst_exe.exists() {
                        (91, "Registering shortcuts & uninstaller…", "Created Start Menu & uninstall entry")
                    } else if agent_exe.exists() {
                        (76, "Installing DeskDock Agent sidecar…", "Extracted deskdock-agent.exe")
                    } else if app_exe.exists() {
                        (56, "Extracting DeskDock Studio…", "Extracted deskdock-desktop.exe")
                    } else {
                        let creep = (30.0 + (elapsed * 6.0).min(20.0)) as u32;
                        (creep, "Extracting application files…", "Unpacking Studio & Agent bundle")
                    };
                    if pct >= last_pct {
                        last_pct = pct;
                        update_progress(&app, &shared, "install", pct, msg, Some(detail), false, None);
                    }
                    thread::sleep(Duration::from_millis(140));
                }
                Err(e) => {
                    let _ = fs::remove_file(&temp_payload);
                    update_progress(
                        &app,
                        &shared,
                        "install",
                        last_pct,
                        "Installation failed",
                        Some(&e.to_string()),
                        true,
                        Some(e.to_string()),
                    );
                    return;
                }
            }
        }

        update_progress(
            &app,
            &shared,
            "install",
            96,
            "Finalizing setup…",
            Some("Updating desktop shortcut preference"),
            false,
            None,
        );
        let _ = sync_desktop_shortcut(&target_dir, create_shortcut);
        thread::sleep(Duration::from_millis(220));
        update_progress(
            &app,
            &shared,
            "install",
            100,
            "DeskDock Studio is ready",
            Some("Installed Studio + bundled PC Agent"),
            true,
            None,
        );
    });

    Ok(())
}

#[tauri::command]
fn start_uninstall(
    app: AppHandle,
    progress: State<SharedProgress>,
    install_dir: String,
) -> Result<(), String> {
    let dir = install_dir.trim().to_string();
    let shared = Arc::clone(&progress.0);
    {
        let mut guard = shared.lock().unwrap_or_else(|e| e.into_inner());
        *guard = ProgressState {
            active: true,
            percent: 6,
            status: "Stopping DeskDock Studio…".to_string(),
            logs: vec!["Starting uninstall".to_string()],
            done: false,
            error: None,
            mode: "uninstall".to_string(),
        };
    }

    thread::spawn(move || {
        update_progress(
            &app,
            &shared,
            "uninstall",
            14,
            "Stopping DeskDock Studio…",
            Some("Closing running DeskDock processes"),
            false,
            None,
        );
        stop_running_deskdock();
        thread::sleep(Duration::from_millis(240));

        let uninst = PathBuf::from(&dir).join("uninstall.exe");
        if !uninst.exists() {
            update_progress(
                &app,
                &shared,
                "uninstall",
                14,
                "Uninstall failed",
                Some("uninstall.exe not found"),
                true,
                Some("Could not locate the DeskDock Studio uninstaller.".into()),
            );
            return;
        }

        update_progress(
            &app,
            &shared,
            "uninstall",
            44,
            "Removing DeskDock Studio…",
            Some("Running silent uninstaller"),
            false,
            None,
        );
        let status = Command::new(&uninst)
            .arg("/S")
            .creation_flags(CREATE_NO_WINDOW)
            .status();

        match status {
            Ok(s) if s.success() => {
                for step in 0..10 {
                    if !Path::new(&dir).join("deskdock-desktop.exe").exists() {
                        break;
                    }
                    let pct = (58 + step * 4).min(95);
                    update_progress(
                        &app,
                        &shared,
                        "uninstall",
                        pct,
                        "Cleaning up files & shortcuts…",
                        Some("Removing binaries and registry entries"),
                        false,
                        None,
                    );
                    thread::sleep(Duration::from_millis(200));
                }
                if let Some(lnk) = desktop_shortcut_path() {
                    let _ = fs::remove_file(lnk);
                }
                update_progress(
                    &app,
                    &shared,
                    "uninstall",
                    100,
                    "DeskDock Studio removed",
                    Some("All installed program files removed"),
                    true,
                    None,
                );
            }
            Ok(_) => {
                update_progress(
                    &app,
                    &shared,
                    "uninstall",
                    44,
                    "Uninstall failed",
                    Some("Non-zero exit code"),
                    true,
                    Some("Could not complete uninstallation.".into()),
                );
            }
            Err(e) => {
                update_progress(
                    &app,
                    &shared,
                    "uninstall",
                    44,
                    "Uninstall failed",
                    Some(&e.to_string()),
                    true,
                    Some(format!("Failed to launch uninstaller: {e}")),
                );
            }
        }
    });

    Ok(())
}

#[tauri::command]
fn finish_setup(
    app: AppHandle,
    install_dir: String,
    create_shortcut: bool,
    launch_app: bool,
) -> Result<(), String> {
    let _ = sync_desktop_shortcut(&install_dir, create_shortcut);
    if launch_app {
        let exe = PathBuf::from(&install_dir).join("deskdock-desktop.exe");
        if exe.exists() {
            let _ = Command::new(&exe)
                .current_dir(&install_dir)
                .spawn();
        }
    }
    app.exit(0);
    Ok(())
}

#[tauri::command]
fn window_start_drag(window: WebviewWindow) {
    let _ = window.start_dragging();
}

#[tauri::command]
fn window_minimize(window: WebviewWindow) {
    let _ = window.minimize();
}

#[tauri::command]
fn window_close(app: AppHandle) {
    app.exit(0);
}

fn main() {
    let progress = SharedProgress(Arc::new(Mutex::new(ProgressState::default())));
    tauri::Builder::default()
        .manage(progress)
        .on_page_load(|webview, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished) {
                let win = webview.window();
                let _ = win.set_background_color(Some(INSTALLER_BG));
                if let Ok(false) = win.is_visible() {
                    let _ = win.show();
                    let _ = win.set_focus();
                }
            }
        })
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_background_color(Some(INSTALLER_BG));
                let win_handle = win.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(850));
                    if let Ok(false) = win_handle.is_visible() {
                        let _ = win_handle.show();
                        let _ = win_handle.set_focus();
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_installer_info,
            get_progress_state,
            get_free_space_gb,
            browse_install_dir,
            start_install,
            start_uninstall,
            finish_setup,
            window_start_drag,
            window_minimize,
            window_close
        ])
        .run(tauri::generate_context!())
        .expect("error while running DeskDock Studio installer");
}
