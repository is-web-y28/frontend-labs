import { createReviewModel, validateReview } from "./model.js";
import { createReviewStorage } from "./storage.js";
import { createReviewsView } from "./view.js";

export function initReviews(root) {
  if (root.dataset.reviewsInitialized === "true") return;
  root.dataset.reviewsInitialized = "true";

  const storage = createReviewStorage();
  const restored = storage.load();
  const model = createReviewModel(restored.items);
  const view = createReviewsView(root);
  const form = root.querySelector("[data-review-form]");
  const list = root.querySelector("[data-review-list]");
  const search = root.querySelector("[data-review-search]");
  const ratingFilter = root.querySelector("[data-review-rating-filter]");
  const reset = root.querySelector("[data-review-reset]");
  const fields = ["author", "text", "rating"].map((name) => form.elements.namedItem(name));
  let filters = { query: "", rating: "all" };

  function draft() {
    return Object.fromEntries(fields.map((field) => [field.name, field.value]));
  }

  function render() {
    view.render(model.getVisible(filters), model.getAll().length);
  }

  function persist() {
    const result = storage.save(model.getAll());
    view.setStorageWarning(result.warning);
  }

  function validateField(field) {
    const message = validateReview(draft()).errors[field.name] || "";
    field.setCustomValidity(message);
    view.setFieldError(field.name, message);
  }

  form.addEventListener("input", (event) => {
    if (fields.includes(event.target)) validateField(event.target);
    view.setFeedback("");
  });

  form.addEventListener("change", (event) => {
    if (fields.includes(event.target)) validateField(event.target);
  });

  // Capture is required: the native invalid event does not bubble.
  form.addEventListener("invalid", (event) => {
    if (fields.includes(event.target)) validateField(event.target);
  }, true);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = model.add(draft());
    if (!result.ok) {
      fields.forEach(validateField);
      view.setFeedback(result.errors.form || "Проверьте поля формы.");
      form.reportValidity();
      return;
    }

    form.reset();
    fields.forEach((field) => {
      field.setCustomValidity("");
      view.setFieldError(field.name, "");
    });
    persist();
    render();
    const visible = model.getVisible(filters).some((review) => review.id === result.review.id);
    view.setFeedback(visible
      ? "Отзыв добавлен. Спасибо, что поделились опытом!"
      : "Отзыв добавлен, но не подходит под текущий фильтр. Сбросьте фильтр, чтобы увидеть его.");
    fields[0].focus();
  });

  list.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button[data-review-id]");
    if (!button || !list.contains(button)) return;
    const buttons = [...list.querySelectorAll("button[data-review-id]")];
    const focusIndex = buttons.indexOf(button);
    if (!model.remove(button.dataset.reviewId)) return;
    persist();
    render();
    view.setFeedback("Отзыв удалён.");
    const remaining = list.querySelectorAll("button[data-review-id]");
    (remaining[Math.min(focusIndex, remaining.length - 1)] || search).focus();
  });

  function applyFilters() {
    filters = { query: search.value, rating: ratingFilter.value };
    render();
    view.setFeedback("");
  }

  search.addEventListener("input", applyFilters);
  ratingFilter.addEventListener("change", applyFilters);
  reset.addEventListener("click", () => {
    search.value = "";
    ratingFilter.value = "all";
    applyFilters();
    search.focus();
  });

  root.querySelector("[data-review-fields]").disabled = false;
  search.disabled = false;
  ratingFilter.disabled = false;
  reset.disabled = false;
  root.querySelector("[data-review-init]").hidden = true;
  view.setStorageWarning(restored.warning);
  render();
}
