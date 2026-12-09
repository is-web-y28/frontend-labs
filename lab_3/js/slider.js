// Every call owns its index and listener. No shared slide state.
export function initSlider(root) {
  if (root.dataset.sliderInitialized === "true") return;
  root.dataset.sliderInitialized = "true";
  const slides = [...root.querySelectorAll("[data-slide]")];
  const dots = [...root.querySelectorAll("[data-slide-to]")];
  const previous = root.querySelector('[data-slider-action="previous"]');
  const next = root.querySelector('[data-slider-action="next"]');
  const status = root.querySelector("[data-slider-status]");
  let current = 0;

  function show(index) {
    if (slides.length === 0) return;
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, position) => {
      const active = position === current;
      slide.hidden = !active;
      slide.classList.toggle("testimonial-slider__slide--current", active);
      slide.setAttribute("role", "group");
      slide.setAttribute("aria-roledescription", "слайд");
      slide.setAttribute("aria-label", `${position + 1} из ${slides.length}`);
    });
    dots.forEach((dot) => {
      const active = Number(dot.dataset.slideTo) === current;
      dot.setAttribute("aria-pressed", String(active));
      dot.classList.toggle("testimonial-slider__dot--current", active);
    });
    if (status) status.textContent = `Слайд ${current + 1} из ${slides.length}`;
  }

  if (previous) previous.disabled = slides.length < 2;
  if (next) next.disabled = slides.length < 2;
  dots.forEach((dot) => { dot.disabled = slides.length < 2; });

  root.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest("button");
    if (!button || !root.contains(button) || button.disabled) return;
    if (button.dataset.sliderAction === "previous") show(current - 1);
    else if (button.dataset.sliderAction === "next") show(current + 1);
    else if (button.hasAttribute("data-slide-to")) {
      const index = Number(button.dataset.slideTo);
      if (Number.isInteger(index) && index >= 0 && index < slides.length) show(index);
    }
  });

  show(current);
}
