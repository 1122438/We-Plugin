import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeState,
  normalizeRoleCard,
  upsertRole,
  removeRole,
  getSessionState,
  setSessionRole,
  setSessionEnabled,
  setSessionNote,
  setSessionNoteEvery,
  markNoteInjected,
  clearSession,
  resolveSessionRole,
  renderFullCard,
  DEFAULT_ROLES,
  ROLE_CARD_VERSION,
} from '../src/store.js'

test('DEFAULT_ROLES: 三张默认卡（两张小卡 + 一张大卡）', () => {
  const cards = DEFAULT_ROLES.map((role) => normalizeRoleCard(role))
  assert.ok(cards.every(Boolean))
  assert.deepEqual(cards.map((role) => role.name), ['蓝色大肥鱼', '洁尔佩塔', '莱万汀'])
  assert.equal(cards[0].kind, 'small')
  assert.equal(cards[1].kind, 'small')
  assert.equal(cards[2].kind, 'large')
  assert.match(cards[1].small.identity, /终末地/)
  assert.match(cards[1].small.identity, /“每一封信都应该送到该去的地方”/)
  assert.ok(cards[0].small.traits.length > 0)
  assert.ok(cards[1].small.traits.length > 0)
  assert.ok(cards[2].body.length > 500)
  assert.ok(cards[2].roleplayPrompt.length > 0)
  assert.equal(cards[2].version, ROLE_CARD_VERSION)
  assert.equal(cards.every((card) => card.builtin === true), true, '默认卡应标记 builtin')
})

test('normalizeState: 空输入给出空状态，不含旧字段', () => {
  const s = normalizeState(undefined)
  assert.equal(s.enabled, false)
  assert.deepEqual(s.roles, [])
  assert.deepEqual(s.sessions, {})
  assert.deepEqual(s.sessionNotes, {})
  assert.equal('thinkingStyle' in s, false)
  assert.equal('slotSchema' in s, false)
})

test('旧平铺卡：fields 迁移到 small', () => {
  const card = normalizeRoleCard({
    id: 'legacy',
    name: '旧卡',
    description: '旧身份',
    personality: '旧性格',
    style: '旧语气',
    rules: '旧守则',
    behavior: '旧行为',
    scenario: '旧用户',
  })
  assert.equal(card.kind, 'small')
  assert.equal(card.small.identity, '旧身份')
  assert.equal(card.small.voice, '旧语气')
  assert.match(card.small.traits, /旧性格/)
  assert.match(card.small.traits, /旧守则/)
  assert.match(card.small.traits, /旧行为/)
  assert.equal(card.small.userView, '旧用户')
})

test('v5 带条目/场景/深度提示的卡迁成 large，不丢内容', () => {
  const card = normalizeRoleCard({
    id: 'v5', name: '旧卡', version: 5,
    slots: { identity: '身份X' },
    lore: [{ id: 'l1', title: '雨夜送信', content: '雨夜，她把信送到。' }],
    scenes: [{ id: 's1', title: '私密场景', content: '一段场景正文。' }],
    play: { note: '深度提示' },
  })
  assert.equal(card.kind, 'large')
  const text = renderFullCard(card)
  assert.match(text, /雨夜送信/)
  assert.match(text, /私密场景/)
  assert.match(text, /深度提示/)
})

