// notificationTypes.js — Pure (no DOM, no network): what goes AROUND a notification's message, and how they are grouped by day.
//
// The SERVER writes the sentence: n.message. The client shows it as plain text and never builds one from other fields.
// The notification's `type` only decides the extras:
//   icon    the line icon on the badge (a key of ICONS in dom.js)
//   href    where a click goes. PRECISE or nowhere: the exact post, comment or workout the notification is about, built from
//           ids the server sends. If an id is missing or isn't a plain id, href is null and the row has no link. There is
//           no fallback to a generic list.
//   avatar  false = don't show the actor's avatar (the notification is about the recipient themselves)
//   note    optional second line. Only for things a fixed sentence can't say, like a countdown that keeps changing
// To support a new type, add ONE entry here. A type that isn't listed still shows its message, with a bell and no link.
import { commentRef, postLink, safeId, workoutLink } from "./deepLinks.js";
import { expiresMs, fmtRemaining } from "./workouts.js";

// The ids a comment or reply notification carries are sorted out in deepLinks.js (commentRef): post -> comment -> reply.
// Like and comment are lenient: without a comment id the link still opens the right post.
const commentTarget = (n) => postLink(n.targetId, commentRef(n));
// A reply is PRECISE or nowhere: it needs the post, the comment it sits under AND the reply itself. Missing any of them, there is no link.
const replyTarget = (n) => {
  const { commentId, parentId } = commentRef(n);
  return safeId(commentId) && safeId(parentId) ? postLink(n.targetId, { commentId, parentId }) : null;
};

export const TYPES = {
  // A like on a post OR on a comment/reply. For a comment like the server also sends commentId (and parentId for a reply),
  // so the post opens with its comments panel on that comment, highlighted. For a post like those are absent: the plain post.
  like: { icon: "heart", href: commentTarget },
  // A comment that was written on a post.
  comment: { icon: "comment", href: commentTarget },
  // A reply that was written under a comment. Opens the post, that comment's replies, and highlights this reply:
  // #/post/:postId/comment/:commentId/reply/:replyId  (the chain of /api/posts/:postId/comments/:commentId/replies/:replyId).
  reply: { icon: "reply", href: replyTarget },
  // Goes ONLY to the post's author, who is also the actor, so no avatar.
  post_creation: { icon: "edit", avatar: false, href: (n) => postLink(n.targetId) },
  share: {
    icon: "share",
    href: (n) => workoutLink(n.targetId), // targetId = the workout that was shared
    note: (n) => {
      const end = expiresMs(n.expiresAt);
      if (end == null) return "";
      const left = end - Date.now();
      return left <= 0 ? "Access has ended" : `Access ends in ${fmtRemaining(left)}`;
    },
  },
};

export const describe = (n) => (Object.hasOwn(TYPES, n.type) ? TYPES[n.type] : { icon: "bell", href: () => null });

// The sentence to show. If the server sent none (or only spaces), a neutral line instead of an empty row.
export const messageOf = (n) => (typeof n.message === "string" && n.message.trim()) || "You have a new notification";

// Group label for the day a notification arrived (ms): Today, Yesterday, This week, Earlier
export function dayBucket(ms, now = new Date()) {
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((midnight(now) - midnight(new Date(ms))) / 864e5);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? "This week" : "Earlier";
}