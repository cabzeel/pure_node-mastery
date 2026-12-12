// deepLinks.js — Pure (no DOM, no network): the addresses that open one exact resource, in BOTH directions.
//   building:  postLink(...) / workoutLink(...)  ->  "#/post/p1/comment/c2"   (what a notification links to)
//   reading:   parsePostPath(segments)            ->  { postId, commentId }    (what the post page opens)
// Keeping both here means the link a notification builds and the page that reads it can't drift apart.
//
//   #/post/:postId                              the post
//   #/post/:postId/comment/:commentId           the post, comments open, that comment highlighted
//   #/post/:postId/comment/:parentId/reply/:replyId   same, for a reply (its parent comment opens first).
//        This is the same chain as the API path /api/posts/:postId/comments/:commentId/replies/:replyId: post, then comment, then reply.
//   #/workout/:workoutId                        a workout (yours, or one shared with you)

// Ids come from the server (or from whatever is typed in the address bar) and end up inside a URL, so only plain id
// characters are allowed: no "/", "?", "#", spaces or "..". Anything else is treated as "no such id".
const ID = /^[\w-]{1,64}$/;
export const safeId = (v) => (v != null && ID.test(String(v)) ? String(v) : null);

// A notification about a comment or a reply carries up to three ids, and servers name them differently. They are read in ONE place:
//   resourceId (read as targetId)   the post
//   replyId                         the reply, when the notification is about one. Then commentId is the comment it sits under.
//   commentId / parentId            older shape: commentId = what was written, parentId = its top-level comment (only for a reply)
// Returns { commentId, parentId? } as postLink() wants it: for a reply, commentId is the REPLY and parentId its comment.
// A reply whose parent comment is unknown gives {}: the post opens plainly, rather than pointing at a comment that is not there.
export function commentRef(n) {
  const reply = safeId(n.replyId);
  if (reply) {
    const parent = safeId(n.parentId) || safeId(n.commentId);
    return parent ? { commentId: reply, parentId: parent } : {};
  }
  return { commentId: n.commentId, parentId: n.parentId };
}

// null = "can't point at it precisely", so the caller shows no link at all (never a generic list).
export function postLink(postId, { commentId, parentId } = {}) {
  const post = safeId(postId);
  if (!post) return null;
  const c = safeId(commentId);
  if (!c) return `#/post/${post}`;
  const parent = safeId(parentId);
  return parent ? `#/post/${post}/comment/${parent}/reply/${c}` : `#/post/${post}/comment/${c}`;
}
export const workoutLink = (workoutId) => (safeId(workoutId) ? `#/workout/${safeId(workoutId)}` : null);

// segs = the parts after "#/post/". Returns what to open, or null when it isn't a valid address.
export function parsePostPath(segs) {
  const [post, kind, a, kind2, b] = segs;
  const postId = safeId(post);
  if (!postId) return null;
  if (segs.length === 1) return { postId };
  if (kind !== "comment") return null;
  const first = safeId(a);
  if (!first) return null;
  if (segs.length === 3) return { postId, commentId: first };
  if (segs.length === 5 && kind2 === "reply") {
    const reply = safeId(b);
    return reply ? { postId, parentId: first, commentId: reply } : null;
  }
  return null;
}
