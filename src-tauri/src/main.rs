// no console window beside the app on Windows
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Url, WebviewUrl, WebviewWindowBuilder, webview::NewWindowResponse};

/// Pages of Tonwerk itself. On Windows they come from `http://tauri.localhost`, elsewhere from `tauri://localhost`.
fn is_ours(url: &Url) -> bool {
    match url.scheme() {
        "tauri" | "blob" | "about" => true,
        "http" => {
            url.host_str() == Some("tauri.localhost")
                || (cfg!(dev) && url.host_str() == Some("localhost"))
        }
        _ => false,
    }
}

/// Web pages open in the browser of the user; anything else a page might ask for (files, programs) does not open.
fn open_outside(url: &Url) {
    if matches!(url.scheme(), "http" | "https") {
        let _ = tauri_plugin_opener::open_url(url, None::<&str>);
    }
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Tonwerk")
                .inner_size(1280.0, 800.0)
                .min_inner_size(375.0, 560.0)
                // dropped files go to the page, as in the browser
                .disable_drag_drop_handler()
                .on_navigation(|url| {
                    let ours = is_ours(url);
                    if !ours {
                        open_outside(url);
                    }
                    ours
                })
                .on_new_window(|url, _| {
                    open_outside(&url);
                    NewWindowResponse::Deny
                });
            // Windows shows its own list of downloads; the other webviews save nothing unless told to (folder Downloads)
            #[cfg(not(windows))]
            let window = window.on_download(|_, _| true);
            window.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Tonwerk could not start");
}
