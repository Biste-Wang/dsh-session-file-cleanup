# dsh-session-file-cleanup

**删除对话时，一并清理它生成的文件。**

[English](README.md) · [简体中文](README.zh-CN.md)

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）Web 插件。
它在侧栏对话的 `⋯` 菜单里加一行 **删除对话…**：弹窗列出这个对话写入或改动过的每个文件，
每个文件一个复选框，并提供 **全选 / 取消全选** 快捷按钮；确认后删除该对话，并且只删除你
勾选的文件。

```
┌──────────────────────────────────────────────────────────────┐
│ 删除对话并清理文件                                            │
│ 「Q3 报告」会被永久删除：对话日志、缓存与附件都会清除。          │
│ 勾选要一并删除的文件，未勾选的文件会保留。                      │
│                                                              │
│ 已选 3 / 5 个文件                                [取消全选]   │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ ☑ report.docx           out/q3/report.docx         24 KB │ │
│ │ ☑ sheet.xlsx            out/q3/sheet.xlsx          11 KB │ │
│ │ ☑ summary.md            notes/summary.md            3 KB │ │
│ │ ☐ chart.png             out/q3/chart.png          180 KB │ │
│ │ ☐ scratch.txt           tmp/scratch.txt              1 KB │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                  [取消]  [永久删除]           │
└──────────────────────────────────────────────────────────────┘
```

## 功能

- **一行菜单，一个弹窗**：只在对话菜单里新增 `删除对话…`，侧栏其他行为不变。
- **列出对话碰过的所有文件**：文件工具写入、`apply_patch` 的新增/更新/删除/移动、`present`
  交付的文件，以及 Host 的每轮改动记录；相对路径按日志中该时刻生效的工作目录解析。
- **复选框自由选择**：每个文件一个复选框，实时显示 `已选 n / m`，并支持
  **全选 / 取消全选**；未勾选的文件保持原样。
