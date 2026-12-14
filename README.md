# MusicLovers.AI — Explorador Visual por Nodos

Prototipo web interactivo para la exploración musical mediante mapas de nodos conectados, reproducción de audio sincronizado, análisis de fragmentos de letras y seguimiento ocular pasivo mediante WebGazer + MediaPipe Face Mesh.

## Requisitos previos

* **Navegador moderno** (Chrome, Edge, Brave o Firefox) con permisos de cámara habilitados para el seguimiento ocular.
* **Node.js y npm** (únicamente necesarios la primera vez para descargar los binarios locales de MediaPipe).
* **Servidor HTTP local** (Python 3, Node `npx serve` o extensión *Live Server*), ya que los módulos WASM de MediaPipe y la cámara requieren servirse por `http://localhost` y no funcionan abriendo `index.html` con `file://`.

## Instalación de dependencias (MediaPipe)

Los binarios de `@mediapipe/face_mesh` están excluidos del repositorio por su peso. Para descargarlos y ubicarlos en la ruta esperada por la aplicación, ejecuta los siguientes comandos desde la raíz del proyecto:

```bash
mkdir -p mediapipe/face_mesh
npm pack @mediapipe/face_mesh
tar -xzf mediapipe-face_mesh-*.tgz
cp package/* mediapipe/face_mesh/
rm -rf package mediapipe-face_mesh-*.tgz
```

## Ejecución

```bash
python3 -m http.server 8000
```

