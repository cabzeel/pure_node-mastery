// views/challengeForm.js — Challenge creation form shell.
// The form fields mirror the decisions made for challenge creation. API submission is added with the backend contract.
import { h, toast } from "../dom.js";
import { fieldEl } from "../ui.js";

export function challengeFormView() {
  const fields = [
    { name: "title", label: "Challenge name", required: true, max: 80 },
    { name: "nature", label: "What is this challenge about?", type: "textarea", required: true, max: 600 },
    { name: "boundaries", label: "Boundaries", type: "textarea", max: 1000 },
    { name: "rules", label: "Rules and participation requirements", type: "textarea", required: true, max: 1500 },
    { name: "duration", label: "Duration (days)", type: "number", required: true, min: 1 },
    { name: "successCriteria", label: "What counts as successfully completing this challenge?", type: "textarea", required: true, max: 1000 },
  ];
  const form = h("form", { class: "stack challenge-form" });
  fields.forEach((f) => form.append(fieldEl(f)));
  form.append(
    h("div", { class: "challenge-form-note" },
      h("strong", {}, "A note about the setup"),
      h("p", { class: "muted" }, "You'll define the challenge first. Invitation, registration, participant progress, and the group space belong to the next stages of its lifecycle."),
    ),
    h("div", { class: "row end" },
      h("a", { class: "btn ghost", href: "#/challenges" }, "Cancel"),
      h("button", { class: "btn", type: "submit" }, "Save draft"),
    ),
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    toast("The creation screen is in place. We'll connect it when the challenge API contract is defined.", "ok");
  });
  return h("div", { class: "stack challenge-page" },
    h("div", { class: "page-head" },
      h("div", {},
        h("p", { class: "eyebrow" }, "CHALLENGE SETUP"),
        h("h1", {}, "Create a challenge"),
        h("p", { class: "muted" }, "Set the expectations before inviting people in."),
      ),
      h("a", { class: "link", href: "#/challenges" }, "← All challenges"),
    ),
    h("section", { class: "card challenge-form-card" },
      h("div", { class: "challenge-form-heading" },
        h("h2", {}, "Challenge details"),
        h("p", { class: "muted" }, "Be clear about what participants are agreeing to."),
      ),
      form,
    ),
  );
}