test('小卡：新字段渲染顺序 + 独立扮演提示词', () => {
  const card = normalizeRoleCard({
    id: 's1',
    name: '小卡',
    kind: 'small',
    small: {
      identity: '身份正文',
      consciousness: '意识正文',
      traits: '特质正文',
      voice: '语气正文',
      userView: '用户正文',
    },
    roleplayPrompt: '扮演要求',
  })
  const text = renderFullCard(card)
  const order = ['## 身份简介', '## 意识', '## 核心特质', '## 说话风格', '## 对管理员（用户）的认知']
  for (const heading of order) assert.match(text, new RegExp(heading))
  assert.ok(text.indexOf('## 身份简介') < text.indexOf('## 意识'))
  assert.match(text, /扮演要求$/)
  assert.doesNotMatch(text, /## 扮演方式|## 示例对话|## 深度提示/)
})

test('大卡：正文按原顺序，只追加扮演提示词', () => {
  const body = '# 角色：大卡\n\n## 身份\n正文\n\n### 经历\n旧事'
  const card = normalizeRoleCard({
    id: 'l1',
    name: '大卡',
    kind: 'large',
    body,
    roleplayPrompt: '扮演要求',
  })
  const text = renderFullCard(card)
  assert.match(text, /^【角色卡】\n\n# 角色：大卡/)
  assert.ok(text.includes(body), '正文不能重排或改标题')
  assert.match(text, /扮演要求$/)
})

test('upsertRole: 新建/更新不再写旧 slots/lore/scenes', () => {
  let state = normalizeState({ enabled: true, roles: [] })
  state = upsertRole(state, {
    name: '新角色',
    kind: 'small',
    small: { identity: 'I', consciousness: 'C', traits: 'T', voice: 'V', userView: 'U' },
    roleplayPrompt: 'P',
  })
  const role = state.roles[0]
  assert.ok(role.id)
  assert.equal(role.kind, 'small')
  assert.equal(role.small.identity, 'I')
  assert.equal(role.roleplayPrompt, 'P')
  assert.equal('slots' in role, false)
  assert.equal('lore' in role, false)
  assert.equal('scenes' in role, false)

  const updated = upsertRole(state, {
    id: role.id,
    name: '新角色',
    kind: 'large',
    body: '正文',
    roleplayPrompt: 'P2',
  })
  assert.equal(updated.roles[0].kind, 'large')
  assert.equal(updated.roles[0].body, '正文')
  assert.equal(updated.roles[0].roleplayPrompt, 'P2')
})

test('会话绑定 / 开启 / 本场提示 / 清空', () => {
  let state = normalizeState({ enabled: true, roles: [{ id: 'r', name: 'R', kind: 'small', small: { identity: 'I' } }] })
  assert.equal(resolveSessionRole(state, 's'), null)
  state = setSessionRole(state, 's', 'r')
  state = setSessionEnabled(state, 's', true)
  assert.equal(getSessionState(state, 's').roleId, 'r')
  assert.equal(getSessionState(state, 's').enabled, true)
  assert.equal(resolveSessionRole(state, 's').id, 'r')
  state = setSessionNote(state, 's', '紧张')
  assert.equal(state.sessionNotes.s, '紧张')
  state = clearSession(state, 's')
  assert.equal(state.sessions.s, undefined)
  assert.equal(state.sessionNotes.s, undefined, '清空会话应同时清掉本场提示')
})

test('旧 sessionStates 迁移到 canonical sessions', () => {
  const state = normalizeState({
    roles: [{ id: 'r', name: 'R', kind: 'small', small: { identity: 'I' } }],
    sessionStates: { old: { roleId: 'r', enabled: true } },
  })
  assert.equal(state.sessions.old.roleId, 'r')
  assert.equal(state.sessions.old.enabled, true)
  assert.equal('sessionStates' in state, false)
})

test('旧会话的 noteEvery 迁回「无」，显式选择才保留', () => {
  const legacy = normalizeState({
    roles: [{ id: 'r', name: 'R' }],
    sessionStates: { old: { roleId: 'r', enabled: true, noteEvery: 3 } },
  })
  assert.equal(getSessionState(legacy, 'old').noteEvery, 0)
  const explicit = normalizeState({
    roles: [{ id: 'r', name: 'R' }],
    sessionStates: { old: { roleId: 'r', enabled: true, noteEvery: 3, noteEveryExplicit: true } },
  })
  assert.equal(getSessionState(explicit, 'old').noteEvery, 3)
})

test('本场提示间隔与注入标记', () => {
  let state = normalizeState({ roles: [{ id: 'r', name: 'R' }] })
  state = setSessionNoteEvery(state, 's', 5)
  assert.equal(getSessionState(state, 's').noteEvery, 5)
  state = markNoteInjected(state, 's', 2)
  assert.equal(getSessionState(state, 's').lastNoteTurn, 2)
  state = setSessionRole(state, 's', 'r')
  assert.equal(getSessionState(state, 's').lastNoteTurn, 0, '换角色应重置注入轮次')
})

test('删除角色：清掉会话绑定', () => {
  let state = normalizeState({ roles: [{ id: 'r', name: 'R' }] })
  state = setSessionRole(setSessionEnabled(state, 's', true), 's', 'r')
  state = setSessionNote(state, 's', '紧张')
  state = removeRole(state, 'r')
  assert.equal(state.roles.length, 0)
  assert.equal(state.sessions.s, undefined)
  assert.equal(state.sessionNotes.s, undefined, '删除角色应同时清掉该角色的本场提示')
})

test('未知顶层字段透传', () => {
  const state = normalizeState({ enabled: true, pinned: { text: '不要替用户做决定' } })
  assert.deepEqual(state.pinned, { text: '不要替用户做决定' })
})


