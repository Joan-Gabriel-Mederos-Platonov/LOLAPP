// KBT Builds: parte nativa de la app de escritorio.
// - Habla con el cliente del LoL (API local LCU) para leer la selección de campeón y aplicar runas, hechizos y sets de objetos.
// - Lee la API de partida en directo (puerto 2999) para ver tus objetos y los de los rivales.
// - Pide las recomendaciones a la web KBT Stats.
// - Atajo global Ctrl+X para mostrar u ocultar la ventana encima del juego (sin quitarle el foco), e icono en la bandeja.
// Todo son APIs locales que Riot permite a las apps de terceros: no se lee la memoria del juego ni se automatiza nada dentro de la partida.
use serde_json::Value;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_opener::OpenerExt;

const KBT: &str = "https://kbt-team.vercel.app";
const DDRAGON: &str = "https://ddragon.leagueoflegends.com";

#[derive(Clone)]
struct Lcu {
    port: u16,
    token: String,
}

struct AppState {
    // Credenciales del cliente del LoL y cuándo se buscaron por última vez (para no escanear procesos sin parar)
    lcu: Mutex<(Option<Lcu>, Option<Instant>)>,
    web: reqwest::Client,
    // Solo para 127.0.0.1: el cliente del LoL usa un certificado propio de Riot
    local: reqwest::Client,
}

fn arg_value(arg: &str, key: &str) -> Option<String> {
    arg.strip_prefix(key).map(|v| v.trim_matches('"').to_string())
}

// Busca el cliente del LoL abierto: primero por los argumentos del proceso, si no por el archivo «lockfile»
fn find_lcu() -> Option<Lcu> {
    use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};
    let mut sys = System::new();
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing().with_cmd(UpdateKind::Always).with_exe(UpdateKind::Always));
    let mut dirs: Vec<std::path::PathBuf> = Vec::new();
    for p in sys.processes().values() {
        let name = p.name().to_string_lossy().to_lowercase();
        if !name.starts_with("leagueclientux") {
            continue;
        }
        let (mut port, mut token) = (None, None);
        for a in p.cmd() {
            let a = a.to_string_lossy();
            if let Some(v) = arg_value(&a, "--app-port=") {
                port = v.parse::<u16>().ok();
            }
            if let Some(v) = arg_value(&a, "--remoting-auth-token=") {
                token = Some(v);
            }
            if let Some(v) = arg_value(&a, "--install-directory=") {
                dirs.push(v.into());
            }
        }
        if let (Some(port), Some(token)) = (port, token) {
            return Some(Lcu { port, token });
        }
        if let Some(exe) = p.exe().and_then(|e| e.parent()) {
            dirs.push(exe.to_path_buf());
        }
    }
    dirs.push(r"C:\Riot Games\League of Legends".into());
    dirs.push(r"D:\Riot Games\League of Legends".into());
    for d in dirs {
        if let Ok(s) = std::fs::read_to_string(d.join("lockfile")) {
            let parts: Vec<&str> = s.trim().split(':').collect();
            if parts.len() >= 4 {
                if let Ok(port) = parts[2].parse::<u16>() {
                    return Some(Lcu { port, token: parts[3].to_string() });
                }
            }
        }
    }
    None
}

fn creds(state: &AppState, force: bool) -> Option<Lcu> {
    let mut g = state.lcu.lock().unwrap();
    if g.0.is_some() && !force {
        return g.0.clone();
    }
    // Sin cliente: como mucho un escaneo cada 4 s
    if let Some(t) = g.1 {
        if t.elapsed() < Duration::from_secs(4) && !force {
            return None;
        }
    }
    g.0 = find_lcu();
    g.1 = Some(Instant::now());
    g.0.clone()
}

async fn read(resp: reqwest::Response) -> Result<Value, String> {
    let status = resp.status();
    let text = resp.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        let msg: String = text.chars().take(300).collect();
        return Err(format!("{}: {}", status.as_u16(), msg));
    }
    Ok(serde_json::from_str(&text).unwrap_or(Value::Null))
}

