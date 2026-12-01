// views/challengeProgress.js — Progress submission route shell.
import { h, toast } from "../dom.js";
import { safeId } from "../deepLinks.js";
import { fieldEl } from "../ui.js";

export function challengeProgressView(rawId) {
  const id = safeId(rawId);
  if (!id) return h("div", { class: "empty" }, h("h3", {}, "Invalid challenge link"), h("a", { class: "btn", href: "#/challenges" }, "Back to challenges"));

  const form = h("form", { class: "stack challenge-form" },
    fieldEl({ name: "update", label: "Progress update", type: "textarea", required: true, max: 1000 }),
    h("div", { class: "field" },
      h("label", { for: "progress-evidence" }, "Progress photo (optional)"),
      h("input", { id: "progress-evidence", name: "evidence", type: "file", accept: "image/*" }),
      h("small", { class: "muted" }, "Evidence requirements will follow the rules set by the challenge creator."),
    ),
    h("div", { class: "row end" },
      h("a", { class: "btn ghost", href: `#/challenge/${encodeURIComponent(id)}` }, "Cancel"),
      h("button", { class: "btn", type: "submit" }, "Submit progress"),
    ),
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    toast("Progress submission is scaffolded. The challenge-specific submission rules will be connected next.", "ok");
  });

  return h("div", { class: "stack challenge-page" },
    h("div", { class: "page-head" },
      h("div", {}, h("p", { class: "eyebrow" }, "PARTICIPANT UPDATE"), h("h1", {}, "Submit progress"), h("p", { class: "muted" }, "Record an update for this challenge.")),
      h("a", { class: "link", href: `#/challenge/${encodeURIComponent(id)}` }, "← Back to challenge"),
    ),
    h("section", { class: "card challenge-form-card" }, form),
  );
}
