// The Windows window: the same web build, held inside the program and shown by the system's WebView2.
// Nothing is fetched from anywhere.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::borrow::Cow;

use include_dir::{include_dir, Dir};
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::window::WindowBuilder;
use wry::http::{header::CONTENT_TYPE, Response};
use wry::{PageLoadEvent, WebViewBuilder};

static WEB: Dir = include_dir!("$CARGO_MANIFEST_DIR/../dist");

fn mime(path: &str) -> &'static str {
    match path.rsplit('.').next() {
        Some("html") => "text/html; charset=utf-8",
        Some("js") => "text/javascript; charset=utf-8",
        Some("css") => "text/css; charset=utf-8",
        Some("svg") => "image/svg+xml",
        Some("png") => "image/png",
        Some("woff2") => "font/woff2",
        Some("webmanifest") => "application/manifest+json",
        _ => "application/octet-stream",
    }
}

fn main() -> wry::Result<()> {
    // `--smoke` opens the window, waits for the page to load, and leaves with 0. CI uses it.
    let smoke = std::env::args().any(|a| a == "--smoke");
    let events = EventLoopBuilder::<()>::with_user_event().build();
    let proxy = events.create_proxy();
    let window = WindowBuilder::new()
        .with_title("Other Laws · और ही नियम")
        .with_inner_size(LogicalSize::new(1280.0, 800.0))
        .with_min_inner_size(LogicalSize::new(360.0, 560.0))
        .build(&events)
        .expect("a window");

    let view = WebViewBuilder::new()
        .with_custom_protocol("app".into(), |_, request| {
            let path = request.uri().path().trim_start_matches('/');
            let path = if path.is_empty() { "index.html" } else { path };
            match WEB.get_file(path) {
                Some(file) => Response::builder()
                    .header(CONTENT_TYPE, mime(path))
                    .body(Cow::Borrowed(file.contents()))
                    .expect("a response"),
                None => Response::builder().status(404).body(Cow::Borrowed(&[][..])).expect("a response"),
            }
        })
        // The game never leaves itself.
        .with_navigation_handler(|url| url.starts_with("app:") || url.starts_with("http://app.") || url.starts_with("blob:"))
        .with_on_page_load_handler(move |event, _| {
            if smoke && matches!(event, PageLoadEvent::Finished) {
                let _ = proxy.send_event(());
            }
        })
        .with_url("app://localhost/index.html");

    #[cfg(not(target_os = "linux"))]
    let _view = view.build(&window)?;
    #[cfg(target_os = "linux")]
    let _view = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        view.build_gtk(window.default_vbox().expect("a box"))?
    };

    events.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        match event {
            Event::UserEvent(()) => {
                println!("page loaded");
                *flow = ControlFlow::Exit;
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *flow = ControlFlow::Exit,
            _ => {}
        }
    });
}