// Petición al cliente del LoL. Error «no-client» = el LoL no está abierto.
#[tauri::command]
async fn lcu(state: tauri::State<'_, AppState>, method: String, path: String, body: Option<Value>) -> Result<Value, String> {
    if !path.starts_with('/') {
        return Err("ruta no válida".into());
    }
    for attempt in 0..2 {
        let Some(c) = creds(&state, attempt == 1) else { return Err("no-client".into()) };
        let m = reqwest::Method::from_bytes(method.to_uppercase().as_bytes()).map_err(|e| e.to_string())?;
        let mut req = state.local.request(m, format!("https://127.0.0.1:{}{}", c.port, path)).basic_auth("riot", Some(&c.token));
        if let Some(b) = &body {
            req = req.json(b);
        }
        match req.send().await {
            Ok(r) => return read(r).await,
            Err(_) if attempt == 0 => {
                state.lcu.lock().unwrap().0 = None; // el cliente se cerró o cambió de puerto: se vuelve a buscar
                continue;
            }
            Err(_) => return Err("no-client".into()),
        }
    }
    Err("no-client".into())
}

// Datos de la partida en directo (solo existe mientras juegas). Error «no-game» = no hay partida.
#[tauri::command]
async fn live(state: tauri::State<'_, AppState>, path: String) -> Result<Value, String> {
    if path.contains("..") || path.contains("://") {
        return Err("ruta no válida".into());
    }
    match state.local.get(format!("https://127.0.0.1:2999/liveclientdata/{}", path)).timeout(Duration::from_millis(1500)).send().await {
        Ok(r) if r.status().is_success() => read(r).await,
        _ => Err("no-game".into()),
    }
}

// Petición a la web KBT Stats (solo rutas /api/…). El token de sesión va en la cabecera x-kbt-token.
#[tauri::command]
async fn kbt(state: tauri::State<'_, AppState>, method: String, path: String, body: Option<Value>, token: Option<String>) -> Result<Value, String> {
    if !path.starts_with("/api/") {
        return Err("ruta no válida".into());
    }
    let m = reqwest::Method::from_bytes(method.to_uppercase().as_bytes()).map_err(|e| e.to_string())?;
    let mut req = state.web.request(m, format!("{}{}", KBT, path)).timeout(Duration::from_secs(20));
    if let Some(t) = token.filter(|t| !t.is_empty()) {
        req = req.header("x-kbt-token", t);
    }
    if let Some(b) = &body {
        req = req.json(b);
    }
    let r = req.send().await.map_err(|_| "Sin conexión con la web KBT Stats.".to_string())?;
    let status = r.status();
    let text = r.text().await.map_err(|e| e.to_string())?;
    let v: Value = serde_json::from_str(&text).unwrap_or(Value::Null);
    if !status.is_success() {
        let msg = v.get("error").and_then(|e| e.as_str()).map(String::from).unwrap_or_else(|| format!("Error {}", status.as_u16()));
        return Err(if status.as_u16() == 401 { format!("401: {}", msg) } else { msg });
    }
    Ok(v)
}

// Datos fijos de Riot (campeones, objetos, runas)
#[tauri::command]
async fn ddragon(state: tauri::State<'_, AppState>, path: String) -> Result<Value, String> {
    if !path.starts_with('/') || path.contains("..") {
        return Err("ruta no válida".into());
    }
    let r = state.web.get(format!("{}{}", DDRAGON, path)).timeout(Duration::from_secs(20)).send().await.map_err(|e| e.to_string())?;
    read(r).await
}

