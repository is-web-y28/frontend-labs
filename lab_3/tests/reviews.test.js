import test from "node:test";
import assert from "node:assert/strict";
import { createReviewModel, filterReviews, isReviewList, validateReview } from "../js/reviews/model.js";
import { createReviewStorage, REVIEWS_STORAGE_KEY } from "../js/reviews/storage.js";

const draft = { author: "Артём", text: "Всё понятно, спасибо за работу!", rating: "5" };
const savedReview = {
  id: "review-test-1", author: "Артём", text: "Хорошая работа с рекламой.",
  rating: 5, createdAt: "2026-12-09T00:00:00.000Z",
};

function memoryStorage(raw = null) {
  let value = raw;
  return {
    getItem(key) { assert.equal(key, REVIEWS_STORAGE_KEY); return value; },
    setItem(key, next) { assert.equal(key, REVIEWS_STORAGE_KEY); value = next; },
    get value() { return value; },
  };
}

test("добавление обрезает пробелы, нормализует оценку и сохраняет ID", () => {
  const model = createReviewModel([], () => "review-stable-id");
  const result = model.add({ author: "  Артём  ", text: "  Всё отлично, спасибо!  ", rating: "4" });
  assert.equal(result.ok, true);
  assert.equal(result.review.author, "Артём");
  assert.equal(result.review.text, "Всё отлично, спасибо!");
  assert.equal(result.review.rating, 4);
  assert.equal(result.review.id, "review-stable-id");
  assert.ok(isReviewList(model.getAll()));
  const snapshot = model.getAll();
  snapshot[0].text = "Внешнее изменение";
  snapshot.pop();
  assert.equal(model.getAll()[0].text, "Всё отлично, спасибо!");
});

test("пробелы, короткий и слишком длинный текст, неверная оценка не добавляются", () => {
  const model = createReviewModel();
  for (const invalid of [
    { ...draft, author: "   " }, { ...draft, author: "я" },
    { ...draft, author: "а".repeat(61) }, { ...draft, text: " \n\t   " },
    { ...draft, text: "коротко" }, { ...draft, text: "а".repeat(1001) },
    { ...draft, rating: "" }, { ...draft, rating: 0 },
    { ...draft, rating: 6 }, { ...draft, rating: 2.5 },
  ]) {
    const result = model.add(invalid);
    assert.equal(result.ok, false);
    assert.ok(Object.values(result.errors).every((message) => message.length > 0));
  }
  assert.deepEqual(model.getAll(), []);
  assert.equal(validateReview({ ...draft, text: " ".repeat(12) }).valid, false);
});

test("поиск без учёта регистра и фильтр оценки не меняют исходный массив", () => {
  const items = [savedReview, { ...savedReview, id: "review-test-2", author: "Лена", rating: 3 }];
  const before = JSON.stringify(items);
  assert.equal(filterReviews(items, { query: " РЕКЛАМОЙ ", rating: "5" }).length, 1);
  assert.equal(filterReviews(items, { query: "лЕнА", rating: "all" })[0].id, "review-test-2");
  assert.equal(filterReviews(items, { query: "нет совпадений" }).length, 0);
  assert.equal(JSON.stringify(items), before);
});

test("добавление и удаление при фильтре работают с устойчивым ID", () => {
  let serial = 0;
  const model = createReviewModel([], () => `review-id-${++serial}`);
  const first = model.add(draft).review;
  const second = model.add(draft).review;
  const filters = { query: "", rating: "5" };
  const hidden = model.add({ ...draft, rating: 1 }).review;
  assert.deepEqual(model.getVisible(filters).map((review) => review.id), [second.id, first.id]);
  assert.equal(model.remove(second.id), true);
  assert.equal(model.remove("missing-id"), false);
  assert.deepEqual(model.getVisible(filters).map((review) => review.id), [first.id]);
  assert.deepEqual(model.getVisible({ query: "", rating: "all" }).map((review) => review.id), [hidden.id, first.id]);
});

