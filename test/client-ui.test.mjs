/**
 * DSH 客户端注册：设置页有 label、导航图标，左侧边栏有入口。
 * 只执行注册，不渲染 React 组件。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

test('DSH client 注册 settings label/icon、sidebar.panellist/main 与 footer', () => {
  const code = readFileSync(join(process.cwd(), 'hosts/dsh/client.js'), 'utf8')
  let definition
  const window = { __ModuleLoader__: { load: (value) => { definition = value } } }
  new Function('window', code)(window)

  assert.equal(definition.id, 'fusion-companion')
  assert.match(code, /data:image\/png;base64,/)
  // 主面板/设置页必须自己成为滚动容器（DSH centerCol 是 overflow:hidden）。
  assert.match(code, /data-fusion-main[\s\S]{0,700}overflowY: 'auto'/)
  assert.match(code, /data-fusion-settings[\s\S]{0,300}overflowY: 'auto'/)

  const registrations = []
  const React = {
    createElement: () => null,
    useState: () => [null, () => {}],
    useEffect: () => {},
    useLayoutEffect: () => {},
    useRef: () => ({ current: null }),
  }
  const ctx = {
    effect: (fn) => fn(),
    layout: { selectPanel: () => {} },
    locale: {
      register: () => () => {},
      bind: () => (key) => key,
    },
    slots: {
      inject: (_name, callback) => callback(),
      register: (options, component) => {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }

  const plugin = definition.factory((name) => {
    assert.equal(name, 'react')
    return React
  })
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'layout'])
  plugin.apply(ctx)

  const section = registrations.find((r) => r.options.name === 'settings.section')
  assert.ok(section)
  assert.equal(section.options.id, 'fusion-companion')
  assert.equal(typeof section.options.label, 'function')
  assert.equal(section.options.label(), 'settings.label')

  const icon = registrations.find((r) => r.options.name === 'settings.section.icon')
  assert.ok(icon)
  assert.equal(icon.options.id, 'fusion-companion')

  const main = registrations.find((r) => r.options.name === 'main')
  assert.ok(main)
  assert.equal(main.options.key, 'fusion-companion')

  const panel = registrations.find((r) => r.options.name === 'sidebar.panellist')
  assert.ok(panel)
  assert.equal(panel.options.id, 'fusion-companion')
  assert.equal(panel.options.label(), 'sidebar.label')

  const sidebar = registrations.find((r) => r.options.name === 'sidebar.footer.action')
  assert.ok(sidebar)
  assert.equal(sidebar.options.id, 'fusion-companion')

  // Light render smoke: components should not throw with initial empty state.
  for (const registration of [section, main, panel, sidebar, icon]) {
    assert.doesNotThrow(() => registration.component({ close: () => {}, wide: true, size: 16, active: false }))
  }
})
