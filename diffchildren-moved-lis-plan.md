# diffChildren moved 계산에 LIS 적용 계획 (1차)

## 배경

- 지금 diffChildren은 [diff.js](Page/Post_detail/vdom/diff.js) 113번째 줄에서 moved 값을 old.index와 newIndex를 단순 비교해서 정한다.
- 이 방식은 리스트 중간에 항목 하나만 추가되거나 삭제돼도 뒤에 있는 모든 항목의 index가 밀리면서 실제로는 순서가 그대로인 항목까지 moved true로 잘못 판정한다.
- patchChildren은 [patch.js](Page/Post_detail/vdom/patch.js) 71번째 줄부터 118번째 줄에서 moved가 하나라도 true면 needsReorder를 true로 두고 key를 가진 노드 전체를 다시 appendChild한다.
- 그 결과 실측에서 등록 시나리오는 mutation이 2회에서 14회로, 삭제 시나리오는 2회에서 10회로 늘어났다.
- 이번 라운드의 목표는 moved 값 자체를 LIS(최장 증가 부분수열)로 정확하게 계산해서, 실제로 상대 순서가 바뀐 항목만 moved true로 남기는 것이다.
- patchChildren의 재정렬 실행 방식을 바꾸는 작업은 다음 라운드로 미룬다.

---

## 먼저 알아두면 좋은 점

- 이번 라운드는 moved 값의 정확도만 고치는 작업이다.
- patchChildren은 CREATE가 하나라도 있으면 needsReorder를 무조건 true로 만들기 때문에, 댓글 등록 시나리오는 이번 라운드만으로는 mutation 수치가 그대로일 가능성이 높다.
- 댓글 삭제 시나리오는 CREATE가 없기 때문에, 남은 UPDATE 항목들의 moved가 전부 false로 정확히 계산되면 needsReorder 자체가 false로 유지되어 수치 개선이 보일 수 있다.
- 이 차이를 미리 알고 있어야 나중에 등록 시나리오의 수치가 그대로여도 당황하지 않는다.

---

## LIS를 적용하는 방식

- diffChildren의 2단계인 newChildVnode.forEach가 끝나면, patches 배열에는 new 순서 그대로 CREATE와 UPDATE 패치가 쌓여 있다.
- 이 중에서 UPDATE 타입만 순서대로 골라내고, 각 패치의 fromIndex(= old에서의 위치)만 뽑아서 하나의 숫자 배열을 만든다.
- 이 숫자 배열은 new 순서를 기준으로 old 위치가 어떻게 나열되는지를 보여주는 수열이 된다.
- 이 수열에서 LIS를 구하면, 그 결과에 포함된 항목들은 old에서의 상대 순서가 new에서도 그대로 유지된 항목들이 된다.
- LIS에 포함된 항목은 서로 앞지르지 않았으니 실제로 옮길 필요가 없어서 moved를 false로 둔다.
- LIS에 포함되지 않은 항목만 다른 항목과의 상대 위치가 바뀐 것이므로 moved를 true로 둔다.
- fromIndex는 old 배열에서 하나의 항목에만 대응하는 값이라, 이 수열 안에는 중복값이 생기지 않는다. 그래서 LIS를 구현할 때 같은 값이 여러 개일 때의 예외 처리는 고민하지 않아도 된다.
- CREATE로 새로 생긴 항목은 old에서의 위치 자체가 없으므로 이 수열 계산에서 제외한다. 새로 생긴 항목은 이동의 문제가 아니라 삽입 위치의 문제이기 때문에, 기존 UPDATE 항목들의 상대 순서 판단에 영향을 주지 않는다.

---

## 단계별 체크리스트

### 1단계. LIS 함수만 따로 만든다

- [ ] diff.js 안에 diffProps처럼 export하지 않는 내부 함수로 getLIS를 하나 추가한다.
- [ ] 입력은 숫자 배열이고, 출력은 그 배열에서 LIS를 이루는 원소들의 위치 목록으로 정한다.
- [ ] 이 단계에서는 아직 diffChildren과 연결하지 않는다.
- [ ] 브라우저 콘솔에서 몇 가지 숫자 배열을 직접 넣어보고 손으로 계산한 답과 맞는지 확인한다. (예: 계속 증가하는 배열은 전부 포함, 완전히 뒤집힌 배열은 하나만 포함, 빈 배열은 빈 배열 반환)

왜 필요한가: diffChildren이라는 복잡한 흐름과 분리해서 이 함수 하나만 먼저 정확하게 만들어야, 나중에 문제가 생겼을 때 원인을 좁히기 쉽다.

### 2단계. LIS 결과를 patches에 반영하는 함수를 따로 만든다

