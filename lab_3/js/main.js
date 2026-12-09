import { initReviews } from "./reviews/controller.js";
import { initSlider } from "./slider.js";

document.querySelectorAll("[data-reviews]").forEach(initReviews);
document.querySelectorAll("[data-slider]").forEach(initSlider);
