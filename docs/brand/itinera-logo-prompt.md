# Itinera logo: Nano Banana prompts

## The idea (why it isn't generic)

No globe, no plane, no map pin, no swoosh. The mark comes from the product's own signature, the dashed route line that runs through the UI (active tab, flight track, itinerary day strip).

**"itinera" has two i's.** Their dots are the trip: the first dot is a solid orange point (where you start), the second is a hollow orange ring (where you're going), and a dashed orange arc joins them over the "t". The word itself carries the route. The stand-alone symbol is a single lowercase "i" whose dot is the hollow ring, with a dashed arc rising from the foot of the stem to the ring: a trip drawn as one letter.

Colours: deep navy `#1E3A8A` for letters, booking orange `#EA580C` for the route. Both work in one colour too.

---

## Prompt 1: full wordmark (use this first)

```
A flat vector logo wordmark for a travel planning brand called "itinera", spelled exactly i-t-i-n-e-r-a, all lowercase, centered on a pure white background.

Lettering: a custom geometric grotesque sans-serif, medium-bold weight, slightly condensed, generous but tight-feeling letter spacing, flat terminals, a single-storey "a", a short crossbar on the "t". Letters are solid deep navy blue, hex #1E3A8A. Crisp, balanced, confident, editorial, like a premium airline or design-led travel company, not playful and not techy.

The signature detail: the dots of the two letter "i"s are replaced by a journey. The dot of the first "i" is a solid circle in vivid orange, hex #EA580C. The dot of the second "i" is a hollow orange ring of the same outer size with a clearly visible stroke. A thin dashed orange arc rises from the first dot, curves smoothly over the top of the letter "t", and lands on the hollow ring, like a flight path on a route map. The dashes are short, evenly spaced, with rounded ends, and the arc stroke is about the same weight as the ring's stroke. The arc sits above the x-height and never touches the letters.

Style: flat two-colour vector, solid fills only, no gradients, no shadows, no 3D, no glow, no texture, no outlines around letters, no background shapes, no badge, no icon to the left, no tagline, no extra text, no mockup. Perfect geometric curves, optically balanced spacing, lots of white space around the logo. Clean enough to trace to SVG.
```

## Prompt 2: symbol only (favicon and app icon)

```
A flat vector logo symbol on a pure white background: a single bold lowercase letter "i" in deep navy blue, hex #1E3A8A, with a short stem and flat ends. Instead of a normal dot, the "i" has a hollow ring in vivid orange, hex #EA580C, with a clearly visible stroke. A dashed orange arc starts at the bottom of the stem on the left, sweeps up and around in one smooth curve, and ends exactly at the orange ring, like a flight route drawn on a map. Short evenly spaced dashes with rounded ends, stroke weight matching the ring. The whole symbol fits inside a square with balanced negative space and still reads clearly at 16 by 16 pixels.

Flat two-colour vector, solid fills only, no gradients, no shadows, no 3D, no background shape, no text, no mockup, perfect geometry, clean enough to trace to SVG.
```

## Prompt 3: reversed, for dark backgrounds

```
The same "itinera" wordmark as described: lowercase custom geometric grotesque sans-serif, the first "i" dot a solid orange circle, the second "i" dot a hollow orange ring, a dashed orange arc joining them over the "t". This version sits on a solid deep navy background, hex #172F70. Letters are off-white, hex #F8FAFC. The route elements are a lighter orange, hex #FB923C. Flat two-colour vector, no gradients, no shadows, no texture, no extra text, no mockup, generous margins.
```

## Prompt 4: one colour (stamps, print, watermark)

```
The same "itinera" wordmark, entirely in a single solid colour, deep navy hex #1E3A8A, on pure white. The first "i" dot is a solid circle, the second "i" dot is a hollow ring, joined by a thin dashed arc over the "t". Flat vector, one colour only, no gradients, no shadows, no extra text.
```

---

## If a result goes wrong, add one of these lines and regenerate

| Problem | Add to the prompt |
|---|---|
| Wrong spelling or extra letters | `The only text in the image is the seven lowercase letters "itinera". Nothing else.` |
| Looks like a generic tech logo | `Avoid rounded bubbly letterforms. Think Swiss editorial type, not a startup app.` |
| Arc is solid or messy | `The arc is made of 9 to 12 separate short dashes with equal gaps.` |
| Arc touches letters | `Keep a clear gap between the arc and the top of every letter.` |
| Adds a plane, globe or pin | `Do not draw any plane, globe, map pin, compass or suitcase.` |
| Gradient or shading appears | `Pure flat fills. Exactly two colours: #1E3A8A and #EA580C.` |

## Tips for clean SVG conversion

- Generate at the largest size available, with the logo filling about 60% of the width.
- Trace with a high-precision setting and 2 to 3 colours (white, navy, orange). Delete the white background shape afterwards.
- Check the dashes came out as separate shapes with equal gaps; if not, I can redraw the arc as an exact SVG path with `stroke-dasharray`, which also lets the app animate the route drawing in.
- Send me the SVG and I'll clean the paths, set the exact hex values, build the favicon set, and make a light, dark and one-colour version for the app.
