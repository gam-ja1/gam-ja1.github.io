import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

/* =================================
   1. 기본 설정
================================= */

const SUPABASE_URL = "https://lyphiinfjszcqrlrvljk.supabase.co";
const SUPABASE_KEY = "sb_publishable_6geLl1zdB1ai-sA2wH-2fw_-Mn7B7FJ5";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);


/* =================================
   2. 유튜브 영상 목록
================================= */

// 여기에 유튜브 영상을 추가하면 돼.
// id에는 영상 주소 또는 영상 ID를 입력해.
// 예: { id: "https://www.youtube.com/watch?v=영상ID", title: "영상 제목" }

const VIDEOS = [
  // { id: "유튜브 영상 주소", title: "영상 제목" },
  // { id: "유튜브 영상 주소", title: "영상 제목" },
  // { id: "유튜브 영상 주소", title: "영상 제목" },
];


/* =================================
   3. 상태값
================================= */

let currentUser = null;
let adminCode = "";
let isAdmin = false;


/* =================================
   4. 공통 함수
================================= */

const $ = (selector) => document.querySelector(selector);

function getYouTubeId(value) {
  if (!value) return null;

  const text = value.trim();

  if (/^[a-zA-Z0-9_-]{11}$/.test(text)) {
    return text;
  }

  try {
    const url = new URL(text);

    if (url.hostname.includes("youtu.be")) {
      return url.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (url.searchParams.get("v")) {
      return url.searchParams.get("v");
    }

    const parts = url.pathname.split("/").filter(Boolean);
    const markerIndex = parts.findIndex((part) =>
      ["embed", "shorts", "live"].includes(part)
    );

    return markerIndex >= 0 ? parts[markerIndex + 1] || null : null;
  } catch {
    return null;
  }
}

function getKoreaDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const result = {};

  parts.forEach((part) => {
    result[part.type] = part.value;
  });

  return `${result.year}-${result.month}-${result.day}`;
}

