import type { SpindleFrontendContext } from 'lumiverse-spindle-types'

interface SceneData {
  intensity: number
  tempo: string
  lighting: string
  proximity: string
  posture: string
  focus: string
}

const DEFAULT_SCENE: SceneData = {
  intensity: 6,
  tempo: 'steady',
  lighting: 'candlelight',
  proximity: 'close',
  posture: 'facing, close embrace',
  focus: 'warmth & steady breath',
}

function buildWidgetHtml(scene: SceneData): string {
  const safeJson = JSON.stringify(scene).replace(/</g, '\\u003c')

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: system-ui, -apple-system, sans-serif;
    color: var(--lumiverse-text, #f4eef6);
    background: transparent;
    overflow: hidden;
  }
  .stage-card {
    position: relative;
    border-radius: 12px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: radial-gradient(circle at 20% 20%, rgba(255, 130, 170, 0.12), rgba(14, 12, 20, 0.85));
    overflow: hidden;
    padding: 10px 12px;
  }
  .stage-row {
    display: flex;
    align-items: center;
    gap: 10px;
    position: relative;
    z-index: 2;
  }
  canvas {
    width: 96px;
    height: 70px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.28);
    flex-shrink: 0;
  }
  .meta {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .top-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .focus-text {
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .audio-btn {
    font-size: 11px;
    min-height: 28px;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(255, 255, 255, 0.07);
    color: inherit;
    cursor: pointer;
    flex-shrink: 0;
    touch-action: manipulation;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  .audio-btn.active {
    background: rgba(255, 110, 155, 0.28);
    border-color: rgba(255, 150, 185, 0.65);
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .chip {
    font-size: 10px;
    padding: 2px 7px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: rgba(255, 255, 255, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.08);
  }
  .posture-line {
    font-size: 11px;
    opacity: 0.78;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
</head>
<body>
  <div class="stage-card">
    <div class="stage-row">
      <canvas id="viz" width="192" height="140"></canvas>
      <div class="meta">
        <div class="top-line">
          <div class="focus-text" id="focus"></div>
          <button class="audio-btn" id="audioBtn" type="button">Pulse Sound</button>
        </div>
        <div class="posture-line" id="posture"></div>
        <div class="chips" id="chips"></div>
      </div>
    </div>
  </div>

<script>
(function() {
  const scene = ${safeJson};
  const intensity = Math.max(1, Math.min(10, Number(scene.intensity) || 5));

  document.getElementById('focus').textContent = scene.focus || 'Sensory Focus';
  document.getElementById('posture').textContent = scene.posture || '';

  const chipsEl = document.getElementById('chips');
  [
    'Intensity ' + intensity + '/10',
    scene.tempo,
    scene.proximity,
    scene.lighting
  ].filter(Boolean).forEach((label) => {
    const span = document.createElement('span');
    span.className = 'chip';
    span.textContent = label;
    chipsEl.appendChild(span);
  });

  const palettes = {
    candlelight: ['#ffb36b', '#e85d75'],
    warm:        ['#ff8fa3', '#c94b7a'],
    dim:         ['#c76d9e', '#6f3269'],
    moonlight:   ['#9ec5ff', '#6c7ae0'],
    neon:        ['#ff5edf', '#3cf2ff'],
    harsh:       ['#ff6b57', '#d93838']
  };
  const [c1, c2] = palettes[(scene.lighting || 'warm').toLowerCase()] || palettes.warm;

  const tempoHz = ({ slow: 0.45, steady: 0.85, urgent: 1.45, breathless: 2.1 })[
    (scene.tempo || 'steady').toLowerCase()
  ] || 0.85;

  const proxGap = ({ distant: 30, close: 14, entangled: 4 })[
    (scene.proximity || 'close').toLowerCase()
  ] ?? 14;

  const canvas = document.getElementById('viz');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const particles = Array.from({ length: 8 + intensity * 2 }, (_, i) => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 1 + Math.random() * 2.1,
    vy: 0.15 + Math.random() * (0.12 * intensity),
    phase: i * 0.7
  }));

  let start = performance.now();
  function draw(now) {
    const t = (now - start) / 1000;
    const pulse = 0.5 + 0.5 * Math.sin(t * tempoHz * Math.PI * 2);

    ctx.clearRect(0, 0, W, H);

    const bg = ctx.createRadialGradient(W / 2, H / 2, 6, W / 2, H / 2, W * 0.65);
    bg.addColorStop(0, c1 + '33');
    bg.addColorStop(1, 'transparent');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    for (const p of particles) {
      p.y -= p.vy;
      p.x += Math.sin(t * 1.5 + p.phase) * 0.25;
      if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = c1 + '66';
      ctx.fill();
    }

    const sway = Math.sin(t * tempoHz * Math.PI) * (2.5 + intensity * 0.55);
    const radius = 22 + pulse * (4 + intensity * 0.8);
    const cx1 = W / 2 - proxGap + sway;
    const cx2 = W / 2 + proxGap - sway;
    const cy = H / 2 - 4;

    ctx.globalCompositeOperation = 'screen';
    [
      { x: cx1, color: c1 },
      { x: cx2, color: c2 }
    ].forEach((orb) => {
      const g = ctx.createRadialGradient(orb.x, cy, 2, orb.x, cy, radius * 1.4);
      g.addColorStop(0, orb.color + 'cc');
      g.addColorStop(0.55, orb.color + '44');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(orb.x, cy, radius * 1.4, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';

    ctx.beginPath();
    for (let x = 0; x <= W; x += 4) {
      const env = Math.sin((x / W) * Math.PI);
      const y = H - 12 + Math.sin(x * 0.08 - t * tempoHz * 5) * env * (3 + intensity * 0.75) * (0.6 + pulse * 0.5);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = c1 + 'aa';
    ctx.lineWidth = 2;
    ctx.stroke();

    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  let audioCtx = null;
  let pulseTimer = null;
  const audioBtn = document.getElementById('audioBtn');

  function stopAudio() {
    if (pulseTimer) { clearInterval(pulseTimer); pulseTimer = null; }
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
    audioBtn.classList.remove('active');
    audioBtn.textContent = 'Pulse Sound';
  }

  function playBeat() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(58 + intensity * 2, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  audioBtn.addEventListener('click', () => {
    if (audioCtx) { stopAudio(); return; }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    audioCtx = new AudioContext();
    audioBtn.classList.add('active');
    audioBtn.textContent = 'Mute Pulse';
    playBeat();
    pulseTimer = setInterval(playBeat, Math.max(380, Math.round(1000 / tempoHz)));
  });

  if (window.spindleSandbox) {
    window.spindleSandbox.requestResize(98);
  }
})();
</script>
</body>
</html>`
}

export function setup(ctx: SpindleFrontendContext) {
  let config = { enabled: true, dynamicTheme: true }
  let latestScene: SceneData | null = null
  const widgetCleanups = new Map<string, () => void>()

  // 1. Register Drawer Tab first so UI always mounts cleanly
  const tab = ctx.ui.registerDrawerTab({
    id: 'scene-stage',
    title: 'Scene Stage',
    shortName: 'Stage',
    description: 'Procedural canvas & ambient lighting visualizer by ScreamBean',
    keywords: ['scene', 'stage', 'visualizer', 'lighting', 'screambean'],
  })

  const root = document.createElement('div')
  root.style.cssText = 'display:flex;flex-direction:column;gap:12px;padding:12px;'
  tab.root.appendChild(root)

  const header = document.createElement('div')
  header.style.cssText = 'font-size:13px;font-weight:600;color:var(--lumiverse-text);'
  header.textContent = 'Scene Stage Controls'
  root.appendChild(header)

  const enabledRow = document.createElement('div')
  enabledRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;min-height:36px;'
  const enabledLabel = document.createElement('span')
  enabledLabel.textContent = 'Enable Scene Visualizer'
  const enabledSlot = document.createElement('div')
  enabledRow.append(enabledLabel, enabledSlot)
  root.appendChild(enabledRow)

  const themeRow = document.createElement('div')
  themeRow.style.cssText = 'display:flex;align-items:center;justify-content:space-between;min-height:36px;'
  const themeLabel = document.createElement('span')
  themeLabel.textContent = 'Dynamic UI Lighting'
  const themeSlot = document.createElement('div')
  themeRow.append(themeLabel, themeSlot)
  root.appendChild(themeRow)

  const statusBox = document.createElement('div')
  statusBox.style.cssText =
    'padding:10px;border-radius:var(--lumiverse-radius);background:var(--lumiverse-fill-subtle);border:1px solid var(--lumiverse-border);font-size:12px;color:var(--lumiverse-text-muted);'
  statusBox.textContent = 'Waiting for <scene-viz> tag in chat...'
  root.appendChild(statusBox)

  const btnRow = document.createElement('div')
  btnRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;'

  const previewBtn = document.createElement('button')
  previewBtn.type = 'button'
  previewBtn.textContent = 'Preview on Latest Msg'
  previewBtn.style.cssText =
    'flex:1;min-height:38px;padding:8px 12px;border-radius:var(--lumiverse-radius);border:1px solid var(--lumiverse-border);background:var(--lumiverse-fill);color:var(--lumiverse-text);cursor:pointer;font-size:12px;touch-action:manipulation;'

  const resetThemeBtn = document.createElement('button')
  resetThemeBtn.type = 'button'
  resetThemeBtn.textContent = 'Reset Lighting'
  resetThemeBtn.style.cssText =
    'min-height:38px;padding:8px 12px;border-radius:var(--lumiverse-radius);border:1px solid var(--lumiverse-border);background:var(--lumiverse-fill);color:var(--lumiverse-text);cursor:pointer;font-size:12px;touch-action:manipulation;'

  btnRow.append(previewBtn, resetThemeBtn)
  root.appendChild(btnRow)

  const enabledSwitch = ctx.components.mountSwitch(enabledSlot, {
    checked: config.enabled,
    onChange: (checked) => {
      config.enabled = checked
      ctx.sendToBackend({ type: 'set_config', enabled: checked })
    },
  })

  const themeSwitch = ctx.components.mountSwitch(themeSlot, {
    checked: config.dynamicTheme,
    onChange: (checked) => {
      config.dynamicTheme = checked
      ctx.sendToBackend({ type: 'set_config', dynamicTheme: checked })
    },
  })

  function renderForMessage(messageId: string, scene: SceneData) {
    latestScene = scene
    statusBox.textContent =
      `Intensity ${scene.intensity}/10 · ${scene.tempo} · ${scene.lighting} · ${scene.proximity} — ${scene.focus}`

    if (typeof ctx.messages?.renderWidget !== 'function') return

    widgetCleanups.get(messageId)?.()

    const cleanup = ctx.messages.renderWidget(
      {
        messageId,
        widgetId: 'scene-stage-card',
        html: buildWidgetHtml(scene),
      },
      () => {},
    )
    widgetCleanups.set(messageId, cleanup)

    if (config.enabled && config.dynamicTheme) {
      ctx.sendToBackend({ type: 'apply_scene_theme', scene })
    }
  }

  previewBtn.addEventListener('click', () => {
    const latestId = ctx.messages?.getLatestMessageId?.()
    if (!latestId) {
      statusBox.textContent = 'Open a chat with at least one message to preview.'
      return
    }
    renderForMessage(latestId, latestScene ?? DEFAULT_SCENE)
  })

  resetThemeBtn.addEventListener('click', () => {
    ctx.sendToBackend({ type: 'clear_theme' })
  })

  // 2. Intercept <scene-viz ... /> tags when supported by the host
  const unsubTag =
    typeof ctx.messages?.registerTagInterceptor === 'function'
      ? ctx.messages.registerTagInterceptor(
          { tagName: 'scene-viz', removeFromMessage: true },
          (payload) => {
            if (!config.enabled || !payload.messageId || payload.isStreaming) return

            const scene: SceneData = {
              intensity: Number(payload.attrs.intensity) || 5,
              tempo: payload.attrs.tempo || 'steady',
              lighting: payload.attrs.lighting || 'warm',
              proximity: payload.attrs.proximity || 'close',
              posture: payload.attrs.posture || '',
              focus: payload.attrs.focus || 'Sensory Focus',
            }

            renderForMessage(payload.messageId, scene)
          },
        )
      : () => {}

  const unsubBackend = ctx.onBackendMessage((payload: any) => {
    if (payload?.type === 'config_state' && payload.config) {
      config = payload.config
      enabledSwitch.update?.({ checked: config.enabled })
      themeSwitch.update?.({ checked: config.dynamicTheme })
    }
  })

  const unsubChat = ctx.events.on('CHAT_CHANGED', () => {
    for (const cleanup of widgetCleanups.values()) cleanup()
    widgetCleanups.clear()
    latestScene = null
    statusBox.textContent = 'Waiting for <scene-viz> tag in chat...'
  })

  ctx.sendToBackend({ type: 'get_config' })

  return () => {
    unsubTag()
    unsubBackend()
    unsubChat()
    enabledSwitch.destroy()
    themeSwitch.destroy()
    for (const cleanup of widgetCleanups.values()) cleanup()
    widgetCleanups.clear()
    ctx.dom.cleanup()
  }
}
