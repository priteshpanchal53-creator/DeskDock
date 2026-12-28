// Prevents additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::PageLoadEvent;
use tauri::window::Color;
use tauri::{Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};

const PANEL_BG: Color = Color(10, 13, 18, 255);

const PANEL_URL: &str = "http://127.0.0.1:8420/panel?intro=1";
const LOW_RAM_ARGS: &str = "--renderer-process-limit=1 --js-flags=--max-old-space-size=64 --disable-features=TranslateUI,MediaRouter,CalculateNativeWinOcclusion,BackForwardCache,SpareRendererForSitePerProcess --disable-background-networking --disable-component-update --disable-extensions --disable-sync --disk-cache-size=4194304 --media-cache-size=4194304";

struct AgentChild(Mutex<Option<Child>>);
struct Quitting(AtomicBool);

#[cfg(target_os = "windows")]
extern "system" {
    fn GetCurrentProcess() -> isize;
    fn SetProcessWorkingSetSize(process: isize, min_size: usize, max_size: usize) -> i32;
}

fn trim_working_set() {
    #[cfg(target_os = "windows")]
    unsafe {
        let _ = SetProcessWorkingSetSize(GetCurrentProcess(), usize::MAX, usize::MAX);
    }
}

fn agent_already_running() -> bool {
    let addr: SocketAddr = "127.0.0.1:8420".parse().expect("valid loopback addr");
    TcpStream::connect_timeout(&addr, Duration::from_millis(180)).is_ok()
}

fn find_sidecar_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    let exe_dir = std::env::current_exe().ok()?.parent()?.to_path_buf();
    let candidates = [
        exe_dir.join("deskdock-agent.exe"),
        exe_dir.join("binaries").join("deskdock-agent-x86_64-pc-windows-msvc.exe"),
        exe_dir.join("DeskDockAgent.exe"),
        app.path()
            .resource_dir()
            .ok()
            .map(|p| p.join("deskdock-agent.exe"))
            .unwrap_or_default(),
    ];
    candidates.into_iter().find(|p| p.is_file())
}

fn spawn_agent_if_needed(app: &tauri::AppHandle) -> Option<Child> {
    if agent_already_running() {
        return None;
    }
    let path = find_sidecar_path(app)?;
    let mut cmd = Command::new(path);
    cmd.env("DESKDOCK_NO_BROWSER", "1");
    cmd.env("DESKDOCK_NO_TRAY", "1");

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    cmd.spawn().ok()
}

fn stop_agent(app: &tauri::AppHandle) {
    if let Some(state) = app.try_state::<AgentChild>() {
        if let Ok(mut guard) = state.0.lock() {
            if let Some(mut child) = guard.take() {
                let pid = child.id();
                #[cfg(target_os = "windows")]
                {
                    use std::os::windows::process::CommandExt;
                    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                    let _ = Command::new("taskkill")
                        .args(["/PID", &pid.to_string(), "/T", "/F"])
                        .creation_flags(CREATE_NO_WINDOW)
                        .status();
                }
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

fn show_or_recreate_main_window(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
        return;
    }

    let target = if agent_already_running() {
        WebviewUrl::External(PANEL_URL.parse().expect("valid panel URL"))
    } else {
        WebviewUrl::App("index.html".into())
    };

    let mut builder = WebviewWindowBuilder::new(app, "main", target)
        .title("DeskDock Studio")
        .inner_size(1380.0, 860.0)
        .min_inner_size(960.0, 640.0)
        .resizable(true)
        .center()
        .visible(false)
        .background_color(PANEL_BG)
        .additional_browser_args(LOW_RAM_ARGS)
        .disable_drag_drop_handler();

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone()).unwrap_or_else(|_| {
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .visible(false)
                .background_color(PANEL_BG)
        });
    }
    if let Ok(win) = builder.build() {
        let _ = win.set_background_color(Some(PANEL_BG));
        let win_handle = win.clone();
        std::thread::spawn(move || {
            // Safety fallback so window can never stay hidden if page load event delays
            std::thread::sleep(Duration::from_millis(900));
            if let Ok(false) = win_handle.is_visible() {
                let _ = win_handle.maximize();
                let _ = win_handle.show();
                let _ = win_handle.set_focus();
            }
        });
    }
}

fn main() {
    let app = tauri::Builder::default()
        .on_page_load(|webview, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished) {
                let win = webview.window();
                let _ = win.set_background_color(Some(PANEL_BG));
                if let Ok(false) = win.is_visible() {
                    let _ = win.maximize();
                    let _ = win.show();
                    let _ = win.set_focus();
                }
            }
        })
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_or_recreate_main_window(app);
        }))
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_background_color(Some(PANEL_BG));
                let win_handle = win.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(900));
                    if let Ok(false) = win_handle.is_visible() {
                        let _ = win_handle.maximize();
                        let _ = win_handle.show();
                        let _ = win_handle.set_focus();
                    }
                });
            }
            let child = spawn_agent_if_needed(app.handle());
            app.manage(AgentChild(Mutex::new(child)));
            app.manage(Quitting(AtomicBool::new(false)));

            let open_item = MenuItem::with_id(app, "open", "Open DeskDock Studio", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit DeskDock", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id("deskdock-tray")
                .menu(&menu)
                .tooltip("DeskDock Studio")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_or_recreate_main_window(app),
                    "quit" => {
                        if let Some(q) = app.try_state::<Quitting>() {
                            q.0.store(true, Ordering::SeqCst);
                        }
                        stop_agent(app);
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_or_recreate_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app)?;

            std::thread::spawn(|| {
                std::thread::sleep(Duration::from_secs(3));
                trim_working_set();
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building DeskDock Studio");

    app.run(|app_handle, event| {
        if let RunEvent::ExitRequested { api, .. } = event {
            // Closing the window destroys WebView2 (~0 MB RAM) while keeping tray + agent live!
            let quitting = app_handle
                .try_state::<Quitting>()
                .map(|q| q.0.load(Ordering::SeqCst))
                .unwrap_or(false);
            if !quitting {
                api.prevent_exit();
                trim_working_set();
            }
        }
    });
}
