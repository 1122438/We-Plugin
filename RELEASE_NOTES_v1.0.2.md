# v1.0.2 · 架构收口

这版不是功能堆叠，而是对 `dsh-cosplay-script` 做了一次收口式重构。

旧版本 `v1.0.0` / `v1.0.1` 保留在 Releases 中，供参考旧版槽位与召回实现；当前安装请使用 `v1.0.2`。

## 重点变化

### 1. 一条注入链

角色卡现在只通过隐藏的 `cosplay:card` runtime context 注入：

- 删除 `cosplay:core` section；
- 删除 `{{cosplay}}` 变量注入；
- 删除 recall / 旧条目注入；
- 本场提示 UI 与注入暂时下线，`sessionNotes` 数据保留；
- 标准与深度对话共用同一张卡。

### 2. 状态 v2 / 卡 v7

- 状态文件升级为 `schemaVersion=2`；
- 会话映射 canonical 为 `sessions`，旧 `sessionStates` 读时迁移；
- 角色卡升级为 v7，默认卡带 `builtin`；
- v5 带 `lore/scenes/play` 的卡迁为 large，条目不再静默丢失；
- 默认卡 / 用户卡分组不再根据名字或 id 猜。

升级前请备份：

```text
~/.dsh/cosplay/desktop.json
```

### 3. Host 可靠性

- 坏状态文件：只读，设置页显示 health 和 `.corrupt-*` 路径；
- 写盘失败不再静默回退 config；
- 首轮卡未进入请求时显示诊断；
- 快照目录按 profile 分开；
- 读取状态文件兼容 UTF-8 BOM；
- 首次安装无状态文件时播种默认三卡。

### 4. UI 收口

角色库：

- 小卡 / 大卡切换；
- 默认角色 / 我的角色分组；
- 独立滚动；
- 角色数量多时不再把设置页整体撑高。

编辑器：

- 小卡字段 / 大卡正文；
- 每卡独立扮演提示词；
- 角色卡注入预览只读展示实际卡 context；
- 不再展示本场提示。

会话绑定：

- 会话、角色、开启/关闭；
- 支持「不使用角色卡」；
- 失效绑定自动清理。

### 5. 性能

```text
50 张卡，10,000 次 render：约 22ms
单卡：约 0.0022ms
```

运行：

```bash
cd dsh-cosplay-script
npm run bench
```

## 兼容与限制

- 本版继续要求 DSH `0.2.x`；实际目标版本以本机运行环境为准；
- 角色卡在 runtime context 中，DSH 的 GUI URL / system-reminder 变化时可能出现一次整卡快照重发；
- 已注入旧卡的会话换卡/关闭不会删除历史中的旧卡，换卡建议新建会话；
- 本场提示暂时不启用，数据仍保留；
- 本次不包含视觉重做，当前 UI 即为正式 UI。

## 安装

下载 Release 资产 `dsh-cosplay-script-1.0.2.tgz`：

```text
SHA-256: 1fc10c786c63e832fee947b5374e4efe37994043028edb3b81b5d45edd757fb7
```


```bash
dsh plugin --profile desktop add ./dsh-cosplay-script-1.0.2.tgz
```

然后重启 DSH。

## 验证

```text
store     13 / 13
host      pass（section 0 / context 1 / tools 0 / Remote 12）
client    1 / 1
readonly  1 / 1
snapshot  1 / 1
```

真实设置页与会话注入已由用户完成 UI 验收。

## 感谢

继续基于上游 `dsh-cosplay` 0.5.1 的包结构与命名重写；旧版本实现保留在仓库 Release 中。
