/** Compact geometric portrait used as a seeded profile photo. Sky and gold only. */
export function portraitDataUri(hue: number) {
  const gold = Math.abs(hue) % 3 === 0;
  const skin = "hsl(28 30% 74%)";
  const hair = "#163044";
  const shirt = gold ? "#F6CC46" : "#4FA3D9";
  const bg = gold ? "#87CEEB" : "#3E8FC4";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <rect width="64" height="64" fill="${bg}"/>
    <ellipse cx="32" cy="70" rx="28" ry="22" fill="${shirt}"/>
    <circle cx="32" cy="28" r="14" fill="${skin}"/>
    <path d="M16 30c2-16 12-22 16-22s14 6 16 22c-4-8-10-12-16-12s-12 4-16 12z" fill="${hair}"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
