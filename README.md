<!-- Creado: 2026-12-14 08:50 -->
<div align="center">
  <img src="public/assets/p3-calendar-logo-humano.svg" alt="P3 Calendar" width="200" />
  <h1>P3R Calendar</h1>
  <p>Calendario académico para gestión de materias, entregas y semestre, disponible en versión web y aplicación de escritorio para Windows.</p>

  <p>
    <a href="https://calendario-p3r.vercel.app" target="_blank">
      <img src="https://img.shields.io/badge/Versi%C3%B3n_Web-Abrir_aplicaci%C3%B3n-0642F4?style=for-the-badge" alt="Abrir versión web" height="40" />
    </a>
    &nbsp;
    <a href="https://github.com/CesarConisllaLavado/Calendario-P3R/releases/latest" target="_blank">
      <img src="https://img.shields.io/badge/Windows_(.exe)-Descargar_instalador-080343?style=for-the-badge" alt="Descargar instalador para Windows" height="40" />
    </a>
    &nbsp;
    <a href="https://github.com/CesarConisllaLavado/P3-Calendar-Android/releases/latest" target="_blank">
      <img src="https://img.shields.io/badge/Android_(.apk)-Descargar_APK-042A9E?style=for-the-badge" alt="Descargar APK para Android" height="40" />
    </a>
  </p>
</div>

---

## Acceso y descarga

- **Versión web:** [calendario-p3r.vercel.app](https://calendario-p3r.vercel.app) — acceso directo desde el navegador, compatible con escritorio y móvil.
- **Aplicación de escritorio (Windows):** entra a [Última versión (Releases)](https://github.com/CesarConisllaLavado/Calendario-P3R/releases/latest) y descarga el archivo **`-setup.exe`** ubicado en *Assets*.
- **Aplicación móvil (Android):** entra a [Última versión Android (Releases)](https://github.com/CesarConisllaLavado/P3-Calendar-Android/releases/latest) y descarga el archivo **`.apk`** ubicado en *Assets*.

Una vez instalada en Windows, la aplicación verifica nuevas versiones de forma automática y permite actualizar directamente desde la interfaz.

> [!NOTE]
> Si Windows SmartScreen muestra una advertencia al ejecutar el instalador, selecciona **Más información** y luego **Ejecutar de todas formas**.

## Características principales

- Vista de calendario mensual y semanal.
- Gestión de materias, pendientes y seguimiento de semestre.
- Sincronización en la nube entre la versión web, escritorio y Android.

<details>
<summary>Desarrollo local</summary>

Stack: Angular 21, TypeScript, SCSS y Tauri v2 (`WebView2` + `tauri-plugin-updater`).

```bash
npm install
npm run start
npm run build
```

</details>
