export function createPageHead(title: string, description: string) {
  return () => ({
    meta: [
      { title: `${title} · Ledgerly` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} · Ledgerly` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  });
}
