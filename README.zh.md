[English](README.md) | [한국어](README.ko.md) | **中文**

<p align="center">
  <img src="docs-site/public/logo.png" alt="codexclaw" width="140" />
</p>

<h1 align="center">codexclaw</h1>

<p align="center">
  面向 <strong>OpenAI Codex</strong> 的开发规范与多模型子代理，<br>
  以单个插件的形式提供。
</p>

<p align="center">
  <a href="https://github.com/lidge-jun/codexclaw/actions/workflows/ci.yml"><img src="https://github.com/lidge-jun/codexclaw/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/tests-2%2C244-brightgreen" alt="2,244 tests">
  <img src="https://img.shields.io/badge/skills-23-blue" alt="23 skills">
  <img src="https://img.shields.io/badge/hooks-0-blue" alt="0 hooks">
  <a href="https://lidge-jun.github.io/codexclaw/"><img src="https://img.shields.io/badge/docs-codexclaw-black" alt="Documentation"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT"></a>
</p>

工作流设计参考了 [OMO / oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent)。部分组件改编自历史上以 MIT 许可发布的 LazyCodex/OMO；[版权、原始提交及修改记录](NOTICE.md)已保留。CodexClaw 是独立项目，并非 OMO 官方发行版。

---

codexclaw 将 Codex 运行时转变为规范化的开发环境。它不提供独立的代理框架，而是直接在 `codex` 上叠加 skills、命令行工具和 components，为基础运行时补充结构化工作流、编码规范和多模型编排能力。

## 功能

**Dev Skill Family** — 由规范父级 `dev` 统一管理的 10 个特定领域路由器（`dev-architecture`、`dev-backend`、`dev-design`、`dev-testing`、`dev-security`、`dev-debugging`、`dev-data`、`dev-devops`、`dev-code-reviewer`、`dev-visualizer`）。所有路由器都继承父级的规则分类、验证门和安全规则。

**PABCD Workflow** — Plan / Audit / Build / Check / Done，基于文件驱动的 FSM 实现，并通过证明材料控制阶段转换。各阶段通过 `cxc orchestrate` 命令推进，每次转换都携带结构化证据。持久化 goalplan 账本可跨多个周期跟踪工作阶段、成功标准和已收集的证据。

```
IDLE ── P ── A ── B ── C ── D ── IDLE
       │    │    │
      gate  gate gate
       └────┴────┴──── I (Interview, context preserved)
```

**先调研的循环** — 使用 `$cxc-loop` 后，代理会持续执行 PABCD 周期，直到目标完成。它先调研，再制定计划。标准计划会同时派出两条只读调研线，深度计划派出三到四条。容易回退的小修复只需用一句话说明为何跳过调研。调研由低成本的 explorer 子代理承担，安装了 Aside 时也可以在后台使用 Aside。`P>A` 会拒绝缺少调研条目的计划。它只检查记录是否存在且完整，无法判断来源是否真的被阅读。详见[调研门](plugins/codexclaw/skills/pabcd/references/research-gate.md)。

下一个回合由 Codex 的原生目标启动。`cxc loop status` 显示当前阶段、未满足的标准和下一条命令，上下文压缩后同样可用。只有所有工作阶段都已完成且每项标准都有证据时，`cxc loop finish` 才会输出 `LOOP DONE`。如果代理不运行该命令就结束目标，没有任何机制会阻止它。

**设计流程** — 制作新页面时，`dev-design` 先调查同行网站，只取事实，然后走向完全不同的感觉。整个页面像电影一样构思，由滚动来播放：同一个主体贯穿各个场景并真正发生变化，每个场景都重新构图。字体要看着一张图来挑选，图上用多款真实字体排出实际标题。动手之前，先在计划里为三个版本分别定好标题、句子和按钮的位置，三者明显不同。打磨之前，把三个开场的雏形并排比较。之后每个版本都完成开场和紧接的下一幕，全部保留，由人来选择。收尾是单独的一步：把整个滚动过程放在一张图上，写下看起来未完成的地方并修好，再由没有参与制作的代理检查一遍。最后才运行 lint，它的警告不能由制作页面的一方自行放行。小修复不走这个流程。

