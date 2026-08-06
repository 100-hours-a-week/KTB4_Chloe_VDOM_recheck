# diffChildren moved 계산에 lastPlacedIndex 적용 계획 (1차)

## 배경

- 지금 diffChildren은 [diff.js](Page/Post_detail/vdom/diff.js) 113번째 줄에서 moved 값을 old.index와 newIndex를 단순 비교해서 정한다.
- 이 방식은 리스트 중간에 항목 하나만 추가되거나 삭제돼도 뒤에 있는 모든 항목의 index가 밀리면서 실제로는 순서가 그대로인 항목까지 moved true로 잘못 판정한다.
- patchChildren은 [patch.js](Page/Post_detail/vdom/patch.js) 71번째 줄부터 118번째 줄에서 moved가 하나라도 true면 needsReorder를 true로 두고 key를 가진 노드 전체를 다시 appendChild한다.
- 그 결과 실측에서 등록 시나리오는 mutation이 2회에서 14회로, 삭제 시나리오는 2회에서 10회로 늘어났다.
- 처음에는 이 문제를 React가 쓴다고 알려진 LIS(최장 증가 부분수열)로 해결하는 것으로 계획을 세웠다.
- 이후 React의 실제 재조정 로직을 확인한 결과, React는 LIS가 아니라 lastPlacedIndex라는 값 하나를 유지하며 한 번의 순회로 판정하는 방식을 쓰고 있었다. 진짜 LIS를 쓰는 쪽은 Vue3 계열이다.
- 이 프로젝트가 실제로 겪는 등록 삭제 수정 세 시나리오에서는 old 위치가 new 순서 기준으로 항상 증가하는 형태로만 나타나기 때문에 LIS와 lastPlacedIndex 두 방식이 정확히 같은 결과를 낸다. 반면 lastPlacedIndex 쪽이 구현이 훨씬 단순하고 React의 실제 동작과도 정확히 일치한다.
- 이런 이유로 이번 라운드는 lastPlacedIndex 방식으로 moved 값을 정확하게 계산하는 것으로 방향을 정한다.
- patchChildren의 재정렬 실행 방식을 바꾸는 작업은 다음 라운드로 미룬다.

---

## 먼저 알아두면 좋은 점

- 이번 라운드는 moved 값의 정확도만 고치는 작업이다.
- patchChildren은 CREATE가 하나라도 있으면 needsReorder를 무조건 true로 만든다. CREATE로 생긴 새 댓글은 일단 맨 뒤에 appendChild된 뒤 재정렬 루프에서 다시 제자리로 옮겨지는 구조라서, moved 계산 방식을 바꾸는 것만으로는 등록 시나리오의 mutation 수치가 줄지 않을 가능성이 높다.
- 댓글 삭제 시나리오는 CREATE가 없기 때문에, 남은 UPDATE 항목들의 moved가 전부 false로 정확히 계산되면 needsReorder 자체가 false로 유지되어 수치 개선이 보일 수 있다.
- 이 차이를 미리 알고 있어야 나중에 등록 시나리오의 수치가 그대로여도 당황하지 않는다.

---

## lastPlacedIndex를 적용하는 방식

