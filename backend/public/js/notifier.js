// notifier.js — Notification plumbing that isn't a screen: the API calls, the unread count, the sidebar badge and the background poll.
//
// Who gets a notification is the SERVER's decision: it always comes from the session, never from anything the client sends.
// The client only reads them, marks them read, and deletes them.
import { api } from "./api.js";
import { ROUTES } from "./config.js";
import { $, toast } from "./dom.js";
import { expiresMs } from "./workouts.js";

export const NOTIF_SPEC = `GET    ${ROUTES.notifications}?limit=20&offset=0
         -> { success:true, data:{ data:[ { id, type, message, resourceId, actorId, recipientId, read, createdAt, commentId?, parentId?, actorName?, actorAvatar?, expiresAt? } ], limit, offset, hasNextPage, total } }
         offset = how many notifications the client already has (newest first); hasNextPage says whether "Load more" is needed.
         The Unread tab filters what is already loaded in the browser: the server only gets limit and offset.
         message     the sentence shown to the user, written by the SERVER as plain text (e.g. "Ada liked your post"). Required: without it the row says "You have a new notification".
         type        like, comment, reply, post_creation, share pick the icon and the link. Any other type: a bell and no link.
         resourceId  what the notification is about: the POST id (like, comment, post_creation) or the WORKOUT id (share). Clicking opens EXACTLY that resource.
                     (The client reads it as targetId.) No resourceId, or an id with anything but letters, digits, _ and -, means the row has no link. There is no fallback to the feed.
         actorId     who caused it. The server sends the ID only: the browser fetches that user's name and picture itself (GET /api/users/:id, once per user).
                     actorName + actorAvatar are optional: when BOTH are sent they are used and nothing is fetched.
         recipientId who it is for. The server filters by it (the caller only ever gets their own); the client never sends it and does not need it.
         commentId / parentId / replyId   comment, reply and like types. The post opens with its comments panel on that comment, highlighted.
                     comment  resourceId = the post, commentId = the comment. Without commentId the post opens plainly.
                     reply    resourceId = the post, commentId = the comment it sits under, replyId = the reply. The link is
                              #/post/:postId/comment/:commentId/reply/:replyId (post, then comment, then reply: the API path
                              /api/posts/:postId/comments/:commentId/replies/:replyId). A reply with any of the three ids missing has NO link.
                              (parentId is accepted as the comment too, and an older reply sent as type comment with commentId = the reply and parentId = its comment still works.)
                     like     the same ids say what was liked: none = the post, commentId = a comment, commentId + replyId = a reply.
         actorName / actorAvatar   optional, for the avatar (not shown for post_creation); expiresAt   optional, share only, for the "Access ends in ..." line.
         ONLY the caller's notifications (the user comes from the session), newest first.
         post_creation goes ONLY to the post's author (the recipient is the actor): created once when the post is created, not on edits.
         What a click opens:  GET ${ROUTES.posts}/:id  and  GET ${ROUTES.workouts}/:id  (allowed for the owner AND anyone the workout is actively shared with).
GET    ${ROUTES.notificationsCount}   -> { success:true, data:{ count } }   (register this path BEFORE ${ROUTES.notifications}/:id)
PATCH  ${ROUTES.notifications}/:id   <- { read: true | false }   (recipient only; answer 404 for anyone else's id)
PATCH  ${ROUTES.notifications}       <- { read: true }            marks ALL of the caller's notifications read
DELETE ${ROUTES.notifications}/:id   (recipient only; answer 404 for anyone else's id)`;

export const PAGE = 20;
const POLL_MS = 30_000;
const BASE_TITLE = document.title;

