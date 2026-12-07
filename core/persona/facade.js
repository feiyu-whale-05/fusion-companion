/**
 * 角色门面（PersonaFacade）：角色卡 / 称呼 / 代词 / 音色 / 模式。
 *
 * 上游来源：
 *  - dsh-dafeiyu-dot  可视化编辑名字、称呼、角色提示词；标准 / 鲸鱼娘模式切换
 *  - dsh-her          多角色人设、声音、形象；粘贴人设卡开始
 *  - fish_heart       角色与鱼主性别分别配置，提示词 / 命令 / 面板代词联动
 */
import { moduleConfig } from '../common/config.js'
import { moduleFile } from '../common/paths.js'
import { loadJson, saveJson } from '../common/store.js'

const SCHEMA = 1
const DEFAULTS = {
  name: '',
  nick: '',
  pronouns: 'neutral', // female | male | neutral
  ownerPronouns: 'neutral',
  personaText: '',
  mode: 'standard',   // standard | whale
  voice: { provider: '', voiceId: '', volume: 1, speed: 1 },
  cards: [],          // 导入的人设卡 {id, name, persona, voice, image}
}

export class PersonaFacade {
  constructor() {
    this.state = null
    this.path = moduleFile('persona', 'state.json')
  }

  load() {
    if (this.state) return this.state
    const { data } = loadJson(this.path, DEFAULTS, SCHEMA)
    this.state = data
    return this.state
  }

  save() { if (this.state) saveJson(this.path, this.state) }

  cfg() { return moduleConfig('persona') }

  /** 当前生效人设提示词段（注入用）。 */
  injectLines() {
    const s = this.load()
    const text = String(s.personaText || '').trim()
    if (!text) return []
    const head = `【角色】${s.name || '她'}｜称呼 ${s.nick || '你'}｜模式 ${s.mode}`
    const body = text.length > 500 ? `${text.slice(0, 500)}…` : text
    return [head, body]
  }

  setPatch(patch = {}) {
    const s = this.load()
    Object.assign(s, patch)
    this.save()
    return s
  }

  importCard(card) {
    const s = this.load()
    const c = { id: `c${s.cards.length + 1}`, importedAt: Date.now(), ...card }
    s.cards.push(c)
    this.save()
    return c
  }

  snapshot() { return this.load() }
}
