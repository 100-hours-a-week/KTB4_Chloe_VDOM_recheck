import request from "../../API/request.js";
import { getPostImageUrl } from "../../API/imageRequest.js";
import { getProfileImageUrl } from "../../API/imageRequest.js";

const profileMenuBtn = document.getElementById('profileMenuBtn');
const dropdownMenu = document.getElementById('dropdownMenu');

const postTitle = document.querySelector('.post-title');
const authorAvatar = document.querySelector('.author-avatar');
const authorName = document.querySelector('.author-name');
const postDate = document.querySelector('.post-date');
const postImagePlaceholder = document.querySelector('.post-image-placeholder');
const postBody = document.querySelector('.post-body');

const viewCount = document.getElementById('viewCountNum');

const postEditBtn = document.getElementById('postEditBtn');

const postDeleteModal = document.querySelector('.post_delete_modal');
const postDeleteBtn = document.getElementById('postDeleteBtn');
const postDeleteConfirmBtn = document.getElementById('postDeleteConfirm');
const postDeleteCancelBtn = document.getElementById('postDeleteCancel');

const commentDeleteModal = document.querySelector('.comment_delete_modal');
const commentDeleteBtn = document.querySelector('.btn-action.btn-delete-comment');
const commentDeleteConfirmBtn = document.getElementById('commentDeleteConfirm');
const commentDeleteCancelBtn = document.getElementById('commentDeleteCancel');

const likeBtn = document.getElementById('likeBtn');
const likeCount = document.getElementById('likeCount');

const commentList = document.getElementById('commentList');
const commentInput = document.getElementById('commentTextarea');
const commentSubmitBtn = document.getElementById('commentSubmitBtn');

const commentEditBtn = document.querySelector('.btn-action.btn-edit-comment');
const commentContent = document.querySelector('.comment-body');

const postReportBtn = document.getElementById('postReportBtn');

const LogoutBtn = document.getElementById('logoutBtn');

const commentCountHeading = document.getElementById('commentCountHeading');


LogoutBtn.addEventListener('click', function() {
  localStorage.removeItem('accessToken');
  window.location.href = '../Login/Login.html';
});

let isEditing = false;
let isLiked = false; 


profileMenuBtn.addEventListener('click', function() {
  dropdownMenu.classList.toggle('active');
});


//게시글 삭제 모달 
postDeleteBtn.addEventListener('click', function() {
  postDeleteModal.classList.add('active');
  document.body.classList.add('modal-open');
});

postDeleteCancelBtn.addEventListener('click', function() {
  postDeleteModal.classList.remove('active');
  document.body.classList.remove('modal-open');
});


commentInput.addEventListener('input', function() {
  const commentText = commentInput.value;
  if(commentText){
    commentSubmitBtn.classList.add('active');
    commentSubmitBtn.disabled = false;
  } else {
    commentSubmitBtn.classList.remove('active');
    commentSubmitBtn.disabled = true; 
  }
});



// 1,000 이상이면 1k, 10,000 이상이면 10k, 100,000 이상이면 100k 식으로 표기
function formatCount(count) {
  if (count >= 1000) {
    return `${parseFloat((count / 1000).toFixed(1))}k`;
  }
  return `${count}`;
}


// yyyy-mm-dd hh:mm:ss 형식으로 변환
function formatDateTime(dateInput) {
  const date = new Date(dateInput);

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');

  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}


const params = new URLSearchParams(document.location.search);
const postId = params.get('postId');


// ==================== TEMP: 더미 데이터 테스트용, 실제 배포 시 제거 필요 ====================
// 백엔드가 다른 버전(React) 기준으로 바뀌어 더 이상 연동되지 않아,
// DOM mutation 측정 목적으로 getDetailPost/createComment/editComment/deleteComment의
// 실제 fetch 호출을 아래 더미 데이터로 임시 대체함.
// 실제 배포 시 반드시 제거하고 원래의 request() 기반 구현으로 되돌릴 것.
const dummyComments = [
  { commentId: 1, commenter: '테스터1', commentContent: '더미 댓글 내용입니다 1', commentDateWritten: '2026-07-31T09:00:00', profileImage: null },
  { commentId: 2, commenter: '테스터2', commentContent: '더미 댓글 내용입니다 2', commentDateWritten: '2026-07-31T09:10:00', profileImage: null },
  { commentId: 3, commenter: '테스터3', commentContent: '더미 댓글 내용입니다 3', commentDateWritten: '2026-07-31T09:20:00', profileImage: null },
  { commentId: 4, commenter: '테스터4', commentContent: '더미 댓글 내용입니다 4', commentDateWritten: '2026-07-31T09:30:00', profileImage: null },
  { commentId: 5, commenter: '테스터5', commentContent: '더미 댓글 내용입니다 5', commentDateWritten: '2026-07-31T09:40:00', profileImage: null },
];
let dummyCommentCount = dummyComments.length;
// ==================== TEMP 끝 ====================

