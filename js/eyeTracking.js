/* ==========================================================================
   9. INDICADOR VISUAL DE MIRADA (WEBGAZER - SOLO LECTURA)
   ========================================================================== */
(function initEyeTrackingModule() {
  let isTracking = false;
  let smoothX = window.innerWidth / 2;
  let smoothY = window.innerHeight / 2;
  const SMOOTHING = 0.25; // Menor valor = movimiento más suave, mayor = más rápido

  // 1. Crear el elemento visual del puntero de mirada
  const gazeDot = document.createElement('div');
  gazeDot.className = 'gaze-indicator';
  gazeDot.id = 'gazeIndicator';
  document.body.appendChild(gazeDot);

  // 2. Añadir botón de control en la barra superior (.top-bar)
  const topBar = document.querySelector('.top-bar');
  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'btn-undo';
  toggleBtn.id = 'toggleEyeTrackingBtn';
  toggleBtn.textContent = '👁 Activar mirada';
  toggleBtn.title = 'Mostrar indicador de seguimiento ocular';
  if (topBar) topBar.appendChild(toggleBtn);

  function updateGazePosition(data) {
    if (!data || !isTracking) return;
    // Suavizado para evitar saltos bruscos
    smoothX += (data.x - smoothX) * SMOOTHING;
    smoothY += (data.y - smoothY) * SMOOTHING;

    gazeDot.style.transform = `translate(${smoothX}px, ${smoothY}px)`;
  }

  async function toggleTracking() {
    if (typeof webgazer === 'undefined') {
      showToast('No se encontró webgazer.js en la carpeta js/');
      return;
    }

    if (!isTracking) {
      showToast('Iniciando cámara... Haz clic y mueve el mouse normalmente para calibrar');
      try {
        await webgazer
          .setRegression('ridge')
          .setGazeListener(updateGazePosition)
          .saveDataAcrossSessions(false)
          .begin();

        // Ocultar puntos internos de depuración de WebGazer
        webgazer.showVideoPreview(false).showPredictionPoints(false);

        isTracking = true;
        gazeDot.style.display = 'block';
        toggleBtn.textContent = '👁 Ocultar mirada';
        toggleBtn.style.borderColor = 'var(--accent-blue)';
        toggleBtn.style.color = 'var(--accent-blue)';
      } catch (err) {
        console.error('Error al iniciar WebGazer:', err);
        showToast('No se pudo acceder a la cámara (usa http://localhost)');
      }
    } else {
      webgazer.pause();
      isTracking = false;
      gazeDot.style.display = 'none';
      toggleBtn.textContent = '👁 Activar mirada';
      toggleBtn.style.borderColor = '';
      toggleBtn.style.color = '';
      showToast('Indicador de mirada pausado');
    }
  }

  toggleBtn.addEventListener('click', toggleTracking);
})();

