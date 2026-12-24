/* Audio-reactive photo animation. This is a local 2D approximation, not a
   generated talking-head video or phoneme-level lip-sync model. */
(() => {
  'use strict';
  const audio = document.getElementById('intro-audio');
  const button = document.getElementById('intro-audio-toggle');
  const image = document.getElementById('portrait-image');
  const canvas = document.getElementById('portrait-lips');
  if (!audio || !button || !image || !canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let envelope = null, preparing = false, frame = 0, lastDraw = 0, opening = 0;
  const interval = 0.025;

  // Decode a copy of the audio for timing. Native playback remains independent
  // of Web Audio, including when the page is opened directly from disk.
  async function prepareAnalysis() {
    if (envelope || preparing) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    preparing = true;
    let context;
    try {
      context = new AudioContextClass();
      let bytes;
      if (location.protocol !== 'file:') {
        const response = await fetch(audio.src);
        if (!response.ok) throw new Error('Recording unavailable');
        bytes = await response.arrayBuffer();
      } else {
        if (!window.DhanusreeIntroAudio) {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'intro-encoded.js';
            script.onload = resolve;
            script.onerror = reject;
            document.head.append(script);
          });
        }
        const binary = atob(window.DhanusreeIntroAudio);
        bytes = Uint8Array.from(binary, char => char.charCodeAt(0)).buffer;
      }
      const decoded = await context.decodeAudioData(bytes);
      const channel = decoded.getChannelData(0);
      const step = Math.round(decoded.sampleRate * interval);
      const levels = [];
      for (let start = 0; start < channel.length; start += step) {
        let energy = 0;
        const end = Math.min(start + step, channel.length);
        for (let i = start; i < end; i++) energy += channel[i] * channel[i];
        levels.push(Math.sqrt(energy / (end - start)));
      }
      const sorted = [...levels].sort((a, b) => a - b);
      const reference = Math.max(0.035, sorted[Math.floor(sorted.length * 0.96)] || 0.035);
      envelope = levels.map(level => Math.max(0, Math.min(1, (level - 0.008) / (reference - 0.008))));
    } catch (_) {
      // If decoding is unavailable, keep the original portrait and audio.
    } finally {
      if (context) context.close().catch(() => {});
      preparing = false;
    }
  }
  button.addEventListener('click', prepareAnalysis);

  function mouthLevel() {
    if (!envelope) return 0;
    const position = Math.max(0, audio.currentTime / interval);
    const index = Math.floor(position);
    const a = envelope[index] || 0, b = envelope[index + 1] || 0;
    return a + (b - a) * (position - index);
  }

  // The seam follows the lips in the supplied 590 × 695 portrait. Small
  // vertical deformations keep the surrounding skin and the original face.
  function drawMouth(amount) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!image.complete || !image.naturalWidth || amount < 0.025) return;
    const left = 264, right = 370, top = 355, bottom = 423;
    const gap = 7 * amount;
    const seam = x => {
      const u = Math.max(0, Math.min(1, (x - left) / (right - left)));
      return 378 - 2 * u + 9 * Math.sin(Math.PI * u);
    };
    const shape = x => Math.pow(Math.max(0, Math.sin(Math.PI * (x - left) / (right - left))), 0.8);
    ctx.save();
    // Draw narrow strips above and below the seam, keeping the patch edges fixed.
    for (let x = 250; x < 384; x += 2) {
      const s = seam(x + 1);
      const u = Math.max(0, Math.min(1, (x + 1 - left) / (right - left)));
      const g = gap * (u === 0 || u === 1 ? 0 : shape(x + 1));
      const upper = g * 0.42, lower = g * 0.58;
      ctx.drawImage(image, x, top, 2, s - top, x, top, 2, s - top - upper);
      ctx.drawImage(image, x, s, 2, bottom - s, x, s + lower, 2, bottom - s - lower);
    }
    if (gap > 0.2) {
      const shade = ctx.createLinearGradient(0, 377, 0, 395);
      shade.addColorStop(0, '#482529');
      shade.addColorStop(0.55, '#4c282b');
      shade.addColorStop(1, '#74413d');
      ctx.fillStyle = shade;
      ctx.beginPath();
      for (let i = 0; i <= 60; i++) {
        const x = left + (right - left) * i / 60;
        const y = seam(x) - gap * shape(x) * 0.42;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let i = 60; i >= 0; i--) {
        const x = left + (right - left) * i / 60;
        ctx.lineTo(x, seam(x) + gap * shape(x) * 0.58);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  function tick(time) {
    if (audio.paused || audio.ended) { stop(); return; }
    if (time - lastDraw >= 40) {
      const target = mouthLevel();
      opening += (target - opening) * (target > opening ? 0.65 : 0.48);
      drawMouth(opening);
      lastDraw = time;
    }
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    opening = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    document.querySelector('.portrait-stage')?.classList.remove('is-speaking');
  }
  audio.addEventListener('play', () => {
    if (!reduced.matches) document.querySelector('.portrait-stage')?.classList.add('is-speaking');
    if (!frame) frame = requestAnimationFrame(tick);
  });
  ['pause', 'ended', 'error', 'seeking'].forEach(event => audio.addEventListener(event, () => {
    if (event !== 'seeking') stop();
    else { opening = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }));
})();

