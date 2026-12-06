/**
 * 外观门面（AppearanceFacade）：桌宠 / 桌面娘的状态与事件联动。
 *
 * 上游来源：
 *  - dsh-pet    100+ 透明动画、点击/拖拽/甩抛物理、多开、碎碎念、语音、余额/天气/待办/睡觉
 *  - dsh-her    住壁纸/桌面/网页/手机、点按反应、按住摸头、主动开口、皮肤与像素表情
 *
 * 这两套是自包含的大体积前端包（见 docs/MAPPING.md 的「捆绑包」列）。融合方式：
 * 内核只保留共享状态与事件联动（工作状态档位、待办、睡觉、碎碎念开关），
 * 动画素材与渲染仍由各自宿主包提供；DSH 端通过 cordis patch 一并挂载。
 */
import { moduleConfig } from '../common/config.js'
import { moduleFile } from '../common/paths.js'
import { loadJson, saveJson } from '../common/store.js'

const SCHEMA = 1
const DEFAULTS = {
  pet: { open: false, state: 'idle', todos: [], sleeping: false, babble: true },
  her: { open: false, desktop: false, proactiveSpeak: true, quietAtNight: true },
}

export class AppearanceFacade {
  constructor({ bus } = {}) {
    this.bus = bus
    this.state = null
    this.path = moduleFile('appearance', 'state.json')
  }

  load() {
    if (this.state) return this.state
    const { data } = loadJson(this.path, DEFAULTS, SCHEMA)
    this.state = data
    return this.state
  }

  save() { if (this.state) saveJson(this.path, this.state) }

  cfg() { return moduleConfig('appearance') }

  /** 会话工作状态联动：idle | working | talking | sleeping。 */
  setState(which, state) {
    const s = this.load()
    if (s[which]) s[which].state = state
    if (state === 'sleeping') s[which].sleeping = true
    this.save()
    this.bus?.emit('appearance:state', { which, state })
  }

  addTodo(text, dueAt = null) {
    const s = this.load()
    s.pet.todos.push({ id: `td${s.pet.todos.length + 1}`, text, dueAt, done: false, createdAt: Date.now() })
    this.save()
  }

  snapshot() { return this.load() }
}
