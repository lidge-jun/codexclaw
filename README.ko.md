[English](README.md) | **한국어** | [中文](README.zh.md)

<p align="center">
  <img src="docs-site/public/logo.png" alt="codexclaw" width="140" />
</p>

<h1 align="center">codexclaw</h1>

<p align="center">
  <strong>OpenAI Codex</strong>에 개발 원칙과 멀티 모델 서브에이전트를 더하는<br>
  올인원 플러그인
</p>

<p align="center">
  <a href="https://github.com/lidge-jun/codexclaw/actions/workflows/ci.yml"><img src="https://github.com/lidge-jun/codexclaw/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/tests-2%2C244-brightgreen" alt="2,244 tests">
  <img src="https://img.shields.io/badge/skills-23-blue" alt="23 skills">
  <img src="https://img.shields.io/badge/hooks-0-blue" alt="0 hooks">
  <a href="https://lidge-jun.github.io/codexclaw/"><img src="https://img.shields.io/badge/docs-codexclaw-black" alt="Documentation"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT"></a>
</p>

워크플로 아이디어는 [OMO / oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent)를 참고했다. 일부 구성요소는 당시 MIT로 공개된 LazyCodex/OMO를 수정해 사용하며, [저작권·원본 커밋·변경 내역](NOTICE.md)을 명시한다. CodexClaw는 OMO의 공식 배포판이 아닌 별도 프로젝트다.

---

codexclaw는 Codex 런타임을 체계적인 개발 환경으로 바꾼다. 별도의 에이전트 하네스를 제공하지 않고 스킬, 명령줄 도구, 컴포넌트를 `codex`에 직접 얹는다. 기본 런타임에 없는 구조화된 워크플로, 코딩 원칙, 멀티 모델 오케스트레이션을 이 방식으로 추가한다.

## 주요 기능

**Dev Skill Family** — 표준 부모 스킬(`dev`)이 관리하는 10개 작업 영역별 라우터(`dev-architecture`, `dev-backend`, `dev-design`, `dev-testing`, `dev-security`, `dev-debugging`, `dev-data`, `dev-devops`, `dev-code-reviewer`, `dev-visualizer`)로 구성된다. 모든 라우터는 부모 스킬의 규칙 등급, 검증 게이트, 안전 규칙을 물려받는다.

**PABCD Workflow** — Plan / Audit / Build / Check / Done을 증명 기반 전환 게이트가 있는 파일 기반 FSM으로 구현했다. `cxc orchestrate` 명령으로 단계를 진행하며, 각 전환에는 구조화된 근거가 붙는다. 영속적인 goalplan 원장이 여러 사이클에 걸쳐 작업 단계, 성공 기준, 수집한 증거를 추적한다.

```
IDLE ── P ── A ── B ── C ── D ── IDLE
       │    │    │
      gate  gate gate
       └────┴────┴──── I (Interview, context preserved)
```

**조사부터 하는 루프** — `$cxc-loop`를 요청하면 에이전트가 목표를 끝낼 때까지 PABCD 사이클을 이어 간다. 계획을 세우기 전에 먼저 조사한다. 보통 계획은 읽기 전용 조사 두 갈래를 한꺼번에 보내고, 깊은 조사가 필요한 계획은 서너 갈래를 보낸다. 쉽게 되돌릴 수 있는 작은 수정은 조사를 건너뛰는 이유를 한 문장으로 적는다. 조사는 비용이 낮은 explorer 서브에이전트가 맡고, Aside가 설치돼 있으면 백그라운드에서 Aside를 쓸 수도 있다. `P>A`는 조사 항목이 없는 계획을 거절한다. 기록이 있고 빠진 항목이 없는지만 확인하며, 출처를 실제로 읽었는지는 알 수 없다. 자세한 내용은 [조사 게이트](plugins/codexclaw/skills/pabcd/references/research-gate.md)에 있다.

다음 턴은 Codex의 네이티브 목표가 시작한다. `cxc loop status`는 현재 단계, 아직 충족하지 못한 기준, 다음 명령을 보여 주며 컨텍스트가 압축된 뒤에도 쓸 수 있다. `cxc loop finish`는 모든 작업 단계가 끝나고 모든 기준에 증거가 있을 때만 `LOOP DONE`을 출력한다. 에이전트가 이 명령을 실행하지 않고 목표를 끝내더라도 막는 장치는 없다.