function formatKoreaDate() {
  const date = getKoreaDate();
  const [year, month, day] = date.split("-");

  return `${year}. ${month}. ${day}.`;
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function showMessage(selector, message) {
  const element = $(selector);
  if (element) element.textContent = message;
}


/* =================================
   5. 날짜 표시
================================= */

$("#today-date").textContent = formatKoreaDate();


/* =================================
   6. 오늘의 추천영상
================================= */

// 날짜가 같으면 방문자 모두 같은 영상이 선택돼.
// 날짜가 바뀌면 다른 영상이 선택될 수 있어.

function getDailyVideo() {
  if (VIDEOS.length === 0) return null;

  const date = getKoreaDate();

  let hash = 0;

  for (let i = 0; i < date.length; i++) {
    hash = (hash * 31 + date.charCodeAt(i)) >>> 0;
  }

  return VIDEOS[hash % VIDEOS.length];
}

function createVideoPlayer(video) {
  const id = getYouTubeId(video.id);

  if (!id) return null;

  const iframe = document.createElement("iframe");

  iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1`;
  iframe.title = video.title || "YouTube video";
  iframe.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = "strict-origin-when-cross-origin";

  iframe.style.width = "100%";
  iframe.style.aspectRatio = "16 / 9";
  iframe.style.border = "0";
  iframe.style.borderRadius = "12px";

  return iframe;
}

function createThumbnail(video) {
  const id = getYouTubeId(video.id);

  if (!id) return null;

  const button = document.createElement("button");
  button.className = "video-thumbnail";
  button.type = "button";
  button.setAttribute("aria-label", `${video.title} 재생`);

  const image = document.createElement("img");
  image.src = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
  image.alt = video.title || "YouTube video thumbnail";
  image.loading = "lazy";

  const play = document.createElement("span");
  play.className = "play-icon";
  play.textContent = "▶";

  button.append(image, play);

  button.addEventListener("click", () => {
    const player = createVideoPlayer(video);
    if (player) button.replaceWith(player);
  });

  return button;
}

function renderFeaturedVideo() {
  const container = $("#featured-video");
  container.replaceChildren();

  const video = getDailyVideo();

  if (!video || !getYouTubeId(video.id)) {
    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent = "아직 등록된 영상이 없어. script.js에 영상을 추가해 줘.";
    container.append(message);
    return;
  }

  const card = document.createElement("div");
  card.className = "featured-card";

  const thumbnail = createThumbnail(video);

  const info = document.createElement("div");
  info.className = "featured-info";

  const label = document.createElement("span");
  label.className = "eyebrow";
  label.textContent = "TODAY'S PICK";

  const title = document.createElement("h3");
  title.textContent = video.title || "오늘의 추천영상";

  const description = document.createElement("p");
  description.textContent = "오늘의 추천 영상으로 선정된 영상이야.";

  info.append(label, title, description);

  if (thumbnail) {
    card.append(thumbnail, info);
    container.append(card);
  }
}

function renderVideoArchive() {
  const grid = $("#video-grid");
  grid.replaceChildren();

  const validVideos = VIDEOS.filter((video) =>
    getYouTubeId(video.id)
  );

  if (validVideos.length === 0) {
    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent = "아직 등록된 영상이 없어.";
    grid.append(message);
    return;
  }

  validVideos.forEach((video, index) => {
    const card = document.createElement("article");
    card.className = "video-card";

    const thumbnail = createThumbnail(video);

    const title = document.createElement("h3");
    title.textContent = video.title || `VIDEO ${String(index + 1).padStart(3, "0")}`;

    const number = document.createElement("p");
    number.textContent = `VIDEO ${String(index + 1).padStart(3, "0")}`;

    if (thumbnail) card.append(thumbnail);
    card.append(number, title);
    grid.append(card);
  });
}

renderFeaturedVideo();
renderVideoArchive();


/* =================================
   7. 익명 로그인
================================= */

async function ensureLogin() {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  if (data.session) {
    currentUser = data.session.user;
    return;
  }

  const { data: loginData, error: loginError } =
    await supabase.auth.signInAnonymously();

  if (loginError) throw loginError;

  currentUser = loginData.user;
}


/* =================================
   8. 게시글 불러오기
================================= */

async function loadCommunity() {
  const list = $("#post-list");

  list.replaceChildren();

  const { data: posts, error } = await supabase
    .from("community_posts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    showMessage("#community-message", "게시글을 불러오지 못했어. Supabase 설정을 확인해 줘.");
    console.error(error);
    return;
  }

  if (!posts || posts.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "아직 게시글이 없어. 첫 번째 이야기를 남겨봐!";
    list.append(empty);
    return;
  }

  const postIds = posts.map((post) => post.id);

  const { data: comments, error: commentError } = await supabase
    .from("community_comments")
    .select("*")
    .in("post_id", postIds)
    .order("created_at", { ascending: true });

  if (commentError) {
    showMessage("#community-message", "댓글을 불러오지 못했어.");
    console.error(commentError);
  }

  const groupedComments = {};

  (comments || []).forEach((comment) => {
    if (!groupedComments[comment.post_id]) {
      groupedComments[comment.post_id] = [];
    }

    groupedComments[comment.post_id].push(comment);
  });

  posts.forEach((post) => {
    list.append(
      createPostElement(post, groupedComments[post.id] || [])
    );
  });
}


/* =================================
   9. 게시글 화면 만들기
================================= */

function createPostElement(post, comments) {
  const article = document.createElement("article");
  article.className = "post-card";

  const top = document.createElement("div");
  top.className = "post-top";

  const author = document.createElement("span");
  author.className = "post-author";
  author.textContent = post.nickname;

  const date = document.createElement("span");
  date.className = "post-date";
  date.textContent = formatDateTime(post.created_at);

  top.append(author, date);

  if (isAdmin) {
    const deleteButton = document.createElement("button");
    deleteButton.className = "admin-delete";
    deleteButton.textContent = "게시글 삭제";
    deleteButton.dataset.deleteType = "post";
    deleteButton.dataset.deleteId = post.id;
    top.append(deleteButton);
  }

  const content = document.createElement("div");
  content.className = "post-content";
  content.textContent = post.content;

  const commentList = document.createElement("div");
  commentList.className = "comment-list";

  comments.forEach((comment) => {
    const item = document.createElement("div");
    item.className = "comment";

    const name = document.createElement("strong");
    name.textContent = comment.nickname;

    const text = document.createElement("span");
    text.textContent = comment.content;

    item.append(name, text);

    if (isAdmin) {
      const deleteButton = document.createElement("button");
      deleteButton.className = "admin-delete";
      deleteButton.textContent = "삭제";
      deleteButton.dataset.deleteType = "comment";
      deleteButton.dataset.deleteId = comment.id;
      item.append(" ", deleteButton);
    }

    commentList.append(item);
  });

  const commentForm = document.createElement("form");
  commentForm.className = "comment-form";
  commentForm.dataset.postId = post.id;

  const nicknameInput = document.createElement("input");
  nicknameInput.placeholder = "닉네임";
  nicknameInput.maxLength = 12;
  nicknameInput.required = true;
  nicknameInput.setAttribute("aria-label", "댓글 닉네임");

  const contentInput = document.createElement("input");
  contentInput.placeholder = "댓글을 입력해 줘";
  contentInput.maxLength = 500;
  contentInput.required = true;
  contentInput.setAttribute("aria-label", "댓글 내용");

  const submitButton = document.createElement("button");
  submitButton.type = "submit";
  submitButton.textContent = "댓글 등록";

  commentForm.append(nicknameInput, contentInput, submitButton);

  article.append(top, content, commentList, commentForm);

  return article;
}


/* =================================
   10. 게시글 등록
================================= */

$("#post-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const nickname = $("#nickname").value.trim();
  const content = $("#post-content").value.trim();

  if (!nickname || !content) return;

  try {
    await ensureLogin();

    const { error } = await supabase
      .from("community_posts")
      .insert({
        user_id: currentUser.id,
        nickname,
        content
      });

    if (error) throw error;

    $("#post-content").value = "";
    showMessage("#community-message", "게시글을 등록했어!");

    await loadCommunity();
  } catch (error) {
    console.error(error);
    showMessage("#community-message", "게시글 등록에 실패했어. 설정을 확인해 줘.");
  }
});


/* =================================
   11. 댓글 등록
================================= */

$("#post-list").addEventListener("submit", async (event) => {
  const form = event.target.closest(".comment-form");

  if (!form) return;

  event.preventDefault();

  const inputs = form.querySelectorAll("input");
  const nickname = inputs[0].value.trim();
  const content = inputs[1].value.trim();
  const postId = Number(form.dataset.postId);

  if (!nickname || !content || !postId) return;

  try {
    await ensureLogin();

    const { error } = await supabase
      .from("community_comments")
      .insert({
        post_id: postId,
        user_id: currentUser.id,
        nickname,
        content
      });

    if (error) throw error;

    showMessage("#community-message", "댓글을 등록했어!");
    await loadCommunity();
  } catch (error) {
    console.error(error);
    showMessage("#community-message", "댓글 등록에 실패했어.");
  }
});


/* =================================
   12. 관리자 창 열기 / 닫기
================================= */

$("#admin-open").addEventListener("click", () => {
  $("#admin-modal").classList.remove("hidden");
});

$("#admin-close").addEventListener("click", () => {
  $("#admin-modal").classList.add("hidden");
});


/* =================================
   13. 관리자 인증
================================= */

$("#admin-code-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const code = $("#admin-code").value;

  if (!code) return;

  showMessage("#admin-message", "관리자 인증 중...");

  try {
    await ensureLogin();

    const { data, error } = await supabase.functions.invoke(
      "admin-moderation",
      {
        body: {
          action: "verify",
          adminCode: code
        }
      }
    );

    if (error) throw error;

    if (!data?.ok) {
      throw new Error("관리자 코드가 올바르지 않아.");
    }

    adminCode = code;
    isAdmin = true;

    $("#admin-modal").classList.add("hidden");
    $("#admin-code").value = "";
    $("#admin-open").textContent = "관리자 ON";

    showMessage("#community-message", "관리자 인증이 완료됐어.");

    await loadCommunity();
  } catch (error) {
    console.error(error);
    showMessage(
      "#admin-message",
      "인증에 실패했어. 관리자 코드와 서버 설정을 확인해 줘."
    );
  }
});


/* =================================
   14. 관리자 게시글 / 댓글 삭제
================================= */

$("#post-list").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-type]");

  if (!button || !isAdmin || !adminCode) return;

  const type = button.dataset.deleteType;
  const id = Number(button.dataset.deleteId);

  if (!id || !["post", "comment"].includes(type)) return;

  const confirmed = window.confirm(
    type === "post"
      ? "이 게시글을 삭제할까? 댓글도 함께 삭제돼."
      : "이 댓글을 삭제할까?"
  );

  if (!confirmed) return;

  button.disabled = true;

  try {
    const { data, error } = await supabase.functions.invoke(
      "admin-moderation",
      {
        body: {
          action: "delete",
          type,
          id,
          adminCode
        }
      }
    );

    if (error) throw error;
    if (!data?.ok) throw new Error("삭제에 실패했어.");

    showMessage("#community-message", "삭제했어!");
    await loadCommunity();
  } catch (error) {
    console.error(error);
    button.disabled = false;
    showMessage("#community-message", "삭제에 실패했어. 서버 설정을 확인해 줘.");
  }
});


/* =================================
   15. 홈페이지 시작
================================= */

async function startWebsite() {
  try {
    await ensureLogin();
    await loadCommunity();
  } catch (error) {
    console.error(error);
    showMessage(
      "#community-message",
      "커뮤니티 연결에 실패했어. Supabase 설정을 확인해 줘."
    );
  }
}

startWebsite();