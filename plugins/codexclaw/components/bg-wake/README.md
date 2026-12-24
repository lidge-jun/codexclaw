# bg-wake

백그라운드 작업 레지스트리다. 명령을 분리해서 실행하고, 끝난 결과를 `cxc bg drain`으로 받아간다.

작업이 끝나도 에이전트를 깨우지 않는다. 결과는 작업을 시작한 세션이 `drain`을 실행할 때까지 기다린다. 컴포넌트 이름은 예전 동작에서 왔다.

## 쓰는 법

```
cxc bg run --note "야간 빌드" -- npm run build     # 즉시 id 반환, 턴을 붙잡지 않음
cxc bg drain                                       # 이 세션의 끝난 작업을 받아가고 전달 표시
cxc bg list                                        # 이 디렉터리의 모든 작업
cxc bg get <id> --tail 40                          # 상태와 출력 꼬리
cxc bg cancel <id>
```

goal 턴을 시작할 때 `cxc bg drain`을 실행한다. 한 번에 최대 5개를 돌려주고, 더 남아 있으면 다시 실행하라고 알린다. 전달한 작업은 다시 나오지 않는다. 기록과 출력은 `list`와 `get`으로 계속 볼 수 있다.

## 세션과 디렉터리

- Codex 안에서는 `CODEX_THREAD_ID`로 세션을 정한다. 일반 터미널에서는 `--session <id>`를 준다.
- `drain`은 부른 세션의 작업만 돌려준다. 같은 디렉터리에 있는 다른 세션의 끝난 작업은 개수와 가져오는 명령만 알려준다.
- `cxc bg drain --adopt`는 다른 세션의 작업도 가져오고 `(adopted)`를 붙인다. 가져온 작업은 원래 세션에 전달되지 않는다. 그 세션이 끝났다는 것을 알 때만 쓴다.
- 작업은 `bg run`을 실행한 디렉터리에 남는다. 링크된 워크트리에서는 그 자리에서 `cxc bg drain --cwd <세션 상태가 있는 디렉터리>`를 실행한다.
- 서브에이전트가 시작한 작업은 서브에이전트의 id로 기록되고, 서브에이전트는 `drain`을 쓸 수 없다. `cxc bg run`은 메인 세션에서 쓴다. 이미 서브에이전트가 시작한 작업은 메인 세션이 `--adopt`로 받는다.
- `--json`은 `delivered`, `text`, `others`(다른 세션의 끝난 작업 수), `adoptCommand`를 돌려준다.

## 설계 메모

**데몬이 없다.** 상주 감시 프로세스를 두지 않는다. POSIX에서는 `cxc bg run`이 띄우는 셸이 자기 종료 코드를 `<id>.exit`에 직접 쓴다. Windows에서는 작업당 Node 헬퍼 하나가 그 일을 한다. 읽는 쪽이 그 파일과 PID 생존으로 상태를 판정한다.

**Codex 내부에 붙지 않는다.** `unified_exec` 세션이나 서브에이전트 스레드를 들여다보지 않는다. 자기가 띄운 프로세스만 안다.

**다른 컴포넌트는 `pabcd-state`만 참조한다.** 세션 확인과 출력할 `--cwd` 인용에 그 컴포넌트의 빌드 결과를 쓴다. 이 컴포넌트를 참조하는 컴포넌트는 없다.

처음 설계와 계약은 `devlog/_plan/260909_bg_wake_component/`에 있다. 지금의 전달 방식은 `devlog/_plan/261224_hookless_loop/030_remove_hooks.md`를 따른다.

## 알려진 한계

Windows 경로는 2026-09-10에 실제 Windows 머신(10.0.26200)에서 측정했다. 근거는 `devlog/_plan/260909_bg_wake_component/030_windows_validation.md`.

- **Windows에서 cmd 내장 명령은 직접 실행되지 않는다.** `cxc bg run -- echo hi`는 실패로 끝난다. `cxc bg run -- cmd /c echo hi`로 감싸면 출력과 종료 코드 모두 정상이다. 헬퍼가 argv를 CreateProcess로 바로 넘기기 때문이다.
- 없는 실행 파일은 종료 코드 127로 기록된다.
- Windows에서 기록되는 pid는 셸이 아니라 헬퍼의 것이다. `cancel`은 헬퍼를 죽인다. 측정한 실행에서는 자식도 함께 멈췄지만, 그 측정이 OpenSSH 세션에서 이뤄져 잡 오브젝트가 개입했을 수 있다. **대화형 로컬 세션은 확인하지 않았다.**
- `drain`은 결과를 출력하기 전에 전달 표시를 남긴다. 그 사이에 프로세스가 죽으면 다음 `drain`에 나오지 않는다. `cxc bg list`와 `cxc bg get`으로 찾을 수 있다.
- `.codexclaw/bg/`는 `cxc reset --state`로 지워지지 않는다. `cxc reset --all`에서만 사라진다.