**应用的实际操作** — 制作应用时，`dev-design` 用八条规则约束点击、输入和返回时发生的事：输入框、键盘、聊天与搜索、底部面板、标题栏、第一条消息和权限请求。每条规则都附有在运行中的应用上做的测试，并链接了出处（[interaction craft](plugins/codexclaw/skills/dev-design/references/build/interaction-craft.md)）。

**后台任务** — `cxc bg run -- <command>` 启动任务，`cxc bg drain` 领取当前会话已完成的结果。任务完成时不会唤醒代理。同一文件夹中其他会话的结果只显示数量，加上 `--adopt` 才会取走。

**Multi-Model Subagents** — 基于角色的调度机制（explorer / reviewer / executor / architect），支持按角色覆盖模型和提示词。配置会跨会话持久保存，主代理用 `cxc subagents get <role>` 读取，并在每次派生时传入。本地 GUI（Vite + React）提供可视化配置；检测到 opencodex 时，还会显示 provider 快捷链接栏。（仪表盘目前需从仓库检出构建，后续版本将随插件打包。）

只有当计划会改变他人依赖的契约、已存储的数据格式、安全边界或模块职责归属，或者用户主动要求时，才会咨询 architect。它在调研之后参与，只有主代理修改或拒绝了它的某项决策时才会再次查看计划。计划由主代理负责，独立 reviewer 的审核仍然必须进行。这是代理遵循的指导，不是运行时强制检查。参见[规划流程](plugins/codexclaw/skills/pabcd/references/phase-plan.md)。

Architect 按当前调度工具的实际参数选择调用方式。若工具暴露 `agent_type: "architect"`，就使用该原生角色。若 V1 没有 `agent_type` 字段，则在 message 或文本 item 中使用 `CXC-ROLE: architect`，附加 `dev`、`dev-architecture` 技能并明确只读任务范围。此逻辑角色无需例外审批或注册，也不代表启用了原生只读沙箱。若工具支持 `agent_type` 但缺少 architect，则须在获得安装授权后运行 `cxc subagents register architect`，并在新会话中确认角色可用；不得改用 explorer/reviewer，也不得在调度时自动注册。设计检查与独立审核仍由不同代理承担。

**Recall** — 在向用户提问前，先从磁盘产物中搜索历史 Codex 对话和 memory store，使上下文在跨会话及压缩后仍可恢复。对话索引位于 `~/.codexclaw/recall/index-v3.sqlite`，每种索引格式使用单独的文件，旧版 codexclaw 无法将其清空。首次搜索时会建立索引。

**Repo Map** — `cxc map <dir>` 用 tree-sitter 解析一个文件夹，列出其中的文件及各文件定义的符号，帮助代理在深入使用 `rg` 前决定先读什么。（需要 `uv`，或已安装 [requirements.txt](plugins/codexclaw/skills/repo-map/scripts/requirements.txt) 中各个包的 Python 3。）

**Skill Search** — `cxc skill search <query>` 可从 cli-jaw-skills（主要来源）、ClawHub 和 Hermes 目录中发现未加载的 skills。使用 `cxc skill show <id>` 可按需加载。

## 安装

两行命令即可完成安装。无需构建、无需 npm install、无需修改配置文件。

```bash
codex plugin marketplace add https://github.com/lidge-jun/codexclaw
codex plugin add codexclaw@codexclaw
```

