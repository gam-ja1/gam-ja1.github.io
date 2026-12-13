
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://boagfbbxjyhmmhbmdnch.supabase.co";
const SUPABASE_KEY = "sb_publishable_UZxXRmcxkQ9a4_mL1UITXg_jQk9ssVB";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// 기존에 등록해 둔 영상 9개
const DEFAULT_VIDEOS = [
    { youtube_id: "yFTAYXDTjqI", title: "영상 1" },
    { youtube_id: "CHp0Kaidr14", title: "영상 2" },
    { youtube_id: "jUNz-uTF--E", title: "영상 3" },
    { youtube_id: "90Jqld7le-k", title: "영상 4" },
    { youtube_id: "SEXfnNzARF4", title: "영상 5" },
    { youtube_id: "YxjRLPGC7wU", title: "영상 6" },
    { youtube_id: "vEbPFhNSgzk", title: "영상 7" },
    { youtube_id: "zGCAGWdXHPM", title: "영상 8" },
    { youtube_id: "7b2Nbr34BW4", title: "영상 9" }
];

let currentUser = null;
let adminCode = "";
let isAdmin = false;
let videos = [];

let midnightTimer = null;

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

/* ========================================
   한국 시간 및 날짜
======================================== */

function getKoreanDateParts() {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "numeric",
        day: "numeric"
    }).formatToParts(new Date());

    const result = {};

    parts.forEach(part => {
        if (part.type !== "literal") {
            result[part.type] = Number(part.value);
        }
    });

    return result;
}

function getKoreanDateKey() {
    const { year, month, day } = getKoreanDateParts();

    return [
        year,
        String(month).padStart(2, "0"),
        String(day).padStart(2, "0")
    ].join("-");
}

function getKoreanDayNumber() {
    const { year, month, day } = getKoreanDateParts();

    // 2020년 1월 1일부터 경과한 날짜
    const currentDay = Math.floor(
        Date.UTC(year, month - 1, day) / 86400000
    );

    const startDay = Math.floor(
        Date.UTC(2020, 0, 1) / 86400000
    );

    return currentDay - startDay;
}

/* 날짜 표시 */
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

/* ========================================
   추천영상 중복 방지 랜덤 시스템
======================================== */

// 문자열을 숫자 시드로 변환
function createSeed(text) {
    let hash = 2166136261;

    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }

    return hash >>> 0;
}

// 시드 기반 난수 생성기
function createRandom(seed) {
    let state = seed;

    return function () {
        state += 0x6D2B79F5;

        let value = state;

        value = Math.imul(
            value ^ (value >>> 15),
            value | 1
        );

        value ^= value + Math.imul(
            value ^ (value >>> 7),
            value | 61
        );

        return (
            ((value ^ (value >>> 14)) >>> 0) / 4294967296
        );
    };
}

// Fisher-Yates 셔플
function shuffleVideos(sourceVideos, seed) {
    const result = [...sourceVideos];
    const random = createRandom(seed);

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));

        [result[i], result[j]] = [
            result[j],
            result[i]
        ];
    }

    return result;
}

// 특정 회차의 랜덤 순서 생성
function getVideoCycle(cycleNumber, videoList) {
    const videoIds = videoList
        .map(video => video.youtube_id)
        .join("|");

    const seed = createSeed(
        `${cycleNumber}|${videoIds}`
    );

    return shuffleVideos(videoList, seed);
}

// 오늘 추천할 영상 결정
function getFeaturedVideo() {
    if (!videos.length) return null;

    if (videos.length === 1) {
        return videos[0];
    }

    const dayNumber = getKoreanDayNumber();
    const videoCount = videos.length;

    // 현재 몇 번째 사이클인지 계산
    const cycleNumber = Math.floor(
        dayNumber / videoCount
    );

    // 현재 사이클에서 몇 번째 영상인지 계산
    const position = dayNumber % videoCount;

    // 현재 사이클의 랜덤 순서
    const currentCycle = getVideoCycle(
        cycleNumber,
        videos
    );

    // 이전 사이클의 마지막 영상 확인
    if (cycleNumber > 0) {
        const previousCycle = getVideoCycle(
            cycleNumber - 1,
            videos
        );

        const previousLastVideo =
            previousCycle[previousCycle.length - 1];

        // 사이클이 바뀌는 날에도 연속 중복 방지
        if (
            currentCycle[0].youtube_id ===
            previousLastVideo.youtube_id
        ) {
            [
                currentCycle[0],
                currentCycle[1]
            ] = [
                currentCycle[1],
                currentCycle[0]
            ];
        }
    }

    return currentCycle[position];
}

/* ========================================
   자정 자동 갱신
======================================== */

function scheduleNextKoreanMidnight() {
    if (midnightTimer) {
        clearTimeout(midnightTimer);
    }

    const { year, month, day } = getKoreanDateParts();

    // 한국 시간은 UTC+9
    const nextMidnight = Date.UTC(
        year,
        month - 1,
        day + 1
    ) - (9 * 60 * 60 * 1000);

    const delay = Math.max(
        1000,
        nextMidnight - Date.now() + 100
    );

    midnightTimer = setTimeout(() => {
        setupDate();
        renderVideos();
    }, delay);
}