- [ ] markMovedUsingLIS라는 이름으로 diff.js 내부 함수를 하나 더 만든다.
- [ ] 이 함수는 patches 배열을 받아서 그 중 UPDATE 타입만 골라 fromIndex로 숫자 배열을 만들고, 1단계에서 만든 getLIS에 넘긴다.
- [ ] 돌아온 결과에 포함되지 않은 UPDATE 항목의 moved만 true로 바꾸고, 포함된 항목은 false로 바꾼다.
- [ ] patches 배열 안 객체를 직접 수정하는 함수라는 점(같은 참조를 그대로 고침)을 주석으로 남겨둔다.

왜 필요한가: 숫자를 계산하는 부분과 patches 객체를 직접 고치는 부수효과 부분을 분리해두면, 나중에 값이 이상할 때 계산이 틀렸는지 반영이 틀렸는지 구분하기 쉽다.

### 3단계. diffChildren 안에 한 줄만 연결한다

- [ ] 2단계 newChildVnode.forEach가 끝난 직후, 3단계 oldMap 잔여분 REMOVE 처리 시작 전에 markMovedUsingLIS 호출 한 줄을 추가한다.
- [ ] 113번째 줄에 있는 기존 moved 계산(old.index !== newIndex)은 지우지 않고 그대로 둔다.
- [ ] CREATE REMOVE 분기와 oldMap 생성 조회 삭제 로직은 이번 단계에서도 건드리지 않았는지 다시 확인한다.

왜 필요한가: 113번째 줄을 남겨두면 이 값이 나중에 LIS 계산으로 다시 덮어써지는 임시값이 되고, 혹시 연결을 깜빡해도 기존 방식으로 자연스럽게 되돌아간다. 이미 검증된 함수 두 개를 흐름에 끼워 넣기만 하는 단계라, 문제가 생기면 함수 자체가 아니라 연결 위치의 문제라고 바로 알 수 있다.

### 4단계. 임시 로그로 moved 값을 눈으로 확인한다

- [ ] diffChildren의 return patches 직전에, patches 안의 type/key/fromIndex/toIndex/moved 값을 콘솔에 찍어보는 임시 로그를 한 줄 추가한다.
- [ ] 확인이 끝나면 이 로그는 반드시 지운다.

왜 필요한가: moved 값은 화면에 직접 보이지 않고 patch.js 내부에서만 쓰이기 때문에, 눈으로 확인하는 절차가 꼭 필요하다.

### 5단계. 기존 동작이 깨지지 않았는지 확인한다

- [ ] 아래 검증 방법에 있는 시나리오를 모두 따라가 본다.
- [ ] 4단계에서 넣은 임시 로그를 지웠는지 다시 확인한다.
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

- 댓글 0개: UPDATE 자체가 없으므로 getLIS는 빈 배열을 그대로 돌려주면 되고, 이후 로직도 아무 일도 하지 않아야 한다.
- 댓글 1개: fromIndex가 하나뿐인 배열이 되고, LIS 결과에도 그 하나만 포함되어 moved는 false가 된다.
- 댓글이 없다가 처음 하나 등록: CREATE만 있고 UPDATE가 없으므로 이번 로직이 관여할 부분이 없다.
- 기존 key와 전혀 겹치지 않는 새 배열로 통째로 교체: 전부 CREATE와 REMOVE만 생기고 UPDATE가 없으므로 역시 이번 로직이 관여하지 않는다.
- 순서가 완전히 뒤집히는 극단적인 경우: LIS 결과가 하나만 남고 나머지는 전부 moved true가 되는데, 실제로 순서가 다 뒤집힌 상황이므로 알고리즘 오류가 아니라 이동이 많은 상황이라고 이해하면 된다.

---

## 이번 라운드에서 다루지 않는 것

- [ ] patchChildren의 needsReorder 조건과 재정렬 루프를 바꾸는 작업은 다음 라운드로 넘긴다.
- [ ] diff의 CREATE REMOVE UPDATE 분기 로직은 그대로 둔다.
- [ ] oldMap을 만들고 조회하고 삭제하는 key 관리 로직도 그대로 둔다.
- [ ] LIS는 외부 라이브러리 없이 diff.js 안에서 직접 구현하는 것으로 한정한다.

---

## 관련 파일

- [diff.js](Page/Post_detail/vdom/diff.js) 77번째 줄부터 135번째 줄에 있는 diffChildren을 수정한다.
- [patch.js](Page/Post_detail/vdom/patch.js) 70번째 줄부터 127번째 줄에 있는 patchChildren은 참고만 하고 수정하지 않는다.
- [mutation-test.js](Page/Post_detail/mutation-test.js)는 검증 단계에서 그대로 재사용한다.
- [post_detail.js](Page/Post_detail/post_detail.js)의 rerenderComments 함수가 diff와 patch를 호출하는 실제 진입점이므로 시나리오 검증할 때 참고한다.
