// Creado: 2026-12-13 22:13
use std::io::{ErrorKind, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::time::{Duration, Instant};
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;

const CALLBACK_HTML: &str = r#"<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>P3 Calendar — Acceso</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: linear-gradient(180deg, #0e76f2 0%, #0536c8 50%, #02145c 100%);
      color: #ffffff;
      font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
    }
    .card {
      max-width: 420px;
      padding: 28px 32px;
      background: rgba(4, 15, 58, 0.9);
      border-left: 4px solid #3af4fd;
      clip-path: polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%);
      box-shadow: 0 20px 48px rgba(2, 10, 44, 0.55);
    }
    h1 {
      margin: 0 0 8px;
      font-size: 20px;
      letter-spacing: 0.04em;
      color: #3af4fd;
      text-transform: uppercase;
    }
    p {
      margin: 0;
      font-size: 14px;
      line-height: 1.5;
      color: rgba(255, 255, 255, 0.9);
    }
  </style>
</head>
<body>
  <div class="card">
    <h1 id="title">Completando acceso...</h1>
    <p id="msg">Enviando sesión a P3 Calendar.</p>
  </div>
  <script>
    (async () => {
      const payload = (window.location.hash || '').replace(/^#/, '');
      try {
        await fetch('/auth-finish', {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: payload
        });
        const isErr = payload.includes('auth_error=');
        document.getElementById('title').textContent = isErr ? 'No se pudo iniciar sesión' : 'Sesión iniciada';
        document.getElementById('msg').textContent = 'Ya puedes cerrar esta pestaña y volver a P3 Calendar.';
        setTimeout(() => window.close(), 900);
      } catch (_) {
        document.getElementById('title').textContent = 'Error de conexión';
        document.getElementById('msg').textContent = 'Vuelve a P3 Calendar e inténtalo nuevamente.';
      }
    })();
  </script>
</body>
</html>"#;

fn read_http_request(stream: &mut TcpStream) -> Option<(String, String)> {
    let _ = stream.set_nonblocking(false);
    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));

    let mut buffer = Vec::with_capacity(4096);
    let mut chunk = [0u8; 2048];
    let mut header_end: Option<usize> = None;
    let mut content_length: usize = 0;

    loop {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                buffer.extend_from_slice(&chunk[..n]);
                if header_end.is_none() {
                    if let Some(pos) = buffer.windows(4).position(|w| w == b"\r\n\r\n") {
                        let end = pos + 4;
                        header_end = Some(end);
                        let headers_str = String::from_utf8_lossy(&buffer[..pos]);
                        for line in headers_str.lines() {
                            if let Some((k, v)) = line.split_once(':') {
                                if k.trim().eq_ignore_ascii_case("content-length") {
                                    content_length = v.trim().parse::<usize>().unwrap_or(0);
                                }
                            }
                        }
                    }
                }
                if let Some(end) = header_end {
                    if buffer.len() >= end + content_length {
                        break;
                    }
                }
                if buffer.len() > 65536 {
                    break;
                }
            }
            Err(_) => break,
        }
    }

    let end = header_end?;
    let header_str = String::from_utf8_lossy(&buffer[..end]).to_string();
    let first_line = header_str.lines().next()?.to_string();
    let body_end = (end + content_length).min(buffer.len());
    let body = String::from_utf8_lossy(&buffer[end..body_end]).to_string();
    Some((first_line, body))
}

fn write_http_response(stream: &mut TcpStream, status: &str, content_type: &str, body: &str) {
    let response = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    let _ = stream.write_all(response.as_bytes());
    let _ = stream.flush();
}

#[tauri::command]
async fn start_google_oauth(app: tauri::AppHandle, api_base: String) -> Result<String, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("No se pudo abrir puerto local para OAuth: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("No se pudo leer puerto local: {e}"))?
        .port();

    listener
        .set_nonblocking(true)
        .map_err(|e| format!("No se pudo configurar listener local: {e}"))?;

    let clean_base = api_base.trim().trim_end_matches('/').to_string();
    let encoded_redirect = format!("http%3A%2F%2F127.0.0.1%3A{port}%2Fauth-callback");
    let auth_url = format!("{clean_base}/api/auth/google?redirect={encoded_redirect}");

    app.opener()
        .open_url(&auth_url, None::<&str>)
        .map_err(|e| format!("No se pudo abrir el navegador del sistema: {e}"))?;

    let app_handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let deadline = Instant::now() + Duration::from_secs(180);

        while Instant::now() < deadline {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    if let Some((request_line, body)) = read_http_request(&mut stream) {
                        if request_line.starts_with("GET /auth-callback") {
                            write_http_response(
                                &mut stream,
                                "200 OK",
                                "text/html; charset=utf-8",
                                CALLBACK_HTML,
                            );
                        } else if request_line.starts_with("POST /auth-finish") {
                            write_http_response(&mut stream, "200 OK", "text/plain", "ok");
                            if let Some(win) = app_handle.get_webview_window("main") {
                                let _ = win.unminimize();
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                            return Ok(body.trim().to_string());
                        } else {
                            write_http_response(&mut stream, "204 No Content", "text/plain", "");
                        }
                    }
                }
                Err(err) if err.kind() == ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(80));
                }
                Err(err) => {
                    return Err(format!("Error recibiendo respuesta del navegador: {err}"));
                }
            }
        }

        Err("Se agotó el tiempo de espera para iniciar sesión con Google.".to_string())
    })
    .await
    .map_err(|e| format!("Error interno en flujo OAuth: {e}"))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![start_google_oauth])
        .setup(|app| {
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running P3 Calendar desktop application");
}