- **如实说明“删除”的含义**：见[下文](#删除到底做了什么)。装了
  [Archive Manager](https://github.com/MichengAI/dsh-archive-manager) 时使用它提供的永久删除；
  没装时 DSH 只能归档，弹窗会在确认前明确写出这一点。
- **逐文件失败反馈**：被文件系统沙箱拦住、或被其他进程占用的文件会留在列表里并标注原因，
  不会静默失败。
- **无需构建、无依赖**：纯 ES Module，没有打包器，也没有安装期脚本；从 GitHub 安装不需要
  `prepare` 脚本，也不会触发 `allowBuilds` 授权。

## 环境要求

| | |
|---|---|
| DSH | `>=0.2.2-rc.1 <0.3.0-0`（通过 `engines.dsh` 声明） |
| Node | `>=20` |
| 界面 | Web GUI（浏览器或 DSH 桌面端） |
| 可选 | [`@michengai/dsh-archive-manager`](https://github.com/MichengAI/dsh-archive-manager)，用于永久删除对话 |

插件以 Host 所有者身份执行；非所有者的远程调用会在改动任何文件之前被 Host 拒绝。

## 安装

### 插件页一步安装

1. 在 DSH 中打开 **插件 → 添加插件**。
2. 粘贴仓库地址 `github:Biste-Wang/dsh-session-file-cleanup`（或
   `https://github.com/Biste-Wang/dsh-session-file-cleanup`），确认即可。

该对话框接受“包名 / GitHub 仓库地址 / 本地目录路径”三种形式，上面的 GitHub 地址会直接从本仓库
安装。

### 命令行一条命令

```sh
# 桌面端 profile
dsh plugin --profile desktop add github:Biste-Wang/dsh-session-file-cleanup

# 本地 Web profile
dsh plugin --profile web add github:Biste-Wang/dsh-session-file-cleanup
```

从本地检出安装也可以：

```sh
dsh plugin --profile desktop add /绝对/路径/dsh-session-file-cleanup
```

想固定在你审阅过的代码上时，带上提交哈希：
`github:Biste-Wang/dsh-session-file-cleanup#<sha>`。

### 从 npm 安装

仅在包已发布到 npm 之后可用（见 [PUBLISHING.md](PUBLISHING.md)）：

```sh
dsh plugin --profile desktop add @biste-wang/dsh-session-file-cleanup
```

npm 要求包名全小写，所以作用域是 `@biste-wang/…`，而 GitHub 账号显示为 `Biste-Wang`。

### 安装之后

重启 DSH 让 Host 部分加载，然后硬刷新页面（`Ctrl+Shift+R`）。侧栏对话的 `⋯` 菜单里就会出现
**删除对话…**。

卸载：**插件 → Conversation file cleanup → 卸载**，或
`dsh plugin --profile desktop remove @biste-wang/dsh-session-file-cleanup`。

## 使用

1. 在侧栏打开某个对话的 `⋯` 菜单（或右键该行）。
2. 选择 **删除对话…**。
3. 弹窗列出该对话创建或修改过、且磁盘上仍然存在的文件。所有文件默认勾选，可用复选框或
   **全选 / 取消全选** 调整。
4. 确认。对话被移除，勾选的文件被删除；删不掉的文件会留在列表里并给出原因。

## “删除”到底做了什么

原生 DSH 无法真正删除对话：会话只能归档，日志始终留在磁盘上。

- **装了 [Archive Manager](https://github.com/MichengAI/dsh-archive-manager)**：使用它加到
  `ctx.workspaceRegistry` 上的 `deleteSession` 能力，永久清除该对话的转录、缓存与附件；弹窗
  按钮显示为 **永久删除**。
- **没装**：唯一受支持的移除方式是归档。对话从侧栏列表消失，可从 **已归档** 筛选恢复，
  只有勾选的文件被永久删除。弹窗会在确认前说明。

顺序遵循同一条原则——绝不让文件失去所属对话，也绝不在移除被拒后擦掉对话：

| 路径 | 顺序 | 原因 |
|---|---|---|
| 永久删除 | 先文件、后对话 | 对话删除失败时会如实报告，可以重跑；不会留下孤儿文件。 |
| 归档回退 | 先对话、后文件 | 有工作在运行时归档会被拒；拒绝发生在动文件之前。 |

文件删除与永久删除对话都无法撤销。

## 列出哪些文件

列表来自对话自己的 Session 日志，而不是扫描目录。

| 来源 | 覆盖范围 |
|---|---|
| `workspace/changes` 每轮记录 | 该轮改动的全部文件，包含 shell 创建的文件（仅在该记录仍存活于当前 Host 时） |
| `write`、`edit`、`str_replace_editor` 调用 | 文件工具显式写入的目标 |
| `apply_patch` 输入 | `*** Add/Update/Delete File:` 与 `*** Move to:` 的目标 |
| `deliverables/presented` 事件 | 对话交付的文件 |

随后：

- 相对路径按日志中该时刻的工作目录解析（会跟踪 `working-directory/change`）；
- 重复路径合并为一行；
- 只列出仍然存在的普通文件；
- 每个对话最多 400 个；
- 按展示路径排序（工作目录内为相对路径，之外为绝对路径）。

## 安全

- Host 只会删除同时出现在“该对话最新候选列表”中的路径，过期或被伪造的请求无法删掉无关文件。
- 删除走 `ctx.fs` 并使用该对话自己的文件效应策略，沙箱依旧生效：越界文件会被报告
  （`FS_SANDBOX_DENIED` / `FS_PERMISSION_DENIED`）并保留。
- 目录、不是普通文件的符号链接目标、后端无法解析的路径都不会被删除。
- 路由是既有 Connection 通道上的受认证 `POST /api/session-files`，只有 Host 所有者的浏览器
  Peer 能到达。

## 限制

- **内置“归档会话”与 Archive Manager 自带的删除都不受影响**。本插件只新增自己的一行，那两处
  不会打开这个弹窗。
- 仅由 shell 命令创建的文件，只在该轮改动记录仍存活于当前 Host 时才会列出。Host 重启后，
  只有日志本身写明的路径（文件工具、`apply_patch`、交付文件）能被知道。工作区不是 git 仓库时
  永远不会记录 shell 改动。
- 超过记录器大小上限的文件、以及在那一轮之后已被删除的文件不会出现。
- 仅支持 Web GUI；没有 CLI/SDK 接口，也没有 agent 工具——删除文件是用户决定，模型不能调用。

## 配置

无。菜单行与弹窗没有可配置项；唯一的可调值是 400 个文件的上限，它是
[`index.js`](index.js) 里的源码常量 `MAX_FILES`。

## 常见问题

**菜单行没出现。** 重启 DSH 并硬刷新页面；确认 **插件** 页里该 bundle 已启用且状态为活动。

**弹窗显示“永久删除”，但我想归档。** 说明装了 Archive Manager，插件优先使用它的永久删除；
卸载 Archive Manager 即回退到归档。

**文件列出了却没删掉。** 该行会连同原因保留：`FS_SANDBOX_DENIED`（沙箱边界）、
`FS_PERMISSION_DENIED`、`FS_NOT_FOUND`（期间已不存在）。请手动删除，或为该工作区放宽沙箱。

**出现两个删除入口。** 本插件的 `删除对话…` 与 Archive Manager 自带的删除按设计并存，
只有前者提供文件清理。

## 开发

```sh
git clone https://github.com/Biste-Wang/dsh-session-file-cleanup
cd dsh-session-file-cleanup
node test/host.test.mjs     # 12 个 Host 测试，不需要启动 DSH
node --check index.js && node --check client.js
npm run pack:check          # 查看 npm 会发布哪些文件
```

测试用假的 `ctx` 与假文件系统驱动真实的路由处理函数，覆盖路径解析、去重、永久删除/归档的
分歧、拒绝处理，以及逐文件失败。

| 路径 | 作用 |
|---|---|
| [`index.js`](index.js) | Host 半：受认证的 `POST /api/session-files`（`list`、`delete`） |
| [`client.js`](client.js) | Client 半：对话菜单行、图标、`shell.overlay` 中的复选框弹窗 |
| [`cordis.patch.yml`](cordis.patch.yml) | 插入 Host 行 |
| [`locale/`](locale) | 插件页标题与描述（en、zh） |
| [`icon.svg`](icon.svg) | 插件图标 |
| [`test/host.test.mjs`](test/host.test.mjs) | Host 测试 |

改代码后的验证方式：改完源码 → 重启 DSH（Host 半）→ 硬刷新页面（Client 半）。
发布步骤见 [PUBLISHING.md](PUBLISHING.md)。

## 兼容性

已在 DSH `0.2.2-rc.5`（桌面端 profile）验证。bundle 声明
`engines.dsh: >=0.2.2-rc.1 <0.3.0-0`，超出范围的 Host 会拒绝安装。它只依赖稳定的 Host 服务
（`connection`、`sessionQuery`、`workspaceRegistry`、`fs`）与 Client 服务
（`contextMenus`、`locale`、`slots`、`connection`）。

## 许可

[MIT](LICENSE)。非 DeepSeek 官方产品。