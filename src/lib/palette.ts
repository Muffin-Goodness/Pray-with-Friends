/** Sky blue, or glimmering gold on every third seed so marks stay distinct. */
export function isGoldMark(seed = 0) {
  return Math.abs(seed) % 3 === 0;
}

export function oliveGoldGradient(seed = 0, angle = 160): string {
  if (isGoldMark(seed)) {
    return "linear-gradient(#F6CC46, #F6CC46)";
  }
  return `linear-gradient(${angle}deg, #87CEEB 0%, #4FA3D9 100%)`;
}

/** Profile cover: sky gradient with a light wash in the corner. */
export function profileBannerBackground(): string {
  return [
    "radial-gradient(ellipse at 100% 0%, rgba(135,206,235,0.7), transparent 48%)",
    "linear-gradient(165deg, #87CEEB 0%, #4FA3D9 100%)",
  ].join(", ");
}