**디자인 과정** — 새 페이지를 만들 때 `dev-design`은 먼저 같은 업종의 사이트에서 사실만 조사하고, 그 사이트들과는 전혀 다른 느낌으로 간다. 페이지 전체를 영화처럼 구성하고 스크롤이 그 영화를 재생한다. 한 가지 대상이 장면마다 이어지면서 실제로 변하고, 장면마다 화면 구성을 새로 짠다. 서체는 실제 제목을 여러 서체로 써 본 그림 한 장을 보고 고른다. 만들기 전에 시안 세 개의 제목, 문장, 버튼 자리를 서로 확연히 다르게 정해 둔다. 다듬기 전의 첫 화면 세 개를 나란히 놓고 비교한 다음, 각각 첫 장면과 다음 장면까지 완성해 모두 남겨 두고, 선택은 사람이 한다. 마감은 따로 정해 둔 단계다. 스크롤 전체를 한 장에 모아 놓고, 덜 된 곳을 목록으로 적어 고치고, 페이지를 만들지 않은 에이전트가 한 번 더 본다. 린트는 마지막에 돌리고, 린트가 낸 경고는 페이지를 만든 쪽이 스스로 넘길 수 없다. 작은 수정에는 이 과정을 거치지 않는다.

**앱을 직접 써 볼 때** — 앱을 만들 때 `dev-design`은 사람이 누르고, 입력하고, 뒤로 갈 때 지킬 규칙 여덟 가지를 따른다. 입력창, 키보드, 채팅과 검색, 시트, 헤더, 첫 메시지, 권한 요청에 관한 규칙이다. 규칙마다 실행 중인 앱에서 해 볼 테스트가 있고 출처가 링크되어 있다([interaction craft](plugins/codexclaw/skills/dev-design/references/build/interaction-craft.md)).

**백그라운드 작업** — `cxc bg run -- <command>`로 작업을 시작하고 `cxc bg drain`으로 현재 세션의 끝난 결과를 받는다. 작업이 끝나도 에이전트를 깨우지 않는다. 같은 폴더에 있는 다른 세션의 결과는 개수만 알려 주며 `--adopt`를 붙여야 가져온다.

**Multi-Model Subagents** — 역할 기반 디스패치(explorer / reviewer / executor / architect)를 제공하며 역할마다 모델과 프롬프트를 따로 지정할 수 있다. 설정은 세션이 끝나도 유지되며 메인 에이전트가 `cxc subagents get <role>`로 읽어 스폰할 때마다 전달한다. 로컬 GUI(Vite + React)에서 설정을 시각적으로 관리할 수 있고, opencodex를 감지하면 프로바이더 링크 바도 표시한다. (대시보드는 지금은 리포 체크아웃에서 빌드해 쓰고, 후속 릴리스에 번들한다.)

Architect는 다른 코드가 의존하는 계약, 저장된 데이터 형식, 보안 경계, 모듈의 책임 소재 가운데 하나를 바꾸는 계획이거나 사용자가 요청했을 때만 참여한다. 조사가 끝난 뒤에 의견을 내고, 메인이 그 결정을 고치거나 거절했을 때만 계획을 다시 본다. 계획은 메인이 책임지며, 독립 reviewer의 감사는 그대로 거친다. 이는 에이전트가 따르는 지침이며 런타임이 강제하지 않는다. [계획 흐름](plugins/codexclaw/skills/pabcd/references/phase-plan.md)을 참고한다.

Architect는 현재 호출 도구가 지원하는 형식에 맞춰 사용한다. `agent_type: "architect"`가 있으면 해당 네이티브 역할을 쓴다. `agent_type` 필드가 없는 V1에서는 message나 텍스트 item에 `CXC-ROLE: architect`를 넣고 `dev`·`dev-architecture` 스킬과 읽기 전용 작업 범위를 명시한다. 이 논리 역할은 예외 승인이나 등록이 필요 없으며, 네이티브 읽기 전용 샌드박스를 선택했다는 뜻은 아니다. `agent_type`은 있지만 architect가 없는 도구에서는 승인된 `cxc subagents register architect` 실행 후 새 세션에서 역할을 확인한다. explorer/reviewer로 바꾸거나 호출 중 자동 등록하지 않는다. 설계 검토와 독립 감사는 별도로 수행한다.

