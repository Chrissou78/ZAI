/* Apparel + accessories product data — text and specs from the zai 2025/26 collection booklet. */

const P_SUIT_BODY = [
  "zai has always relied on wool fabrics woven in Italy by Loro Piana for its outer layer. Wool has protected people from the cold for several thousand years; spun into yarn and woven, it remains the first choice for clothing meant to keep you warm.",
  "The collection was developed with designer Michele Stinco of Polychromlab in Serfaus, Austria. The suit is built from several layers — outer fabric, membrane and microfibre lining — which together with a functionally designed hood form an ingenious symbiosis. Thanks to the fulling process the fabric is virtually airtight, highly water-repellent, durable and excellently insulating, while jacket and pants keep the freedom of movement uncompromising skiing needs.",
];

const P_SUIT_SPECS = [
  { k: "composition", v: "90% wool · 5% silk · 3% elastane · 2% rubber" },
  { k: "construction", v: "Outer fabric, membrane and microfibre lining" },
  { k: "colours", v: "Sand · black · brown-blue" },
  { k: "sizes", v: "XS / S / M / L / XL / XXL" },
  { k: "made with", v: "Loro Piana (IT) · Polychromlab, Serfaus (AT)" },
];

const P_SUIT_STRIP = ["composition", "sizes", "made with"];

const P_POLE_BODY = [
  "zai poles are made of 100% carbon, which makes them robust and hard-wearing despite their low weight. Each pole carries an ergonomic leather grip.",
  "They are part of the zai package — skis, bindings, poles, ski fix, ski bag and a two-year warranty and insurance — and are also available individually.",
];

const P_POLE_SPECS = [
  { k: "material", v: "100% carbon" },
  { k: "grip", v: "Ergonomic leather" },
  { k: "lengths", v: "Eight lengths, 105–140 cm" },
];

const P_POLE_STRIP = ["material", "grip", "lengths"];

