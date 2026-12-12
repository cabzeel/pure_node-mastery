// views/workoutView.js — One workout on its own page, read-only. This is where a "shared with you" notification lands.
//   #/workout/:id
// The server decides who may open it: the owner, or someone it is actively shared with (an unexpired grant).
import { api, one } from "../api.js";
import { ROUTES, USER_ID } from "../config.js";
import { safeId } from "../deepLinks.js";
import { h } from "../dom.js";
import { authorHint, owner } from "../helpers.js";
import { withPerson } from "../people.js";
import { errorBox } from "../ui.js";
import { workoutCard } from "../workoutCard.js";
import { expiresMs, fmtRemaining } from "../workouts.js";
import { backLink, goneBox } from "./postView.js";

export const WORKOUT_SPEC = `GET    ${ROUTES.workouts}/:id   -> { success:true, data:{ ...the workout } }
         Allowed for the OWNER and for anyone it is actively shared with (a sharedWith entry that exists AND whose expiresAt is in the future).
         Everyone else, and an expired or removed share, gets 403 or 404: the page then says it is no longer shared with you.
         For someone it is shared with, the response also carries sharedBy:{ id, name } and sharedUntil (epoch ms), for the banner on top.
         PATCH and DELETE on it stay owner-only.`;

export function workoutView(rawId) {
  const id = safeId(rawId);
  const root = h("div", { class: "stack" }, backLink("#/workouts"));
  if (!id) {
    root.append(goneBox("That link doesn't point to a workout", "The address may have been mistyped or cut short.", "#/workouts", "Go to workouts"));
    return root;
  }
  const slot = h("div", { class: "stack" });
  root.append(slot);

  async function load() {
    slot.replaceChildren(h("div", { class: "card skeleton" }));
    let w;
    try {
      w = one(await api("GET", `${ROUTES.workouts}/${encodeURIComponent(id)}`), "workout");
    } catch (e) {
      slot.replaceChildren(
        (e.status === 404 || e.status === 403) && !e.missing
          ? goneBox("This workout is no longer shared with you", "The share may have ended or been removed, or the workout was deleted.", "#/workouts", "Go to workouts")
          : errorBox(e, WORKOUT_SPEC, load),
      );
      return;
    }
    const shared = Boolean(w.sharedBy) || (owner(w) !== undefined && String(owner(w)) !== USER_ID);
    const until = expiresMs(w.sharedUntil);
    const left = until == null ? "" : until - Date.now() <= 0 ? "Access has ended" : `Access ends in ${fmtRemaining(until - Date.now())}`;
    // Who shared it arrives as an id (sharedBy: id or { id }, else the owner): the name is fetched and fills the banner in.
    const sb = w.sharedBy;
    const sharerId = sb && typeof sb === "object" ? (sb.id ?? owner(w)) : (sb ?? owner(w));
    const by = h("span", {}, "Shared with you");
    if (shared) withPerson(sharerId, { name: sb?.name || authorHint(w).name, avatar: authorHint(w).avatar }, (p) => (by.textContent = p.loading ? "Shared with you" : `Shared with you by ${p.name}`));
    slot.replaceChildren(
      ...(shared ? [h("div", { class: "wk-banner" }, by, left && h("small", {}, left))] : []),
      workoutCard(w), // no actions passed: read-only
    );
  }
  load();
  return root;
}
