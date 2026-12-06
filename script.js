
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://boagfbbxjyhmmhbmdnch.supabase.co";
const SUPABASE_KEY = "sb_publishable_UZxXRmcxkQ9a4_mL1UITXg_jQk9ssVB";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const VIDEOS = [
    { id: "yFTAYXDTjqI", title: "영상 1" },
    { id: "CHp0Kaidr14", title: "영상 2" },
    { id: "jUNz-uTF--E", title: "영상 3" },
    { id: "90Jqld7le-k", title: "영상 4" },
    { id: "SEXfnNzARF4", title: "영상 5" },
    { id: "YxjRLPGC7wU", title: "영상 6" },
    { id: "vEbPFhNSgzk", title: "영상 7" },
    { id: "zGCAGWdXHPM", title: "영상 8" },
    { id: "7b2Nbr34BW4", title: "영상 9" }
];

let currentUser = null;
let adminCode = "";
let isAdmin = false;

const $ = (selector) => document.querySelector(selector);

function showMessage(message) {
    const element = $("#community-message");
    if (element) element.textContent = message;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

/* 날짜 */
function setupDate() {
    const dateElement = $("#today-date");
    if (!dateElement) return;

    dateElement.textContent = new Intl.DateTimeFormat("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long",
        timeZone: "Asia/Seoul"
    }).format(new Date());
}

/* 추천 영상 */
function setupVideos() {
    const grid = $("#video-grid");
    const featured = $("#featured-video");

    const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Seoul"
    }).format(new Date());

    const dayNumber = Number(today.replaceAll("-", ""));
    const featuredIndex = dayNumber % VIDEOS.length;
    const featuredVideo = VIDEOS[featuredIndex];

    if (featured) {
        featured.innerHTML = `
            <iframe
                src="https://www.youtube-nocookie.com/embed/${featuredVideo.id}"
                title="${escapeHTML(featuredVideo.title)}"
                allowfullscreen
                loading="lazy">
            </iframe>
        `;
    }

    if (grid) {
        grid.innerHTML = VIDEOS.map((video) => `
            <article class="video-card">
                <a href="https://www.youtube.com/watch?v=${video.id}"
                   target="_blank" rel="noopener noreferrer">
                    <img
                        src="https://i.ytimg.com/vi/${video.id}/hqdefault.jpg"
                        alt="${escapeHTML(video.title)}"
                        loading="lazy">
                </a>
                <div class="video-info">
                    <h3>${escapeHTML(video.title)}</h3>
                </div>
            </article>
        `).join("");
    }
}

/* 익명 로그인 */
async function setupAuth() {
    const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    if (sessionData.session) {
        currentUser = sessionData.session.user;
        return;
    }

    const { data, error } = await supabase.auth.signInAnonymously();

    if (error) throw error;

    currentUser = data.user;
}

/* 게시글과 댓글 불러오기 */
async function loadPosts() {
    const postList = $("#post-list");
    if (!postList) return;

    postList.innerHTML = "<p>게시글을 불러오는 중...</p>";

    const { data: posts, error } = await supabase
        .from("community_posts")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        postList.textContent = "게시글을 불러오지 못했습니다.";
        console.error(error);
        return;
    }

    if (!posts || posts.length === 0) {
        postList.innerHTML = "<p>아직 게시글이 없습니다.</p>";
        return;
    }

    const { data: comments, error: commentError } = await supabase
        .from("community_comments")
        .select("*")
        .order("created_at", { ascending: true });

    if (commentError) {
        console.error(commentError);
    }

    postList.innerHTML = posts.map((post) => {
        const postComments = (comments || []).filter(
            (comment) => comment.post_id === post.id
        );

        return `
            <article class="post-item" data-post-id="${post.id}">
                <div class="post-heading">
                    <h3>${escapeHTML(post.nickname)}</h3>
                    <small>${new Date(post.created_at).toLocaleString("ko-KR")}</small>
                </div>

                <p>${escapeHTML(post.content).replace(/\n/g, "<br>")}</p>

                ${isAdmin ? `
                    <button class="delete-button"
                        data-delete-type="post"
                        data-delete-id="${post.id}">
                        게시글 삭제
                    </button>
                ` : ""}

                <div class="comment-list">
                    ${postComments.map((comment) => `
                        <div class="comment-item">
                            <strong>${escapeHTML(comment.nickname)}</strong>
                            <span>${escapeHTML(comment.content)}</span>
                            ${isAdmin ? `
                                <button class="delete-button"
                                    data-delete-type="comment"
                                    data-delete-id="${comment.id}">
                                    삭제
                                </button>
                            ` : ""}
                        </div>
                    `).join("")}
                </div>

                <form class="comment-form" data-post-id="${post.id}">
                    <input name="nickname" maxlength="20"
                        placeholder="닉네임" required>
                    <input name="content" maxlength="300"
                        placeholder="댓글을 입력하세요" required>
                    <button type="submit">댓글 작성</button>
                </form>
            </article>
        `;
    }).join("");
}

