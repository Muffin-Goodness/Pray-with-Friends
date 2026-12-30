/** PrayerX home-screen manifest. */
export function renderPrayerxManifest() {
  return JSON.stringify(
    {
      name: "Pray with Friends",
      short_name: "Pray with Friends",
      id: "/",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#4FA3D9",
      theme_color: "#4FA3D9",
      icons: [
        { src: "/__grok/icon-180.png", sizes: "180x180", type: "image/png", purpose: "any" },
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    },
    null,
    2,
  );
}
