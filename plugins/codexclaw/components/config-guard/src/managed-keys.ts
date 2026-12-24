/**
 * managed-keys.ts — the closed list of non-feature config.toml keys codexclaw will edit.
 *
 * Two vocabularies stay separate on purpose:
 *   - DECLARED_FEATURES (features.ts) — booleans inside [features], written by the
 *     official `codex features enable` CLI.
 *   - CONFIG_MANAGED_KEYS (here) — scalars in other tables, written by toml-edit.ts
 *     because no persisted CLI setter exists for them.
 *
 * 260829 정정 — 불변식의 범위를 좁힌다. 초고는 근거를 "사용자가 소유한 부수효과 있는
 * 스위치를 절대 대신 켜지 않는다"로 적었는데, 그 서술은 실제 동작과 모순이다. `cxc enable`
 * 은 [features] boolean 세 개를 켠다.
 * 두 어휘를 가르는 기준은 TOML 테이블 이름이 아니라 이것이다 — codexclaw 없이도 의미가
 * 있는 스위치인가.
 *
 *   - DECLARED_FEATURES: codexclaw 가 동작하기 위해 필요하다고 선언한 플래그. 효과가
 *     codexclaw 안에서 끝나고, 되돌리기는 매니페스트가 보장한다. 설치가 켠다.
 *   - CONFIG_MANAGED_KEYS: 효과가 codexclaw 밖까지 미치는 스위치.
 *     `memories.dedicated_tools` 는 메모리 파이프라인 전체를 바꾸고, 그건 codexclaw 를
 *     지우더라도 사용자가 계속 안고 가는 결과다.
 *
 * features.ts 가 multi_agent_v2 를 비선언으로 남긴 것도 같은 기준이다 — codexclaw 는 V1
 * 로도 동작하므로 그건 "필요한 플래그"가 아니다.
 *
 * 260909 — `memories.dedicated_tools` 가 판별식을 통과한다. autoEnable 은 더 이상 리터럴
 * `false` 가 아니라 엔트리별 boolean 이다. 목록의 성격은 그대로다(효과가 밖으로 나가는
 * 스위치들), 다만 개별 엔트리가 스스로 근거를 대면 설치가 켤 수 있다.
 *
 * 근거. 260829 가 이 키를 막은 이유는 "지우더라도 남는 결과"였고, 남는 결과의 실체는 딱
 * 하나 — 모델이 제멋대로 부른 `memories.add_ad_hoc_note` 가 만든 노트 파일이다. 그 파일은
 * `~/.codex/memories/extensions/ad_hoc/notes/` 에 남아 이후 모든 세션의 메모리 요약에
 * 들어간다. 260909 는 요청 없는 메모리 쓰기를 거부하던 PreToolUse 게이트를 근거로 이 키를
 * 켰다. 그 게이트는 261224 에서 삭제됐다(아래).
 *
 * 원복. 설치가 켠 키는 activate.ts 가 `tableKeys` 에 설치 이전 값과 함께 기록하고,
 * deactivate.ts 가 그 값으로 되돌린다(없던 키는 줄째로 지운다). 원복은 `cxc disable` 을 거쳐야
 * 하고, 플러그인 디렉터리를 그냥 지우면 키만 남는다. 그건 이 목록의 모든 항목과 [features]
 * 플래그가 이미 공유하는 한계다.
 *
 * 261224 — codexclaw 는 이제 lifecycle hook 을 등록하지 않으므로 요청 없는 메모리 쓰기를 막는
 * 장치가 없다. 남은 것은 명시 요청이 있을 때만 쓰라는
 * 스킬 지침과 선택적인 사용자 권한 프로필이다. autoEnable 값은 그대로 두었고 소유자가 다시
 * 판단할 항목이다. caution 이 이 상태를 사용자에게 알린다.
 */

export interface ManagedKey {
  table: string;
  key: string;
  /**
   * True when `cxc enable` may write this key itself. Decided per ENTRY, never for the
   * list as a whole: membership here still means "the effect reaches past codexclaw",
   * so each key has to earn auto-enable on its own evidence (see the 260909 note above).
   */
  autoEnable: boolean;
  /**
   * The side effect, in the user's view. Printed before an explicit `cxc config set`
   * write, and printed by `cxc enable` for a key installation turned on by itself.
   */
  caution: string;
}

export const CONFIG_MANAGED_KEYS: readonly ManagedKey[] = [
  {
    table: "memories",
    key: "dedicated_tools",
    autoEnable: true,
    caution:
      "This opens four tools, memories/{list,read,search,add_ad_hoc_note}. " +
      "add_ad_hoc_note writes new notes to memory, and codexclaw does not block a write nobody asked for. " +
      "Only the skill instructions require an explicit request. " +
      "Installation turns this key on, and 'cxc disable' restores the earlier value.",
  },
];

/** "<table>.<key>" — the id used by the CLI and by the install manifest. */
export function managedKeyId(entry: Pick<ManagedKey, "table" | "key">): string {
  return `${entry.table}.${entry.key}`;
}

/** The subset installation is allowed to write on its own. */
export function autoEnabledManagedKeys(): ManagedKey[] {
  return CONFIG_MANAGED_KEYS.filter((entry) => entry.autoEnable);
}

/** Look up a managed key by its dotted id. Null when it is not on the list. */
export function findManagedKey(id: string): ManagedKey | null {
  const wanted = id.trim();
  return CONFIG_MANAGED_KEYS.find((entry) => managedKeyId(entry) === wanted) ?? null;
}
