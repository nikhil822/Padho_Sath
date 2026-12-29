// Scrolls something into view, without the glide if the phone is set to reduce motion.
export function bringIntoView(element) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "center" });
}