**Recall** — 사용자에게 다시 묻기 전에 디스크 아티팩트에서 과거 Codex 대화와 메모리 저장소를 검색한다. 세션이 바뀌거나 컨텍스트가 압축돼도 이전 맥락을 이어 간다. 대화 색인은 `~/.codexclaw/recall/index-v3.sqlite`에 있다. 색인 형식마다 파일이 따로 있어 오래된 codexclaw가 비울 수 없다. 첫 검색 때 색인을 만든다.

**Repo Map** — `cxc map <dir>`는 폴더를 tree-sitter로 파싱해 파일마다 정의된 심볼을 보여 준다. 에이전트가 `rg`로 깊이 파고들기 전에 무엇을 읽을지 고를 수 있다. (`uv`가 있거나, Python 3에 [requirements.txt](plugins/codexclaw/skills/repo-map/scripts/requirements.txt)의 패키지가 설치돼 있어야 한다.)

**Skill Search** — `cxc skill search <query>`는 cli-jaw-skills(기본), ClawHub, Hermes 카탈로그에서 비활성 스킬을 찾는다. `cxc skill show <id>`로 필요한 스킬을 불러온다.

## 설치

두 줄이면 설치 끝. 빌드도, npm install도, 설정 파일 수정도 없다.

```bash
codex plugin marketplace add https://github.com/lidge-jun/codexclaw
codex plugin add codexclaw@codexclaw
```

