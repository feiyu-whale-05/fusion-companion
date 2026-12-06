/**
 * 统一工具注册表：宿主适配器把这里的工具表注册进自己的函数调用体系。
 *
 * 工具契约对齐上游 DSH 工具格式：
 *   { name, description, parameters: {type, properties, required}, execute(args) }
 * 输出渲染由宿主侧决定；execute 返回字符串或结构化对象。
 */
export class ToolRegistry {
  constructor() {
    this._tools = new Map()
  }

  register(def) {
    if (!def?.name) throw new Error('tool needs name')
    this._tools.set(def.name, def)
    return () => this._tools.delete(def.name)
  }

  registerAll(defs) {
    const offs = defs.map((d) => this.register(d))
    return () => offs.forEach((off) => off())
  }

  get(name) { return this._tools.get(name) }
  list() { return [...this._tools.values()] }
  names() { return [...this._tools.keys()] }

  /** 按名调度；未知工具返回 null。 */
  async dispatch(name, args) {
    const def = this._tools.get(name)
    if (!def) return null
    return def.execute(args ?? {})
  }
}
