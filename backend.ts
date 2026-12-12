declare const spindle: import('lumiverse-spindle-types').SpindleAPI

interface ExtensionConfig {
  enabled: boolean
  dynamicTheme: boolean
}

interface SceneData {
  intensity: number
  tempo: string
  lighting: string
  proximity: string
  posture: string
  focus: string
}

const CONFIG_KEY = 'config.json'
const TAG_REGEX = /<scene-viz\b[^>]*\/?>(?:<\/scene-viz>)?/gi

let config: ExtensionConfig = {
  enabled: true,
  dynamicTheme: true,
}

// Prevent raw <scene-viz> tags from flashing on cold chat load
const releaseTagCap = spindle.frontendCapabilities.declare('message_tag_interceptor')

async function loadConfig() {
  try {
    const raw = await spindle.storage.read(CONFIG_KEY)
    const parsed = JSON.parse(raw)
    config = {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      dynamicTheme: typeof parsed.dynamicTheme === 'boolean' ? parsed.dynamicTheme : true,
    }
  } catch {
    // First run — use defaults
  }
}

async function saveConfig() {
  await spindle.storage.write(CONFIG_KEY, JSON.stringify(config))
}

function sceneToAccent(scene: SceneData): { h: number; s: number; l: number } {
  const intensity = Math.max(1, Math.min(10, Number(scene.intensity) || 5))
  const lighting = (scene.lighting || 'warm').toLowerCase()

  const baseHueMap: Record<string, number> = {
    candlelight: 24,
    warm: 345,
    dim: 325,
    moonlight: 225,
    neon: 290,
    harsh: 10,
  }

  const h = baseHueMap[lighting] ?? 340
  const s = Math.round(42 + intensity * 4.5) // 47% -> 87%
  const l = Math.round(52 + intensity * 1.2) // 53% -> 64%
  return { h, s, l }
}

async function syncTheme(scene: SceneData | null, userId?: string) {
  if (!spindle.permissions.has('app_manipulation')) return
  if (!scene || !config.enabled || !config.dynamicTheme) {
    await spindle.theme.applyPalette(null, userId)
    return
  }
  await spindle.theme.applyPalette({ accent: sceneToAccent(scene) }, userId)
}

void loadConfig()

// 1. Prompt Interceptor: inject tag instructions + strip stale tags from history
spindle.registerInterceptor(async (messages) => {
  const cleaned = messages.map((msg) => ({
    ...msg,
    content: typeof msg.content === 'string'
      ? msg.content.replace(TAG_REGEX, '').trimEnd()
      : msg.content,
  }))

  if (!config.enabled) {
    return cleaned
  }

  const directive = {
    role: 'system' as const,
    content: [
      '[Scene Stage Directive]',
      'When the current turn depicts an intimate, sensual, or physically close scene, append ONE self-closing tag at the very end of your reply:',
      '<scene-viz intensity="1-10" tempo="slow|steady|urgent|breathless" lighting="candlelight|moonlight|neon|warm|dim" proximity="distant|close|entangled" posture="short description" focus="2-4 word sensory anchor" />',
      'Only emit this tag at the end of the reply. Do not mention the tag in prose.',
    ].join('\n'),
  }

  return {
    messages: [directive, ...cleaned],
    breakdown: [{ messageIndex: 0, name: 'Scene Stage Directive' }],
  }
}, 20)

// 2. Frontend <-> Backend messaging
spindle.onFrontendMessage(async (payload: any, userId) => {
  switch (payload?.type) {
    case 'get_config': {
      spindle.sendToFrontend({ type: 'config_state', config }, userId)
      break
    }
    case 'set_config': {
      if (typeof payload.enabled === 'boolean') config.enabled = payload.enabled
      if (typeof payload.dynamicTheme === 'boolean') config.dynamicTheme = payload.dynamicTheme
      await saveConfig()
      if (!config.enabled || !config.dynamicTheme) {
        await syncTheme(null, userId)
      }
      spindle.sendToFrontend({ type: 'config_state', config }, userId)
      break
    }
    case 'apply_scene_theme': {
      await syncTheme(payload.scene ?? null, userId)
      break
    }
    case 'clear_theme': {
      await syncTheme(null, userId)
      break
    }
  }
})

spindle.on('CHAT_CHANGED', async (payload: any) => {
  await syncTheme(null, payload?.userId)
})

spindle.log.info('Scene Stage Visualizer backend loaded.')