//게시글 상세 조회 API 연동
async function getDetailPost(){
  // TEMP: 더미 데이터 테스트용, 실제 배포 시 제거 필요
  return {
    data: {
      post: {
        title: '더미 게시글 제목입니다',
        profileImage: null,
        writer: '작성자테스터',
        datewritten: '2026-07-31T08:00:00',
        content: '더미 게시글 본문 내용입니다.',
        post_image: null,
        isOwner: true,
        view_count: 0,
        like_count: 0,
        comment_count: dummyCommentCount,
      },
      is_liked: false,
      comments: dummyComments,
    },
  };
}

document.addEventListener('DOMContentLoaded', async function () {

  const result = await getDetailPost();

  postTitle.textContent = result.data.post.title;
  if (result.data.post.profileImage) {
      const authorAvatarImg = document.createElement('img');
      authorAvatarImg.className = 'author-avatar-img';
      authorAvatarImg.src = getProfileImageUrl(result.data.post.profileImage);
      authorAvatarImg.alt = '';
      authorAvatar.appendChild(authorAvatarImg);
  }
  authorName.textContent = result.data.post.writer;
  postDate.textContent = formatDateTime(result.data.post.datewritten);
  postBody.textContent = result.data.post.content;

  if (result.data.post.post_image) {
    postImagePlaceholder.src = getPostImageUrl(result.data.post.post_image);
    postImagePlaceholder.style.display = 'block';
  } else {
    postImagePlaceholder.style.display = 'none';
  }

  if (!result.data.post.isOwner) {
    postEditBtn.style.display = 'none';
    postDeleteBtn.style.display = 'none';
  }
 
  if(result.data.is_liked){
    isLiked = true;
    likeBtn.classList.add('liked');
  }

  viewCount.textContent = formatCount(result.data.post.view_count);
  likeCount.textContent = formatCount(result.data.post.like_count);
 
  document.getElementById('commentCountHeading').textContent = result.data.post.comment_count;

  result.data.comments.forEach((comment) => {
    commentList.appendChild(createCommentElement(comment));
  });

});
//게시글 수정 페이지 이동
postEditBtn.addEventListener('click', function() {
  window.location.href = `../Post_edit/post_edit.html?postId=${postId}`;
});

//게시글 삭제 API 연동
async function deletePost(){
  return await request(`/posts/${postId}`,'DELETE');
}

postDeleteConfirmBtn.addEventListener('click', async function(){
  try{
   await deletePost();
    window.location.href = "../Board/board.html";
  } catch (error) {
    console.error(error);
  }
});

//댓글 생성 API 연동
async function createComment(comment_data){
  // TEMP: 더미 데이터 테스트용, 실제 배포 시 제거 필요
  dummyCommentCount += 1;
  return {
    data: {
      commentId: Date.now(),
      commenter: '나',
      commentContent: comment_data.commentContent,
      commentDateWritten: new Date().toISOString(),
      profileImage: null,
      commentCount: dummyCommentCount,
    },
  };
}


function createCommentElement(comment) {
  const li = document.createElement('li');
  li.className = 'comment-item';

  const commentHeader = document.createElement('div');
  commentHeader.className = 'comment-header';

  const commentAuthorWrap = document.createElement('div');
  commentAuthorWrap.className = 'comment-author-wrap';

  const commentAvatar = document.createElement('div');
  commentAvatar.className = 'author-avatar comment-avatar';
  if (comment.profileImage) {
      const authorAvatarImg = document.createElement('img');
      authorAvatarImg.className = 'comment-author-avatar-img';
      authorAvatarImg.src = getProfileImageUrl(comment.profileImage);
      authorAvatarImg.alt = '';
      commentAvatar.appendChild(authorAvatarImg);
  }

  const commentAuthor = document.createElement('span');
  commentAuthor.className = 'comment-author';
  commentAuthor.textContent = comment.commenter;

  const commentDate = document.createElement('span');
  commentDate.className = 'comment-date';
  commentDate.textContent = formatDateTime(comment.commentDateWritten);

  commentAuthorWrap.appendChild(commentAvatar);
  commentAuthorWrap.appendChild(commentAuthor);
  commentAuthorWrap.appendChild(commentDate);

  const commentActions = document.createElement('div');
  commentActions.className = 'comment-actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'btn-action btn-edit-comment';
  editBtn.textContent = '수정';
  editBtn.dataset.commentId = comment.commentId;

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'btn-action btn-delete-comment';
  deleteBtn.textContent = '삭제';
  deleteBtn.dataset.commentId = comment.commentId;

  commentActions.appendChild(editBtn);
  commentActions.appendChild(deleteBtn);

  commentHeader.appendChild(commentAuthorWrap);
  commentHeader.appendChild(commentActions);

  const commentBody = document.createElement('p');
  commentBody.className = 'comment-body';
  commentBody.textContent = comment.commentContent;

  li.appendChild(commentHeader);
  li.appendChild(commentBody);

  return li;
}

