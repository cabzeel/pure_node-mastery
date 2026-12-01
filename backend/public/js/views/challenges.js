// views/challenges.js — Challenges landing page and discovery/list shell.
import { h } from "../dom.js";

export function challengesView() {
  const root = h("div", { class: "stack challenge-page" },
    h("div", { class: "page-head" },
      h("div", {},
        h("p", { class: "eyebrow" }, "COMMUNITY CHALLENGES"),
        h("h1", {}, "Challenges"),
        h("p", { class: "muted" }, "Take on a shared goal, track progress, and see it through together."),
      ),
      h("a", { class: "btn", href: "#/new-challenge" }, "+ Create challenge"),
    ),
    h("section", { class: "challenge-intro card" },
      h("div", { class: "challenge-intro-copy" },
        h("span", { class: "pill" }, "Built around shared goals"),
        h("h2", {}, "Progress is better when it has people behind it."),
        h("p", { class: "muted" }, "Challenges are separate from your workout log. Each one has its own rules, duration, success criteria, participant progress, and group space."),
      ),
      h("div", { class: "challenge-steps" },
        h("div", { class: "challenge-step" }, h("b", {}, "01"), h("span", {}, "Define the challenge")),
        h("div", { class: "challenge-step" }, h("b", {}, "02"), h("span", {}, "Invite registered members")),
        h("div", { class: "challenge-step" }, h("b", {}, "03"), h("span", {}, "Track progress together")),
      ),
    ),
    h("div", { class: "between challenge-section-head" },
      h("div", {}, h("h2", {}, "Your challenges"), h("p", { class: "muted" }, "Challenges you've created or joined will appear here.")),
    ),
    h("div", { class: "empty challenge-empty" },
      h("div", { class: "challenge-empty-mark", "aria-hidden": "true" }, "＋"),
      h("h3", {}, "Your challenge board is waiting"),
      h("p", { class: "muted" }, "Create the first challenge, or open an invitation link from another member to join one."),
      h("a", { class: "btn", href: "#/new-challenge" }, "Create your first challenge"),
    ),
  );
  return root;
}