然后重启 Codex。codexclaw [不注册任何生命周期 hook](https://lidge-jun.github.io/codexclaw/reference/hooks/)，因此无需批准。早期版本的自动拦截已随 hook 一起取消，该页面列出了每一项以及保留下来的内容。既可以直接在聊天中使用，终端界面也随包提供——payload 自带 `cxc` 调度器，代理的 `cxc orchestrate` 命令在任何安装方式下都能运行：

- "显示 PABCD 状态。"
- "Interview me first, then draft a diff-level plan."
- "Plan this with codexclaw PABCD and use multi-model subagents."

<details>
<summary><b>更新 / 卸载 / 可选 CLI</b></summary>

```bash
codex plugin marketplace upgrade codexclaw   # 更新
codex plugin remove codexclaw@codexclaw      # 卸载
```

升级后请重启 Codex。升级时仍打开的会话在重启前会继续使用旧的 hook 列表。
升级到 0.1.1 及以上版本会同时提供 payload CLI（`bin/cxc.mjs`）；已有安装需升级（或重新添加）才能获得新的顶层目录。
然后打开新线程：skills 和 CLI 在会话启动时加载。`cxc --version` 打印正在运行的版本。skills 可能来自比已安装 CLI 更新的机器（在其他机器上启动的 GOAT 线程），因此 skill 可能调用已安装 CLI 没有的动词：`cxc loop pr-record` 需要 0.2.43 及以上，0.2.42 的 CLI 会忽略它写入的记录。请升级该主机；0.2.43 之后的版本遇到比自身更新的动词或记录时，会给出自身版本和此命令。

CLI 分两层。每个安装都自带 payload 调度器，无需配置 PATH；当 `cxc` 不在 PATH 上时，这样运行：

```bash
node "<plugin-root>/bin/cxc.mjs" orchestrate status
```

在 Codex 内请省略 `--session`。在普通终端中，请为 `orchestrate`、`loop` 等 PABCD 命令传入 `--session cli`。

PATH 级 `cxc` 是仓库检出下的可选便利方式（`cxc gui` 也需要它）：

```bash
git clone https://github.com/lidge-jun/codexclaw
alias cxc='node /path/to/codexclaw/bin/codexclaw.mjs'   # 或者：npm link
```

</details>

## 开发安装（dogfooding）

若要一边在 Codex 中运行 codexclaw 一边修改它，请把当前检出以**真实副本**的方式，从以仓库自身为根的
本地 marketplace 安装：

```bash
scripts/dev-install.sh
```

这就是全部配置。脚本会自行把 `codexclaw` marketplace 指向你的检出，即使已发布的 git marketplace
已占用同一名称也是如此——手动添加会失败并提示
`marketplace 'codexclaw' is already added from a different source`。

git 源的 marketplace 会锁定某个提交，因此正在开发中的检出必须使用本地源；否则无论你改动什么，
Codex 都只会加载那个被锁定的快照。

### 为什么不用 symlink

早期的 `scripts/dev-symlink.sh` 会把插件缓存版本目录下的每个子项替换为指向仓库的 symlink，这样无需
重装即可让改动生效。但 Codex 无法可靠地解析这些 symlink 条目，插件可能悄无声息地加载失败，因此该
方式已废弃。当 `dev-install.sh` 在插件缓存中发现任何 symlink 时，会清空整个缓存目录并重新安装。

### 安装实际做了什么

`codex plugin add codexclaw@codexclaw` 会把 payload 复制到
`~/.codex/plugins/cache/codexclaw/codexclaw/<version>/`，并**删除源中已不存在的文件**。因此以相同
版本重新安装是一次真正的重新同步，而不是空操作；这也是为什么重跑脚本就是完整的更新循环，无需提升
manifest 版本号。

| 命令 | 作用 |
|---|---|
| `scripts/dev-install.sh` | 构建组件、必要时重新指向 marketplace、清除残留 symlink、重新安装、清理旧版本目录、运行 doctor |
| `scripts/dev-install.sh --no-build` | 同上但跳过 `npm run build`，适用于仅修改 skills 或文档 |
| `scripts/dev-install.sh --status` | 报告源、manifest 版本、marketplace 根、缓存根与 symlink 数量，不做任何改动 |

### 更新循环

修改 -> `scripts/dev-install.sh` -> **打开新的 Codex 线程**。skills 与 MCP 工具在会话启动时读取，
因此当前线程不会拾取这些改动。

### 验证安装

```bash
VER=$(python3 -c "import json;print(json.load(open('plugins/codexclaw/.codex-plugin/plugin.json'))['version'])")
CACHE=~/.codex/plugins/cache/codexclaw/codexclaw

diff -rq plugins/codexclaw "$CACHE/$VER"   # 安装的 payload 与检出一致
find "$CACHE" -type l | wc -l              # 预期为 0 —— 没有 symlink 残留
node "$CACHE/$VER/bin/cxc.mjs" doctor       # 预期：overall: PASS
```

若要回到发布轨道，移除本地 marketplace 并重新添加 git URL：

```bash
codex plugin remove codexclaw@codexclaw
codex plugin marketplace remove codexclaw
codex plugin marketplace add https://github.com/lidge-jun/codexclaw
```

## 架构

```
plugins/codexclaw/
│
├── bin/cxc.mjs                  payload CLI dispatcher (ships with every install)
│
├── skills/                      23 skill folders
│   ├── dev/                     canonical parent — work classifier, routing, verification gate
│   ├── dev-*/                   11 surface routers (architecture → visualizer)
│   ├── pabcd/                   PABCD workflow phases + attestation
│   ├── loop/                    durable goalplan + completion check
│   ├── interview/               IPABCD requirements discovery
│   ├── search/                  web search + evidence routing ladder
│   ├── recall/                  past-session + memory store search
│   └── repo-map/                tree-sitter structure map
│
├── components/                  9 isolated feature modules (src + dist)
│   ├── pabcd-state/             FSM engine, session files, orchestrate CLI, attest gates
│   ├── subagent-config/         per-role model/prompt store + MCP surface
│   ├── recall/                  disk-artifact search across sessions + memory
│   ├── skill-search/            remote catalog query (jaw / clawhub / hermes)
│   ├── provider-bridge/         read-only opencodex detection
│   ├── messenger-bridge/        Telegram/Discord adapter (cxc serve)
│   ├── bg-wake/                 background jobs (cxc bg)
│   ├── config-guard/            plugin enable/disable/status
│   └── cxc-ops/                 doctor + reset utilities
│
└── gui/                         local dashboard (Vite + React, build from source)
```

_PATH 级 `cxc` 入口（`bin/codexclaw.mjs` + `cli/` 工作区）位于仓库根目录；payload 内的 `bin/cxc.mjs` 调度器在 marketplace 安装中承担同样的命令（`gui` 除外）。_

## Dev Skill Family

每个编码任务都会先划分为 C0-C5，再确定流程深度。父级 `dev` skill 会根据变更领域，将任务路由到对应的特定领域路由器：

| Surface | Router | Also loads |
|---------|--------|------------|
| Backend / API | `dev-backend` | `dev-security` for auth |
| Frontend / UI / design | `dev-design` | direction, copy, build and audit modes in one skill |
| Database / data | `dev-data` | `dev-backend` for migrations |
| Tests / QA | `dev-testing` | `dev-design` for browser QA |
| Security | `dev-security` | surface-specific router |
| Architecture | `dev-architecture` | boundaries and module layout |
| Debugging | `dev-debugging` | surface-specific router |
| DevOps / infra | `dev-devops` | `dev-security` for credentials |
| Code review | `dev-code-reviewer` | `dev-security` + `dev-testing` |
| 图表、视觉文档、HTML/SVG 报告与 PDF | `dev-visualizer` | 导出所需的文档格式负责 skill |

每个路由器都有独立的模块化参考资料，仅在需要时加载，不会预加载；同时继承父级的验证门、规则分类和安全规则。

**设计 skill 下游。** `dev-design` 的参考资料通过固定的改写规则（[rules.mjs](https://github.com/lidge-jun/noslopdesign/blob/main/scripts/lib/rules.mjs)）镜像到 [noslopdesign](https://github.com/lidge-jun/noslopdesign) 的 `noslop-design`。`dev-design` 内的跨 skill 引用只使用 `dev-design`（裸名或带 `cxc-` 前缀）、`` `dev-backend` ``、`` `dev-testing` ``、`` `dev-security` ``、`` `dev-devops` `` 以及 `` `dev` §0.2 `` / `§0.4`；指向 `loop`、`qa`、`dev-visualizer` 或 `kwrite` 的链接需要在那边补一条改写规则。`Source:` 与 `Adapted from` 行保持在行首，且不要重命名该文件夹。此列表之外的写法大多会被遗留检查拦下，阻止该仓库的每周同步并开 issue。

**Visualizer 维护 — 先修复 codexclaw，再移植到 Aside。** 共享功能先在 codexclaw 中修复并验证，再移植到 `aside-visualizer`。只有下游移植合并到交付分支且验收条件得到验证后，才能关闭 Aside issue；保留 Aside 适配器、独立安装和无系统 Chrome 的 PDF 路径。详见[移植流程](plugins/codexclaw/skills/dev-visualizer/reference/port-maintenance.md)。普通产物请求不授权仓库维护、安装、发布或独立循环；按产物选择 `draft`、`standard` 或 `publication` 验证档位。

## CLI

```bash
cxc orchestrate P|A|B|C|D|status|reset   # PABCD phase control
cxc loop status                           # current position and next command
cxc loop finish                           # LOOP DONE, or the reasons it is not
cxc loop <verb>                           # durable goalplan: init/show/validate/steer/ready and more
cxc scan record                           # record interview questions, answers and scan rounds
cxc bg run|list|get|cancel|drain          # background jobs
cxc map <dir>                             # tree-sitter structure map
cxc skill search <query>                  # remote skill discovery
cxc skill show <id>                       # load a discovered skill
cxc help                                  # command reference
```

在没有 PATH 级 `cxc` 的 marketplace 安装中，同样的命令通过 `node "<plugin-root>/bin/cxc.mjs" <verb>` 运行。

## 生态系统

codexclaw 是参考实现。其方法论和 skills 已移植到以下项目中；这些版本与代理无关，也不依赖插件：

| Repo | Role |
|------|------|
| [pabcd_initiative](https://github.com/lidge-jun/pabcd_initiative) | Methodology spec + docs-site + agent-neutral skill set |
| [cli-jaw](https://github.com/lidge-ai/cli-jaw) | Boss/employee agent harness with skills_ref submodule |
| [ima2-gen](https://github.com/lidge-ai/ima2-gen) | Image generation tool with ima2-front/ima2-uiux skills |
| [noslopdesign](https://github.com/lidge-jun/noslopdesign) | Standalone `dev-design` as `noslop-design` (0.3; `noslop-frontend` / `noslop-uiux` are redirects), synced weekly from here |

## 文档

插件文档：**[lidge-jun.github.io/codexclaw](https://lidge-jun.github.io/codexclaw/)**

开发安装与 dogfooding 循环：**[Dogfood & Dev Install](https://lidge-jun.github.io/codexclaw/development/dogfood-dev-install/)**

方法论与研究来源见 **[lidge-jun.github.io/pabcd_initiative](https://lidge-jun.github.io/pabcd_initiative/)**，涵盖 skill 架构、委派经济性、循环契约、devlog 记录，以及由 arXiv 论文支持的主张账本。

## 贡献

Pull request 请提交到 `dev` 集成分支；`main` 仅通过维护者提升更新，并承载正式发布。

开发环境、检查和提交规则见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按 [SECURITY.md](SECURITY.md) 中的方式报告。

## 许可证

[MIT](LICENSE)。版权、上游来源及第三方代码范围见 [NOTICE.md](NOTICE.md)。

第三方组件：RepoMapper（MIT，Pete Davis）和 Aider tree-sitter queries（Apache-2.0）。详见 [`NOTICE.md`](plugins/codexclaw/skills/repo-map/scripts/NOTICE.md)。
