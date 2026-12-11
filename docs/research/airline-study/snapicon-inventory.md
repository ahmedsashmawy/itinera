# Snapicon — Free (Community) Icon Inventory for Itinera

Scope: the free **Community tier** of [Snapicon](https://snapicon.dev) animated SVG icons, as they bear on Itinera (a travel-booking web app: flights, hotels, itineraries, bookings, blog, notifications, favourites, profile, admin dashboards). Compiled by fetching the public site, its machine-readable endpoints, and its public registry; no login, no purchase.

- Data captured: **2026-12-11**. Snapicon's own pricing doc lists "Last updated: 2026-12-02".
- Totals verified against the site: **1,671 icons total · 250 Free (Community) · 1,421 Pro**.

## 1. Install command and token

**Registry URL format (per icon):** `https://snapicon.dev/r/<slug>.json`

```bash
# Single free Community icon — no token required
npx shadcn@latest add https://snapicon.dev/r/bell-icon.json
```

- The slug is the icon's registry file name (e.g. `bell-icon`, `plane-takeoff-icon`); the full slug list is in section 2.
- **Free icons do not need a token.** Verified: `https://snapicon.dev/r/bell-icon.json` returns `HTTP 200`; a Pro slug returns `HTTP 401` with `{"error":"This is a Pro icon. Activate your license at https://snapicon.dev/activate and pass the seat token as ?token=... or an Authorization: Bearer header."}`.
- **Pro icons need a seat token** appended to the URL (or an `Authorization: Bearer` header):

```bash
npx shadcn@latest add "https://snapicon.dev/r/<pro-slug>.json?token=YOUR_SEAT_TOKEN"
```

- Alternate package managers: `pnpm dlx shadcn@latest add …`, `yarn dlx shadcn@latest add …`, `bunx --bun shadcn@latest add …`.
- Runtime dependency: only `motion` (Motion for React / Framer Motion), shared peer dependency. Each icon lands as a `.tsx` component under `components/icons/`.

## 2. Free icon names by category (250)

The 250 free Community icons, grouped by category. Slugs are exactly the `<slug>` in `https://snapicon.dev/r/<slug>.json`.

Actions (36): bell-icon, heart-icon, trash-icon, sparkles-icon, zap-icon, bookmark-icon, refresh-icon, upload-icon, wand-icon, rocket-icon, target-icon, package-icon, shopping-cart-icon, arrow-right-icon, check-icon, plus-icon, minus-icon, user-minus-icon, user-check-icon, undo-icon, redo-icon, corner-down-right-icon, log-in-icon, log-out-icon, user-x-icon, rotate-cw-icon, rotate-ccw-icon, circle-check-icon, circle-x-icon, bell-ring-icon, trash-2-icon, bookmark-plus-icon, clipboard-icon, save-icon, maximize-2-icon, minimize-2-icon

Analytics (1): gauge-icon

Arrows (30): arrow-expand-diagonal-icon, arrow-collapse-diagonal-icon, arrow-right-nudge, arrow-up-right-launch, arrows-swap-horizontal, arrow-u-turn, arrows-expand-diagonal, arrow-refresh-cw, arrow-bounce-down, arrow-upload-tray, arrow-left-back, arrows-swap-vertical, arrow-corner-enter, arrow-trend-up, arrow-move-all, arrow-step-forward, arrow-circle-right, arrow-circle-left, arrow-circle-up, arrow-circle-down, arrow-up-nudge, arrow-down-nudge, arrow-trend-down, arrow-download-tray, arrow-step-backward, arrow-refresh-ccw, arrow-up-left-launch, arrow-down-right-launch, arrow-down-left-launch, arrow-corner-up-right

Audio (2): mic-icon, volume-icon

Badges (1): check-check-icon

Communication (20): send-icon, mail-icon, bell-off-icon, user-icon, user-plus-icon, inbox-icon, message-square-icon, phone-call-icon, megaphone-icon, paperclip-icon, users-icon, message-circle-icon, send-horizontal-icon, at-sign-icon, share-2-icon, rss-icon, smile-icon, chat-typing-icon, paper-plane-icon, newsletter-icon

Development (2): terminal-icon, code-icon

Editor (10): scissors-icon, highlighter-pen, crop-frame, eraser-wipe, undo-history, redo-history, text-bold, text-italic, text-underline, bullet-list

Files (3): folder-icon, file-stack-icon, file-badge-check-icon

Interface (66): download-icon, search-icon, copy-icon, menu-icon, eye-icon, compass-icon, wifi-icon, sliders-icon, link-icon, toggle-icon, eye-off-icon, wifi-off-icon, maximize-icon, minimize-icon, layers-icon, qr-code-icon, lightbulb-icon, credit-card-icon, close-icon, edit-icon, filter-icon, star-icon, external-link-icon, file-text-icon, pin-icon, flag-icon, trending-up-icon, trending-down-icon, navigation-icon, bar-chart-icon, grid-icon, list-checks-icon, percent-icon, tag-icon, file-check-icon, sliders-horizontal-icon, map-icon, chevron-down-icon, chevron-up-icon, chevron-right-icon, chevron-left-icon, chevrons-up-down-icon, hash-icon, gift-icon, shopping-bag-icon, wallet-icon, dollar-sign-icon, palette-icon, moon-icon, store-icon, line-chart-icon, pie-chart-icon, toggle-right-icon, mouse-pointer-icon, box-icon, table-icon, ticket-icon, receipt-text-icon, circle-help-icon, list-filter-icon, circle-dollar-sign-icon, folder-open-icon, file-plus-icon, calendar-days-icon, calendar-check-icon, alarm-clock-icon

Media (15): sun-moon-icon, flame-icon, camera-icon, mic-off-icon, volume-x-icon, play-icon, pause-icon, cloud-lightning-icon, headphones-icon, speaker-icon, film-icon, repeat-icon, shuffle-icon, volume-2-icon, audio-waveform-icon

Navigation (24): globe-icon, map-pin-icon, gps-pin-navigate-icon, plane-takeoff-icon, plane-landing-icon, folded-map, radar-locate, signpost-split, route-waypoints, turn-right-nav, traffic-light, nav-arrow-cursor, roundabout-nav, metro-train, reroute-uturn, parking-sign, bike-lane-nav, fuel-pitstop, compass-rose, ev-charger-station, taxi-cab, cargo-ship, turn-left-nav, go-straight-nav

Social (12): share-icon, thumbs-up-icon, thumbs-down-icon, repost-cycle, mention-at, hashtag-trend, follow-user, bookmark-save, verified-seal, pin-post, link-copy, emoji-smile

System (25): settings-icon, plug-connected-icon, shield-check-icon, lock-icon, battery-icon, unlock-icon, shield-alert-icon, cpu-icon, bluetooth-icon, printer-icon, battery-charging-icon, fingerprint-icon, key-icon, info-icon, alert-triangle-icon, help-circle-icon, activity-icon, archive-icon, history-icon, folder-plus-icon, cloud-icon, cloud-download-icon, cloud-upload-icon, database-icon, power-icon

Time (2): clock-icon, calendar-icon

Weather (1): cloud-rain-icon

## 3. Pro-only icons (1,421)

**Rule:** every icon *not* in the section-2 list is Pro-only. Pro-only covers all of **Brands, iOS, Emojis, Fintech, Commerce, Devices, Foods, Gaming, Science, Tools, Security, Health, Shapes** (these categories are Pro in full), plus the Pro remainder of the mixed categories.

Pro-only counts per category (sums to 1,421):

| Category | Pro | Category | Pro | Category | Pro |
|---|---:|---|---:|---|---:|
| Emojis | 431 | Analytics | 40 | Navigation | 24 |
| Brands | 147 | Editor | 33 | Media | 23 |
| Interface | 69 | Development | 33 | System | 22 |
| Foods | 47 | Audio | 27 | Time | 22 |
| AI | 44 | Devices | 25 | Actions | 19 |
| Health | 43 | Security | 18 | Communication | 17 |
| iOS | 40 | Gaming | 33 | Badges | 13 |
| Tools | 40 | Science | 37 | Arrows | 8 |
| Commerce | 38 | Shapes | 35 | | |
| Fintech | 28 | Weather | 32 | | |

Full Pro-only slug list, grouped by category:

AI (44): ai-neural-graph-icon, ai-brain-synapse-icon, ai-agent-bot-icon, ai-prompt-terminal-icon, ai-vision-eye-icon, ai-voice-waveform-icon, ai-model-cube-icon, ai-context-window-icon, ai-chip-npu-icon, ai-workflow-nodes-icon, ai-sparkle-send-icon, ai-chat-bubble-sparkle-icon, ai-search-sparkle-icon, ai-settings-tune-icon, ai-document-summarize-icon, ai-sparkle-switch-icon, token-stream-icon, ai-code-generate-icon, ai-vector-search-icon, ai-rag-retrieval-icon, ai-guardrails-icon, ai-multimodal-icon, ai-reasoning-tree-icon, ai-agent-loop-icon, ai-image-generate-icon, ai-fine-tune-icon, ai-prompt-library-icon, ai-agent-icon, ai-voice-wave-icon, ai-memory-chip-icon, ai-guardrail-shield-icon, ai-summarize-text-icon, ai-chat-sparkle-icon, ai-translate-spark-icon, ai-tool-call-icon, ai-model-router-icon, ai-hallucination-check-icon, ai-audio-transcribe-icon, ai-dataset-curate-icon, ai-eval-benchmark-icon, ai-embedding-space-icon, ai-prompt-inject-block-icon, ai-deep-research-icon, ai-video-generate-icon

Actions (19): magnet-icon, anchor-icon, split-icon, merge-icon, sparkle-icon, truck-icon, package-check-icon, package-open-icon, undo-2-icon, redo-2-icon, invoice-icon, scroll-top-icon, cta-button-icon, discount-badge-icon, sparkles-ai-icon, rocket-launch-icon, bell-notification-icon, zap-bolt-icon, wand-magic-icon

Analytics (40): trend-up-stock-chart-icon, pie-chart-slice-icon, funnel-conversion, heatmap-matrix, radar-spider-chart, ab-split-test, kpi-speedometer, donut-breakdown, scatter-anomaly, cohort-retention, sankey-flow, live-telemetry, bar-race-rank, bell-curve-dist, data-cube-slice, geo-traffic-globe, waterfall-variance, sql-query-join, forecast-horizon, boxplot-quartile, treemap-layout, dashboard-bento, audit-log-stream, pivot-table, gantt-timeline, correlation-matrix, data-pipeline-etl, database-shard, threshold-alert, bubble-chart-cluster, streamgraph-wave, metric-counter-flip, pareto-chart, latency-ping, audience-segment, churn-rate-drop, report-export, trend-down-stock-chart, report-import, growth-rate-surge

Arrows (8): arrow-merge-converge, arrow-orbit-cycle, arrow-bounce-up, arrow-split-diverge, arrow-square-right, arrow-undo-curve, arrow-redo-curve, arrows-repeat-loop

Audio (27): waveform-scrubber-icon, subwoofer-bass-icon, headphones-beat, equalizer-bars, music-note-bounce, volume-mute, radio-tuner, audio-mixer, earbuds-wireless, sound-spatial, piano-keys, guitar-pick, drum-kit, playlist-queue, audio-jack, record-button, noise-cancel, vu-meter, synth-knob, boombox-stereo, dj-turntable, voice-memo, audiobook-play, soundbar-atmos, studio-monitor, audio-loop, audio-shuffle

Badges (13): verified-badge-icon, hexagon-badge-icon, medal-ribbon, badge-percent, badge-new-spark, badge-bolt-pro, badge-crown-elite, badge-lock-private, badge-rosette-seal, badge-heart-supporter, badge-dollar-paid, badge-star-rank, badge-info-help

Brands (147): sixtyframes, apple-icon, react-icon, android-icon, chrome-icon, github-icon, nextjs-icon, figma-icon, spotify-icon, python-icon, vercel-icon, snapicon-icon, tailwind-icon, typescript-icon, supabase-icon, docker-icon, nodejs-icon, nike-icon, youtube-icon, instagram-icon, discord-icon, netflix-icon, tesla-icon, slack-icon, twitch-icon, airbnb-icon, steam-icon, google-icon, samsung-icon, openai-icon, git-icon, vscode-icon, whatsapp-icon, linux-icon, claude-icon, copilot-icon, gitlab-icon, kubernetes-icon, swift-icon, rust-icon, postgres-icon, stripe-icon, linear-icon, notion-icon, raycast-icon, sentry-icon, prisma-icon, microsoft, meta, linkedin, tiktok, reddit, telegram, shopify, cloudflare, firebase, vue, amazon, mongodb, redis, graphql, vite, svelte, paypal, snapchat, pinterest, aws, x-twitter, flutter, framer, dribbble, dropbox, kotlin, angular, zoom, webflow, sketch, adobe, mastercard, atlassian, jira, trello, bitcoin, ethereum, medium, xbox, digitalocean, nintendo-switch, duolingo, astro, bun, soundcloud, unity, blender, obsidian, playstation, substack, loom, netlify, webpack, pnpm, bluesky, deno, firefox, brave, vimeo, go, gemini, threads, perplexity, huggingface, cursor, asana, hubspot, terraform, grafana, algolia, mercedes, bmw, audi, adidas, nvidia, beats, mistral, arc, volkswagen, wise, google-drive, gmail, google-maps, messenger, cashapp, opera, youtube-music, bitbucket, heroku, riot-games, solana, mcdonalds, roblox, ubisoft, patreon, unsplash, behance, miro, nuxt, strava

Commerce (38): shopping-bag-add-icon, barcode-scanner-icon, receipt-tax-icon, coupon-tear-icon, gift-box-unbox-icon, price-tag-swing-icon, delivery-truck-icon, storefront-awning-icon, shopping-cart-rush-icon, return-parcel-icon, flash-sale-badge-icon, wishlist-bookmark-icon, order-track-pin-icon, package-unbox-icon, review-star-burst-icon, shopping-basket-icon, gift-card-swipe-icon, warehouse-shelf-icon, price-drop-alert-icon, size-ruler-fit-icon, checkout-pos-tap-icon, support-chat-headset-icon, cart-checkout-check-icon, pickup-locker, cart-remove, express-clock, product-filter, compare-products, promo-megaphone, cashback-refund, shipping-label, verified-merchant, loyalty-vip-card, auction-gavel, store-open-sign, parcel-scale, order-checklist, clothing-hanger

Communication (17): radio-tower-icon, heart-handshake-icon, satellite-dish-icon, bot-message-square-icon, laugh-icon, angry-icon, heart-crack-icon, screen-share-icon, message-square-code-icon, beacon-icon, bullhorn-icon, testimonial-quote-icon, announcement-banner-icon, social-share-icon, feedback-widget-icon, live-chat-widget-icon, changelog-icon

Development (33): merge-conflict-icon, brackets-curly-icon, git-feature-branch, api-plug, cpu-processor, bug-debug, server-rack, pull-request, deploy-rocket, container-cube, regex-pattern, webhook-event, code-diff, hot-reload, compile-gear, cloud-deploy, key-auth, browser-inspect, secret-env, package-dep, ssh-tunnel, firewall-shield, branch-merge, git-commit, code-format, database-query, binary-stream, json-tree, repo-fork, sdk-puzzle, test-check, console-log, version-tag

Devices (25): smartphone-icon, laptop-icon, smartwatch-icon, server-icon, webcam-icon, thermometer-icon, flask-icon, satellite-icon, microscope-icon, hard-drive-icon, monitor-icon, scan-face-icon, scan-eye-icon, circuit-board-icon, cable-icon, scan-barcode-icon, scan-icon, microchip-icon, airplay-icon, antenna-icon, qr-scanner-icon, drone-icon, vr-headset-icon, signal-cellular-icon, sim-card-icon

Editor (33): infinite-canvas-icon, distribute-spacing-icon, scissors-cut, layer-deck, magic-wand, text-align-center, color-palette, pen-bezier, paint-bucket, ruler-measure, grid-snap, opacity-blend, clone-stamp, flip-horizontal, image-frame, sliders-tune, eyedropper-sample, brush-stroke, table-grid, zoom-in-canvas, group-bounds, text-strikethrough, artboard-frame, mask-clip, type-kerning, keyframe-node, boolean-union, split-view, guides-magnet, transform-rotate, lasso-loop, font-size-scale, gradient-mesh

Emojis (431): emoji-partying, emoji-pleading, emoji-cold-face, emoji-smiling-hearts, emoji-joy-tears, emoji-heart-eyes, emoji-sunglasses-cool, emoji-fire-flame, emoji-mind-blown, emoji-thinking, emoji-grinning, emoji-squinting-laugh, emoji-rofl, emoji-halo-angel, emoji-holding-tears, emoji-smiling-tear, emoji-grinning-sweat, emoji-relieved, emoji-upside-down, emoji-winking, emoji-kissing, emoji-tongue-out, emoji-kissing-smiling, emoji-squinting-tongue, emoji-kissing-blush, emoji-winking-tongue, emoji-blowing-kiss, emoji-savoring-food, emoji-zany, emoji-raised-eyebrow, emoji-disguised, emoji-smirking, emoji-pensive, emoji-monocle, emoji-star-struck, emoji-unamused, emoji-worried, emoji-nerd, emoji-head-shake-no, emoji-confused, emoji-head-nod-yes, emoji-disappointed, emoji-slightly-frowning, emoji-face-in-clouds, emoji-crying, emoji-peeking-eye, emoji-flushed, emoji-screaming-fear, emoji-downcast-sweat, emoji-giggling-hand, emoji-hot-face, emoji-fearful, emoji-hugging, emoji-gasping-hand, emoji-anxious-sweat, emoji-saluting, emoji-shushing, emoji-dotted-line, emoji-shaking, emoji-melting, emoji-neutral, emoji-grimacing, emoji-lying-pinocchio, emoji-diagonal-mouth, emoji-rolling-eyes, emoji-no-mouth, emoji-expressionless, emoji-hushed, emoji-frowning-open-mouth, emoji-yawning, emoji-drooling, emoji-spiral-eyes, emoji-anguished, emoji-bags-under-eyes, emoji-sleepy-bubble, emoji-zipper-mouth, emoji-open-mouth, emoji-distorted-face, emoji-exhaling, emoji-woozy, emoji-astonished, emoji-sleeping, emoji-crossed-eyes, emoji-nauseated, emoji-vomiting, emoji-head-bandage, emoji-angry-devil, emoji-sneezing, emoji-money-mouth, emoji-ogre-oni, emoji-medical-mask, emoji-cowboy-hat, emoji-goblin-tengu, emoji-thermometer, emoji-smiling-devil, emoji-clown-face, emoji-poop, emoji-ghost, emoji-skull, emoji-skull-crossbones, emoji-alien, emoji-alien-monster, emoji-robot, emoji-jack-o-lantern, emoji-grinning-cat, emoji-smiling-cat, emoji-joy-cat, emoji-heart-eyes-cat, emoji-wry-smile-cat, emoji-kissing-cat, emoji-weary-cat, emoji-crying-cat, emoji-pouting-cat, emoji-raising-hands, emoji-thumbs-down, emoji-heart-hands, emoji-clapping-hands, emoji-oncoming-fist, emoji-palms-up-together, emoji-raised-fist, emoji-open-hands, emoji-thumbs-up, emoji-victory-hand, emoji-love-you-gesture, emoji-kiss-mark, emoji-tongue, emoji-fingerprint, emoji-anatomical-heart, emoji-mouth, emoji-ear, emoji-footprints, emoji-lungs, emoji-biting-lip, emoji-ear-hearing-aid, emoji-eye, emoji-brain, emoji-tooth, emoji-nose, emoji-eyes, emoji-speaking-head, emoji-girl, emoji-person, emoji-man-curly-hair, emoji-woman-blonde, emoji-child, emoji-man, emoji-woman-red-hair, emoji-person-blonde, emoji-boy, emoji-woman-curly-hair, emoji-person-red-hair, emoji-man-blonde, emoji-woman, emoji-person-curly-hair, emoji-man-red-hair, emoji-woman-white-hair, emoji-dog-face, emoji-rabbit-face, emoji-polar-bear, emoji-cow-face, emoji-cat-face, emoji-fox-face, emoji-koala, emoji-pig-face, emoji-mouse-face, emoji-bear-face, emoji-tiger-face, emoji-pig-nose, emoji-hamster-face, emoji-panda-face, emoji-lion-face, emoji-frog-face, emoji-monkey-face, emoji-monkey, emoji-baby-chick, emoji-see-no-evil-monkey, emoji-chicken, emoji-hatching-chick, emoji-hear-no-evil-monkey, emoji-penguin, emoji-front-facing-chick, emoji-speak-no-evil-monkey, emoji-bird, emoji-goose, emoji-prince, emoji-ninja, emoji-man-superhero, emoji-woman-superhero, emoji-man-supervillain, emoji-woman-supervillain, emoji-mrs-claus, emoji-man-mage, emoji-woman-mage, emoji-man-elf, emoji-woman-elf, emoji-troll, emoji-man-vampire, emoji-woman-vampire, emoji-man-zombie, emoji-woman-zombie, emoji-man-genie, emoji-woman-genie, emoji-mermaid, emoji-breast-feeding, emoji-woman-feeding-baby, emoji-woman-bowing, emoji-man-bowing, emoji-woman-tipping-hand, emoji-man-tipping-hand, emoji-woman-gesturing-no, emoji-man-gesturing-no, emoji-woman-gesturing-ok, emoji-man-gesturing-ok, emoji-woman-raising-hand, emoji-man-raising-hand, emoji-deaf-woman, emoji-deaf-man, emoji-woman-facepalming, emoji-man-facepalming, emoji-woman-shrugging, emoji-man-shrugging, emoji-rabbit, emoji-beaver, emoji-rat, emoji-raccoon, emoji-otter, emoji-chipmunk, emoji-dragon-face, emoji-skunk, emoji-sloth, emoji-hedgehog, emoji-phoenix, emoji-badger, emoji-mouse, emoji-paw-prints, emoji-cactus, emoji-christmas-tree, emoji-leafless-tree, emoji-shamrock, emoji-evergreen-tree, emoji-wood, emoji-four-leaf-clover, emoji-deciduous-tree, emoji-seedling, emoji-pine-decoration, emoji-palm-tree, emoji-herb, emoji-potted-plant, emoji-bison, emoji-donkey, emoji-ewe, emoji-dog, emoji-cat, emoji-rooster, emoji-parrot, emoji-llama, emoji-wing, emoji-peacock, emoji-dove, emoji-t-rex, emoji-jellyfish, emoji-blowfish, emoji-spouting-whale, emoji-seal, emoji-zebra, emoji-mammoth, emoji-sauropod, emoji-shrimp, emoji-tropical-fish, emoji-whale, emoji-gorilla, emoji-elephant, emoji-octopus, emoji-lobster, emoji-fish, emoji-dolphin, emoji-rhino, emoji-duck, emoji-bat, emoji-unicorn, emoji-bug, emoji-ant, emoji-mosquito, emoji-scorpion, emoji-black-bird, emoji-wolf, emoji-moose, emoji-butterfly, emoji-fly, emoji-cricket, emoji-turtle, emoji-eagle, emoji-honeybee, emoji-snail, emoji-beetle, emoji-spider, emoji-snake, emoji-owl, emoji-horse-face, emoji-worm, emoji-lady-beetle, emoji-cockroach, emoji-spider-web, emoji-lizard, emoji-sparkles, emoji-sun, emoji-cloud, emoji-cloud-lightning, emoji-snowman, emoji-sweat-droplets, emoji-high-voltage, emoji-fight-cloud, emoji-sun-behind-cloud, emoji-sun-behind-rain-cloud, emoji-cloud-with-snow, emoji-sun-behind-large-cloud, emoji-cloud-with-rain, emoji-snowflake, emoji-dashing-away, emoji-umbrella-rain, emoji-collision, emoji-rainbow, emoji-cloud-lightning-rain, emoji-droplet, emoji-umbrella, emoji-green-apple, emoji-lemon, emoji-grapes, emoji-cherries, emoji-coconut, emoji-avocado, emoji-cucumber, emoji-red-apple, emoji-lime, emoji-strawberry, emoji-peach, emoji-kiwi, emoji-pea-pod, emoji-hot-pepper, emoji-pear, emoji-banana, emoji-blueberries, emoji-mango, emoji-tomato, emoji-broccoli, emoji-bell-pepper, emoji-tangerine, emoji-watermelon, emoji-melon, emoji-pineapple, emoji-eggplant, emoji-leafy-green, emoji-corn, emoji-wine-glass, emoji-mate, emoji-fork-knife, emoji-chopsticks, emoji-tumbler-glass, emoji-champagne, emoji-plate-cutlery, emoji-salt, emoji-cocktail-glass, emoji-ice-cube, emoji-bowl-spoon, emoji-tropical-drink, emoji-spoon, emoji-takeout-box, emoji-soccer-ball, emoji-basketball, emoji-football, emoji-baseball, emoji-softball, emoji-tennis-ball, emoji-volleyball, emoji-rugby, emoji-taco, emoji-paella, emoji-spaghetti, emoji-sushi, emoji-fried-shrimp, emoji-fish-cake, emoji-dango, emoji-burrito, emoji-fondue, emoji-ramen, emoji-bento-box, emoji-rice-ball, emoji-fortune-cookie, emoji-shaved-ice, emoji-tamale, emoji-canned-food, emoji-stew, emoji-dumpling, emoji-cooked-rice, emoji-moon-cake, emoji-ice-cream-bowl, emoji-green-salad, emoji-jar, emoji-curry-rice, emoji-oyster, emoji-rice-cracker, emoji-oden, emoji-soft-ice-cream, emoji-pie, emoji-custard, emoji-popcorn, emoji-peanuts, emoji-pouring-liquid, emoji-teacup, emoji-sake, emoji-cupcake, emoji-lollipop, emoji-doughnut, emoji-beans, emoji-baby-bottle, emoji-beverage-box, emoji-beer-mug, emoji-shortcake, emoji-candy, emoji-cookie, emoji-honey-pot, emoji-teapot, emoji-cup-with-straw, emoji-clinking-beer-mugs, emoji-birthday-cake, emoji-chocolate-bar, emoji-chestnut, emoji-glass-of-milk, emoji-hot-beverage, emoji-bubble-tea, emoji-clinking-glasses

Fintech (28): credit-card-chip-icon, vault-safe-icon, wallet-pass-icon, piggy-bank-save-icon, currency-swap-icon, bank-building-icon, cash-stack-icon, qr-pay-scan-icon, candlestick-trade-icon, contactless-pos-icon, crypto-ledger-block-icon, money-bag-roi-icon, percent-interest-icon, card-flip-icon, chart-morph-icon, atm-withdraw-icon, padlock-unlock-icon, invoice-stamp-icon, equity-split-icon, wire-transfer-arc-icon, escrow-seal-icon, portfolio-cube-icon, calculator-flip-icon, bill-split-icon, gold-bullion-icon, stock-ticker-icon, safe-dial-icon, biometric-pay-icon

Foods (47): burger-icon, pizza-icon, ice-cream-icon, cake-icon, cookie-icon, utensils-icon, coffee-cup-icon, coffee-cup-steam-icon, burger-stack-icon, pizza-slice-icon, ramen-bowl-icon, chef-cloche-icon, cooking-pan-flip-icon, wine-glass-swirl-icon, ice-cream-cone-icon, donut-glaze-icon, utensils-clink-icon, toaster-pop-icon, boba-tea-icon, birthday-cake-icon, teapot-pour-icon, sushi-roll-icon, croissant-bake-icon, avocado-slice-icon, chili-pepper-icon, cocktail-martini-icon, taco-crunch-icon, french-fries-icon, watermelon-slice-icon, cupcake-swirl-icon, honey-dipper-icon, strawberry-berry-icon, beer-mug-cheers-icon, egg-fried-icon, milkshake-glass-icon, popcorn-bucket-icon, apple-fresh-icon, hot-dog-mustard-icon, cookie-bite-icon, lemon-slice-icon, carrot-fresh-icon, popsicle-melt-icon, cheese-wedge-icon, candy-lollipop-icon, dumpling-steamer-icon, drumstick-grill-icon, pretzel-twist-icon

Gaming (33): sword-icon, dice-icon, joystick-icon, gamepad2-icon, dice-5-icon, crystal-ball-icon, chess-knight-icon, magic-potion-icon, trophy-cup-icon, loot-chest-icon, crosshair-target-icon, gaming-headset-icon, mana-heart-icon, arcade-coin-icon, boss-skull-icon, bow-arrow-icon, vr-goggles-icon, crown-rank-icon, battle-shield-icon, arcade-cabinet-icon, pixel-ghost-icon, game-bomb-icon, achievement-medal-icon, magic-wand-cast-icon, leaderboard-podium-icon, dungeon-key-icon, quest-scroll-icon, energy-bolt-boost-icon, gaming-console, handheld-console, game-cartridge, gaming-mouse, gaming-keyboard

Health (43): heart-rate-pulse-icon, pill-capsule-split-icon, syringe-vaccine-icon, capsule-pill, lungs-breathe, stethoscope-listen, dna-helix, first-aid-kit, tooth-sparkle, microscope-slide, iv-drip-bag, bandage-cross, brain-synapse, ambulance-siren, xray-scan, blood-drop-test, eye-vision, virus-shield, prescription-rx, bone-orthopedic, dumbbell-lift, wheelchair-access, hospital-building, thermometer-digital, test-tube-lab, petri-dish, pill-bottle, medical-mask, blood-pressure-cuff, hearing-ear, apple-nutrition, sleep-recovery, vaccine-vial, oxygen-tank, defibrillator-aed, eye-dropper, mortar-pestle, spine-align, scalpel-surgery, yoga-lotus, health-watch, medical-chart, hydration-bottle

Interface (69): coffee-icon, hourglass-icon, award-icon, receipt-icon, kanban-icon, crown-icon, glasses-icon, footprints-icon, zap-off-icon, umbrella-icon, quote-icon, coins-icon, tags-icon, infinity-icon, view-icon, candlestick-chart-icon, scatter-chart-icon, chart-column-increasing-icon, trending-up-down-icon, shapes-icon, component-icon, route-icon, signpost-icon, mouse-pointer-click-icon, ghost-icon, skull-icon, party-popper-icon, medal-icon, heart-pulse-icon, hand-metal-icon, scan-search-icon, pointer-icon, flame-kindling-icon, bell-dot-icon, milestone-icon, bento-grid-icon, campfire-icon, puzzle-piece-icon, cookie-consent-icon, pricing-table-icon, navbar-icon, footer-icon, breadcrumbs-icon, faq-accordion-icon, search-bar-icon, modal-dialog-icon, star-rating-icon, cart-drawer-icon, theme-toggle-icon, feature-card-icon, hero-section-icon, sidebar-drawer-icon, mega-menu-icon, pagination-icon, sticky-header-icon, rich-text-editor-icon, multi-select-icon, stepper-icon, empty-state-icon, tooltip-icon, kpi-card-icon, compare-slider-icon, language-selector-icon, user-onboarding-icon, hotkey-badge-icon, layers-stack-icon, compass-explore-icon, split-pane-icon, drag-grip-dots-icon

Media (23): gamepad-icon, trophy-icon, audio-lines-icon, podcast-icon, disc-icon, clapperboard-icon, cassette-tape-icon, disc-3-icon, sliders-vertical-icon, projector-icon, mic-vocal-icon, aperture-icon, boom-box-icon, tv-minimal-icon, equalizer-icon, vinyl-record-icon, metronome-icon, tuning-fork-icon, guitar-icon, flame-fire-icon, trophy-award-icon, podcast-mic-icon, keyframe-diamond-icon

Navigation (24): highway-lane, anchor-harbor, beacon-lighthouse, toll-barrier, altitude-contour, cable-car, street-view-orbit, bridge-arch, helipad-landing, crosswalk-signal, steering-wheel, detour-fork, tunnel-passage, ferry-boat, speed-camera, elevation-climb, bullet-train, drawbridge-lift, helicopter-rotor, tram-pantograph, sailboat-wind, escalator-step, hot-air-balloon, elevation-descent

Science (37): telescope-icon, atom-icon, dna-icon, orbit-icon, waves-icon, droplets-icon, wind-icon, flower-2-icon, sprout-icon, tangent-icon, brain-circuit-icon, flask-conical-icon, heartbeat-icon, stethoscope-icon, saturn-icon, ufo-icon, magnet-snap-icon, atom-physics-icon, atom-orbital-icon, erlenmeyer-flask-icon, microscope-lab-icon, magnet-field-icon, telescope-star-icon, test-tube-rack-icon, petri-dish-cell-icon, prism-light-icon, satellite-orbit-icon, molecule-bond-icon, lab-beaker-pour-icon, planet-ring-icon, thermometer-temp-icon, solar-system-icon, bunsen-burner-icon, radiation-core-icon, pipette-dropper-icon, lab-balance-scale-icon, compass-magnetic-icon

Security (18): vault-icon, cctv-icon, siren-icon, shield-icon, shield-x-icon, key-round-icon, badge-check-icon, badge-alert-icon, shield-question-icon, passkey-icon, vpn-icon, shield-lock-icon, face-id-icon, keyhole-icon, audit-log-icon, fingerprint-scan-icon, radar-sweep-icon, face-mesh-scan-icon

Shapes (35): pyramid-prism, squircle-morph, diamond-rhombus, astroid-star, cylinder-3d, pentagon-shape, infinity-loop, cone-3d, octagon-shape, stadium-pill, spiral-vortex, quatrefoil-clover, parallelogram-skew, sphere-wireframe, crescent-arc, bowtie-prism, trapezoid-prism, semicircle-arch, swiss-cross, teardrop-shape, starburst-badge, chevron-stack, venn-triple, shield-crest, wave-ribbon, heptagon-shape, chevron-stack-down, chevron-stack-left, chevron-stack-right, hexagon-prism, triangle-equilateral, cube-isometric, torus-ring, star-five-point, capsule-pill-vertical

Social (33): x-icon, twitter-icon, heart-burst, comment-typing, direct-send, story-ring, live-stream, poll-vote, megaphone-shout, group-community, reaction-fire, podcast-wave, clap-applause, bell-notify, sticker-peel, gif-badge, thread-replies, mute-bell, flag-report, gift-tip, qr-profile, quote-post, block-user, reply-arrow, star-favorite, crown-vip, party-confetti, inbox-dm, profile-card, camera-reel, crowd-reach, handshake-collab, globe-public

System (22): radar-icon, radio-icon, circle-alert-icon, git-branch-icon, git-pull-request-icon, bug-icon, file-code-icon, signal-icon, server-cog-icon, network-icon, bot-icon, workflow-icon, binary-icon, plug-zap-icon, battery-warning-icon, command-key-icon, cloud-server-icon, database-backup-icon, server-latency-icon, cpu-chip-icon, webhook-orbit-icon, dock-bottom-icon

Time (22): hourglass-sand-icon, stopwatch-lap, alarm-ring, countdown-pie, history-rewind, pendulum-clock, calendar-flip, schedule-timeline, metronome-tempo, sundial-shadow, time-fast-forward, digital-clock, wristwatch-analog, egg-timer-dial, world-timezone, snooze-clock, pomodoro-focus, time-lapse, cuckoo-clock, calendar-confirm, day-night-cycle, digital-time-tick

Tools (40): compass-drafting-icon, anvil-icon, crosshair-icon, pipette-icon, wrench-icon, hammer-icon, pen-tool-icon, scan-line-icon, feather-icon, braces-icon, file-json-icon, git-commit-horizontal-icon, git-fork-icon, swatch-book-icon, crop-icon, origami-icon, cuboid-icon, cylinder-icon, pyramid-icon, paint-roller-icon, brush-icon, spline-icon, blend-icon, git-compare-icon, lasso-select-icon, drafting-compass-icon, git-merge-icon, webhook-icon, api-icon, sparkline-icon, code-snippet-icon, file-spreadsheet-icon, cursor-ide-icon, git-pull-request-closed-icon, speedometer-icon, balance-scale-icon, fire-extinguisher-icon, quill-pen-icon, color-picker-icon, kanban-board-icon

Weather (32): wind-gust-icon, cloud-sun-rain-icon, thunderstorm-bolt, tornado-vortex, sunrise-horizon, snowfall-cloud, rainbow-arc, moon-night-sky, umbrella-rain, wind-vane, fog-mist, barometer-pressure, thermometer-heat, windsock-gust, solar-eclipse, hailstorm-cloud, snowflake-crystal, humidity-drop, sunset-dusk, hurricane-spiral, uv-index-sun, rain-gauge, thermometer-cold, aurora-borealis, tsunami-wave, anemometer-spin, icicle-drip, lightning-rod, sandstorm-dust, partly-cloudy-night, heatwave-sun, meteor-shower

iOS (40): safari-icon, facetime-icon, app-store-icon, airdrop-icon, dynamic-island-icon, siri-icon, apple-photos-icon, apple-music-icon, apple-wallet-icon, apple-health-icon, apple-podcasts-icon, shortcuts-icon, apple-notes-icon, apple-reminders-icon, apple-voice-memos-icon, apple-watch-icon, apple-tv-icon, icloud-icon, apple-find-my-icon, imessage-icon, apple-books-icon, apple-fitness-icon, apple-stocks-icon, apple-weather-icon, apple-mail-icon, airpods-pro-icon, magsafe-icon, action-button-icon, camera-control-icon, touch-id-icon, apple-pay-icon, apple-vision-pro-icon, apple-keynote-icon, apple-garageband-icon, apple-news-icon, apple-calculator-icon, apple-clock-icon, apple-translate-icon, apple-measure-icon, apple-freeform-icon

## 4. Itinera UI moments → best free icon

One line per UI moment. "Pro only" / "none" is called out where no free icon fits. Slugs link to `https://snapicon.dev/r/<slug>.json`.

| UI moment | Free icon (slug) | Notes |
|---|---|---|
| Notifications bell | `bell-icon` | `bell-ring-icon` if the ring motion fits better. `bell-notification-icon` is Pro only. |
| Favourites / heart | `heart-icon` | `bookmark-save-icon` also free for a "save" affordance. |
| Search | `search-icon` | — |
| Menu | `menu-icon` | Morphs to close ("X") in the same component. |
| Share | `share-icon` | `share-2-icon` (Communication) also free. |
| Copy booking reference | `copy-icon` | `clipboard-icon` also free. |
| Delete / trash | `trash-icon` | `trash-2-icon` also free. |
| Settings | `settings-icon` | — |
| Calendar / date | `calendar-icon` | `calendar-days-icon`, `calendar-check-icon` also free. |
| Clock / hold timer | `clock-icon` | `alarm-clock-icon` also free; a true stopwatch/hourglass is Pro only (`stopwatch-lap`, `hourglass-sand-icon`). |
| Plane / flight | `plane-takeoff-icon` | `plane-landing-icon` free for arrivals. |
| Hotel / bed | **none** | No bed/hotel/resort/lodging icon exists anywhere in the catalog at any tier. |
| Map / location / compass | `map-pin-icon` | `compass-icon`, `map-icon`, `gps-pin-navigate-icon`, `navigation-icon` also free. |
| Globe / language | `globe-icon` | Covers globe; a dedicated language selector is Pro only (`language-selector-icon`). |
| User / profile | `user-icon` | `users-icon` free for groups; `profile-card` is Pro only. |
| Logout | `log-out-icon` | `log-in-icon` free for sign-in. |
| Check / success | `circle-check-icon` | `check-icon`, `check-check-icon`, `save-icon` also free. |
| Error / alert | `alert-triangle-icon` | `circle-x-icon`, `shield-alert-icon`, `wifi-off-icon` also free. |
| Download / print ticket | `download-icon` | `ticket-icon` (boarding-pass affordance) and `printer-icon` also free. |
| Upload / image | `upload-icon` | Hub is free; a dedicated image icon is **Pro only: `image-frame`** (`ai-image-generate-icon` also Pro). |
| Filter | `filter-icon` | `list-filter-icon`, `sliders-icon`, `sliders-horizontal-icon` also free. |
| Sort | **none** | No sort icon exists at any tier; closest free stand-in is `chevrons-up-down-icon`. |
| Edit | `edit-icon` | `highlighter-pen` also free. |
| Add / plus | `plus-icon` | `folder-plus-icon`, `file-plus-icon` also free. |
| Close | `close-icon` | `circle-x-icon` also free. |
| Chevrons / arrows | `chevron-down-icon` | `chevron-up-icon`, `chevron-left-icon`, `chevron-right-icon`, `chevrons-up-down-icon` also free. |
| Swap | `arrows-swap-horizontal` | `arrows-swap-vertical` also free. |
| Eye / password | `eye-icon` | `eye-off-icon` free for the hidden state — pairs as a reveal toggle. |
| Lock / security | `lock-icon` | `shield-check-icon` (already installed), `unlock-icon`, `key-icon`, `fingerprint-icon` also free. |
| Credit card / payment | `credit-card-icon` | Free. Chip/card-flip variants are Pro only (`credit-card-chip-icon`, `card-flip-icon`). |
| Wallet | `wallet-icon` | Free. `wallet-pass-icon`, `apple-wallet-icon` are Pro only. |
| Star / rating | `star-icon` | Free. `verified-seal` (Social) free for trust badges. |
| Bookmark | `bookmark-icon` | `bookmark-plus-icon` also free. |
| Send / message | `send-icon` | `paper-plane-icon`, `send-horizontal-icon`, `message-square-icon`, `message-circle-icon` also free. |
| Sun / moon theme toggle | `sun-moon-icon` | `moon-icon` also free. |
| Refresh | `refresh-icon` | `rotate-cw-icon`, `rotate-ccw-icon`, `arrow-refresh-cw` also free. |
| Info | `info-icon` | — |
| Help | `help-circle-icon` | `circle-help-icon` also free. |

Summary of the exceptions: **hotel/bed → none**, **sort → none** (closest free `chevrons-up-down-icon`), **image → Pro only (`image-frame`)**.

## 5. Component API (this project's installed copy)

Source: `frontend/src/components/icons/types.ts`, `bell-icon.tsx`, `use-icon-trigger.ts`, `snap-icon-slot.tsx`.

**`AnimatedIconProps`** (extends `SVGProps<SVGSVGElement>`, omitting `ref`, the animation/drag handlers, and `fx`):

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `size` | `number \| string` | `24` | Width/height. |
| `color` | `string` | `"currentColor"` | Stroke/fill; inherits Tailwind `text-*`. |
| `strokeWidth` | `number` | per-icon (bell `1.25`; shared `DEFAULT_STROKE_WIDTH = 1.7`) | Auto-scaled on non-24 viewBoxes via `scaledStrokeWidth`. |
| `className` | `string` | `""` | CSS/Tailwind on the `<svg>`. |
| `trigger` | `"hover" \| "click" \| "loop" \| "manual"` | `"hover"` | Event that starts the spring animation. |
| `filled` | `boolean \| "light" \| "dark"` | `undefined` | `undefined` outline; `"light"` 22% duotone (`LIGHT_FILL_OPACITY`); `"dark"`/`true` solid silhouette with cutouts. |
| `originalColor` | `boolean` | `false` | Authentic multi-color palette for brand/emoji icons. |
| `cutoutColor` | `string` | `CUTOUT` = `var(--snapicon-cutout, var(--card, #FFFFFF))` | Negative-space color for `filled="dark"`. |

Imperative handle, exposed via `ref`: **`AnimatedIconHandle`** = `{ startAnimation(): void; stopAnimation(): void }`. Constants: `LOOP_INTERVAL_MS = 1800`.

**Trigger modes** (from `bell-icon.tsx`):
- `hover` (default) — the icon's own `motion.svg` wires `onHoverStart={start}` / `onHoverEnd={stop}`. Hovering the SVG itself animates it.
- `click` — `onClick` calls `start()` (the caller's `onClick` still fires).
- `loop` — a `useEffect` calls `start()` immediately and every `1800 ms`; cleaned up on unmount/trigger change.
- `manual` — nothing happens on its own; the parent calls `ref.current.startAnimation()` / `stopAnimation()`.

**Hover triggered from a parent** (the pattern the docs recommend, and what this project uses): set the icon to `trigger="manual"`, take the handle from the `useIconTrigger()` hook, spread its `triggerProps` onto the parent element, and pass the hook's `ref` to the icon. `triggerProps` = `onMouseEnter: start`, `onMouseLeave: stop`, `onFocus: start`, `onBlur: stop`; `start` is a no-op when `useReducedMotion()` reports reduced motion, `stop` always runs. This is needed because the icon SVG is commonly made `pointer-events-none` by a parent (`[&_svg]:pointer-events-none`), so the SVG's own hover never fires — the parent's mouse/focus events drive the ref instead, keeping keyboard focus working too.

`snap-icon-slot.tsx` wraps this for RSC boundaries: `SnapIconHoverContainer` and `SnapIconTermCard` render the icons server-safely (client hooks inside), exposing a `SnapIconName` union and a `SNAP_ICONS` map. Note: that map currently wires **11** names (`bell, bookmark, clock, compass, copy, globe, heart, send, share, shield-check, trash`) even though the folder also contains `eye-icon.tsx`, `menu-icon.tsx`, and `search-icon.tsx`; the new names are not registered there yet if you want to use them via the slot components.

## 6. Sources and method

- `https://snapicon.dev/llms.txt` and `https://snapicon.dev/llms-full.txt` — install commands, props/trigger reference, tier overview.
- `https://snapicon.dev/pricing.md` — Community vs Pro scope, seat/token model.
- `https://snapicon.dev/r/index.json` (the footer's "Registry JSON") — all 1,671 entries with `name`, `title`, `category`, `tags`, `description`, `props`. **It carries no tier field**, so it alone cannot separate Free from Pro.
- Tier source: the Studio page (`/icons`) ships a client data module (Next.js chunk `app/icons/page-*.js` → module `8990` in chunk `15071-*.js`) whose icon records carry `tier: "free" | "pro"`. Extracted and counted: 250 free / 1,421 pro.
- Cross-check: probing `https://snapicon.dev/r/<slug>.json` returns `200` for free and `401 {"error":"This is a Pro icon…"}` for Pro (tested on `bell-icon`, `heart-icon`, `smile-icon`, `plane-takeoff-icon` = 200; `apple-icon`, `vercel-icon`, `ai-brain-synapse-icon` = 401).
- Local component API read from `frontend/src/components/icons/`.
