// views/notifications.js — The Notifications tab: your notifications newest first, grouped by day.
// Mark one read/unread, mark all read, delete, and "Load more" (the server pages by limit + offset).
// Changes show at once and roll back if the server refuses.
import { ago, fmt, h, ico, iconBtn, toast } from "../dom.js";
import { publicSrc } from "../helpers.js";
import { dayBucket, describe, messageOf } from "../notificationTypes.js";
import {
  NOTIF_SPEC,
  PAGE,
  bump,
  listNotifications,
  markAllRead,
  markRead,
  onUnread,
  removeNotification,
  setUnread,
  unread,
} from "../notifier.js";
import { personAvatar } from "../people.js";
import { errorBox } from "../ui.js";

const failText = (e) => (e.missing ? "Route not built yet (notifications)" : e.message);

export function notificationsView() {
  let tab = "all"; // "all" | "unread"
  let items = []; // everything loaded so far, newest first (the Unread tab shows the unread ones of these)
  let more = false; // the server says there is another page (hasNextPage)
  let loadingMore = false;
  let fresh = 0; // notifications that arrived (poll) while this screen was open
  let token = 0; // lets us ignore a slow answer to an old request (reloaded...)

  const root = h("div", { class: "stack" });
  const tabs = h("div", { class: "seg-group", role: "group", "aria-label": "Show" });
  const readAllBtn = h("button", { type: "button", class: "btn ghost", onclick: () => readAll() }, "Mark all as read");
  const banner = h("div", { class: "wk-banner", hidden: true });
  const list = h("div", { class: "notes" });

  const shown = () => (tab === "unread" ? items.filter((n) => !n.read) : items);

  /* ---- drawing ---- */
  function drawHead() {
    const n = unread.count;
    tabs.replaceChildren(
      ...[
        ["all", "All"],
        ["unread", n ? `Unread (${n > 99 ? "99+" : n})` : "Unread"],
      ].map(([key, label]) =>
        h("button", { type: "button", class: "seg", "aria-pressed": String(tab === key), onclick: () => switchTab(key) }, label),
      ),
    );
    readAllBtn.disabled = !n; // nothing unread (or not known yet): nothing to mark
  }
  function drawBanner() {
    banner.hidden = fresh === 0;
    banner.replaceChildren(
      ...(fresh
        ? [
            h("span", {}, `${fresh} new notification${fresh > 1 ? "s" : ""}`),
            h("button", { type: "button", class: "link", onclick: () => load() }, "Show"),
          ]
        : []),
    );
  }

  function lead(n, t) {
    const badge = h("span", { class: "note-type" }, ico(t.icon));
    // The server sends the actor as an id: personAvatar fetches the picture (people.js). A name/avatar in the payload is only a hint.
    const hasActor = (n.actorId != null && n.actorId !== "") || n.actorName;
    return t.avatar !== false && hasActor
      ? h("div", { class: "note-lead" }, personAvatar(n.actorId, { name: n.actorName, avatar: publicSrc(n.actorAvatar) }), badge)
      : h("div", { class: "note-lead solo" }, badge); // system notifications have no person to show
  }

  function row(n) {
    const t = describe(n);
    const href = t.href(n);
    const sub = t.note?.(n);
    const main = h(
      href ? "a" : "div",
      { class: "note-main", href, onclick: () => !n.read && setRead(n, true) }, // opening it counts as reading it
      h("p", {}, messageOf(n)), // the server's sentence, shown as plain text
      sub && h("small", { class: "muted" }, sub),
      h("time", { class: "muted note-time", datetime: new Date(n.time).toISOString(), title: fmt(n.time) }, ago(n.time)),
    );
    return h(
      "article",
      { class: `note${n.read ? "" : " unread"}` },
      lead(n, t),
      main,
      h(
        "div",
        { class: "note-actions" },
        !n.read && h("span", { class: "note-dot", role: "img", "aria-label": "Unread", title: "Unread" }),
        iconBtn("check", n.read ? "Mark as unread" : "Mark as read", () => setRead(n, !n.read)),
        iconBtn("trash", "Delete notification", () => remove(n), "bad"),
      ),
    );
  }

  const moreButton = () =>
    h("button", { type: "button", class: "btn ghost note-more", disabled: loadingMore, onclick: () => loadMore() }, loadingMore ? "Loading…" : "Load more");

  function draw() {
    drawHead();
    const rows = shown();
    if (!rows.length) {
      const unreadTab = tab === "unread";
      list.replaceChildren(
        h(
          "div",
          { class: "empty" },
          h("h3", {}, unreadTab ? (more ? "No unread notifications loaded yet" : "You're all caught up") : "No notifications yet"),
          h("p", { class: "muted" }, unreadTab ? (more ? "There are older notifications to check." : "Nothing unread right now.") : "Likes, comments, shares and new posts will show up here."),
        ),
        ...(more ? [moreButton()] : []),
      );
      return;
    }
    const nodes = [];
    let last = "";
    for (const n of rows) {
      const label = dayBucket(n.time);
      if (label !== last) nodes.push(h("h4", { class: "note-day" }, label)), (last = label);
      nodes.push(row(n));
    }
    if (more) nodes.push(moreButton());
    list.replaceChildren(...nodes);
  }

  /* ---- loading ---- */
  async function load() {
    const mine = ++token;
    items = [];
    more = false;
    fresh = 0;
    drawBanner();
    drawHead();
    list.replaceChildren(...Array.from({ length: 3 }, () => h("div", { class: "note skeleton", style: "min-height:4.4rem" })));
    try {
      const page = await listNotifications({ offset: 0 });
      if (mine !== token) return;
      items = page.items;
      more = page.more;
      draw();
      fillUnread();
    } catch (e) {
      if (mine === token) list.replaceChildren(errorBox(e, NOTIF_SPEC, load));
    }
  }
  async function loadMore() {
    if (loadingMore || !more) return;
    loadingMore = true;
    const mine = token;
    draw();
    try {
      const page = await listNotifications({ offset: items.length }); // offset = how many we already have
      if (mine !== token) return;
      const seen = new Set(items.map((n) => n.id)); // a notification that arrived meanwhile shifts the pages: never show one twice
      items.push(...page.items.filter((n) => !seen.has(n.id)));
      more = page.more;
    } catch (e) {
      if (mine === token) toast(failText(e), "bad");
    } finally {
      loadingMore = false;
      if (mine === token) draw();
    }
  }
  // The server only pages by offset, so "Unread" filters what is loaded. If that leaves too little to look at, fetch a few more pages.
  async function fillUnread() {
    for (let i = 0; i < 5 && tab === "unread" && more && !loadingMore && shown().length < PAGE; i++) await loadMore();
  }
  function switchTab(key) {
    if (key === tab) return;
    tab = key;
    draw();
    fillUnread();
  }

  /* ---- actions ---- */
  async function setRead(n, read) {
    if (n.read === read) return;
    n.read = read;
    bump(read ? -1 : 1);
    draw();
    try {
      await markRead(n.id, read);
    } catch (e) {
      n.read = !read; // the server said no: put it back
      bump(read ? 1 : -1);
      draw();
      toast(failText(e), "bad");
    }
  }
  async function remove(n) {
    const i = items.indexOf(n);
    if (i < 0) return;
    items.splice(i, 1);
    if (!n.read) bump(-1);
    draw();
    try {
      await removeNotification(n.id);
    } catch (e) {
      items.splice(i, 0, n);
      if (!n.read) bump(1);
      draw();
      toast(failText(e), "bad");
    }
  }
  async function readAll() {
    const was = items.map((n) => n.read);
    const prev = unread.count;
    items.forEach((n) => (n.read = true)); // the server marks every one of them, including pages not loaded yet
    setUnread(0);
    draw();
    try {
      await markAllRead();
    } catch (e) {
      items.forEach((n, i) => (n.read = was[i]));
      if (prev !== null) setUnread(prev);
      draw();
      toast(failText(e), "bad");
    }
  }

  /* ---- new ones arriving while this screen is open ---- */
  const off = onUnread(({ count, prev, source }) => {
    if (!root.isConnected) return off(); // this screen was navigated away from: stop listening
    drawHead();
    if (source === "poll" && prev !== null && count > prev) {
      fresh += count - prev; // don't reshuffle the list under the user's cursor; offer to show them instead
      drawBanner();
    }
  });

  root.append(
    h(
      "div",
      { class: "page-head" },
      h("div", {}, h("h1", {}, "Notifications"), h("p", { class: "muted" }, "Likes, comments, shares and new posts that involve you.")),
      readAllBtn,
    ),
    h("div", { class: "between" }, tabs),
    banner,
    list,
  );
  load();
  return root;
}