- lastPlacedIndex는 지금까지 확인한 항목들 중 old에서의 위치가 가장 큰 값을 저장해두는 변수다.
- diffChildren의 2단계인 newChildVnode.forEach는 new 순서 그대로 항목을 하나씩 훑는 반복문이므로, 이 반복문이 도는 동안 lastPlacedIndex를 계속 들고 있다가 매 항목마다 비교하면 된다.
- 지금 보고 있는 항목의 old 위치(fromIndex)가 lastPlacedIndex보다 작으면, 이 항목은 이미 확정된 항목들보다 뒤에 있다가 앞으로 끼어든 것이므로 moved를 true로 판정한다.
- 지금 보고 있는 항목의 old 위치가 lastPlacedIndex보다 크거나 같으면, 이 항목은 지금까지의 흐름을 그대로 이어가는 것이므로 moved를 false로 판정하고 lastPlacedIndex를 이 항목의 old 위치로 갱신한다.
- 이 방식은 배열 전체를 다 봐야 하는 LIS와 달리 항목 하나를 볼 때 그 이전까지의 요약값(lastPlacedIndex) 하나만 있으면 판정이 끝나는 방식이다. 그래서 반복문 밖에서 전체 patches를 다시 훑는 별도의 후처리 단계가 필요 없고, 기존 2단계 반복문 안에서 바로 계산을 끝낼 수 있다.
- CREATE로 새로 생긴 항목은 old 위치 자체가 없으므로 이 판정에 참여시키지 않고 lastPlacedIndex도 갱신하지 않는다. 새로 생긴 항목은 이동의 문제가 아니라 삽입 위치의 문제이기 때문이다.
- 이 프로젝트의 등록 삭제 수정 시나리오는 old 위치가 new 순서 기준으로 항상 증가하는 형태로만 나타나므로, 위 판정 로직을 그대로 적용하면 세 시나리오 모두 기존에 있던 댓글들은 전부 moved false로 정확히 계산된다.

---

## 단계별 체크리스트

### 1단계. lastPlacedIndex 변수를 준비한다

- [ ] diffChildren 함수 안, oldMap을 만든 뒤 newChildVnode.forEach를 시작하기 전에 let lastPlacedIndex = 0을 선언한다.
- [ ] 이 변수가 지금까지 확정된 항목들 중 old 위치의 최댓값을 저장하는 용도라는 점을 주석으로 남긴다.

왜 필요한가: 반복문이 도는 동안 이전 항목들의 판정 결과를 계속 기억하고 있어야 다음 항목을 판정할 수 있다. 그래서 반복문 밖에 선언해서 반복이 끝날 때까지 값이 유지되도록 해야 한다.

### 2단계. 기존 moved 계산을 lastPlacedIndex 비교로 교체한다

- [ ] 113번째 줄에 있는 const moved = old.index !== newIndex; 를 지운다.
- [ ] 그 자리에 old.index와 lastPlacedIndex를 비교하는 조건문을 넣는다. old.index가 lastPlacedIndex보다 작으면 moved는 true로 두고, 그렇지 않으면 moved는 false로 두고 lastPlacedIndex를 old.index로 갱신한다.
- [ ] CREATE REMOVE 분기와 oldMap 생성 조회 삭제 로직은 이번 단계에서도 건드리지 않았는지 확인한다.

왜 필요한가: 이번 변경의 핵심은 이 한 부분이다. LIS 방식과 달리 별도의 함수 두 개를 새로 만들 필요 없이, 기존 113번째 줄 하나를 조건문 하나로 바꾸는 것으로 끝난다는 점이 이 방식을 고른 이유이기도 하다.

### 3단계. 임시 로그로 moved 값을 눈으로 확인한다

- [ ] diffChildren의 return patches 직전에, patches 안의 type/key/fromIndex/toIndex/moved 값을 콘솔에 찍어보는 임시 로그를 한 줄 추가한다.
- [ ] 확인이 끝나면 이 로그는 반드시 지운다.

왜 필요한가: moved 값은 화면에 직접 보이지 않고 patch.js 내부에서만 쓰이기 때문에, 눈으로 확인하는 절차가 꼭 필요하다.

### 4단계. 기존 동작이 깨지지 않았는지 확인한다

- [ ] 아래 검증 방법에 있는 시나리오를 모두 따라가 본다.
- [ ] 3단계에서 넣은 임시 로그를 지웠는지 다시 확인한다.
- [ ] patch.js 파일은 이번 라운드에서 한 글자도 바뀌지 않았는지 확인한다.

왜 필요한가: 고치려던 문제가 해결됐는지뿐 아니라, 원래 잘 되던 등록/삭제/수정 기능이 망가지지 않았는지까지 확인해야 한다.

---

## 검증 방법