#[tauri::command]
fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    if !(url.starts_with("https://kbt-team.vercel.app") || url.starts_with("https://github.com/")) {
        return Err("enlace no permitido".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

// ---------- Mostrar / ocultar encima del juego ----------
// Como en Porofessor: Ctrl+X la pone ENCIMA del LoL sin quitarle el foco al juego (así el juego "sin bordes" no se minimiza),
// y al ocultarla se minimiza, de modo que el icono sigue en la barra de tareas.
#[cfg(windows)]
mod win {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_CONTROL};
    use windows_sys::Win32::UI::Shell::{SHQueryUserNotificationState, QUERY_USER_NOTIFICATION_STATE, QUNS_RUNNING_D3D_FULL_SCREEN};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetClassNameW, GetForegroundWindow, SetWindowPos, ShowWindow, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW,
        SW_MINIMIZE, SW_SHOWMINNOACTIVE, SW_SHOWNOACTIVATE,
    };

    pub fn hwnd_of(w: &tauri::WebviewWindow) -> Option<HWND> {
        w.hwnd().ok().map(|h| h.0 as HWND)
    }
    // Enseña la ventana encima de todo SIN activarla (el juego sigue teniendo el foco y no se minimiza)
    pub fn show_on_top(h: HWND) {
        unsafe {
            ShowWindow(h, SW_SHOWNOACTIVATE);
            SetWindowPos(h, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
        }
    }
    // Minimiza (se queda en la barra de tareas). Si la app tenía el foco, Windows se lo devuelve a la ventana de detrás (el juego)
    pub fn minimize(h: HWND) {
        unsafe {
            ShowWindow(h, if GetForegroundWindow() == h { SW_MINIMIZE } else { SW_SHOWMINNOACTIVE });
        }
    }
    // ¿La ventana de delante es la partida del LoL?
    pub fn game_in_front() -> bool {
        unsafe {
            let f = GetForegroundWindow();
            if f.is_null() {
                return false;
            }
            let mut buf = [0u16; 64];
            let n = GetClassNameW(f, buf.as_mut_ptr(), 64);
            n > 0 && String::from_utf16_lossy(&buf[..n as usize]) == "RiotWindowClass"
        }
    }
    // ¿Hay un juego en pantalla completa EXCLUSIVA? Ahí Windows no deja dibujar ninguna ventana encima
    pub fn exclusive_fullscreen() -> bool {
        unsafe {
            let mut st: QUERY_USER_NOTIFICATION_STATE = 0;
            SHQueryUserNotificationState(&mut st) >= 0 && st == QUNS_RUNNING_D3D_FULL_SCREEN
        }
    }
    pub fn ctrl_x_down() -> bool {
        unsafe { (GetAsyncKeyState(VK_CONTROL as i32) as u16 & 0x8000) != 0 && (GetAsyncKeyState(0x58) as u16 & 0x8000) != 0 }
    }
}

#[tauri::command]
fn hide_window(app: AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        minimize_window(&w);
    }
}

fn minimize_window(w: &tauri::WebviewWindow) {
    #[cfg(windows)]
    if let Some(h) = win::hwnd_of(w) {
        win::minimize(h);
        return;
    }
    let _ = w.minimize();
}

// over_game = true: encima del juego sin robarle el foco. false: abrir normal (bandeja, segunda copia, escritorio)
fn show_window_mode(app: &AppHandle, over_game: bool) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_always_on_top(true);
        #[cfg(windows)]
        if over_game {
            if let Some(h) = win::hwnd_of(&w) {
                win::show_on_top(h);
                let _ = app.emit("kbt-shown", ());
                return;
            }
        }
        let _ = over_game;
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        let _ = app.emit("kbt-shown", ());
    }
}

fn show_window(app: &AppHandle) {
    show_window_mode(app, false);
}

fn game_in_front() -> bool {
    #[cfg(windows)]
    return win::game_in_front();
    #[cfg(not(windows))]
    false
}

// Ctrl+X puede llegar dos veces (atajo global + vigilante del teclado): se ignora la repetición
static LAST_TOGGLE: Mutex<Option<Instant>> = Mutex::new(None);

fn toggle_window(app: &AppHandle) {
    {
        let mut last = LAST_TOGGLE.lock().unwrap();
        if last.map_or(false, |t| t.elapsed() < Duration::from_millis(350)) {
            return;
        }
        *last = Some(Instant::now());
    }
    if let Some(w) = app.get_webview_window("main") {
        // Solo cuenta si se ve: así, aunque hagas clic en la partida, el siguiente Ctrl+X la vuelve a ocultar
        let visible = w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false);
        if visible {
            minimize_window(&w);
        } else {
            show_window_mode(app, game_in_front());
        }
    }
}

// Algunos juegos se quedan el teclado y el atajo global no llega: con el LoL delante, además se mira el teclado directamente
#[cfg(windows)]
fn watch_keys(app: AppHandle) {
    std::thread::spawn(move || {
        let mut was = false;
        loop {
            std::thread::sleep(Duration::from_millis(40));
            let down = win::game_in_front() && win::ctrl_x_down();
            if down && !was {
                let a = app.clone();
                let _ = app.run_on_main_thread(move || toggle_window(&a));
            }
            was = down;
        }
    });
}

