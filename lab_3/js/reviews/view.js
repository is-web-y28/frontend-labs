function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function reviewItem(review) {
  const item = element("li", "reviews__item");
  const card = element("article", "review-card");
  const header = element("header", "review-card__header");
  const identity = element("div", "review-card__identity");
  identity.append(element("h4", "review-card__author", review.author));
  const time = element("time", "review-card__date", new Intl.DateTimeFormat("ru", { dateStyle: "medium" }).format(new Date(review.createdAt)));
  time.dateTime = review.createdAt;
  identity.append(time);
  header.append(identity, element("p", "review-card__rating", `${review.rating} / 5`));
  const button = element("button", "review-card__delete", "Удалить");
  button.type = "button";
  button.dataset.reviewId = review.id;
  button.setAttribute("aria-label", `Удалить отзыв: ${review.author}, оценка ${review.rating}`);
  card.append(header, element("p", "review-card__text", review.text), button);
  item.append(card);
  return item;
}

export function createReviewsView(root) {
  const list = root.querySelector("[data-review-list]");
  const empty = root.querySelector("[data-review-empty]");
  const count = root.querySelector("[data-review-count]");
  const feedback = root.querySelector("[data-review-feedback]");
  const warning = root.querySelector("[data-storage-warning]");

  function render(items, total) {
    const fragment = document.createDocumentFragment();
    items.forEach((review) => fragment.append(reviewItem(review)));
    list.replaceChildren(fragment);
    count.textContent = `Показано: ${items.length} из ${total}`;
    empty.hidden = items.length > 0;
    empty.textContent = total === 0
      ? "Отзывов пока нет. Оставьте первый — он появится здесь."
      : "Ничего не найдено. Измените условия или сбросьте поиск и оценку.";
  }

  function setFieldError(name, message) {
    const field = root.querySelector(`[name="${name}"]`);
    const error = root.querySelector(`[data-field-error="${name}"]`);
    error.textContent = message;
    error.hidden = !message;
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }

  function setFeedback(message) {
    feedback.textContent = message;
  }

  function setStorageWarning(message) {
    warning.textContent = message;
    warning.hidden = !message;
  }

  return { render, setFieldError, setFeedback, setStorageWarning };
}
