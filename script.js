
import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

/* =================================
   1. Supabase 설정
================================= */

const SUPABASE_URL =
  "https://boagfbbxjyhmmhbmdnch.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_UZxXRmcxkQ9a4_mL1UITXg_jQk9ssVB";

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);


/* =================================
   2. 영상 목록
================================= */

const VIDEOS = [
  { id: "yFTAYXDTjqI", title: "영상 1" },
  { id: "CHp0Kaidr14", title: "영상 2" },
  { id: "jUNz-uTF--E", title: "영상 3" },
  { id: "90Jqld7le-k", title: "영상 4" }
];


/* =================================
   3. 상태값
================================= */

let currentUser = null;
let adminCode = "";
let isAdmin = false;

const $ = selector => document.querySelector(selector);


/* =================================
   4. 날짜 관련 함수
================================= */

function getKoreaDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const result = {};

  parts.forEach(part => {
    result[part.type] = part.value;
  });

  return `${result.year}-${result.month}-${result.day}`;
}

function formatKoreaDate() {
  const [year, month, day] = getKoreaDate().split("-");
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

if ($("#today-date")) {
  $("#today-date").textContent = formatKoreaDate();
}


/* =================================
   5. 오늘의 추천영상
================================= */

function getDailyVideo() {
  if (VIDEOS.length === 0) return null;

  const [year, month, day] =
    getKoreaDate().split("-").map(Number);

  const dayNumber = Math.floor(
    Date.UTC(year, month - 1, day) / 86400000
  );

  return VIDEOS[dayNumber % VIDEOS.length];
}


/* =================================
   6. 유튜브 플레이어
================================= */

function createVideoPlayer(video) {
  const iframe = document.createElement("iframe");

  iframe.src =
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}`;

  iframe.title = video.title;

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
  const button = document.createElement("button");

  button.className = "video-thumbnail";
  button.type = "button";
  button.setAttribute("aria-label", `${video.title} 재생`);

  const image = document.createElement("img");

  image.src =
    `https://i.ytimg.com/vi/${encodeURIComponent(video.id)}/hqdefault.jpg`;

  image.alt = video.title;
  image.loading = "lazy";

  const play = document.createElement("span");

  play.className = "play-icon";
  play.textContent = "▶";

  button.append(image, play);

  button.addEventListener("click", () => {
    button.replaceWith(createVideoPlayer(video));
  });

  return button;
}


/* =================================
   7. 추천영상 표시
================================= */

function renderFeaturedVideo() {
  const container = $("#featured-video");

  if (!container) return;

  container.replaceChildren();

  const video = getDailyVideo();

  if (!video) {
    const message = document.createElement("p");
    message.className = "empty-message";
    message.textContent = "등록된 영상이 없어.";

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
  title.textContent = video.title;

  const description = document.createElement("p");
  description.textContent = "오늘의 추천영상";

  info.append(label, title, description);
  card.append(thumbnail, info);

  container.append(card);
}


/* =================================
   8. 영상 보관함 표시
================================= */

function renderVideoArchive() {
  const grid = $("#video-grid");

  if (!grid) return;

  grid.replaceChildren();

  VIDEOS.forEach((video, index) => {
    const card = document.createElement("article");
    card.className = "video-card";

    const thumbnail = createThumbnail(video);

    const number = document.createElement("p");
    number.textContent =
      `VIDEO ${String(index + 1).padStart(3, "0")}`;

    const title = document.createElement("h3");
    title.textContent = video.title;

    card.append(thumbnail, number, title);
    grid.append(card);
  });
}

renderFeaturedVideo();
renderVideoArchive();


/* =================================
   9. 익명 로그인
================================= */

async function ensureLogin() {
  const { data, error } =
    await supabase.auth.getSession();

  if (error) throw error;

  if (data.session) {
    currentUser = data.session.user;
    return currentUser;
  }

  const { data: loginData, error: loginError } =
    await supabase.auth.signInAnonymously();

  if (loginError) throw loginError;

  currentUser = loginData.user;

  return currentUser;
}


/* =================================
   10. 메시지 표시
================================= */

function showMessage(selector, message) {
  const element = $(selector);

  if (element) {
    element.textContent = message;
  }
}


/* =================================
   11. 게시글 불러오기
================================= */

async function loadCommunity() {
  const list = $("#post-list");

  if (!list) return;

  list.replaceChildren();

  const { data: posts, error } = await supabase
    .from("community_posts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    showMessage(
      "#community-message",
      "게시글을 불러오지 못했어."
    );

    console.error(error);
    return;
  }

  if (!posts || posts.length === 0) {
    const empty = document.createElement("p");

    empty.className = "empty-message";
    empty.textContent =
      "아직 게시글이 없어. 첫 번째 이야기를 남겨봐!";

    list.append(empty);
    return;
  }

  const postIds = posts.map(post => post.id);

  const { data: comments, error: commentError } =
    await supabase
      .from("community_comments")
      .select("*")
      .in("post_id", postIds)
      .order("created_at", { ascending: true });

  if (commentError) {
    console.error(commentError);
  }

  const groupedComments = {};

  (comments || []).forEach(comment => {
    if (!groupedComments[comment.post_id]) {
      groupedComments[comment.post_id] = [];
    }

    groupedComments[comment.post_id].push(comment);
  });

  posts.forEach(post => {
    list.append(
      createPostElement(
        post,
        groupedComments[post.id] || []
      )
    );
  });
}