/* 게시글 작성 */
function setupPostForm() {
    const form = $("#post-form");
    if (!form) return;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (!currentUser) {
            showMessage("로그인 준비 중입니다.");
            return;
        }

        const nickname = $("#nickname")?.value.trim();
        const content = $("#post-content")?.value.trim();

        if (!nickname || !content) {
            showMessage("닉네임과 내용을 입력해 주세요.");
            return;
        }

        const { error } = await supabase
            .from("community_posts")
            .insert({
                user_id: currentUser.id,
                nickname,
                content
            });

        if (error) {
            console.error(error);
            showMessage("게시글 작성에 실패했습니다.");
            return;
        }

        form.reset();
        showMessage("게시글이 등록되었습니다.");
        await loadPosts();
    });
}

/* 댓글 작성 */
function setupCommentForms() {
    const postList = $("#post-list");
    if (!postList) return;

    postList.addEventListener("submit", async (event) => {
        const form = event.target.closest(".comment-form");
        if (!form) return;

        event.preventDefault();

        if (!currentUser) {
            showMessage("로그인 준비 중입니다.");
            return;
        }

        const formData = new FormData(form);
        const nickname = String(formData.get("nickname") || "").trim();
        const content = String(formData.get("content") || "").trim();
        const postId = Number(form.dataset.postId);

        if (!nickname || !content) return;

        const { error } = await supabase
            .from("community_comments")
            .insert({
                post_id: postId,
                user_id: currentUser.id,
                nickname,
                content
            });

        if (error) {
            console.error(error);
            showMessage("댓글 작성에 실패했습니다.");
            return;
        }

        await loadPosts();
    });
}

/* 관리자 창 */
function setupAdminModal() {
    const modal = $("#admin-modal");
    const openButton = $("#admin-open");
    const closeButton = $("#admin-close");
    const form = $("#admin-code-form");

    if (!modal || !openButton || !closeButton || !form) {
        console.error("관리자 HTML 요소를 찾을 수 없습니다.");
        return;
    }

    openButton.addEventListener("click", () => {
        modal.classList.add("active");
    });

    closeButton.addEventListener("click", () => {
        modal.classList.remove("active");
    });

    modal.addEventListener("click", (event) => {
        if (event.target.classList.contains("modal-background")) {
            modal.classList.remove("active");
        }
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const codeInput = $("#admin-code");
        const message = $("#admin-message");
        const code = codeInput?.value.trim();

        if (!code) {
            if (message) message.textContent = "관리자 코드를 입력해 주세요.";
            return;
        }

        if (message) message.textContent = "관리자 인증 중...";

        const { data, error } = await supabase.functions.invoke(
            "admin-moderation",
            {
                body: {
                    action: "verify",
                    adminCode: code
                }
            }
        );

        if (error || !data?.success) {
            console.error(error || data);
            if (message) {
                message.textContent = "인증에 실패했습니다. 서버 함수 설정을 확인해 주세요.";
            }
            return;
        }

        adminCode = code;
        isAdmin = true;

        if (message) message.textContent = "관리자 인증 완료!";
        await loadPosts();

        setTimeout(() => {
            modal.classList.remove("active");
        }, 700);
    });
}

/* 게시글 및 댓글 삭제 */
function setupDeleteButtons() {
    const postList = $("#post-list");
    if (!postList) return;

    postList.addEventListener("click", async (event) => {
        const button = event.target.closest("[data-delete-type]");
        if (!button) return;

        if (!isAdmin || !adminCode) {
            alert("관리자 인증이 필요합니다.");
            return;
        }

        const type = button.dataset.deleteType;
        const id = Number(button.dataset.deleteId);

        if (!confirm("정말 삭제할까요?")) return;

        button.disabled = true;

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

        if (error || !data?.success) {
            console.error(error || data);
            alert("삭제에 실패했습니다. 관리자 서버 설정을 확인해 주세요.");
            button.disabled = false;
            return;
        }

        await loadPosts();
    });
}

/* 시작 */
async function start() {
    setupDate();
    setupVideos();
    setupAdminModal();
    setupPostForm();
    setupCommentForms();
    setupDeleteButtons();

    try {
        await setupAuth();
        await loadPosts();
    } catch (error) {
        console.error("초기화 오류:", error);
        showMessage("사이트 연결에 실패했습니다. 새로고침해 주세요.");
    }
}

start();