- [ ] 댓글이 4~5개 있는 상태로 post_detail 페이지를 열고 개발자 도구 콘솔을 켠다.
- [ ] 등록 시나리오: 새 댓글 하나를 등록한 뒤, 새 댓글은 CREATE로 나머지 기존 댓글은 전부 UPDATE이면서 moved false로 나오는지 확인한다.
- [ ] 삭제 시나리오: 목록 중간에 있는 댓글 하나를 지운 뒤, 지운 댓글은 REMOVE로 나머지는 전부 moved false로 나오는지 확인한다.
- [ ] 수정 시나리오: 아무 댓글이나 내용을 수정한 뒤, 순서 변화가 없으므로 전부 moved false로 나오는지 확인한다.
- [ ] 화면 확인: 등록한 댓글이 목록 맨 위에 제대로 나타나는지, 삭제한 댓글만 사라지고 나머지 순서가 흔들리지 않는지, 수정한 댓글만 내용이 바뀌고 나머지는 그대로인지 확인한다.
- [ ] mutation-test.js로 회귀 확인: 변경 전 상태에서 startMutationCount 호출 후 등록/삭제 실행, getMutationResult로 나온 총 개수를 기록한다.
- [ ] diff.js만 수정한 변경 후 상태에서 같은 과정을 반복하고 두 숫자를 비교한다. 숫자가 그대로면 정상이고, 달라졌다면 diff.js 변경이 patch.js 흐름에 의도치 않게 영향을 준 것이므로 다시 점검한다.

---

## 예상되는 경계 상황

- 댓글 0개: UPDATE 자체가 없으므로 반복문이 돌지 않고 lastPlacedIndex도 초기값 그대로 남아 아무 문제가 없다.
- 댓글 1개: 유일한 UPDATE 항목은 비교할 이전 항목이 없으므로 항상 moved false로 판정되고 lastPlacedIndex는 그 항목의 old 위치로 갱신된다.
- 댓글이 없다가 처음 하나 등록: CREATE만 있고 UPDATE가 없으므로 이번 로직이 관여할 부분이 없다.
- 기존 key와 전혀 겹치지 않는 새 배열로 통째로 교체: 전부 CREATE와 REMOVE만 생기고 UPDATE가 없으므로 역시 이번 로직이 관여하지 않는다.
- 순서가 완전히 뒤집히는 극단적인 경우: 첫 번째로 만나는 항목만 moved false로 남고 나머지는 전부 moved true가 되는데, 이 경우는 LIS로 계산해도 결과가 같다. 순서가 부분적으로만 뒤섞이는 경우에는 LIS보다 moved로 판정되는 항목 수가 많아질 수 있지만, 이 프로젝트의 등록 삭제 수정 시나리오에는 그런 패턴이 나타나지 않는다.

---

## 이번 라운드에서 다루지 않는 것

- [ ] patchChildren의 needsReorder 조건과 재정렬 루프를 바꾸는 작업은 다음 라운드로 넘긴다.
- [ ] diff의 CREATE REMOVE UPDATE 분기 로직은 그대로 둔다.
- [ ] oldMap을 만들고 조회하고 삭제하는 key 관리 로직도 그대로 둔다.
- [ ] lastPlacedIndex 방식은 외부 라이브러리 없이 diff.js 안에서 직접 구현하는 것으로 한정한다.

---

## 관련 파일

- [diff.js](Page/Post_detail/vdom/diff.js) 77번째 줄부터 135번째 줄에 있는 diffChildren을 수정한다.
- [patch.js](Page/Post_detail/vdom/patch.js) 70번째 줄부터 127번째 줄에 있는 patchChildren은 참고만 하고 수정하지 않는다.
- [mutation-test.js](Page/Post_detail/mutation-test.js)는 검증 단계에서 그대로 재사용한다.
- [post_detail.js](Page/Post_detail/post_detail.js)의 rerenderComments 함수가 diff와 patch를 호출하는 실제 진입점이므로 시나리오 검증할 때 참고한다.