test("повторившийся ID заменяется новым, постоянная коллизия обрабатывается", () => {
  const ids = ["review-test-1", "review-test-2"];
  const model = createReviewModel([savedReview], () => ids.shift());
  assert.equal(model.add(draft).review.id, "review-test-2");
  const collision = createReviewModel([savedReview], () => savedReview.id);
  assert.equal(collision.add(draft).ok, false);
  assert.equal(collision.getAll().length, 1);
});

test("при отсутствии сохранённых данных список действительно пуст", () => {
  const memory = memoryStorage();
  const storage = createReviewStorage(() => memory);
  assert.deepEqual(storage.load(), { items: [], warning: "" });
  assert.equal(memory.value, null);
});

test("сохранение и восстановление сохраняют ID, порядок и удаление всех отзывов", () => {
  const memory = memoryStorage();
  const storage = createReviewStorage(() => memory);
  const model = createReviewModel([savedReview]);
  assert.equal(storage.save(model.getAll()).ok, true);
  assert.deepEqual(storage.load().items, [savedReview]);
  model.remove(savedReview.id);
  assert.equal(storage.save(model.getAll()).ok, true);
  assert.equal(memory.value, "[]");
  assert.deepEqual(storage.load(), { items: [], warning: "" });
});

test("повреждённый JSON не ломает загрузку и не перезаписывается до изменения списка", () => {
  const memory = memoryStorage("{broken json");
  const storage = createReviewStorage(() => memory);
  const loaded = storage.load();
  assert.deepEqual(loaded.items, []);
  assert.match(loaded.warning, /JSON/);
  assert.equal(memory.value, "{broken json");
  assert.equal(storage.save([savedReview]).ok, true);
  assert.deepEqual(storage.load().items, [savedReview]);
});

test("неверная структура и дубликаты ID распознаются после JSON.parse", () => {
  for (const value of [
    null, {}, [null], [[]], ["text"], [savedReview, savedReview],
    [{ ...savedReview, id: 1 }], [{ ...savedReview, text: "     " }],
    [{ ...savedReview, author: false }], [{ ...savedReview, rating: "5" }],
    [{ ...savedReview, rating: 7 }], [{ ...savedReview, createdAt: "yesterday" }],
    [{ ...savedReview, createdAt: "2026-12-09" }],
  ]) {
    const storage = createReviewStorage(() => memoryStorage(JSON.stringify(value)));
    assert.deepEqual(storage.load().items, []);
    assert.match(storage.load().warning, /структуру/);
  }
});

test("ошибки доступа, чтения и записи обрабатываются, модель продолжает работать", () => {
  const unavailable = createReviewStorage(() => { throw new Error("SecurityError"); });
  assert.ok(unavailable.load().warning);
  assert.equal(unavailable.save([]).ok, false);
  const readFailure = createReviewStorage(() => ({ getItem() { throw new Error("Read failed"); } }));
  assert.deepEqual(readFailure.load().items, []);
  assert.ok(readFailure.load().warning);
  const model = createReviewModel([savedReview]);
  const writeFailure = createReviewStorage(() => ({ setItem() { throw new Error("QuotaExceededError"); } }));
  model.add(draft);
  assert.equal(writeFailure.save(model.getAll()).ok, false);
  assert.equal(model.getAll().length, 2);
  model.remove(savedReview.id);
  assert.equal(model.getAll().length, 1);
});

test("следующая успешная запись снимает предупреждение; неверные данные не сохраняются", () => {
  const memory = memoryStorage();
  let fail = true;
  const storage = createReviewStorage(() => {
    if (fail) throw new Error("Unavailable");
    return memory;
  });
  assert.equal(storage.save([savedReview]).ok, false);
  fail = false;
  assert.deepEqual(storage.save([savedReview]), { ok: true, warning: "" });
  assert.equal(storage.save([{}]).ok, false);
  assert.deepEqual(storage.load().items, [savedReview]);
});