/* =================================
   12. 게시글 화면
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

  comments.forEach(comment => {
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

  const contentInput = document.createElement("input");
  contentInput.placeholder = "댓글을 입력해 줘";
  contentInput.maxLength = 500;
  contentInput.required = true;

  const submitButton = document.createElement("button");
  submitButton.type = "submit";
  submitButton.textContent = "댓글 등록";

  commentForm.append(
    nicknameInput,
    contentInput,
    submitButton
  );

  article.append(
    top,
    content,
    commentList,
    commentForm
  );

  return article;
}


/* =================================
   13. 게시글 등록
================================= */

if ($("#post-form")) {
  $("#post-form").addEventListener("submit", async event => {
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

      showMessage(
        "#community-message",
        "게시글을 등록했어!"
      );

      await loadCommunity();

    } catch (error) {
      console.error(error);

      showMessage(
        "#community-message",
        "게시글 등록에 실패했어."
      );
    }
  });
}


/* =================================
   14. 댓글 등록
================================= */

if ($("#post-list")) {
  $("#post-list").addEventListener("submit", async event => {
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

      showMessage(
        "#community-message",
        "댓글을 등록했어!"
      );

      await loadCommunity();

    } catch (error) {
      console.error(error);

      showMessage(
        "#community-message",
        "댓글 등록에 실패했어."
      );
    }
  });
}


/* =================================
   15. 관리자 창
================================= */

if ($("#admin-open")) {
  $("#admin-open").addEventListener("click", () => {
    $("#admin-modal").classList.remove("hidden");
  });
}

if ($("#admin-close")) {
  $("#admin-close").addEventListener("click", () => {
    $("#admin-modal").classList.add("hidden");
  });
}


/* =================================
   16. 관리자 인증
================================= */

if ($("#admin-code-form")) {
  $("#admin-code-form").addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      const code = $("#admin-code").value;

      if (!code) return;

      showMessage(
        "#admin-message",
        "관리자 인증 중..."
      );

      try {
        await ensureLogin();

        const { data, error } =
          await supabase.functions.invoke(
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

        showMessage(
          "#community-message",
          "관리자 인증이 완료됐어."
        );

        await loadCommunity();

      } catch (error) {
        console.error(error);

        showMessage(
          "#admin-message",
          "인증에 실패했어. 관리자 코드를 확인해 줘."
        );
      }
    }
  );
}


/* =================================
   17. 관리자 삭제
================================= */

if ($("#post-list")) {
  $("#post-list").addEventListener("click", async event => {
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
      const { data, error } =
        await supabase.functions.invoke(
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
      if (!data?.ok) throw new Error("삭제 실패");

      showMessage(
        "#community-message",
        "삭제했어!"
      );

      await loadCommunity();

    } catch (error) {
      console.error(error);

      button.disabled = false;

      showMessage(
        "#community-message",
        "삭제에 실패했어. 서버 설정을 확인해 줘."
      );
    }
  });
}


/* =================================
   18. 홈페이지 시작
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
