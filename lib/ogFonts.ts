// Loads fonts for next/og images from Google Fonts (free, CDN-cached).
// Falls back to the built-in font if the network is unavailable.

async function load(spec: string, text?: string) {
  const url = `https://fonts.googleapis.com/css2?family=${spec}${text ? `&text=${encodeURIComponent(text)}` : ""}`;
  const css = await (await fetch(url, { signal: AbortSignal.timeout(4000) })).text();
  const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!src) throw new Error("font url not found");
  return (await fetch(src, { signal: AbortSignal.timeout(4000) })).arrayBuffer();
}

export async function ogFonts(displayText: string, handText = "") {
  try {
    const [display, mono, sans, hand] = await Promise.all([
      load("Archivo:wdth,wght@125,900", displayText.toUpperCase()),
      load("Courier+Prime:wght@700"),
      load("Public+Sans:wght@500"),
      handText ? load("Caveat:wght@700", handText) : Promise.resolve(null),
    ]);
    const fonts = [
      { name: "Display", data: display, weight: 900 as const, style: "normal" as const },
      { name: "Mono", data: mono, weight: 700 as const, style: "normal" as const },
      { name: "Sans", data: sans, weight: 500 as const, style: "normal" as const },
    ];
    if (hand) fonts.push({ name: "Hand", data: hand, weight: 700 as const, style: "normal" as const });
    return fonts;
  } catch {
    return undefined;
  }
}
