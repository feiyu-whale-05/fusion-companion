/**
 * FusionContext：组装统一内核。
 *
 * 一个上下文持有一条会话（或一份全局共享状态）的全部门面、总线与工具表。
 * 宿主适配器（DSH / AstrBot / NapCat / SnowLuma）在接入处 new 一个上下文，
 * 把自己的事件翻译成统一事件，再把工具表 / 注入行接进宿主体系。
 *
 * 模块开关来自 config/modules；关闭的模块不注册工具、不出注入行。
 */
import { Bus } from './common/bus.js'
import { config, moduleConfig } from './common/config.js'
import { ToolRegistry } from './tools/registry.js'

import { BodyFacade } from './body/facade.js'
import { createBodyAdapters } from './body/adapters/index.js'
import { MemoryFacade } from './memory/facade.js'
import { MoodFacade } from './mood/facade.js'
import { PersonaFacade } from './persona/facade.js'
import { AppearanceFacade } from './appearance/facade.js'
import { VoiceFacade } from './voice/facade.js'
import { ReachFacade } from './reach/facade.js'
import { ChannelFacade } from './channel/facade.js'

export class FusionContext {
  constructor(opts = {}) {
    this.bus = opts.bus ?? new Bus()
    this.tools = new ToolRegistry()
    this.host = opts.host ?? 'dsh'

    const mc = moduleConfig
    this.body = new BodyFacade({ bus: this.bus, adapters: createBodyAdapters() })
    this.memory = new MemoryFacade({ bus: this.bus })
    this.mood = new MoodFacade({ bus: this.bus })
    this.persona = new PersonaFacade()
    this.appearance = new AppearanceFacade({ bus: this.bus })
    this.voice = new VoiceFacade({ bus: this.bus, tts: opts.tts, stt: opts.stt })
    this.reach = new ReachFacade({ bus: this.bus })
    this.channel = new ChannelFacade({ bus: this.bus, client: opts.channelClient })

    this._registerTools()
    this._wireCrossModule()
  }

  _on(name) { return moduleConfig(name)?.enabled !== false }

  _registerTools() {
    if (this._on('body')) this.tools.registerAll(this.body.toolDefs())
    if (this._on('memory')) this.tools.registerAll(this.memory.toolDefs())
    if (this._on('mood')) this.tools.registerAll(this.mood.toolDefs())
  }

  /** 身心互绑：情绪现行让身体「心头一动」；旧账翻起递给心情。 */
  _wireCrossModule() {
    this.bus.on('mood:event', (ev) => {
      if (!this._on('body')) return
      this.body.applyBodyEvent({ type: 'emotion-mark', kindId: ev.kindId, intensity: ev.intensity, why: ev.why })
    })
    this.bus.on('memory:event', (ev) => {
      if (!this._on('mood')) return
      if (ev.type === 'remember') this.mood.feel({ kindId: 'calm', intensity: 10, why: `记下：${ev.node.text.slice(0, 20)}` })
    })
  }

  /**
   * 合成系统提示注入行，按配置 order 排序，截断到 maxChars。
   * 返回 [{name, order, lines:[]}]，供宿主挂 systemPrompt.context。
   */
  composeInjection() {
    const cfg = config().inject
    const sections = []
    if (this._on('persona')) sections.push({ name: 'fusion-persona', order: cfg.personaOrder, lines: this.persona.injectLines() })
    if (this._on('body')) sections.push({ name: 'fusion-body', order: cfg.bodyOrder, lines: this.body.injectLines() })
    if (this._on('memory')) sections.push({ name: 'fusion-memory', order: cfg.memoryOrder, lines: this.memory.injectLines() })
    if (this._on('mood')) sections.push({ name: 'fusion-mood', order: cfg.moodOrder, lines: this.mood.injectLines() })
    return sections
      .filter((s) => s.lines.length)
      .sort((a, b) => a.order - b.order)
  }

  /** 拼成一段纯文本（不带分段元信息的宿主用）。 */
  injectionText() {
    const max = config().inject.maxChars ?? 600
    const text = this.composeInjection()
      .flatMap((s) => s.lines)
      .join('\n')
    return text.length > max ? text.slice(0, max) + '…' : text
  }

  /** 面板快照（聚合各门面状态）。 */
  snapshot() {
    return {
      host: this.host,
      body: this.body.snapshot(),
      memory: this.memory.list(),
      mood: this.mood.snapshot(),
      persona: this.persona.snapshot(),
      appearance: this.appearance.snapshot(),
      reach: this.reach.snapshot(),
      tools: this.tools.names(),
    }
  }
}

/** 便捷工厂：按宿主名建上下文。 */
export function createContext(opts = {}) {
  return new FusionContext(opts)
}