설치 후 Codex를 재시작한다. codexclaw는 [수명 주기 훅을 등록하지 않으므로](https://lidge-jun.github.io/codexclaw/reference/hooks/) 승인할 것이 없다. 이전 버전의 자동 차단은 훅과 함께 사라졌으며, 무엇이 사라지고 무엇이 남았는지는 이 링크의 문서에 정리했다. 채팅에서 바로 쓸 수 있고, 터미널 표면도 같이 배송된다 — 페이로드에 자체 `cxc` 디스패처가 들어 있어 에이전트의 `cxc orchestrate` 명령이 모든 설치에서 동작한다:

- "PABCD 상태를 보여 줘."
- "Interview me first, then draft a diff-level plan."
- "Plan this with codexclaw PABCD and use multi-model subagents."

<details>
<summary><b>업데이트 / 제거 / 선택적 CLI</b></summary>

```bash
codex plugin marketplace upgrade codexclaw   # 업데이트
codex plugin remove codexclaw@codexclaw      # 제거
```

업그레이드한 뒤에는 Codex를 재시작한다. 업그레이드할 때 열려 있던 세션은 재시작하기 전까지 예전 훅 목록을 그대로 쓴다.
0.1.1 이상으로 업그레이드하면 페이로드 CLI(`bin/cxc.mjs`)가 함께 배송된다. 기존 설치는 업그레이드(또는 재설치)해야 새 최상위 디렉터리를 받는다.
그다음 새 스레드를 연다. 스킬과 CLI는 세션이 시작될 때 읽힌다. `cxc --version`이 실행 중인 빌드를 출력한다. 스킬은 설치된 CLI보다 새 기기에서 올 수 있으므로(다른 기기에서 시작한 GOAT 스레드) 설치된 CLI에 없는 동사를 스킬이 부를 수 있다. `cxc loop pr-record`는 0.2.43 이상이 필요하고, 0.2.42 CLI는 그 기록을 읽지 않는다. 그 호스트를 업그레이드한다. 0.2.43 이후 빌드는 자신보다 새 동사나 기록을 만나면 버전과 이 명령을 함께 알려 준다.

CLI는 두 층이다. 모든 설치에 페이로드 디스패처가 들어 있어 PATH 설정이 필요 없다. `cxc`가 PATH에 없으면 이렇게 실행한다:

```bash
node "<plugin-root>/bin/cxc.mjs" orchestrate status
```

Codex 안에서는 `--session`을 생략한다. 일반 터미널에서는 `orchestrate`, `loop` 같은 PABCD 명령에 `--session cli`를 붙인다.

PATH 수준 `cxc`는 리포 체크아웃에서 쓰는 선택 사항이다(`cxc gui`도 여기서 열린다):

```bash
git clone https://github.com/lidge-jun/codexclaw
alias cxc='node /path/to/codexclaw/bin/codexclaw.mjs'   # 또는: npm link
```

</details>

## 개발 설치 (도그푸딩)

codexclaw를 Codex 안에서 돌리면서 고치려면, 작업 중인 체크아웃을 리포 자체를 루트로 삼는 로컬
마켓플레이스에서 **실제 복사본**으로 설치한다.

```bash
scripts/dev-install.sh
```

설정은 이게 전부다. `codexclaw` 마켓플레이스를 체크아웃 쪽으로 돌리는 일은 스크립트가 알아서 한다.
이미 배포용 git 마켓플레이스가 같은 이름을 쓰고 있어도 마찬가지다. 손으로 등록하면
`marketplace 'codexclaw' is already added from a different source`로 막힌다.

git 소스 마켓플레이스는 특정 커밋에 고정된다. 그래서 한창 고치는 중인 체크아웃은 로컬 소스로
잡아야 한다. 안 그러면 뭘 편집하든 Codex는 고정된 스냅샷만 계속 읽는다.

### symlink를 안 쓰는 이유

예전 `scripts/dev-symlink.sh`는 플러그인 캐시 버전 디렉터리의 각 항목을 리포로 향하는 symlink로
바꿔서 재설치 없이 편집이 바로 반영되게 했다. 그런데 Codex가 그 symlink 항목을 안정적으로 풀지
못해서 플러그인이 조용히 로드에 실패할 수 있다. 그래서 그 방식은 접었다. `dev-install.sh`는 캐시에
symlink가 하나라도 남아 있으면 캐시 디렉터리를 통째로 지우고 새로 설치한다.

### 설치가 실제로 하는 일

`codex plugin add codexclaw@codexclaw`는 페이로드를
`~/.codex/plugins/cache/codexclaw/codexclaw/<version>/`으로 복사하고, **소스에서 사라진 파일은
캐시에서도 지운다**. 그래서 같은 버전으로 다시 설치해도 아무 일도 안 일어나는 게 아니라 진짜로
동기화된다. 스크립트를 다시 돌리는 게 업데이트 루프의 전부이고, 매니페스트 버전을 올릴 필요도 없다.

| 명령 | 하는 일 |
|---|---|
| `scripts/dev-install.sh` | 컴포넌트 빌드, 마켓플레이스가 어긋났으면 다시 지정, 남은 symlink 제거, 재설치, 옛 버전 디렉터리 정리, doctor 실행 |
| `scripts/dev-install.sh --no-build` | `npm run build` 없이 나머지만. 스킬·문서만 고쳤을 때 |
| `scripts/dev-install.sh --status` | 소스, 매니페스트 버전, 마켓플레이스 루트, 캐시 루트, symlink 개수를 보여주고 아무것도 바꾸지 않는다 |

### 업데이트 루프

편집 -> `scripts/dev-install.sh` -> **새 Codex 스레드 열기**. 스킬과 MCP 도구는 세션이 시작할 때
읽히기 때문에 지금 있는 스레드에는 변경이 반영되지 않는다.

### 설치 검증

```bash
VER=$(python3 -c "import json;print(json.load(open('plugins/codexclaw/.codex-plugin/plugin.json'))['version'])")
CACHE=~/.codex/plugins/cache/codexclaw/codexclaw

diff -rq plugins/codexclaw "$CACHE/$VER"   # 설치본이 체크아웃과 같은지
find "$CACHE" -type l | wc -l              # 0이어야 한다 — symlink가 남지 않았는지
node "$CACHE/$VER/bin/cxc.mjs" doctor       # overall: PASS 여야 한다
```

배포 트랙으로 돌아가려면 로컬 마켓플레이스를 지우고 git URL을 다시 등록한다.

```bash
codex plugin remove codexclaw@codexclaw
codex plugin marketplace remove codexclaw
codex plugin marketplace add https://github.com/lidge-jun/codexclaw
```

## 아키텍처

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

_PATH 수준 `cxc` 진입점(`bin/codexclaw.mjs` + `cli/` 워크스페이스)은 리포 루트에 있고, 페이로드의 `bin/cxc.mjs` 디스패처가 마켓플레이스 설치에서 같은 명령(단 `gui` 제외)을 담당한다._

## Dev Skill Family

모든 코딩 작업은 작업 절차의 깊이를 정하기 전에 C0-C5 등급으로 분류한다. 부모 `dev` 스킬은 변경 영역에 맞는 라우터로 작업을 연결한다.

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
| 다이어그램, 시각 문서, HTML/SVG 보고서, PDF | `dev-visualizer` | 내보내기에 필요한 문서 포맷 담당 스킬 |

각 라우터는 필요할 때만 불러오는 자체 모듈형 참고 자료를 갖추고 있으며, 부모 스킬의 검증 게이트, 규칙 등급, 안전 규칙을 물려받는다.

**디자인 스킬 다운스트림.** `dev-design`의 레퍼런스는 고정된 치환 규칙([rules.mjs](https://github.com/lidge-jun/noslopdesign/blob/main/scripts/lib/rules.mjs))으로 [noslopdesign](https://github.com/lidge-jun/noslopdesign)에 `noslop-design`으로 복제된다. `dev-design` 안의 다른 스킬 참조는 `dev-design`(맨이름 또는 `cxc-` 접두), `` `dev-backend` ``, `` `dev-testing` ``, `` `dev-security` ``, `` `dev-devops` ``, `` `dev` §0.2 `` / `§0.4`만 쓰고, `loop`, `qa`, `dev-visualizer`, `kwrite`로 가는 링크는 그쪽 치환 규칙도 함께 추가한다. `Source:`·`Adapted from` 줄은 줄 맨 앞에 두고 폴더 이름은 바꾸지 않는다. 이 밖의 형태는 대부분 잔여물 검사에 걸려 그 저장소의 주간 동기화가 멈추고 이슈가 열린다.

**비주얼라이저 유지보수 — codexclaw 수정 후 Aside 이식.** 공통 기능은 codexclaw에서 먼저 수정하고 검증한다. 이후 `aside-visualizer`에 이식하고, 그 저장소의 납품 브랜치에 병합한 뒤 완료 조건을 검증해야 Aside 이슈를 닫는다. Aside 전용 어댑터와 독립 설치·Chrome 없는 PDF 경로는 보존한다. 자세한 순서는 [이식 절차](plugins/codexclaw/skills/dev-visualizer/reference/port-maintenance.md)에 적었다. 일반 산출물 요청이 저장소 수정·설치·공개·별도 루프까지 허용하는 것은 아니다. 산출물의 검증 깊이는 `draft`, `standard`, `publication` 중에서 고른다.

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

PATH에 `cxc`가 없는 마켓플레이스 설치에서는 같은 명령을 `node "<plugin-root>/bin/cxc.mjs" <verb>`로 실행한다.

## 생태계

codexclaw는 참조 구현이다. 방법론과 스킬은 에이전트에 종속되지 않고 플러그인 의존성도 없는 형태로 다음 프로젝트에 이식됐다.

| Repo | Role |
|------|------|
| [pabcd_initiative](https://github.com/lidge-jun/pabcd_initiative) | Methodology spec + docs-site + agent-neutral skill set |
| [cli-jaw](https://github.com/lidge-ai/cli-jaw) | Boss/employee agent harness with skills_ref submodule |
| [ima2-gen](https://github.com/lidge-ai/ima2-gen) | Image generation tool with ima2-front/ima2-uiux skills |
| [noslopdesign](https://github.com/lidge-jun/noslopdesign) | Standalone `dev-design` as `noslop-design` (0.3; `noslop-frontend` / `noslop-uiux` are redirects), synced weekly from here |

## 문서

플러그인 문서: **[lidge-jun.github.io/codexclaw](https://lidge-jun.github.io/codexclaw/)**

개발 설치와 도그푸딩 루프: **[Dogfood & Dev Install](https://lidge-jun.github.io/codexclaw/development/dogfood-dev-install/)**

방법론과 연구 출처는 **[lidge-jun.github.io/pabcd_initiative](https://lidge-jun.github.io/pabcd_initiative/)**에서 다룬다 — 스킬 아키텍처, 위임 비용, 루프 계약, devlog 기록, arXiv 근거가 있는 주장 원장.

## 기여

Pull request는 `dev` 통합 브랜치로 보낸다. `main`은 메인테이너의 승격으로만 움직이며 릴리스를 담당한다.

개발 환경, 검사, 커밋 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md)에 있다. 보안 문제는 [SECURITY.md](SECURITY.md)에 적힌 방법으로 알린다.

## 라이선스

[MIT](LICENSE). 저작권·원본 출처·외부 코드 적용 범위는 [NOTICE.md](NOTICE.md)에 명시한다.

서드파티: RepoMapper(MIT, Pete Davis), Aider tree-sitter 쿼리(Apache-2.0). 자세한 내용은 [`NOTICE.md`](plugins/codexclaw/skills/repo-map/scripts/NOTICE.md)를 참고한다.
