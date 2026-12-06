
/* ==================================
   MCMCMC COMMUNITY
   Supabase Database Connection
================================== */

const SUPABASE_URL =
  "https://lyphiinfjszcqrlrvljk.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_6geLl1zdB1ai-sA2wH-2fw_-MnB7FJ5";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const form = document.getElementById("post-form");
const postsArea = document.getElementById("posts");
const message = document.getElementById("post-message");
const submitButton = document.getElementById("post-submit");
const refreshButton = document.getElementById("refresh-posts");


/* 익명 사용자 인증 */
async function ensureAnonymousUser() {
  const {
    data: { session },
    error
  } = await db.auth.getSession();

  if (error) throw error;

  if (session) {
    return session.user;
  }

  const {
    data,
    error: signInError
  } = await db.auth.signInAnonymously();

  if (signInError) throw signInError;

  return data.user;
}


/* 게시글 불러오기 */
async function loadPosts() {
  postsArea.textContent = "게시글을 불러오는 중...";

  const { data, error } = await db
    .from("posts")
    .select("id, nickname, title, content, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("게시글 불러오기 오류:", error);
    postsArea.textContent =
      "게시글을 불러오지 못했습니다.";
    return;
  }

  postsArea.replaceChildren();

  if (!data || data.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-posts";
    empty.textContent = "아직 등록된 게시글이 없습니다.";
    postsArea.appendChild(empty);
    return;
  }

  data.forEach((post) => {
    const item = document.createElement("article");
    item.className = "post-item";

    const title = document.createElement("h4");
    title.textContent = post.title;

    const content = document.createElement("p");
    content.textContent = post.content;

    const meta = document.createElement("div");
    meta.className = "post-meta";

    const date = new Date(post.created_at);

    meta.textContent =
      post.nickname + " · " +
      date.toLocaleString("ko-KR");

    item.appendChild(title);
    item.appendChild(content);
    item.appendChild(meta);

    postsArea.appendChild(item);
  });
}


/* 게시글 작성 */
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  submitButton.disabled = true;
  message.textContent = "게시글을 등록하는 중...";

  try {
    const nickname = document
      .getElementById("nickname")
      .value.trim();

    const title = document
      .getElementById("post-title")
      .value.trim();

    const content = document
      .getElementById("post-content")
      .value.trim();

    if (!nickname || !title || !content) {
      throw new Error("모든 항목을 입력해 주세요.");
    }

    if (
      nickname.length > 20 ||
      title.length > 100 ||
      content.length > 5000
    ) {
      throw new Error("입력 가능한 글자 수를 초과했습니다.");
    }

    const user = await ensureAnonymousUser();

    const { error } = await db
      .from("posts")
      .insert({
        user_id: user.id,
        nickname: nickname,
        title: title,
        content: content
      });

    if (error) throw error;

    form.reset();

    message.textContent =
      "게시글이 등록되었습니다!";

    await loadPosts();

  } catch (error) {
    console.error("게시글 작성 오류:", error);

    message.textContent =
      "등록 실패: " + error.message;

  } finally {
    submitButton.disabled = false;
  }
});


/* 게시글 새로고침 */
refreshButton.addEventListener("click", loadPosts);


/* 홈페이지 시작 */
async function startCommunity() {
  try {
    await ensureAnonymousUser();
    await loadPosts();

  } catch (error) {
    console.error("Supabase 연결 오류:", error);

    postsArea.textContent =
      "연결에 실패했습니다. Supabase 설정을 확인해 주세요.";

    message.textContent =
      "게시판 연결에 실패했습니다.";
  }
}

startCommunity();