/* ---- API ---- */
const toMs = expiresMs; // "number or ISO string -> epoch ms" is all that is needed here too
const idOf = (v) => (v == null || v === "" ? undefined : String(v));
// The server stores what a notification is ABOUT as resourceId. The rest of the client (notificationTypes.js) reads it as targetId.
const normalize = (n) => ({
  ...n,
  id: String(n.id ?? n._id),
  read: Boolean(n.read),
  time: toMs(n.createdAt ?? n.time) ?? Date.now(),
  targetId: idOf(n.resourceId ?? n.targetId),
});
// One page of notifications. The server answers { success, data: { data: [...], limit, offset, hasNextPage, total } }.
// A bare array (or { data: [...] }) is accepted too, so a simpler server still works.
export async function listNotifications({ offset = 0 } = {}) {
  const q = new URLSearchParams({
    limit: String(PAGE),
    offset: String(offset),
  });
  const res = await api("GET", `${ROUTES.notifications}?${q}`);
  const body = res?.data ?? res;
  const rows = Array.isArray(body)
    ? body
    : Array.isArray(body?.data)
      ? body.data
      : [];
  const items = rows.map(normalize);
  const more =
    typeof body?.hasNextPage === "boolean"
      ? body.hasNextPage
      : items.length >= PAGE;
  return {
    items,
    more,
    total: Number.isFinite(body?.total) ? body.total : null,
  };
}
const itemPath = (id) => `${ROUTES.notifications}/${encodeURIComponent(id)}`;
export const markRead = (id, read = true) =>
  api("PATCH", itemPath(id), { read });
export const markAllRead = () =>
  api("PATCH", ROUTES.notifications, { read: true });
export const removeNotification = (id) => api("DELETE", itemPath(id));

/* ---- unread count: one number the badge, the tab title and the screen all follow ---- */
const bus = new EventTarget();
export const unread = { count: null }; // null until the server has answered once
function paintBadge(n) {
  const badge = $("#nav-notif-badge");
  if (badge) {
    badge.textContent = n > 99 ? "99+" : String(n);
    badge.hidden = n === 0;
    badge.setAttribute("aria-label", `${n} unread`);
  }
  document.title = n > 0 ? `(${n}) ${BASE_TITLE}` : BASE_TITLE;
}
// source "poll" = the server told us; "local" = we changed it ourselves (mark read, delete, rollback)
export function setUnread(n, source = "local") {
  n = Math.max(0, Number(n) || 0);
  const prev = unread.count;
  unread.count = n;
  paintBadge(n);
  if (n !== prev)
    bus.dispatchEvent(
      new CustomEvent("unread", { detail: { count: n, prev, source } }),
    );
}
export const bump = (delta) =>
  unread.count !== null && setUnread(unread.count + delta); // adjust locally, only once we know the real number
export function onUnread(fn) {
  const f = (e) => fn(e.detail);
  bus.addEventListener("unread", f);
  return () => bus.removeEventListener("unread", f);
}

/* ---- background poll ---- */
let timer = null;
let stopped = false;
async function poll() {
  if (stopped || document.hidden) return;
  try {
    const res = await api("GET", ROUTES.notificationsCount, undefined, {
      quiet: true,
    });
    const d = res?.data ?? res;
    const n = Number(typeof d === "number" ? d : d?.count);
    if (!Number.isFinite(n)) return; // an answer we can't read: keep what we have
    const prev = unread.count;
    setUnread(n, "poll");
    if (
      prev !== null &&
      n > prev &&
      !location.hash.startsWith("#/notifications")
    )
      toast(
        n - prev === 1
          ? "You have a new notification"
          : `You have ${n - prev} new notifications`,
      );
  } catch (e) {
    if (e.missing) stop(); // route not built yet: stop asking and leave the badge hidden
    // any other failure (server down, ...): just try again next time
  }
}
function stop() {
  stopped = true;
  clearInterval(timer);
}
export function startNotifications() {
  stopped = false;
  poll();
  timer = setInterval(poll, POLL_MS);
  document.addEventListener(
    "visibilitychange",
    () => !document.hidden && poll(),
  ); // coming back to the tab: catch up at once
}
