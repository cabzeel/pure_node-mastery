// views/postView.js — One post on its own page. This is where a notification about a post (or about one of its comments) lands.
//   #/post/:id                          just the post
//   #/post/:id/comment/:cid             the post with its comments open and that comment highlighted
//   #/post/:id/comment/:pid/reply/:rid  same, for a reply (the parent's replies open first)
import { api, one } from "../api.js";
import { openComments } from "../comments.js";
import { ROUTES } from "../config.js";
import { parsePostPath } from "../deepLinks.js";
import { h, toast } from "../dom.js";
import { owned } from "../helpers.js";
import { postCard } from "../postCard.js";
import { ask, dlg, errorBox } from "../ui.js";

export const POST_SPEC = `GET    ${ROUTES.posts}/:id   -> { success:true, data:{ ...the post, same fields as in the feed } }
         404 (or 403) when it doesn't exist or isn't visible to the caller: the page then says the post is no longer available.`;

export const backLink = (fallback) =>
  h(
    "a",
    {
      class: "back",
      href: fallback,
      onclick: (e) => {
        if (history.length > 1) {
          e.preventDefault();
          history.back(); // back to wherever the person came from, usually the notification list
        }
      },
    },
    "← Back",
  );

// An expected outcome of a notification (the thing was deleted, or the share ended), so a calm page, not an error dump.
export const goneBox = (title, hint, toHref, toLabel) =>
  h("div", { class: "empty" }, h("h3", {}, title), h("p", { class: "muted" }, hint), h("a", { class: "btn ghost", href: toHref }, toLabel));

export function postView(...segs) {
  const target = parsePostPath(segs);
  const root = h("div", { class: "stack" }, backLink("#/feed"));
  if (!target) {
    root.append(goneBox("That link doesn't point to a post", "The address may have been mistyped or cut short.", "#/feed", "Go to the feed"));
    return root;
  }
  const slot = h("div", { class: "feed" });
  root.append(slot);
  let p;

  const draw = () =>
    slot.replaceChildren(
      postCard(p, owned(p) ? { onEdit: () => (location.hash = `#/edit-post/${p.id}`), onDel: remove } : {}),
    );

  async function remove() {
    if (!(await ask({ title: "Delete this post?", confirm: "This cannot be undone.", danger: true, submit: "Delete" }))) return;
    try {
      await api("DELETE", `${ROUTES.posts}/${encodeURIComponent(p.id)}`);
      toast("Deleted");
      location.hash = "#/feed";
    } catch (e) {
      toast(e.message, "bad");
    }
  }

  // Open the comments panel on the exact comment. The card was drawn before the panel could change its count, so draw it again on close.
  function openPanel() {
    const count = p.commentCount ?? (Number.isFinite(p.comments) ? p.comments : 0);
    openComments(p, count, (n) => (p.commentCount = n), { commentId: target.commentId, parentId: target.parentId });
    dlg.addEventListener("close", draw, { once: true });
  }

  async function load() {
    slot.replaceChildren(h("div", { class: "card skeleton" }));
    try {
      p = one(await api("GET", `${ROUTES.posts}/${encodeURIComponent(target.postId)}`), "post");
    } catch (e) {
      slot.replaceChildren(
        (e.status === 404 || e.status === 403) && !e.missing
          ? goneBox("This post is no longer available", "It may have been deleted.", "#/feed", "Go to the feed")
          : errorBox(e, POST_SPEC, load),
      );
      return;
    }
    draw();
    if (target.commentId) openPanel();
  }
  load();
  return root;
}
