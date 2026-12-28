# Lanzador Actas Digitales para Android 8–10

APK nativo pequeño que abre, mediante un Intent dirigido a Chrome, la misma PWA de GitHub Pages en modo compatible. No incluye WebView, base de datos, credenciales, permisos especiales ni datos personales. El almacenamiento se mantiene en Chrome. Está dirigido a Android 8.0/8.1, 9 y 10 (API 26–29); en sistemas más recientes el lanzador muestra un aviso y ofrece abrir la web normal.

## Compilar

Con JDK, Android SDK y build-tools instalados, ejecutar desde la raíz `bash launcher/build.sh`. El APK sin firma y la herramienta de firma quedan en `launcher/build/`. La acción de GitHub construye un artefacto sin firma, sin acceso a claves privadas.

Para publicar una actualización se debe firmar con el mismo certificado de la versión instalada. La clave y la contraseña se guardan fuera del repositorio y no deben incluirse en ningún commit ni artefacto público. Verificar con `apksigner verify --min-sdk-version 26 --verbose --print-certs`.

La descarga publicada está en `descargas/ActasDigitales-Android8-10.apk`, con su SHA-256 adjunto. Actualizar las actas web no exige reinstalar el lanzador. El APK se ha compilado y verificado criptográficamente, pero todavía no se ha probado en un Galaxy S7 Edge físico.
