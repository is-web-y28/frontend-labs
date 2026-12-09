export const REVIEW_LIMITS = Object.freeze({ author: 60, text: 1000 });

export function validateReview(draft) {
  const author = typeof draft.author === "string" ? draft.author.trim() : "";
  const text = typeof draft.text === "string" ? draft.text.trim() : "";
  const rating = Number(draft.rating);
  const errors = {};

  if (author.length < 2 || author.length > REVIEW_LIMITS.author) {
    errors.author = "Введите имя: от 2 до 60 символов без пробелов по краям.";
  }
  if (text.length < 10 || text.length > REVIEW_LIMITS.text) {
    errors.text = "Напишите отзыв: от 10 до 1000 символов, не только пробелы.";
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = "Выберите оценку от 1 до 5.";
  }

  return { valid: Object.keys(errors).length === 0, errors, value: { author, text, rating } };
}

export function isReviewList(value) {
  if (!Array.isArray(value)) return false;
  const ids = new Set();

  return value.every((review) => {
    if (!review || typeof review !== "object" || Array.isArray(review)) return false;
    const { id, author, text, rating, createdAt } = review;
    if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{8,128}$/.test(id) || ids.has(id)) return false;
    if (typeof rating !== "number" || !validateReview(review).valid) return false;
    if (author !== author.trim() || text !== text.trim()) return false;
    if (typeof createdAt !== "string" || !Number.isFinite(Date.parse(createdAt))) return false;
    if (new Date(createdAt).toISOString() !== createdAt) return false;
    ids.add(id);
    return true;
  });
}

export function filterReviews(reviews, { query = "", rating = "all" } = {}) {
  const needle = query.trim().toLocaleLowerCase("ru");
  return reviews.filter((review) => {
    const matchesText = `${review.author} ${review.text}`.toLocaleLowerCase("ru").includes(needle);
    const matchesRating = rating === "all" || review.rating === Number(rating);
    return matchesText && matchesRating;
  });
}

function makeReviewId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `review-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

// The source array lives here. No DOM, localStorage or filter state in the model.
export function createReviewModel(initial = [], createId = makeReviewId) {
  let reviews = isReviewList(initial) ? initial.map((review) => ({ ...review })) : [];

  function getAll() {
    return reviews.map((review) => ({ ...review }));
  }

  function add(draft) {
    const validation = validateReview(draft);
    if (!validation.valid) return { ok: false, errors: validation.errors };

    let id = createId();
    for (let attempt = 0; reviews.some((review) => review.id === id) && attempt < 10; attempt += 1) {
      id = createId();
    }
    if (reviews.some((review) => review.id === id)) {
      return { ok: false, errors: { form: "Не удалось создать номер отзыва. Повторите добавление." } };
    }

    const review = { id, ...validation.value, createdAt: new Date().toISOString() };
    reviews = [review, ...reviews];
    return { ok: true, review: { ...review } };
  }

  function remove(id) {
    if (!reviews.some((review) => review.id === id)) return false;
    reviews = reviews.filter((review) => review.id !== id);
    return true;
  }

  function getVisible(filters) {
    return filterReviews(getAll(), filters);
  }

  return { getAll, getVisible, add, remove };
}
