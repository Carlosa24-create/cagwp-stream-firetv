# CAGWP STREAM para Amazon Fire TV

Migración de la app Roku (BrightScript) a Fire TV / Android TV **conservando la misma interfaz**
(mismo lienzo 1920×1080, mismas coordenadas, imágenes, fuentes, skins y logo).

## Cómo obtener el APK (compila GitHub, tú solo subes el código)

1. Crea un repositorio nuevo en GitHub (privado o público), por ejemplo `cagwp-stream-firetv`.
2. Sube **todo el contenido de esta carpeta** (en la web: *Add file → Upload files* y arrastra todo,
   incluida la carpeta oculta `.github`). Si prefieres Git: `git init && git add . && git commit -m "CAGWP STREAM Fire TV" && git push`.
3. Abre la pestaña **Actions**: se ejecuta *Compilar APK Fire TV* (tarda 4-8 minutos).
4. Al terminar, el APK queda en **Releases → "CAGWP STREAM - última compilación" → `CAGWP-STREAM.apk`**
   (enlace fijo: `https://github.com/<usuario>/<repositorio>/releases/download/latest/CAGWP-STREAM.apk`)
   y también como artefacto de la ejecución.
5. Cada vez que cambies código y hagas *push*, se compila otra vez y el enlace sigue igual.

## Instalar en el Fire TV

- En el Fire TV: *Ajustes → Mi Fire TV → Opciones para desarrolladores → Instalar apps desconocidas* (permitir Downloader).
- Instala **Downloader** desde la tienda, abre la URL del APK y pulsa *Instalar*.
- O por ADB: `adb connect IP_DEL_FIRETV` y `adb install -r CAGWP-STREAM.apk`.
- La app aparece en *Tus apps y canales* como **CAGWP STREAM**. Las actualizaciones se instalan sobre la anterior (llave fija).

## Control remoto (Fire TV)

| Roku | Fire TV |
|---|---|
| Flechas / OK / Atrás | Igual |
| `*` (opciones) = favorito | Botón **Menú ≡** |
| Avance/Retroceso rápido (±10 canales) | Botones **Adelantar / Retroceder** |
| Replay (actualizar canales) | Botón **Stop** (si lo hay) o la pastilla "Actualizar canales ahora" en Inicio |
| Teclado en pantalla Roku | Teclado del sistema Fire TV (también acepta voz con Alexa) |

## Arquitectura

```
app/src/main/java/com/cagwp/stream/MainActivity.kt   WebView transparente + ExoPlayer (Media3) + puente JS
app/src/main/assets/www/                             Interfaz web 1920x1080 (portada de MainScene.xml)
   js/cg-core.js    utilidades, almacenamiento, puente nativo, escala del lienzo
   js/cg-data.js    clasificación de canales, M3U, descarga, caché, buscador (port de FetchTask.brs)
   js/cg-ui.js      barra, inicio, listas, ajustes, SKINS, ayuda
   js/cg-player.js  reproducción, pantalla completa, fuentes alternativas, audio y subtítulos
   js/cg-main.js    arranque y teclas del mando
   skins/           skins incluidas (mismo formato que Roku: index.json + *.json)
   images/ fonts/   recursos originales
test/smoke.js       56 pruebas automáticas de la interfaz (jsdom)
.github/workflows/build-apk.yml                      Compilación automática en GitHub
```

El vídeo lo reproduce **ExoPlayer** (más robusto que el reproductor web con IPTV: HLS, MPEG-TS, redirecciones http↔https,
cabeceras `Referer` y `User-Agent` por canal, selección de pistas de audio y subtítulos). La interfaz deja un "hueco"
transparente donde se ve el vídeo (vista previa) o toda la pantalla (modo completo).

## Funciones conservadas de la versión Roku

Inicio con tarjetas, TV en vivo con categorías, Películas, Series, Listas M3U propias, Favoritos, Catch up/Vistos,
buscador, categorías inteligentes, reintento y fuentes alternativas, caché de canales con "Nuevos", reloj con zona horaria,
Ajustes (estilo de tarjetas, fondos, imagen propia por URL, acento, panel), SKINS (importar por URL o pegando código,
crear, eliminar, restaurar), audio dual y subtítulos, firma del creador en blanco.

## Diferencias inevitables

- Roku guardaba datos en su registro; aquí se usa el almacenamiento interno de la app (los favoritos/ajustes de Roku no se transfieren).
- Los skins se agregan por URL o pegando el JSON (no hay selector de archivos en Fire TV).
- Canales RTMP/UDP no se reproducen (igual que en Roku).
- Los subtítulos/audio alternativos solo aparecen si el canal los publica (el botón se ilumina cuando existen).
- El APK está firmado con una llave de uso privado incluida en el repositorio (`app/cagwp-release.jks`) solo para instalar por
  Downloader/ADB; para publicar en Amazon Appstore deberías crear tu propia llave.

## Probar la interfaz sin Fire TV

Abre `app/src/main/assets/www/index.html` en un navegador de escritorio (flechas, Enter, Esc/Retroceso, `M` = favorito).
Sin el reproductor nativo no hay vídeo, pero toda la navegación funciona.
