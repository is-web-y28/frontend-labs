import test from "node:test";
import assert from "node:assert/strict";
import { initSlider } from "../js/slider.js";

// Small DOM double for isolated state/dispatch tests; real layout is checked in a browser.
class TestElement {
  constructor(dataset = {}, parent = null) {
    this.dataset = dataset;
    this.parent = parent;
    this.disabled = false;
    this.attributes = new Map();
    this.classes = new Set();
    this.classList = { toggle: (name, enabled) => enabled ? this.classes.add(name) : this.classes.delete(name) };
  }
  closest() { return this.button || this; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  hasAttribute(name) { return name === "data-slide-to" && this.dataset.slideTo !== undefined; }
}

globalThis.Element = TestElement;

function fixture(count) {
  const root = new TestElement();
  const slides = Array.from({ length: count }, () => new TestElement({}, root));
  const dots = Array.from({ length: count }, (_, index) => new TestElement({ slideTo: String(index) }, root));
  const previous = new TestElement({ sliderAction: "previous" }, root);
  const next = new TestElement({ sliderAction: "next" }, root);
  const status = new TestElement({}, root);
  const listeners = [];
  root.querySelectorAll = (selector) => selector === "[data-slide]" ? slides : dots;
  root.querySelector = (selector) => selector.includes("previous") ? previous : selector.includes("next") ? next : status;
  root.contains = (element) => element.parent === root;
  root.addEventListener = (name, listener) => { assert.equal(name, "click"); listeners.push(listener); };
  const click = (button) => listeners.forEach((listener) => listener({ target: button }));
  const current = () => slides.findIndex((slide) => !slide.hidden);
  return { root, slides, dots, previous, next, status, click, current, listeners };
}

test("назад и вперёд зацикливаются, виден один слайд, точки синхронизированы", () => {
  const slider = fixture(3);
  initSlider(slider.root);
  assert.equal(slider.current(), 0);
  slider.click(slider.previous);
  assert.equal(slider.current(), 2);
  assert.equal(slider.dots[2].attributes.get("aria-pressed"), "true");
  slider.click(slider.next);
  assert.equal(slider.current(), 0);
  slider.click(slider.dots[1]);
  assert.equal(slider.current(), 1);
  assert.equal(slider.slides.filter((slide) => !slide.hidden).length, 1);
  assert.equal(slider.dots.filter((dot) => dot.attributes.get("aria-pressed") === "true").length, 1);
  assert.equal(slider.status.textContent, "Слайд 2 из 3");
});

test("два экземпляра независимы, повторная инициализация не добавляет обработчики", () => {
  const first = fixture(3);
  const second = fixture(2);
  initSlider(first.root);
  initSlider(second.root);
  initSlider(first.root);
  assert.equal(first.listeners.length, 1);
  first.click(first.next);
  first.click(first.next);
  assert.equal(first.current(), 2);
  assert.equal(second.current(), 0);
  second.click(second.next);
  assert.equal(first.current(), 2);
  assert.equal(second.current(), 1);
});

test("пустой и одноэлементный слайдер не вызывают ошибок, управление отключено", () => {
  for (const count of [0, 1]) {
    const slider = fixture(count);
    assert.doesNotThrow(() => initSlider(slider.root));
    assert.equal(slider.previous.disabled, true);
    assert.equal(slider.next.disabled, true);
    assert.doesNotThrow(() => slider.click(slider.next));
  }
});

test("клик по вложенному значку обрабатывается, посторонняя и неверная точка игнорируются", () => {
  const slider = fixture(3);
  initSlider(slider.root);
  const icon = new TestElement({}, slider.root);
  icon.button = slider.next;
  slider.click(icon);
  assert.equal(slider.current(), 1);
  slider.click(new TestElement({ slideTo: "2" }));
  slider.dots[0].dataset.slideTo = "99";
  slider.click(slider.dots[0]);
  assert.equal(slider.current(), 1);
});