window.ZAI_SOFT = {
  "ski-suit-men": {
    name: "zai Ski Suit Men", price: 4900, tagline: "For all conditions", group: "apparel", family: "outer",
    img: "assets/apparel-ski-suit-men.jpg",
    surface: "90% wool, woven by Loro Piana", core: "Three-layer construction",
    lead: "There is no such thing as bad weather for skiing — it just depends on how you are dressed.",
    body: P_SUIT_BODY, specs: P_SUIT_SPECS, strip: P_SUIT_STRIP,
    pack: "Jacket and pants are sold separately. The zai Experience Card is included with purchases from CHF 500.",
  },
  "ski-suit-women": {
    name: "zai Ski Suit Women", price: 4900, tagline: "For all conditions", group: "apparel", family: "outer",
    img: "assets/apparel-ski-suit-women.jpg",
    surface: "90% wool, woven by Loro Piana", core: "Three-layer construction",
    lead: "There is no such thing as bad weather for skiing — it just depends on how you are dressed.",
    body: P_SUIT_BODY, specs: P_SUIT_SPECS, strip: P_SUIT_STRIP,
    pack: "Jacket and pants are sold separately. The zai Experience Card is included with purchases from CHF 500.",
  },
  midlayer: {
    name: "zai Midlayer", price: 960, tagline: "A strong core", group: "apparel", family: "mid",
    img: "assets/apparel-midlayer.jpg",
    surface: "90% wool, 10% cashmere", core: "Cashmere and merino from Loro Piana",
    lead: "Your body works. It achieves a lot. The way down is not just a descent — it is the challenge of the day.",
    body: [
      "An insulation layer developed for special achievements on the mountain. Cashmere and merino from Loro Piana store body heat so you don't freeze, and when it turns warm the merino balances the temperature.",
      "The cut is elegant but also anatomical, slightly longer at the back. The hood protects the cold-sensitive neck area and allows a new kind of movement, and the fitted cuffs keep your hands warm. Precision and craftsmanship show in the lightness and minimalism of the design.",
    ],
    specs: [
      { k: "composition", v: "90% wool · 10% cashmere" },
      { k: "colours", v: "Anthracite · brown · black" },
      { k: "sizes", v: "XXS / XS / S / M / L / XL / XXL" },
      { k: "detail", v: "Hood, fitted cuffs, longer back" },
      { k: "made with", v: "Loro Piana (IT)" },
    ],
    strip: ["composition", "sizes", "colours"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  gilet: {
    name: "zai Gilet", price: 960, tagline: "Layering up", group: "apparel", family: "mid",
    img: "assets/apparel-gilet.jpg",
    surface: "Wool and cashmere", core: "Windproof, breathable layer",
    lead: "The ideal garment for cold days or alpine tours.",
    body: [
      "Worn over the zai Ski Suit, the Gilet protects against cold and storms. Wool and cashmere keep the top layer breathable and create a pleasant body climate, while the combination does not let the wind through.",
      "Style and function in one piece.",
    ],
    specs: [
      { k: "composition", v: "Wool and cashmere" },
      { k: "colours", v: "Brown · black" },
      { k: "sizes", v: "XXS / XS / S / M / L / XL / XXL" },
      { k: "worn", v: "Over the zai Ski Suit" },
    ],
    strip: ["composition", "sizes", "colours"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  hoodie: {
    name: "zai Hoodie", price: 250, tagline: "For everyday life", group: "apparel", family: "casual",
    img: "assets/apparel-hoodie.jpg",
    surface: "100% premium cotton", core: "460 GSM heavy construction",
    lead: "The blend of style and functionality for your everyday needs.",
    body: [
      "Crafted from 100% premium cotton with a heavy, solid construction for maximum durability: a yarn count of 28/1Ne, a gauge of 16 and a weight of 460 GSM.",
      "An ideal choice for leisure and work, and for keeping you comfortable between seasons. Exclusively available in Switzerland.",
    ],
    specs: [
      { k: "composition", v: "100% premium cotton" },
      { k: "weight", v: "460 GSM · yarn 28/1Ne · gauge 16" },
      { k: "colour", v: "Dark red" },
      { k: "sizes", v: "S / M / L / XL" },
      { k: "availability", v: "Switzerland exclusive" },
    ],
    strip: ["composition", "weight", "sizes"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  "zimmerli-men-ss-round": {
    name: "zai by Zimmerli — Men SS Round", price: 199, tagline: "Close to the body", group: "apparel", family: "base",
    img: "assets/apparel-zimmerli-men-ss-round.jpg",
    surface: "70% merino wool, 30% silk", core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: [
      "Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.",
      "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique.",
    ],
    specs: [
      { k: "composition", v: "70% merino wool · 30% silk" },
      { k: "cut", v: "Short sleeve, round neck · men" },
      { k: "made with", v: "Zimmerli of Switzerland" },
      { k: "finish", v: "Handmade, each piece unique" },
    ],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  "zimmerli-men-ls-round": {
    name: "zai by Zimmerli — Men LS Round", price: 229, tagline: "Close to the body", group: "apparel", family: "base",
    img: "assets/apparel-zimmerli-men-ls-round.jpg",
    surface: "70% merino wool, 30% silk", core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: [
      "Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.",
      "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique.",
    ],
    specs: [
      { k: "composition", v: "70% merino wool · 30% silk" },
      { k: "cut", v: "Long sleeve, round neck · men" },
      { k: "made with", v: "Zimmerli of Switzerland" },
      { k: "finish", v: "Handmade, each piece unique" },
    ],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  "zimmerli-ladies-ss-round": {
    name: "zai by Zimmerli — Ladies SS Round", price: 199, tagline: "Close to the body", group: "apparel", family: "base",
    img: "assets/apparel-zimmerli-ladies-ss-round.jpg",
    surface: "70% merino wool, 30% silk", core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: [
      "Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.",
      "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique.",
    ],
    specs: [
      { k: "composition", v: "70% merino wool · 30% silk" },
      { k: "cut", v: "Short sleeve, round neck · women" },
      { k: "made with", v: "Zimmerli of Switzerland" },
      { k: "finish", v: "Handmade, each piece unique" },
    ],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  "zimmerli-ladies-ls-round": {
    name: "zai by Zimmerli — Ladies LS Round", price: 229, tagline: "Close to the body", group: "apparel", family: "base",
    img: "assets/apparel-zimmerli-ladies-ls-round.jpg",
    surface: "70% merino wool, 30% silk", core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: [
      "Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.",
      "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique.",
    ],
    specs: [
      { k: "composition", v: "70% merino wool · 30% silk" },
      { k: "cut", v: "Long sleeve, round neck · women" },
      { k: "made with", v: "Zimmerli of Switzerland" },
      { k: "finish", v: "Handmade, each piece unique" },
    ],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  "zimmerli-men-ss-vneck": {
    name: "zai by Zimmerli — Men SS V-neck", price: 249, tagline: "Close to the body", group: "apparel", family: "base",
    img: "assets/apparel-zimmerli-men-ss-vneck.jpg",
    surface: "70% merino wool, 30% silk", core: "Loose knitting pattern",
    lead: "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body.",
    body: [
      "Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.",
      "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique.",
    ],
    specs: [
      { k: "composition", v: "70% merino wool · 30% silk" },
      { k: "cut", v: "Short sleeve, V-neck · men" },
      { k: "made with", v: "Zimmerli of Switzerland" },
      { k: "finish", v: "Handmade, each piece unique" },
    ],
    strip: ["composition", "cut", "made with"],
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  helmet: {
    name: "zai Helmet by KASK", price: 650, tagline: "Safety and elegance combined", group: "acc", family: "safety",
    img: "assets/acc-helmet-kask.png",
    surface: "Matt shell", core: "Photochromic double-lens visor",
    lead: "Developed in collaboration with the Italian manufacturer KASK.",
    body: [
      "The double-lens visor is OTG-compatible — Over the Glass — and therefore suitable for spectacle wearers. An integrated active ventilation system lets the cooling airflow be adapted to the wearer's needs.",
      "Inner padding and ear flaps are made from an odour-neutral natural fibre developed with REDA, an Italian market leader in merino wool production. It is highly breathable, washable, and guarantees incomparable comfort.",
    ],
    specs: [
      { k: "visor", v: "Photochromic, adapts to ambient light" },
      { k: "light transmission", v: "VLT 31% – 24%" },
      { k: "light absorption", v: "76% – 69%" },
      { k: "protection level", v: "S2" },
      { k: "padding", v: "Odour-neutral merino fibre, developed with REDA" },
      { k: "fit", v: "Unisex · 51–63 cm" },
      { k: "made with", v: "KASK (IT)" },
    ],
    strip: ["protection level", "fit", "made with"],
    pack: "Other visor colours and protection classes are optionally available.",
  },
  goggles: {
    name: "zai Goggles by KOO", price: 260, tagline: "Quick change for a good view", group: "acc", family: "safety",
    img: "assets/acc-goggles-koo.jpg",
    surface: "Toric Iridium Mirror lens", core: "Zeiss optics",
    lead: "Optimum vision in all conditions, thanks to a Zeiss lens and a sliding system with locking mechanism for quick lens changes.",
    body: [
      "The pressure-reducing design, three-layer foam and silicone strap make the goggles extremely comfortable to wear, and the ventilation system keeps vision clear and fog-free.",
      "The toric Iridium Mirror lens carries protection level S3 — 100% UV protection, glacier-compatible. An additional bad-weather lens with protection level S1 is included.",
    ],
    specs: [
      { k: "optics", v: "Zeiss lens, toric Iridium Mirror" },
      { k: "protection level", v: "S3 · 100% UV, glacier-compatible" },
      { k: "second lens", v: "Bad-weather lens, S1, included" },
      { k: "lens change", v: "Sliding system with locking mechanism" },
      { k: "comfort", v: "3-layer foam, silicone strap" },
      { k: "made with", v: "KOO (IT)" },
    ],
    strip: ["optics", "protection level", "made with"],
    pack: "The bad-weather lens is included in the box.",
  },
  "pole-carbon": {
    name: "zai Carbon", price: 260, tagline: "Travelin' light", group: "acc", family: "tools",
    img: "assets/acc-pole-carbon.png",
    surface: "100% carbon", core: "Ergonomic leather grip",
    lead: "The fixed-length carbon pole — part of the zai package, and available on its own.",
    body: P_POLE_BODY, specs: P_POLE_SPECS, strip: P_POLE_STRIP,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
  },
  "pole-teleskop": {
    name: "zai Carbon Teleskop", price: 260, tagline: "Travelin' light", group: "acc", family: "tools",
    img: "assets/acc-pole-teleskop.png",
    surface: "100% carbon", core: "Ergonomic leather grip",
    lead: "The zai carbon pole, in the Teleskop version.",
    body: P_POLE_BODY, specs: P_POLE_SPECS, strip: P_POLE_STRIP, source: false,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
  },
  "pole-turas": {
    name: "zai Carbon Turas", price: 260, tagline: "Travelin' light", group: "acc", family: "tools",
    img: "assets/acc-pole-turas.png",
    surface: "100% carbon", core: "Ergonomic leather grip",
    lead: "The zai carbon pole, in the Turas version.",
    body: P_POLE_BODY, specs: P_POLE_SPECS, strip: P_POLE_STRIP, source: false,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
  },
  "pole-freeride": {
    name: "zai Carbon Freeride", price: 260, tagline: "Travelin' light", group: "acc", family: "tools",
    img: "assets/acc-pole-freeride.png",
    surface: "100% carbon", core: "Ergonomic leather grip",
    lead: "The zai carbon pole, in the Freeride version.",
    body: P_POLE_BODY, specs: P_POLE_SPECS, strip: P_POLE_STRIP, source: false,
    pack: "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
  },
  beanie: {
    name: "zai Beanie Corvatsch", price: 95, tagline: "The home mountain, knitted", group: "acc", family: "casual",
    img: "assets/acc-beanie-corvatsch.jpg",
    surface: "Knitted cotton", core: "Corvatsch topography pattern",
    lead: "Knitted in Switzerland, patterned after the topography of Corvatsch.",
    body: [
      "The Corvatsch in the Engadin is zai's home mountain. Its contour lines are knitted into the band of the beanie.",
      "Knitted in Switzerland by Herr Urs in Turgi.",
    ],
    specs: [
      { k: "pattern", v: "Corvatsch topography" },
      { k: "knitted by", v: "Herr Urs, Turgi (CH)" },
    ],
    strip: null, source: false,
    pack: "The zai Experience Card is included with purchases from CHF 500.",
  },
  "lip-balm": {
    name: "zai Lip Balm", price: 15, tagline: "Engadine craft", group: "acc", family: "care",
    img: "assets/acc-lip-balm.png",
    surface: "Engadine family recipe", core: "zai tin",
    lead: "An age-old Engadine family recipe, in a zai tin.",
    body: ["Small enough for a jacket pocket, made for the hours between the first lift and the last run."],
    specs: [{ k: "format", v: "Tin" }], source: false,
    pack: "",
  },
};