//댓글 수정 API 연동
async function editComment(commentId,comment_data){
  // TEMP: 더미 데이터 테스트용, 실제 배포 시 제거 필요
  return {
    data: {
      commentId: Number(commentId),
      commentContent: comment_data.commentContent,
    },
  };
}

//댓글 삭제 API 연동
async function deleteComment(commentId){
  // TEMP: 더미 데이터 테스트용, 실제 배포 시 제거 필요
  dummyCommentCount = Math.max(dummyCommentCount - 1, 0);
  return {
    data: {
      commentCount: dummyCommentCount,
    },
  };
}

//댓글 삭제 모달
commentDeleteCancelBtn.addEventListener('click', function() {
  commentDeleteModal.classList.remove('active'); 
  document.body.classList.remove('modal-open');
}); 


let currentEditCommentId = null;
let currentEditCommentBody = null;

let currentDeleteCommentId = null;
let currentDeleteItem = null;

//각 댓글 당 수정&삭제 버튼 등록..
commentList.addEventListener('click', async function(e) {

  const editBtn = e.target.closest('.btn-edit-comment');
  const deleteBtn = e.target.closest('.btn-delete-comment');

  if (editBtn) {
    const commentId = editBtn.dataset.commentId;
    const commentBody = editBtn.closest('.comment-item').querySelector('.comment-body'); // 댓글 내용

    commentInput.value = commentBody.textContent;
    commentSubmitBtn.textContent = '댓글 수정';
    commentSubmitBtn.classList.add('active');
    commentSubmitBtn.disabled = false;
    isEditing = true;

    currentEditCommentId = editBtn.dataset.commentId;
    currentEditCommentBody = editBtn.closest('.comment-item').querySelector('.comment-body');
  }

  if(deleteBtn) {
    currentDeleteCommentId = deleteBtn.dataset.commentId;
    commentDeleteModal.classList.add('active');
    document.body.classList.add('modal-open');
    currentDeleteItem = deleteBtn.closest('.comment-item');
  }
});
    commentDeleteConfirmBtn.addEventListener('click', async function () {
      const result = await deleteComment(currentDeleteCommentId);
      
      if (currentDeleteItem) {
        currentDeleteItem.remove();
      }
      commentDeleteModal.classList.remove('active');
      document.body.classList.remove('modal-open');
      commentCountHeading.textContent = result.data.commentCount;
});


commentSubmitBtn.addEventListener('click', async function() {
  const comment_data = {
    commentContent: commentInput.value
  }


  try {
    //댓글 수정으로 버튼이 변한 경우
    if (isEditing) {
		   //currentEditCommentId는 해당 댓글의 수정 버튼이 눌리면 값이 들어가짐.
      const result = await editComment(currentEditCommentId, comment_data);
      currentEditCommentBody.textContent = result.data.commentContent; 

      isEditing = false;
      currentEditCommentId = null;
      commentSubmitBtn.textContent = '댓글 등록';
    } else {
      const result = await createComment(comment_data);
      commentList.prepend(createCommentElement(result.data));
      commentCountHeading.textContent = result.data.commentCount;
    }

    commentInput.value = '';
    commentSubmitBtn.classList.remove('active');
    commentSubmitBtn.disabled = true;
  } catch (error) {
    console.error(error);
  }
});


//게시글 좋아요 등록 API 연동
async function likePost(){
  return await request(`/posts/${postId}/like`,'POST')
}

//게시글 좋아요 취소 API 연동
async function unlikePost(){
  return await request(`/posts/${postId}/like`,'DELETE')
}

likeBtn.addEventListener('click', async function() {
  try {
    if(likeBtn.classList.contains('liked') && isLiked) {
      const result = await unlikePost(postId);
      likeBtn.classList.remove('liked');
      likeCount.textContent = formatCount(result.data.like_count);
      isLiked = false;
    } else {
      const result = await likePost(postId);
      likeBtn.classList.add('liked');
      likeCount.textContent = formatCount(result.data.like_count);
      isLiked = true;

    }
  } catch (error) {
    console.error(error);
  }
});


//게시글 신고 API 연동
async function reportPost(){
  return await request(`/posts/${postId}/declaration`,'POST')
} 


postReportBtn.addEventListener('click', async function() {
  try {
    const result = await reportPost();
    alert('게시글 신고가 완료되었습니다.');
    window.location.href = "../Board/board.html";
  } catch (error) {
    console.error(error);
  }
});


const sidebar = document.getElementById('sidebar');
const collapsedTopbar = document.getElementById('collapsedTopbar');
const sidebarCollapseBtn = document.getElementById('sidebarCollapseBtn');
const sidebarExpandBtn = document.getElementById('sidebarExpandBtn');

sidebarCollapseBtn.addEventListener('click', function () {
  sidebar.classList.add('collapsed');
  collapsedTopbar.hidden = false;
});

sidebarExpandBtn.addEventListener('click', function () {
  sidebar.classList.remove('collapsed');
  collapsedTopbar.hidden = true;
});
