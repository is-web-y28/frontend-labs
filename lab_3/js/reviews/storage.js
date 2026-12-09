import { isReviewList } from "./model.js";

export const REVIEWS_STORAGE_KEY = "positivus:lab3:reviews:v1";

// Access to localStorage itself can throw, so the provider runs inside try/catch.
export function createReviewStorage(getStorage = () => globalThis.localStorage) {
  function load() {
    try {
      const raw = getStorage().getItem(REVIEWS_STORAGE_KEY);
      if (raw === null) return { items: [], warning: "" };
      const items = JSON.parse(raw);
      if (!isReviewList(items)) {
        return { items: [], warning: "Сохранённые отзывы имеют неверную структуру. Начинаем с пустого списка; новые отзывы заменят эти данные при сохранении." };
      }
      return { items, warning: "" };
    } catch (error) {
      const warning = error instanceof SyntaxError
        ? "Сохранённые отзывы повреждены: не удалось прочитать JSON. Можно добавить новые отзывы и сохранить список заново."
        : "Не удалось прочитать отзывы из хранилища браузера. Раздел работает, но ранее сохранённые отзывы сейчас недоступны.";
      return { items: [], warning };
    }
  }

  function save(items) {
    try {
      if (!isReviewList(items)) throw new TypeError("Invalid review list");
      getStorage().setItem(REVIEWS_STORAGE_KEY, JSON.stringify(items));
      return { ok: true, warning: "" };
    } catch {
      return { ok: false, warning: "Не удалось сохранить изменения в браузере. Текущий список работает до перезагрузки; после открытия страницы могут вернуться прежние данные." };
    }
  }

  return { load, save };
}
