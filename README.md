# Vanilla JS로 구현한 Virtual DOM: 댓글 목록 적용과 재검증

> Virtual DOM 파이프라인(`createElement → render → diff → patch`)을 라이브러리 없이 구현하고, 운동 커뮤니티 서비스(FitMate)의 **댓글 목록**에 적용한 프로젝트
> 
> 적용 후 실측에서 VDOM 버전의 DOM mutation이 기존 코드보다 많은 문제 발견. 원인 분석, 수정, 재측정 과정을 정리한 저장소

## 결과 요약

댓글 5개 상태에서 동작 1회 실행 시 mutation 횟수

| 시나리오 | VDOM 적용 전 | VDOM 적용 후 (개선 전) | VDOM 적용 후 (현재) |
| --- | :---: | :---: | :---: |
| 등록 | 2 | 14 | 14 |
| 삭제 (중간 댓글) | 2 | 10 | **2** |
| 수정 | 3 | 3 | 3 |

- **삭제**: 이동 판정을 `lastPlacedIndex` 방식으로 변경해 10회 → 2회로 감소. 직접 DOM을 조작하던 기존 코드와 동일한 수준
- **등록**: 여전히 14회. 원인은 `patch` 단계의 재정렬 방식 ([남은 과제](#남은-과제) 참고)
- 댓글 수 텍스트, 버튼 문구 변경 등 목록 밖의 mutation도 포함한 횟수

## 목차

1. [왜 만들었나](#왜-만들었나)
2. [동작 구조](#동작-구조)
3. [댓글 목록에 적용하기](#댓글-목록에-적용하기)
4. [문제 해결 과정](#문제-해결-과정)
5. [측정 방법](#측정-방법)
6. [남은 과제](#남은-과제)
7. [배운 점](#배운-점)
8. [실행 방법](#실행-방법)
9. [폴더 구조](#폴더-구조)

## 왜 만들었나

**목표**: React가 화면을 갱신하는 원리를 직접 구현하며 이해

**댓글 목록을 고른 이유**

- 서버에서 받은 배열로 그리는 동적 리스트라 `key`의 역할 확인에 적합
- 등록, 수정, 삭제가 모두 있어 다양한 갱신 상황 확인 가능

**제외 범위**: 전체 페이지 전환, 라우터, `useState` 등

## 동작 구조

```text
[최초 1회]
createElement()  →  VNode 생성 (순수 JS 객체)
render()         →  VNode를 실제 DOM으로 변환

[상태가 바뀔 때마다]
createElement()  →  새 VNode 생성
diff()           →  이전 VNode와 비교해 변경 사항 계산 (DOM은 건드리지 않음)
patch()          →  변경 사항만 실제 DOM에 반영
```

| 함수 | 역할 |
| --- | --- |
| `createElement` | `{ type, props, children }` 생성. 중첩 배열을 펼치고 `null`, `undefined`, boolean을 제거 |
| `render` | VNode를 재귀적으로 실제 DOM으로 변환. `on*`은 이벤트 리스너로, `key`는 `data-key` 속성으로 처리 |
| `diff` | 두 VNode를 비교해 `CREATE`, `REMOVE`, `REPLACE`, `TEXT`, `UPDATE` 중 하나를 반환 (텍스트가 같으면 `null`) |
| `diffChildren` | 이전 자식을 `key` 기준 `Map`에 담아 매칭하고, 생성·삭제·이동 여부를 판정 |
| `patch` | `diff` 결과를 실제 DOM에 반영. 내부에서 `patchProps`, `patchChildren` 호출 |

### key가 필요한 이유

- index는 항목이 아니라 배열 안의 **자리**를 가리키는 값
- 중간 항목이 삭제되면 뒤 항목의 index가 모두 밀려, 내용이 그대로인 항목까지 변경으로 오판
- 서버가 내려주는 고유값 `commentId`를 `key`로 사용

## 댓글 목록에 적용하기

별도의 상태 없이 DOM이 곧 상태였던 구조를 `comments` 배열 하나로 관리하는 구조로 변경

| 상황 | Before | After |
| --- | --- | --- |
| 최초 로딩 | `forEach` + `appendChild` | `comments` 저장 → `mountComments()` |
| 등록 | `prepend()` | 배열 앞에 추가 → `rerenderComments()` |
| 삭제 | `remove()` | `filter` → `rerenderComments()` |
| 수정 | `textContent = ...` | `map` → `rerenderComments()` |

```js
function rerenderComments() {
  const newUlVnode = createElement('ul', { className: 'comment-list', id: 'commentList' },
    ...comments.map(comment => createCommentVNode(comment))
  );

  const patches = diff(commentList._prevVnode, newUlVnode);
  patch(commentList._domNode, patches);
  commentList._prevVnode = newUlVnode;
}
```

- 등록, 삭제, 수정마다 달랐던 DOM 조작을 **배열 변경 + `rerenderComments()` 호출**로 통일
- 정렬 기능을 추가하더라도 배열만 정렬하면 되고, 렌더링 코드 수정은 불필요

## 문제 해결 과정

### 1. 예상과 달랐던 첫 결과

- **예상**: VDOM 적용 시 DOM 조작 감소
- **실제**: 기존 코드가 이미 필요한 노드만 추가·삭제하고 있어 줄일 여지 없음
- **계기**: VDOM 쪽 mutation이 오히려 더 많을 것이라는 코드 리뷰 피드백을 받고 구현 재점검

### 2. 불필요한 전체 재정렬

**문제**: `patchChildren`이 변경 내용과 관계없이 `key`가 있는 모든 자식을 다시 `appendChild`. 이미 붙어 있는 노드의 `appendChild`는 이동이라, 댓글 하나만 수정해도 전체 이동 발생

**해결**: `needsReorder` 플래그를 추가해 `CREATE` 또는 `moved: true`인 항목이 있을 때만 재정렬

### 3. 손자 노드까지 찾는 querySelector

**문제**: `querySelector('[data-key="..."]')`는 모든 후손을 검색. 대댓글처럼 `key`가 있는 리스트가 중첩되면 안쪽 노드를 잘못 가져올 위험

**해결**: 수정·삭제 대상을 찾을 때 `:scope >`를 붙여 직계 자식만 검색

### 4. 움직이지 않은 항목까지 이동으로 판정

**문제**: 2번 수정 후에도 등록 14회, 삭제 10회. 삭제의 원인은 index 비교만으로 이동 여부를 판단한 것

```js
const moved = old.index !== newIndex;
```

댓글 `[1, 2, 3, 4, 5]`에서 3을 삭제하면 4와 5는 상대적인 순서가 그대로인데도 index가 밀려 `moved: true`로 판정

**해결**: React의 `lastPlacedIndex` 방식 적용. 지금까지 제자리로 확인된 항목의 이전 index 중 가장 큰 값을 기억하고, 그보다 앞에 있던 항목만 이동으로 판정

```js
if (old.index < lastPlacedIndex) {
  moved = true;
} else {
  moved = false;
  lastPlacedIndex = old.index;
}
```

| 남은 댓글 | 이전 index | 새 index | 기존 판정 | 현재 판정 |
| :---: | :---: | :---: | :---: | :---: |
| 1 | 0 | 0 | 유지 | 유지 |
| 2 | 1 | 1 | 유지 | 유지 |
| 4 | 3 | 2 | **이동** | 유지 |
| 5 | 4 | 3 | **이동** | 유지 |

**결과**: 삭제 시 재정렬이 사라져 mutation 10회 → 2회로 감소

### LIS 대신 lastPlacedIndex를 고른 이유

- **처음 계획**: React가 LIS(최장 증가 부분 수열)를 쓴다고 알고 LIS 적용 예정
- **확인 결과**: React는 `lastPlacedIndex`, Vue 3는 LIS 사용

| | lastPlacedIndex | LIS |
| --- | --- | --- |
| 구현 | 변수 하나로 한 번 순회 | 별도 알고리즘 필요 |
| 이동 횟수 | 최소가 아닐 수 있음 | 최소 |
| 등록·삭제·수정 | 기존 댓글 이동 없음 | 기존 댓글 이동 없음 |

- **선택 이유**: 등록·삭제·수정에서는 기존 댓글끼리 순서가 바뀌지 않아 두 방식의 판정 결과가 동일하므로 더 단순한 쪽 선택
- **상세 계획**: [diffchildren-moved-lis-plan.md](./diffchildren-moved-lis-plan.md)

## 측정 방법

`MutationObserver`로 DOM 변경 횟수를 세는 [mutation-test.js](./Page/Post_detail/mutation-test.js)를 두 버전에 동일하게 적용

- **초기 상태**: 더미 댓글 5개
- **관찰 대상**: `#commentList`의 부모 요소. VDOM 버전은 최초 마운트 때 `#commentList`를 통째로 교체하므로, 부모를 관찰해 두 버전의 조건 통일
- **관찰 옵션**: `childList`, `subtree`, `characterData`

페이지를 연 뒤 개발자 도구 콘솔에서 실행

```js
startMutationCount();   // 측정 시작
// 화면에서 댓글을 등록, 수정 또는 삭제
getMutationResult();    // 총 횟수와 상세 내역 출력
```

시나리오를 바꿀 때마다 페이지 새로고침 필요

## 남은 과제

- [ ] **등록 시 새 댓글만 제자리에 삽입하도록 `patch` 수정**

**해야 하는 이유**

- `diff`의 이동 판정은 `lastPlacedIndex`로 개선했지만, `patch`는 `CREATE`가 있으면 여전히 모든 댓글을 재배치
- 새 댓글 하나만 추가해도 기존 댓글까지 모두 이동해 mutation 14회 발생 (VDOM 적용 전 2회)
- 댓글이 많을수록 불필요한 DOM 이동도 함께 증가

## 배운 점

- **VDOM ≠ 항상 적은 DOM 조작**: 필요한 부분만 정확히 고치는 코드보다 적게 조작하기는 불가능하고, 구현에 따라 더 많아질 가능성도 존재
- **VDOM의 가치는 선언적인 갱신**: 고칠 노드를 직접 추적할 필요 없이, 상태만 바꾸면 화면에 반영
- **추측보다 측정이 먼저**: 화면은 정상이었지만, mutation 측정으로 불필요한 이동 확인
- **알고 있던 내용도 검증 필요**: React가 LIS를 쓴다는 전제를 확인하는 과정에서 더 단순한 방법 발견

## 실행 방법

- ES 모듈을 사용하므로 파일을 직접 여는 대신 로컬 서버로 실행
- 댓글 기능은 더미 데이터로 동작해 백엔드 불필요

```bash
git clone https://github.com/100-hours-a-week/KTB4_Chloe_VDOM_recheck.git
```

```bash
cd KTB4_Chloe_VDOM_recheck
```

```bash
npx serve .
```

| 버전 | 경로 |
| --- | --- |
| VDOM 적용 후 | `/Page/Post_detail/post_detail.html` |
| VDOM 적용 전 | `/before-version/Page/Post_detail/post_detail.html` |

> 로그인, 게시판, 좋아요 등 나머지 기능은 백엔드(`localhost:8080`) 필요

## 폴더 구조

```text
.
├── Page/
│   ├── Post_detail/
│   │   ├── vdom/
│   │   │   ├── createElement.js
│   │   │   ├── render.js
│   │   │   ├── mount.js
│   │   │   ├── diff.js
│   │   │   └── patch.js
│   │   ├── post_detail.js        # VDOM을 적용한 댓글 목록
│   │   └── mutation-test.js      # mutation 측정 스크립트
│   └── ...                       # 로그인, 게시판 등 다른 페이지
├── before-version/               # 비교용 VDOM 적용 전 코드
├── API/
└── diffchildren-moved-lis-plan.md
```