/* ========================================
   영상 불러오기
======================================== */

async function loadVideos() {
    const { data, error } = await supabase
        .from("site_videos")
        .select("id, youtube_id, title, created_at")
        .order("created_at", { ascending: true });

    if (error) {
        console.error("영상 불러오기 오류:", error);

        videos = DEFAULT_VIDEOS.map(video => ({
            ...video,
            isDefault: true
        }));

    } else {
        const savedVideos = data || [];

        // 기존 9개 영상과 새로 등록한 영상 함께 표시
        const savedIds = new Set(
            savedVideos.map(video => video.youtube_id)
        );

        const oldVideos = DEFAULT_VIDEOS
            .filter(video => !savedIds.has(video.youtube_id))
            .map(video => ({
                ...video,
                isDefault: true
            }));

        videos = [
            ...oldVideos,
            ...savedVideos.map(video => ({
                ...video,
                isDefault: false
            }))
        ];
    }

    renderVideos();
    renderAdminVideos();
}

/* ========================================
   추천 영상 및 영상 목록
======================================== */

function renderVideos() {
    const grid = $("#video-grid");
    const featured = $("#featured-video");

    if (!videos.length) {
        if (grid) {
            grid.innerHTML = "<p>등록된 영상이 없습니다.</p>";
        }

        if (featured) {
            featured.innerHTML = "";
        }

        scheduleNextKoreanMidnight();
        return;
    }

    const featuredVideo = getFeaturedVideo();

    if (featured && featuredVideo) {
        featured.innerHTML = `
            <iframe
                src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(featuredVideo.youtube_id)}"
                title="${escapeHTML(featuredVideo.title)}"
                allowfullscreen
                loading="lazy">
            </iframe>
        `;
    }

    if (grid) {
        grid.innerHTML = videos.map(video => `
            <article class="video-card">
                <a href="https://www.youtube.com/watch?v=${encodeURIComponent(video.youtube_id)}"
                   target="_blank"
                   rel="noopener noreferrer">
                    <img
                        src="https://i.ytimg.com/vi/${encodeURIComponent(video.youtube_id)}/hqdefault.jpg"
                        alt="${escapeHTML(video.title)}"
                        loading="lazy">
                </a>

                <div class="video-info">
                    <h3>${escapeHTML(video.title)}</h3>
                </div>
            </article>
        `).join("");
    }

    // 다음 한국 시간 자정에 자동 갱신
    scheduleNextKoreanMidnight();
}

/* ========================================
   익명 로그인
======================================== */

async function setupAuth() {
    const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    if (sessionData.session) {
        currentUser = sessionData.session.user;
        return;
    }

    const { data, error } =
        await supabase.auth.signInAnonymously();

    if (error) throw error;

    currentUser = data.user;
}

