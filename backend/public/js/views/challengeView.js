// views/challengeView.js — Challenge hub. Sections share the same resource route:
// #/challenge/:id, #/challenge/:id/group, and #/challenge/:id/results.
import { h } from "../dom.js";
import { safeId } from "../deepLinks.js";

const tab = (label, href, active) => h("a", { class: `challenge-tab${active ? " active" : ""}`, href, "aria-current": active ? "page" : null }, label);

export function challengeView(rawId, section = "overview") {
  const id = safeId(rawId);
  if (!id) return h("div", { class: "empty" }, h("h3", {}, "Invalid challenge link"), h("a", { class: "btn", href: "#/challenges" }, "Back to challenges"));

  const base = `#/challenge/${encodeURIComponent(id)}`;
  const activeSection = ["overview", "group", "results"].includes(section) ? section : "overview";
  const content = activeSection === "group" ? groupSection() : activeSection === "results" ? resultsSection() : overviewSection(base);

  return h("div", { class: "stack challenge-page" },
    h("div", { class: "page-head" },
      h("div", {},
        h("p", { class: "eyebrow" }, "COMMUNITY CHALLENGE"),
        h("h1", {}, "Challenge overview"),
        h("p", { class: "muted" }, `Challenge reference: ${id}`),
      ),
      h("a", { class: "link", href: "#/challenges" }, "← All challenges"),
    ),
    h("nav", { class: "challenge-tabs", "aria-label": "Challenge sections" },
      tab("Overview", base, activeSection === "overview"),
      tab("Group", `${base}/group`, activeSection === "group"),
      tab("Results", `${base}/results`, activeSection === "results"),
    ),
    content,
  );
}

function overviewSection(base) {
  return h("div", { class: "stack" },
    h("section", { class: "card challenge-detail-hero" },
      h("div", { class: "row between" }, h("span", { class: "pill off" }, "Lifecycle status"), h("span", { class: "muted" }, "Challenge details will load here")),
      h("h2", {}, "Challenge title"),
      h("p", { class: "muted" }, "The challenge description, creator-defined boundaries, rules, duration, and success criteria will appear in this section."),
      h("div", { class: "challenge-meta-grid" },
        metaItem("Duration", "Set by creator"),
        metaItem("Participants", "0"),
        metaItem("Success criteria", "Defined by creator"),
      ),
      h("div", { class: "challenge-lifecycle" },
        ...["Draft", "Registration", "Active", "Completed", "Archived"].map((stage, i) => h("span", { class: "challenge-lifecycle-stage" }, h("b", {}, `0${i + 1}`), stage)),
      ),
    ),
    h("div", { class: "between challenge-section-head" }, h("div", {}, h("h2", {}, "Participant progress"), h("p", { class: "muted" }, "The active dashboard will track everyone participating in this challenge."))),
    h("div", { class: "empty" }, h("h3", {}, "Participant dashboard"), h("p", { class: "muted" }, "Participant progress, check-ins, and challenge-specific ranking will appear here once the challenge data and scoring rules are defined.")),
    h("div", { class: "row" }, h("a", { class: "btn", href: `${base}/progress` }, "Submit progress")),
  );
}

function groupSection() {
  return h("div", { class: "stack" },
    h("section", { class: "card" },
      h("div", { class: "row between" }, h("h2", {}, "Challenge group"), h("span", { class: "pill" }, "Active during challenge")),
      h("p", { class: "muted" }, "Participants can interact here while the challenge is active. When the challenge ends, new group activity stops, but the conversation history remains available."),
    ),
    h("div", { class: "empty" }, h("h3", {}, "Group conversation"), h("p", { class: "muted" }, "Messages and participant activity will appear here.")),
  );
}

function resultsSection() {
  return h("div", { class: "stack" },
    h("section", { class: "card" }, h("h2", {}, "Challenge results"), h("p", { class: "muted" }, "Final results are retained after completion. The ranking metric remains an open product decision.")),
    h("div", { class: "grid challenge-result-grid" },
      h("section", { class: "card" }, h("h3", {}, "Before and after"), h("div", { class: "challenge-photo-pair" }, h("div", {}, h("span", {}, "Before photo")), h("div", {}, h("span", {}, "After photo"))), h("p", { class: "muted" }, "A side-by-side participant collage will be presented here.")),
      h("section", { class: "card" }, h("h3", {}, "Completion certificate"), h("div", { class: "certificate-placeholder" }, h("span", {}, "CERTIFICATE"), h("strong", {}, "Challenge completion"), h("small", {}, "Participant name · Challenge · Completion date")), h("p", { class: "muted" }, "Certificates will be available after the challenge is completed.")),
    ),
  );
}

function metaItem(label, value) {
  return h("div", { class: "challenge-meta-item" }, h("small", { class: "muted" }, label), h("strong", {}, value));
}
