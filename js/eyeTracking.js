/* ==========================================================================
   9. SEGUIMIENTO OCULAR Y VISIBILIDAD DEL INDICADOR (independientes)
   ========================================================================== */
(function initEyeTrackingModule() {
  'use strict';
  if (window.MusicLoversGaze?.build === 'gaze-v5') return;

  const VERSION = 'gaze-v3'; // Protocolo de evaluation.js V4.
  const BUILD = 'gaze-v5';
  const SMOOTHING = 0.25;
  let isTracking = false, indicatorVisible = false, hasStarted = false, starting = false;
  let smoothX = 0, smoothY = 0, hasPrediction = false;
  let callbacks = 0, valid = 0, forwarded = 0, reconnects = 0;
  let lastCallback = null, error = '';

  const gazeDot = document.createElement('div');
  gazeDot.className = 'gaze-indicator';
  gazeDot.id = 'gazeIndicator';
  gazeDot.style.display = 'none';
  gazeDot.style.pointerEvents = 'none';
  document.body.appendChild(gazeDot);

  const topBar = document.querySelector('.top-bar');
  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'btn-undo';
  toggleBtn.id = 'toggleEyeTrackingBtn';
  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.className = 'btn-undo';
  pauseBtn.id = 'pauseEyeTrackingBtn';
  pauseBtn.textContent = 'Pausar seguimiento';
  pauseBtn.title = 'Pausar la captura ocular; no equivale a ocultar el indicador';
  pauseBtn.style.marginLeft = '0';
  if (topBar) { topBar.appendChild(toggleBtn); topBar.appendChild(pauseBtn); }

  function refreshControls() {
    toggleBtn.disabled = starting;
    pauseBtn.disabled = starting || !isTracking;
    pauseBtn.style.display = isTracking ? '' : 'none';
    gazeDot.style.display = isTracking && indicatorVisible ? 'block' : 'none';
    toggleBtn.textContent = starting ? 'Iniciando mirada…' : !isTracking ? '👁 Activar mirada' : indicatorVisible ? '👁 Ocultar indicador' : '👁 Mostrar indicador';
    toggleBtn.title = !isTracking ? 'Activar seguimiento ocular para calibración y evaluación' : indicatorVisible ? 'Ocultar solo el indicador; el seguimiento continúa' : 'Mostrar indicador; el seguimiento ya está activo';
    toggleBtn.setAttribute('aria-pressed', String(isTracking && indicatorVisible));
    toggleBtn.style.borderColor = isTracking ? 'var(--accent-blue)' : '';
    toggleBtn.style.color = isTracking ? 'var(--accent-blue)' : '';
  }

  function recorder() { return window.MusicLoversEvaluation; }
  function forward(x, y, rawX = x, rawY = y) {
    const target = recorder();
    if (typeof target?.sampleGaze !== 'function') {
      error = 'No se encontró el registrador de evaluación';
      return;
    }
    try {
      target.sampleGaze(x, y, rawX, rawY);
      forwarded++;
      error = '';
    } catch (err) {
      error = String(err?.message || err);
      console.error('[MusicLovers mirada v5] Error al registrar predicción', err);
    }
  }

  function updateGazePosition(data) {
    if (!isTracking) return;
    callbacks++;
    lastCallback = performance.now();
    if (!data || !Number.isFinite(data.x) || !Number.isFinite(data.y)) {
      hasPrediction = false;
      forward(NaN, NaN);
      return;
    }
    const {x, y} = data;
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) {
      hasPrediction = false;
      forward(x, y);
      return;
    }
    valid++;
    if (!hasPrediction) { smoothX = x; smoothY = y; hasPrediction = true; }
    else { smoothX += (x - smoothX) * SMOOTHING; smoothY += (y - smoothY) * SMOOTHING; }

    // Capturar cada predicción incluso cuando el indicador está oculto.
    // evaluation.js decide si hay una sesión activa y limita la frecuencia.
    forward(smoothX, smoothY, x, y);
    // La visualización NO es una fuente necesaria de datos.
    if (indicatorVisible) gazeDot.style.transform = `translate(${smoothX}px, ${smoothY}px)`;
  }

  function status() {
    return {version: VERSION, build: BUILD, tracking: isTracking, indicatorVisible, starting,
      callbacks, valid, forwarded, reconnects,
      lastCallbackAgeMs: lastCallback === null ? null : Math.round(performance.now() - lastCallback), error};
  }

  function reconnect() {
    if (!isTracking || typeof webgazer === 'undefined') return false;
    try { webgazer.setGazeListener(updateGazePosition); reconnects++; error = ''; return true; }
    catch (err) { error = String(err?.message || err); return false; }
  }

  async function toggleIndicator() {
    if (starting) return;
    if (isTracking) {
      indicatorVisible = !indicatorVisible;
      if (indicatorVisible && hasPrediction) gazeDot.style.transform = `translate(${smoothX}px, ${smoothY}px)`;
      refreshControls();
      showToast(indicatorVisible ? 'Indicador visible; seguimiento activo' : 'Indicador oculto; el seguimiento continúa');
      return;
    }
    if (typeof webgazer === 'undefined') { showToast('No se encontró webgazer.js'); return; }
    if (typeof recorder()?.setTracking !== 'function') { error = 'Registrador no disponible'; showToast('No se cargó evaluation.js'); return; }
    starting = true;
    refreshControls();
    showToast('Iniciando cámara… Calibra antes de iniciar la evaluación');
    try {
      if (hasStarted) {
        webgazer.setGazeListener(updateGazePosition);
        await webgazer.resume();
      } else {
        await webgazer.setRegression('ridge').setGazeListener(updateGazePosition).saveDataAcrossSessions(false).begin();
        hasStarted = true;
      }
      webgazer.showVideoPreview(false).showPredictionPoints(false);
      isTracking = true;
      indicatorVisible = true;
      hasPrediction = false;
      lastCallback = null;
      if (!reconnect()) throw new Error(error || 'No se pudo registrar el listener');
      recorder().setTracking(true);
    } catch (err) {
      isTracking = false;
      indicatorVisible = false;
      hasPrediction = false;
      error = String(err?.message || err);
      try { webgazer.pause(); } catch (_) { /* no hay sesión de cámara disponible */ }
      recorder()?.setTracking(false);
      console.error('[MusicLovers mirada v5] No se pudo iniciar WebGazer', err);
      showToast('No se pudo activar el seguimiento ocular. Comprueba la cámara y localhost.');
    } finally {
      starting = false;
      refreshControls();
    }
  }

  function pauseTracking() {
    if (!isTracking || starting) return;
    isTracking = false;
    indicatorVisible = false;
    hasPrediction = false;
    try { webgazer.pause(); }
    catch (err) { error = String(err?.message || err); }
    recorder()?.setTracking(false);
    refreshControls();
    showToast('Seguimiento ocular pausado; para continuar, activa mirada');
  }

  window.MusicLoversGaze = {version: VERSION, build: BUILD, status, reconnect};
  toggleBtn.addEventListener('click', toggleIndicator);
  pauseBtn.addEventListener('click', pauseTracking);
  refreshControls();
  console.info('[MusicLovers mirada v5] eyeTracking.js cargado (indicador independiente)');
})();