/* ========================================
   게시글과 댓글 불러오기
======================================== */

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

    const { data: comments, error: commentError } =
        await supabase
            .from("community_comments")
            .select("*")
            .order("created_at", { ascending: true });

    if (commentError) console.error(commentError);

    postList.innerHTML = posts.map(post => {
        const postComments = (comments || []).filter(
            comment => comment.post_id === post.id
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
                    ${postComments.map(comment => `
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

/* ========================================
   게시글 작성
======================================== */

function setupPostForm() {
    const form = $("#post-form");
    if (!form) return;

    form.addEventListener("submit", async event => {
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

/* ========================================
   댓글 작성
======================================== */

function setupCommentForms() {
    const postList = $("#post-list");
    if (!postList) return;

    postList.addEventListener("submit", async event => {
        const form = event.target.closest(".comment-form");
        if (!form) return;

        event.preventDefault();

        if (!currentUser) {
            showMessage("로그인 준비 중입니다.");
            return;
        }

        const formData = new FormData(form);

        const nickname = String(
            formData.get("nickname") || ""
        ).trim();

        const content = String(
            formData.get("content") || ""
        ).trim();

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

/* ========================================
   관리자 영상 관리 화면
======================================== */

function setupVideoManager() {
    const adminButton = $("#admin-open");
    if (!adminButton) return;

    const panel = document.createElement("section");

    panel.id = "video-admin-panel";
    panel.hidden = true;

    panel.innerHTML = `
        <div style="
            margin:24px 0;
            padding:22px;
            background:#fff;
            border:1px solid #dce7ef;
            border-radius:16px;
            color:#29465b;
        ">
            <h2 style="margin-top:0;">영상 관리</h2>
            <p>유튜브 영상 주소를 입력하면 영상이 등록됩니다.</p>

            <form id="video-add-form"
                style="display:flex;gap:8px;flex-wrap:wrap;">

                <input
                    id="video-url"
                    type="url"
                    placeholder="유튜브 영상 주소"
                    required
                    style="
                        flex:1;
                        min-width:200px;
                        padding:12px;
                        border:1px solid #ccd9e3;
                        border-radius:8px;
                    ">

                <button type="submit"
                    style="
                        padding:12px 18px;
                        border:0;
                        border-radius:8px;
                        background:#294f70;
                        color:white;
                        cursor:pointer;
                    ">
                    영상 등록
                </button>
            </form>

            <p id="video-admin-message" aria-live="polite"></p>

            <h3>등록된 영상</h3>
            <div id="admin-video-list"></div>
        </div>
    `;

    adminButton.insertAdjacentElement("afterend", panel);

    const form = $("#video-add-form");

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (!isAdmin || !adminCode) {
            alert("관리자 인증이 필요합니다.");
            return;
        }

        const urlInput = $("#video-url");
        const message = $("#video-admin-message");
        const submitButton = form.querySelector("button");

        const url = urlInput.value.trim();

        if (!url) return;

        submitButton.disabled = true;
        message.textContent = "영상을 등록하는 중입니다...";

        const { data, error } = await supabase.functions.invoke(
            "admin-moderation",
            {
                body: {
                    action: "add_video",
                    url,
                    adminCode
                }
            }
        );

        submitButton.disabled = false;

        if (error || !data?.success) {
            console.error(error || data);

            message.textContent =
                data?.error || "영상 등록에 실패했습니다.";

            return;
        }

        form.reset();
        message.textContent = "영상이 등록되었습니다!";

        await loadVideos();
    });

    panel.addEventListener("click", async event => {
        const button = event.target.closest(
            "[data-video-delete-id]"
        );

        if (!button) return;

        if (!isAdmin || !adminCode) {
            alert("관리자 인증이 필요합니다.");
            return;
        }

        const id = Number(button.dataset.videoDeleteId);

        if (!confirm("이 영상을 삭제할까요?")) return;

        button.disabled = true;

        const { data, error } = await supabase.functions.invoke(
            "admin-moderation",
            {
                body: {
                    action: "delete_video",
                    id,
                    adminCode
                }
            }
        );

        if (error || !data?.success) {
            console.error(error || data);

            alert(data?.error || "영상 삭제에 실패했습니다.");

            button.disabled = false;
            return;
        }

        await loadVideos();
    });
}

/* ========================================
   관리자 영상 목록
======================================== */

function renderAdminVideos() {
    const list = $("#admin-video-list");
    if (!list) return;

    const savedVideos = videos.filter(
        video => !video.isDefault
    );

    if (!savedVideos.length) {
        list.innerHTML = "<p>아직 새로 등록한 영상이 없습니다.</p>";
        return;
    }

    list.innerHTML = savedVideos.map(video => `
        <div style="
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:12px;
            padding:12px 0;
            border-bottom:1px solid #e4ebf0;
        ">
            <div style="min-width:0;">
                <strong>${escapeHTML(video.title)}</strong>

                <div style="font-size:12px;color:#71869a;">
                    ${escapeHTML(video.youtube_id)}
                </div>
            </div>

            <button
                type="button"
                data-video-delete-id="${video.id}"
                style="
                    flex-shrink:0;
                    padding:8px 12px;
                    border:0;
                    border-radius:7px;
                    background:#f2e5e5;
                    color:#9b3e3e;
                    cursor:pointer;
                ">
                삭제
            </button>
        </div>
    `).join("");
}

/* ========================================
   관리자 창
======================================== */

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

    modal.addEventListener("click", event => {
        if (event.target.classList.contains("modal-background")) {
            modal.classList.remove("active");
        }
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const codeInput = $("#admin-code");
        const message = $("#admin-message");

        const code = codeInput?.value.trim();

        if (!code) {
            if (message) {
                message.textContent = "관리자 코드를 입력해 주세요.";
            }
            return;
        }

        if (message) {
            message.textContent = "관리자 인증 중...";
        }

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
                message.textContent =
                    "인증에 실패했습니다. 서버 설정을 확인해 주세요.";
            }

            return;
        }

        adminCode = code;
        isAdmin = true;

        if (message) {
            message.textContent = "관리자 인증 완료!";
        }

        await loadPosts();
        await loadVideos();

        const panel = $("#video-admin-panel");

        if (panel) {
            panel.hidden = false;
        }

        setTimeout(() => {
            modal.classList.remove("active");
        }, 700);
    });
}

/* ========================================
   게시글 및 댓글 삭제
======================================== */

function setupDeleteButtons() {
    const postList = $("#post-list");
    if (!postList) return;

    postList.addEventListener("click", async event => {
        const button = event.target.closest(
            "[data-delete-type]"
        );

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

            alert(data?.error || "삭제에 실패했습니다.");

            button.disabled = false;
            return;
        }

        await loadPosts();
    });
}

/* ========================================
   시작
======================================== */

async function start() {
    setupDate();
    setupAdminModal();
    setupVideoManager();
    setupPostForm();
    setupCommentForms();
    setupDeleteButtons();

    try {
        await setupAuth();
        await loadPosts();
        await loadVideos();

    } catch (error) {
        console.error("초기화 오류:", error);

        showMessage(
            "사이트 연결에 실패했습니다. 새로고침해 주세요."
        );
    }
}

start();