// "exclusive" si el LoL está en pantalla completa exclusiva (no se puede ver nada encima), si no "ok"
#[tauri::command]
fn game_screen() -> &'static str {
    #[cfg(windows)]
    if win::exclusive_fullscreen() {
        return "exclusive";
    }
    "ok"
}

// Aviso pequeño arriba al empezar la partida: «Pulsa Ctrl+X», como el de Porofessor. Se cierra solo.
// Es async a propósito: crear una ventana desde un comando síncrono bloquea la app en Windows.
#[tauri::command]
async fn show_toast(app: AppHandle) -> Result<(), String> {
    if let Some(old) = app.get_webview_window("toast") {
        let _ = old.close();
    }
    let (w, h) = (470.0, 70.0);
    let mut x = 200.0;
    if let Ok(Some(m)) = app.primary_monitor() {
        let sf = m.scale_factor();
        let size = m.size().to_logical::<f64>(sf);
        let pos = m.position().to_logical::<f64>(sf);
        x = pos.x + (size.width - w) / 2.0;
    }
    let t = tauri::WebviewWindowBuilder::new(&app, "toast", tauri::WebviewUrl::App("toast.html".into()))
        .title("KBT Builds")
        .inner_size(w, h)
        .position(x, 70.0)
        .decorations(false)
        .resizable(false)
        .skip_taskbar(true)
        .always_on_top(true)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|e| e.to_string())?;
    #[cfg(windows)]
    if let Some(hw) = win::hwnd_of(&t) {
        win::show_on_top(hw);
    }
    #[cfg(not(windows))]
    let _ = t.show();
    let a = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(9));
        if let Some(t) = a.get_webview_window("toast") {
            let _ = t.close();
        }
    });
    Ok(())
}

// Clic en el aviso: abre la app encima del juego y quita el aviso
#[tauri::command]
fn toast_open(app: AppHandle) {
    if let Some(t) = app.get_webview_window("toast") {
        let _ = t.close();
    }
    show_window_mode(&app, true);
}

#[tauri::command]
fn toast_close(app: AppHandle) {
    if let Some(t) = app.get_webview_window("toast") {
        let _ = t.close();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hotkey = Shortcut::new(Some(Modifiers::CONTROL), Code::KeyX);
    let web = reqwest::Client::builder().user_agent("KBT-Builds-App").build().expect("http");
    let local = reqwest::Client::builder().danger_accept_invalid_certs(true).timeout(Duration::from_secs(8)).build().expect("http local");

    tauri::Builder::default()
        // Una sola copia abierta: si se vuelve a abrir, se muestra la que ya estaba
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_window(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, sc, ev| {
                    if sc == &hotkey && ev.state() == ShortcutState::Pressed {
                        toggle_window(app);
                    }
                })
                .build(),
        )
        .manage(AppState { lcu: Mutex::new((None, None)), web, local })
        .invoke_handler(tauri::generate_handler![lcu, live, kbt, ddragon, open_url, hide_window, game_screen, show_toast, toast_open, toast_close])
        .setup(move |app| {
            // Ctrl+X muestra u oculta la app desde cualquier sitio (como en Porofessor). Si otro programa ya lo usa, la app sigue sin atajo.
            if let Err(e) = app.global_shortcut().register(hotkey) {
                eprintln!("atajo: {e}");
            }
            #[cfg(windows)]
            watch_keys(app.handle().clone());
            let open = MenuItem::with_id(app, "open", "Abrir KBT Builds", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &quit])?;
            TrayIconBuilder::with_id("kbt")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("KBT Builds (Ctrl+X)")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, ev| match ev.id.as_ref() {
                    "open" => show_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, ev| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                        show_window(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        // Cerrar la ventana la esconde en la bandeja (la app sigue vigilando el LoL); para salir: icono de la bandeja → Salir
        .on_window_event(|w, ev| {
            if let WindowEvent::CloseRequested { api, .. } = ev {
                if w.label() != "main" {
                    return;
                }
                api.prevent_close();
                let _ = w.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error al iniciar KBT Builds");
}
