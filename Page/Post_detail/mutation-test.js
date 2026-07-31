// mutation-test.js
// TEMP: #commentList DOM mutation(변경) 횟수 측정용 스크립트. 측정 목적 임시 파일이며
// 기존 post_detail.js 로직에는 전혀 관여하지 않음.
//
// after(V-DOM) 버전은 mountComments()가 최초 1회 #commentList 노드 자체를
// replaceWith로 통째로 교체한다. #commentList 자체를 관찰 대상으로 잡으면
// 그 교체 이전(정적 <ul>) 노드를 붙잡게 되어 교체 이후의 patch가 전부
// 관찰 범위 밖으로 빠진다. 그래서 #commentList가 아니라 "그 부모"를
// 관찰 대상으로 삼는다 (subtree: true 이므로 자식 통째 교체든, 손자(li)
// 변경이든 전부 잡힌다).
//
// startMutationCount()는 페이지 로드가 끝나고 사용자가 콘솔에서 직접
// 호출하는 시점에 실행된다는 전제다. 그 시점엔 이미 mountComments()의
// 최초 replaceWith가 끝나 있으므로, 그 시점에 querySelector('#commentList')로
// 부모를 다시 찾아 관찰을 시작하면 최초 마운트 교체 자체는 자연히
// 측정 대상에서 제외된다.

(function () {
  const TARGET_SELECTOR = '#commentList';

  let mutationLog = [];
  let totalCount = 0;
  let observer = null;

  function describeNode(node) {
    if (!node) return 'unknown';

    if (node.nodeType === Node.TEXT_NODE) {
      node = node.parentElement;
      if (!node) return '#text (parent 없음)';
    }

    const classPart = node.className
      ? '.' + String(node.className).trim().split(/\s+/).join('.')
      : '';
    const idPart = node.id ? '#' + node.id : '';
    return node.tagName.toLowerCase() + idPart + classPart;
  }

  function isCommentListNode(node) {
    return !!node && node.nodeType === 1 && node.id === 'commentList';
  }

  // mutation.target은 "변경된 자식들의 부모"이다. 따라서 #commentList 자체가
  // replaceWith로 통째로 갈아끼워지는 경우, target은 #commentList가 아니라
  // 그 부모(예: article)이고 addedNodes/removedNodes 안에 id=commentList인
  // 노드가 들어있다. target.id === 'commentList'인 경우는 반대로 "그 ul의
  // 자식(li)"이 바뀐 것이므로 명확히 구분해서 표시한다.
  function describeMutation(mutation) {
    const targetLabel = describeNode(mutation.target);

    const swapped =
      Array.from(mutation.removedNodes).some(isCommentListNode) ||
      Array.from(mutation.addedNodes).some(isCommentListNode);

    if (swapped) {
      return `${targetLabel} 하위에서 #commentList 자체가 교체/추가/제거됨`;
    }

    if (isCommentListNode(mutation.target)) {
      return `${targetLabel} (commentList 내부: 자식 변경)`;
    }

    if (typeof mutation.target.closest === 'function' && mutation.target.closest('#commentList')) {
      return `${targetLabel} (commentList 내부)`;
    }

    return `${targetLabel} (commentList와 무관한 부모 쪽 변경)`;
  }

  window.startMutationCount = function () {
    const commentListNode = document.querySelector(TARGET_SELECTOR);

    if (!commentListNode || !commentListNode.parentElement) {
      console.warn('[mutation-test] #commentList 또는 그 부모 요소를 찾을 수 없어 관찰을 시작하지 못했습니다.');
      return;
    }

    const parentNode = commentListNode.parentElement;

    if (observer) {
      observer.disconnect();
    }

    totalCount = 0;
    mutationLog = [];

    observer = new MutationObserver(function (mutationsList) {
      mutationsList.forEach(function (mutation) {
        totalCount += 1;
        mutationLog.push({
          type: mutation.type,
          target: describeMutation(mutation),
          addedNodes: mutation.addedNodes.length,
          removedNodes: mutation.removedNodes.length,
        });
      });
    });

    observer.observe(parentNode, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    const parentLabel = parentNode.tagName.toLowerCase() + (parentNode.id ? '#' + parentNode.id : '');
    console.log(`[mutation-test] #commentList의 부모(${parentLabel})를 관찰 대상으로 설정하고 카운터/로그를 초기화했습니다.`);
  };

  window.getMutationResult = function () {
    console.log(`[mutation-test] 누적 mutation 총 개수: ${totalCount}`);
    console.table(
      mutationLog.map(function (mutation, index) {
        return {
          index: index + 1,
          type: mutation.type,
          target: mutation.target,
          addedNodes: mutation.addedNodes,
          removedNodes: mutation.removedNodes,
        };
      })
    );
    return { total: totalCount, log: mutationLog };
  };
})();
