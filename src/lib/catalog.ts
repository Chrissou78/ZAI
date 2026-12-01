/*
 * Product catalogue. Transcribed from the design: ski data and tables from pages/Product.jsx,
 * apparel and accessories from pages/ProductSoft.jsx, list membership, order, families, "new"
 * flags and "coming soon" items from pages/Shop.jsx. Phase 2 swaps this module for a store API.
 *
 * Fields beyond the spec are optional and carry what the Shop cards show where it differs from
 * the product page: cardName, cardImg, cardKicker, cardTerrain, cardTone; `source: false` marks
 * pages that omit the "zai collection 2025/26" source label.
 */

export type Group = 'ski' | 'apparel' | 'acc'

export interface Product {
  slug: string
  name: string
  group: Group
  family: string
  price: number // CHF
  tagline: string
  img: string
  surface: string
  core: string
  lead: string
  body: string[]
  // ski only
  table?: { l: number; w: [number, number, number]; r: [string, string, string]; g: number }[]
  extra?: { k: string; v: string }[]
  binding?: string
  note?: string
  // soft goods
  specs?: { k: string; v: string }[]
  strip?: string[] | null
  sizes?: string[]
  colours?: string[]
  pack?: string
  soon?: boolean
  isNew?: boolean
  // shop-card extras
  cardName?: string
  cardImg?: string
  cardKicker?: string
  cardTerrain?: string
  cardTone?: string
  source?: boolean
}

const ONZA_BODY = [
  "Rofna porphyry gneiss is quarried in the Alps and brought to the surface of the ski, where its grain makes every pair unmistakably its own.",
  "Underneath sits zaiíra®, zai's own carbon composite."
]

const ONZA_NOTE = "The Onza does not appear in the zai 2025/26 collection booklet — lengths, widths, radius and weight are not published here. Ask us for the current data sheet."

const STONE_PACKAGE = "The full zai package: bindings, zai carbon poles, zai Ski-Fix, a zai ski bag cut to the length of the model, and a two-year warranty and insurance — activated via a specialist retailer or directly with the zai Experience Card."

const STONE_TABLE: NonNullable<Product["table"]> = [
  {
    "l": 155,
    "w": [
      119,
      72,
      98
    ],
    "r": [
      "7/9",
      "16",
      "14"
    ],
    "g": 1850
  },
  {
    "l": 166,
    "w": [
      123,
      74,
      100
    ],
    "r": [
      "8/9",
      "16/17.5",
      "15.3"
    ],
    "g": 1950
  },
  {
    "l": 174,
    "w": [
      125,
      75,
      105
    ],
    "r": [
      "8/9",
      "16/19",
      "15"
    ],
    "g": 2050
  }
]

const WARRANTY_ONLY = "A two-year warranty and insurance are included — activated through a specialist retailer or directly with the zai Experience Card."

const DISRUPTOR_TABLE: NonNullable<Product["table"]> = [
  {
    "l": 145,
    "w": [
      119,
      71,
      104
    ],
    "r": [
      "9",
      "9",
      "9"
    ],
    "g": 1495
  },
  {
    "l": 151,
    "w": [
      121,
      71,
      106
    ],
    "r": [
      "10",
      "10",
      "10"
    ],
    "g": 1580
  },
  {
    "l": 158,
    "w": [
      121,
      71,
      106
    ],
    "r": [
      "11",
      "11",
      "11"
    ],
    "g": 1630
  },
  {
    "l": 164,
    "w": [
      121,
      71,
      106
    ],
    "r": [
      "13",
      "13",
      "13"
    ],
    "g": 1680
  },
  {
    "l": 170,
    "w": [
      121,
      71,
      106
    ],
    "r": [
      "14",
      "14",
      "14"
    ],
    "g": 1810
  },
  {
    "l": 176,
    "w": [
      121,
      71,
      106
    ],
    "r": [
      "16",
      "16",
      "16"
    ],
    "g": 1860
  },
  {
    "l": 181,
    "w": [
      121,
      71,
      106
    ],
    "r": [
      "17",
      "17",
      "17"
    ],
    "g": 1910
  }
]

const DISRUPTOR_EXTRA = [
  {
    "k": "terrain",
    "v": "Piste — the entry into zai"
  },
  {
    "k": "character",
    "v": "Easy to turn, smooth, grippy"
  },
  {
    "k": "core",
    "v": "145–158 supple · 164–170 medium · 176–181 hard"
  },
  {
    "k": "colours",
    "v": "Black or orange"
  }
]

const SUIT_BODY = [
  "zai has always relied on wool fabrics woven in Italy by Loro Piana for its outer layer. Wool has protected people from the cold for several thousand years; spun into yarn and woven, it remains the first choice for clothing meant to keep you warm.",
  "The collection was developed with designer Michele Stinco of Polychromlab in Serfaus, Austria. The suit is built from several layers — outer fabric, membrane and microfibre lining — which together with a functionally designed hood form an ingenious symbiosis. Thanks to the fulling process the fabric is virtually airtight, highly water-repellent, durable and excellently insulating, while jacket and pants keep the freedom of movement uncompromising skiing needs."
]

const SUIT_SPECS = [
  {
    "k": "composition",
    "v": "90% wool · 5% silk · 3% elastane · 2% rubber"
  },
  {
    "k": "construction",
    "v": "Outer fabric, membrane and microfibre lining"
  },
  {
    "k": "colours",
    "v": "Sand · black · brown-blue"
  },
  {
    "k": "sizes",
    "v": "XS / S / M / L / XL / XXL"
  },
  {
    "k": "made with",
    "v": "Loro Piana (IT) · Polychromlab, Serfaus (AT)"
  }
]

const SUIT_PACK = "Jacket and pants are sold separately. The zai Experience Card is included with purchases from CHF 500."

const BASELAYER_LEAD = "For the bottom layer, zai uses wool and silk — a combination that creates the perfect climate for your body."

const BASELAYER_BODY = [
  "Merino wool is characterised by excellent heat retention; silk ensures a pleasant temperature. The sophisticated yarn blend and loose knitting pattern make the baselayer extremely light.",
  "The result of a collaboration between the traditional Swiss luxury brand Zimmerli and zai. Each piece is handmade and unique."
]

const POLE_BODY = [
  "zai poles are made of 100% carbon, which makes them robust and hard-wearing despite their low weight. Each pole carries an ergonomic leather grip.",
  "They are part of the zai package — skis, bindings, poles, ski fix, ski bag and a two-year warranty and insurance — and are also available individually."
]

const POLE_SPECS = [
  {
    "k": "material",
    "v": "100% carbon"
  },
  {
    "k": "grip",
    "v": "Ergonomic leather"
  },
  {
    "k": "lengths",
    "v": "Eight lengths, 105–140 cm"
  }
]

const PRODUCTS: Product[] = [
  {
    "slug": "onza-black",
    "name": "zai Onza Black",
    "group": "ski",
    "family": "onza",
    "price": 9800,
    "tagline": "Gneiss over zaiíra®",
    "img": "/assets/ski-onza.png",
    "surface": "Rofna porphyry gneiss",
    "core": "zaiíra® carbon composite",
    "lead": "Alpine gneiss bonded to zaiíra®, the carbon composite zai developed in-house.",
    "body": ONZA_BODY,
    "binding": "zai by Tyrolia binding system.",
    "note": ONZA_NOTE,
    "specs": [],
    "strip": null,
    "source": false,
    "isNew": true,
    "cardName": "Onza Black",
    "cardKicker": "Rofna porphyry gneiss over zaiíra®",
    "cardTerrain": "all-mountain",
    "cardTone": "dark"
  },
  {
    "slug": "onza-white",
    "name": "zai Onza White",
    "group": "ski",
    "family": "onza",
    "price": 9800,
    "tagline": "Gneiss over zaiíra®",
    "img": "/assets/ski-onza.png",
    "surface": "Rofna porphyry gneiss",
    "core": "zaiíra® carbon composite",
    "lead": "The Onza in white. Alpine gneiss bonded to zaiíra®, the carbon composite zai developed in-house.",
    "body": ONZA_BODY,
    "binding": "zai by Tyrolia binding system.",
    "note": ONZA_NOTE,
    "specs": [],
    "strip": null,
    "source": false,
    "isNew": true,
    "cardName": "Onza White",
    "cardKicker": "Rofna porphyry gneiss over zaiíra®",
    "cardTerrain": "all-mountain",
    "cardTone": "ivory"
  },
  {
    "slug": "blade",
    "name": "zai Blade",
    "group": "ski",
    "family": "blade",
    "price": 7900,
    "tagline": "Razor sharp",
    "img": "/assets/ski-blade.png",
    "surface": "Paper (cellulose) & titanal",
    "core": "Cellulose damping layer",
    "lead": "Your line. A vector in the ice — crystal clear, straight, razor sharp.",
    "body": [
      "The conical tip is directed consistently into the fall line. The sweeping sidecut shows no-frills elegance and holds incomparably stable thanks to its geometry.",
      "With the Blade, zai set out to replace what had been an unsurpassed carbon construction. Extra-soft paper, in the form of cellulose, takes over the damping and is complemented by the strength of titanal — a symbiosis that manages to be softer and stronger at the same time. CNC-milled, with its own production technology and a new type of construction."
    ],
    "table": [
      {
        "l": 172,
        "w": [
          120,
          69,
          105
        ],
        "r": [
          "14.5",
          "14.5",
          "14.5"
        ],
        "g": 2115
      }
    ],
    "extra": [
      {
        "k": "terrain",
        "v": "Piste"
      },
      {
        "k": "character",
        "v": "Stable, razor sharp"
      }
    ],
    "binding": "zai by Tyrolia binding system.",
    "note": "Built in one length only: 172 cm, radius 14.5 m.",
    "pack": STONE_PACKAGE,
    "isNew": true,
    "cardName": "Blade",
    "cardKicker": "paper & titanal — a vector in the ice",
    "cardTerrain": "piste / carve",
    "cardTone": "ivory"
  },
  {
    "slug": "stone-slate",
    "name": "zai Stone Slate",
    "group": "ski",
    "family": "stone",
    "price": 5900,
    "tagline": "The mountain in the ski",
    "img": "/assets/ski-stone-slate.png",
    "surface": "Green slate",
    "core": "Stone upper chord",
    "lead": "zai has been building skis out of stone since 2007 — the only ski in the world with an upper chord made of stone.",
    "body": [
      "Stone Slate carries a surface of green slate. The green-greyish stone is pressure-resistant, cushioning and flexible: a ski that is easy to turn, with incomparable smoothness and grip.",
      "Every ski is one of a kind — no two slabs of slate run the same way. Performance, robustness and simple aesthetics characterise it, and its true greatness comes into its own on hard slopes."
    ],
    "table": STONE_TABLE,
    "extra": [
      {
        "k": "terrain",
        "v": "Piste · hard slopes"
      },
      {
        "k": "character",
        "v": "Easy to turn, smooth, grippy"
      }
    ],
    "binding": "zai by Tyrolia binding system.",
    "pack": STONE_PACKAGE,
    "cardName": "Stone Slate",
    "cardKicker": "green slate — the mountain in the ski",
    "cardTerrain": "hard piste",
    "cardTone": "dark"
  },
  {
    "slug": "stone-black-marble",
    "name": "zai Stone Black Marble",
    "group": "ski",
    "family": "stone",
    "price": 5900,
    "tagline": "Nature and technology, as one",
    "img": "/assets/ski-stone-black-marble.png",
    "surface": "Black natural stone",
    "core": "Stone upper chord",
    "lead": "zai has always sought the extraordinary in the elementary. With black marble it shows how nature and technology can become one.",
    "body": [
      "An upper chord of dark natural stone gives this ski its unmistakable aesthetic and its particular performance: cushioning, flexibility and pressure stability together. Vibrations are noticeably reduced — what remains is a smooth, supple ride with direct contact to the snow, even at high speeds.",
      "Agility and precise grip are retained, especially on hard slopes. The individual grain of the stone makes every ski unique."
    ],
    "table": STONE_TABLE,
    "extra": [
      {
        "k": "terrain",
        "v": "Piste · hard slopes"
      },
      {
        "k": "character",
        "v": "Smooth and supple, damped"
      }
    ],
    "binding": "zai by Tyrolia binding system.",
    "pack": STONE_PACKAGE,
    "cardName": "Stone Black Marble",
    "cardKicker": "dark natural stone, smooth ride",
    "cardTerrain": "hard piste",
    "cardTone": "dark"
  },
  {
    "slug": "stone-white-marble",
    "name": "zai Stone White Marble",
    "group": "ski",
    "family": "stone",
    "price": 5900,
    "tagline": "Precious performance",
    "img": "/assets/ski-stone-marble.png",
    "surface": "White marble",
    "core": "Stone upper chord",
    "lead": "With Stone Marble, zai captured the properties of a precious stone.",
    "body": [
      "Marble is a soft stone, valued here for its cushioning and flexibility. Those properties reduce vibration significantly and lead to a feeling of absolute connection with the snow — especially at high speed. The turn-friendly ski has incomparable suppleness and outstanding grip.",
      "Unlike earlier processes, the base material can be sanded off without leaving any residue, so only the natural stone remains. The surface is unique to each ski."
    ],
    "table": STONE_TABLE,
    "extra": [
      {
        "k": "terrain",
        "v": "Hard slopes at speed"
      },
      {
        "k": "character",
        "v": "Supple, outstanding grip"
      }
    ],
    "binding": "zai by Tyrolia binding system.",
    "pack": STONE_PACKAGE,
    "cardName": "Stone White Marble",
    "cardKicker": "precious performance",
    "cardTerrain": "all-mountain",
    "cardTone": "ivory"
  },
  {
    "slug": "wood-smoked-oak",
    "name": "zai Wood Smoked Oak",
    "group": "ski",
    "family": "wood",
    "price": 3260,
    "tagline": "Every ski unique",
    "img": "/assets/ski-wood-smoked-oak.png",
    "surface": "Smoked oak",
    "core": "Pre-stressed wood, steel & titanal",
    "lead": "The zai classic — an elegant wooden surface over a high-tech interior.",
    "body": [
      "The soft, unidirectional fibre structure of oak gives every ski its individual look. Behind the timeless design, a pre-stressed wood core combined with steel and titanal delivers effortless handling and maximum control across a wide range of snow conditions.",
      "Both wood and steel can be refurbished and polished, for timeless beauty. Also available in light ash wood on request."
    ],
    "table": [
      {
        "l": 155,
        "w": [
          119,
          72,
          98
        ],
        "r": [
          "7/9",
          "16",
          "14"
        ],
        "g": 1700
      },
      {
        "l": 166,
        "w": [
          123,
          74,
          100
        ],
        "r": [
          "8/9",
          "17.5",
          "15.3"
        ],
        "g": 1800
      },
      {
        "l": 174,
        "w": [
          130,
          80,
          110
        ],
        "r": [
          "8/9",
          "16/19",
          "15"
        ],
        "g": 1950
      }
    ],
    "extra": [
      {
        "k": "terrain",
        "v": "A wide range of snow conditions"
      },
      {
        "k": "character",
        "v": "Effortless handling, full control"
      },
      {
        "k": "also",
        "v": "Light ash wood on request"
      }
    ],
    "binding": "zai by Tyrolia binding system.",
    "pack": STONE_PACKAGE,
    "cardName": "Wood Smoked Oak",
    "cardKicker": "every ski unique, also in ash",
    "cardTerrain": "all-mountain",
    "cardTone": "ochre"
  },
  {
    "slug": "titan",
    "name": "zai Titan",
    "group": "ski",
    "family": "titan",
    "price": 2960,
    "tagline": "The glacier in the ski",
    "img": "/assets/ski-titan.png",
    "surface": "Titanal",
    "core": "Paulownia & beech",
    "lead": "Developed for agility and lightning-fast response.",
    "body": [
      "The Titan owes its name to Greek mythology, in which Titans ruled with unmatched strength — and to the element titanium itself: light, tough, temperature- and corrosion-resistant, with the perfect balance of strength and flexibility.",
      "A sporty ski with an elegant design whose surface reflects the structure of glacier ice. The metallic-shimmering titanal top sheet provides stability, grip and noticeable hardness. Inside, a dynamic wood core of paulownia and beech does the work. Its energetic sidecut, short to medium turn radius and razor-sharp edge grip make it agile and responsive even on the steepest slopes."
    ],
    "table": [
      {
        "l": 155,
        "w": [
          122,
          67,
          103
        ],
        "r": [
          "11",
          "11",
          "11"
        ],
        "g": 1860
      },
      {
        "l": 160,
        "w": [
          123,
          67,
          104
        ],
        "r": [
          "12",
          "12",
          "12"
        ],
        "g": 1910
      },
      {
        "l": 165,
        "w": [
          123,
          67,
          104
        ],
        "r": [
          "13.5",
          "13.5",
          "13.5"
        ],
        "g": 1970
      },
      {
        "l": 170,
        "w": [
          123,
          67,
          104
        ],
        "r": [
          "14",
          "14",
          "14"
        ],
        "g": 2020
      }
    ],
    "extra": [
      {
        "k": "terrain",
        "v": "Piste · steepest slopes"
      },
      {
        "k": "character",
        "v": "Agile, lightning-fast response"
      },
      {
        "k": "turn",
        "v": "Short to medium radius"
      }
    ],
    "binding": "zai by Tyrolia binding system. As a sporty option, the EVO raceplate with the ST14 Tyrolia binding is also available.",
    "pack": WARRANTY_ONLY,
    "isNew": true,
    "cardName": "Titan",
    "cardKicker": "the glacier in the ski",
    "cardTerrain": "piste / carve",
    "cardTone": "dark"
  },
  {
    "slug": "summit",
    "name": "zai Summit",
    "group": "ski",
    "family": "summit",
    "price": 1960,
    "tagline": "Beyond the piste",
    "img": "/assets/ski-summit.png",
    "surface": "Vulcanized rubber",
    "core": "Rubber, paulownia/beech & titanal",
    "lead": "You go beyond the piste — powder, firn, wet snow, hard snow. Narrow couloirs, steep and wide slopes are your terrain.",
    "body": [
      "Summit is the newest model in the Disruptor family and the outlier within it: an all-mountain ski for every kind of terrain and snow, exciting in all conditions on piste and especially off it.",
      "The rubber surface gives stability, cushioning and composure at high speed. A clean set-up gives maximum float in powder and full control on the groomed piste, and a slight tip rocker keeps it easy to turn in any terrain. Available in black or orange."
    ],
    "table": [
      {
        "l": 166,
        "w": [
          131,
          85,
          112
        ],
        "r": [
          "15.5",
          "15.5",
          "15.5"
        ],
        "g": 1625
      },
      {
        "l": 172,
        "w": [
          131,
          85,
          112
        ],
        "r": [
          "17",
          "17",
          "17"
        ],
        "g": 1780
      },
      {
        "l": 178,
        "w": [
          131,
          85,
          112
        ],
        "r": [
          "18",
          "18",
          "18"
        ],
        "g": 1845
      },
      {
        "l": 184,
        "w": [
          131,
          85,
          112
        ],
        "r": [
          "19.5",
          "19.5",
          "19.5"
        ],
        "g": 1980
      }
    ],
    "extra": [
      {
        "k": "terrain",
        "v": "All-mountain · on and off-piste"
      },
      {
        "k": "character",
        "v": "Float in powder, control on piste"
      },
      {
        "k": "rocker",
        "v": "Slight tip rocker"
      },
      {
        "k": "colours",
        "v": "Black or orange"
      }
    ],
    "binding": "zai by Tyrolia binding system.",
    "pack": WARRANTY_ONLY,
    "cardName": "Summit",
    "cardKicker": "beyond the piste",
    "cardTerrain": "all-mountain / off-piste",
    "cardTone": "glacier"
  },
  {
    "slug": "disruptor-black",
    "name": "zai Disruptor Black",
    "group": "ski",
    "family": "disruptor",
    "price": 1950,
    "tagline": "A dynamic entry",
    "img": "/assets/ski-disruptor-black.png",
    "surface": "Vulcanized rubber",
    "core": "Rubber, paulownia/beech & titanal",
    "lead": "You stand by your character. You go your own way — not differently because of others, but because it suits you.",
    "body": [
      "Then the Disruptor — aka zai Rubber — is your ski: the dynamic entry into the world of zai, with a rubber surface. Easy to turn, smooth and grippy. Robustness and simple elegance characterise it. All models are built on state-of-the-art sandwich technology from rubber, paulownia/beech wood and titanal.",
      "The 145, 151 and 158 cm models have a supple core — agile and playful. The 164 and 170 cm lengths carry a medium-hardness core, agile and grippy. The 176 and 181 cm lengths are harder, and therefore race-oriented."
    ],
    "table": DISRUPTOR_TABLE,
    "extra": DISRUPTOR_EXTRA,
    "binding": "zai by Tyrolia binding system.",
    "pack": WARRANTY_ONLY,
    "cardName": "Disruptor Black",
    "cardKicker": "a dynamic entry, built with Blossom",
    "cardTerrain": "piste",
    "cardTone": "dark"
  },
  {
    "slug": "disruptor-orange",
    "name": "zai Disruptor Orange",
    "group": "ski",
    "family": "disruptor",
    "price": 1950,
    "tagline": "A dynamic entry",
    "img": "/assets/ski-disruptor-orange.png",
    "surface": "Vulcanized rubber",
    "core": "Rubber, paulownia/beech & titanal",
    "lead": "The Disruptor in orange. You stand by your character, and you go your own way.",
    "body": [
      "The Disruptor — aka zai Rubber — is the dynamic entry into the world of zai, with a rubber surface. Easy to turn, smooth and grippy, built on state-of-the-art sandwich technology from rubber, paulownia/beech wood and titanal.",
      "The 145, 151 and 158 cm models have a supple core — agile and playful. The 164 and 170 cm lengths carry a medium-hardness core. The 176 and 181 cm lengths are harder, and therefore race-oriented."
    ],
    "table": DISRUPTOR_TABLE,
    "extra": DISRUPTOR_EXTRA,
    "binding": "zai by Tyrolia binding system.",
    "pack": WARRANTY_ONLY,
    "cardName": "Disruptor Orange",
    "cardKicker": "the bright spark, built with Blossom",
    "cardTerrain": "piste",
    "cardTone": "ochre"
  },
  {
    "slug": "disruptor-white",
    "name": "Disruptor White",
    "group": "ski",
    "family": "disruptor",
    "price": 0,
    "tagline": "new for 2026/27",
    "img": "/assets/ski-disruptor-black.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "new for 2026/27",
    "cardTerrain": "from mid October",
    "cardTone": "ivory"
  },
  {
    "slug": "summit-pro",
    "name": "Summit PRO",
    "group": "ski",
    "family": "summit",
    "price": 0,
    "tagline": "new for 2026/27",
    "img": "/assets/ski-disruptor-black.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "new for 2026/27",
    "cardTerrain": "from mid October",
    "cardTone": "glacier"
  },
  {
    "slug": "blade-ii",
    "name": "Blade II",
    "group": "ski",
    "family": "blade",
    "price": 0,
    "tagline": "new for 2026/27",
    "img": "/assets/ski-disruptor-black.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "new for 2026/27",
    "cardTerrain": "from mid October",
    "cardTone": "dark"
  },
  {
    "slug": "ski-suit-men",
    "name": "zai Ski Suit Men",
    "group": "apparel",
    "family": "outer",
    "price": 4900,
    "tagline": "For all conditions",
    "img": "/assets/apparel-ski-suit-men.jpg",
    "surface": "90% wool, woven by Loro Piana",
    "core": "Three-layer construction",
    "lead": "There is no such thing as bad weather for skiing — it just depends on how you are dressed.",
    "body": SUIT_BODY,
    "specs": SUIT_SPECS,
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colours": [
      "Sand",
      "black",
      "brown-blue"
    ],
    "strip": [
      "composition",
      "sizes",
      "made with"
    ],
    "pack": SUIT_PACK,
    "isNew": true,
    "cardKicker": "Loro Piana fabric, produced in Italy.",
    "cardTerrain": "men · XS – XXL",
    "cardTone": "ivory"
  },
  {
    "slug": "ski-suit-women",
    "name": "zai Ski Suit Women",
    "group": "apparel",
    "family": "outer",
    "price": 4900,
    "tagline": "For all conditions",
    "img": "/assets/apparel-ski-suit-women.jpg",
    "surface": "90% wool, woven by Loro Piana",
    "core": "Three-layer construction",
    "lead": "There is no such thing as bad weather for skiing — it just depends on how you are dressed.",
    "body": SUIT_BODY,
    "specs": SUIT_SPECS,
    "sizes": [
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colours": [
      "Sand",
      "black",
      "brown-blue"
    ],
    "strip": [
      "composition",
      "sizes",
      "made with"
    ],
    "pack": SUIT_PACK,
    "isNew": true,
    "cardKicker": "Loro Piana fabric, produced in Italy.",
    "cardTerrain": "women · XS – XXL",
    "cardTone": "dark"
  },
  {
    "slug": "midlayer",
    "name": "zai Midlayer",
    "group": "apparel",
    "family": "mid",
    "price": 960,
    "tagline": "A strong core",
    "img": "/assets/apparel-midlayer.jpg",
    "surface": "90% wool, 10% cashmere",
    "core": "Cashmere and merino from Loro Piana",
    "lead": "Your body works. It achieves a lot. The way down is not just a descent — it is the challenge of the day.",
    "body": [
      "An insulation layer developed for special achievements on the mountain. Cashmere and merino from Loro Piana store body heat so you don't freeze, and when it turns warm the merino balances the temperature.",
      "The cut is elegant but also anatomical, slightly longer at the back. The hood protects the cold-sensitive neck area and allows a new kind of movement, and the fitted cuffs keep your hands warm. Precision and craftsmanship show in the lightness and minimalism of the design."
    ],
    "specs": [
      {
        "k": "composition",
        "v": "90% wool · 10% cashmere"
      },
      {
        "k": "colours",
        "v": "Anthracite · brown · black"
      },
      {
        "k": "sizes",
        "v": "XXS / XS / S / M / L / XL / XXL"
      },
      {
        "k": "detail",
        "v": "Hood, fitted cuffs, longer back"
      },
      {
        "k": "made with",
        "v": "Loro Piana (IT)"
      }
    ],
    "sizes": [
      "XXS",
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colours": [
      "Anthracite",
      "brown",
      "black"
    ],
    "strip": [
      "composition",
      "sizes",
      "colours"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "cardKicker": "Loro Piana cashmere wool — optimal heat retention.",
    "cardTerrain": "anthracite · brown · black",
    "cardTone": "ochre"
  },
  {
    "slug": "gilet",
    "name": "zai Gilet",
    "group": "apparel",
    "family": "mid",
    "price": 960,
    "tagline": "Layering up",
    "img": "/assets/apparel-gilet.jpg",
    "surface": "Wool and cashmere",
    "core": "Windproof, breathable layer",
    "lead": "The ideal garment for cold days or alpine tours.",
    "body": [
      "Worn over the zai Ski Suit, the Gilet protects against cold and storms. Wool and cashmere keep the top layer breathable and create a pleasant body climate, while the combination does not let the wind through.",
      "Style and function in one piece."
    ],
    "specs": [
      {
        "k": "composition",
        "v": "Wool and cashmere"
      },
      {
        "k": "colours",
        "v": "Brown · black"
      },
      {
        "k": "sizes",
        "v": "XXS / XS / S / M / L / XL / XXL"
      },
      {
        "k": "worn",
        "v": "Over the zai Ski Suit"
      }
    ],
    "sizes": [
      "XXS",
      "XS",
      "S",
      "M",
      "L",
      "XL",
      "XXL"
    ],
    "colours": [
      "Brown",
      "black"
    ],
    "strip": [
      "composition",
      "sizes",
      "colours"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "cardKicker": "Loro Piana cashmere wool — optimal heat retention.",
    "cardTerrain": "brown · black · XXS – XXL",
    "cardTone": "dark"
  },
  {
    "slug": "hoodie",
    "name": "zai Hoodie",
    "group": "apparel",
    "family": "casual",
    "price": 250,
    "tagline": "For everyday life",
    "img": "/assets/apparel-hoodie.jpg",
    "surface": "100% premium cotton",
    "core": "460 GSM heavy construction",
    "lead": "The blend of style and functionality for your everyday needs.",
    "body": [
      "Crafted from 100% premium cotton with a heavy, solid construction for maximum durability: a yarn count of 28/1Ne, a gauge of 16 and a weight of 460 GSM.",
      "An ideal choice for leisure and work, and for keeping you comfortable between seasons. Exclusively available in Switzerland."
    ],
    "specs": [
      {
        "k": "composition",
        "v": "100% premium cotton"
      },
      {
        "k": "weight",
        "v": "460 GSM · yarn 28/1Ne · gauge 16"
      },
      {
        "k": "colour",
        "v": "Dark red"
      },
      {
        "k": "sizes",
        "v": "S / M / L / XL"
      },
      {
        "k": "availability",
        "v": "Switzerland exclusive"
      }
    ],
    "sizes": [
      "S",
      "M",
      "L",
      "XL"
    ],
    "colours": [
      "Dark red"
    ],
    "strip": [
      "composition",
      "weight",
      "sizes"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "cardKicker": "100% premium cotton — style meets the everyday.",
    "cardTerrain": "Switzerland exclusive · S – XL",
    "cardTone": "ochre"
  },
  {
    "slug": "zimmerli-men-ss-round",
    "name": "zai by Zimmerli — Men SS Round",
    "group": "apparel",
    "family": "base",
    "price": 199,
    "tagline": "Close to the body",
    "img": "/assets/apparel-zimmerli-men-ss-round.jpg",
    "surface": "70% merino wool, 30% silk",
    "core": "Loose knitting pattern",
    "lead": BASELAYER_LEAD,
    "body": BASELAYER_BODY,
    "specs": [
      {
        "k": "composition",
        "v": "70% merino wool · 30% silk"
      },
      {
        "k": "cut",
        "v": "Short sleeve, round neck · men"
      },
      {
        "k": "made with",
        "v": "Zimmerli of Switzerland"
      },
      {
        "k": "finish",
        "v": "Handmade, each piece unique"
      }
    ],
    "strip": [
      "composition",
      "cut",
      "made with"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "isNew": true,
    "cardKicker": "70% wool / 30% silk, single jersey. Merino warmth.",
    "cardTerrain": "short sleeve · men",
    "cardTone": "ivory"
  },
  {
    "slug": "zimmerli-men-ls-round",
    "name": "zai by Zimmerli — Men LS Round",
    "group": "apparel",
    "family": "base",
    "price": 229,
    "tagline": "Close to the body",
    "img": "/assets/apparel-zimmerli-men-ls-round.jpg",
    "surface": "70% merino wool, 30% silk",
    "core": "Loose knitting pattern",
    "lead": BASELAYER_LEAD,
    "body": BASELAYER_BODY,
    "specs": [
      {
        "k": "composition",
        "v": "70% merino wool · 30% silk"
      },
      {
        "k": "cut",
        "v": "Long sleeve, round neck · men"
      },
      {
        "k": "made with",
        "v": "Zimmerli of Switzerland"
      },
      {
        "k": "finish",
        "v": "Handmade, each piece unique"
      }
    ],
    "strip": [
      "composition",
      "cut",
      "made with"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "cardKicker": "70% wool / 30% silk, single jersey. Merino warmth.",
    "cardTerrain": "long sleeve · men",
    "cardTone": "ivory"
  },
  {
    "slug": "zimmerli-ladies-ss-round",
    "name": "zai by Zimmerli — Ladies SS Round",
    "group": "apparel",
    "family": "base",
    "price": 199,
    "tagline": "Close to the body",
    "img": "/assets/apparel-zimmerli-ladies-ss-round.jpg",
    "surface": "70% merino wool, 30% silk",
    "core": "Loose knitting pattern",
    "lead": BASELAYER_LEAD,
    "body": BASELAYER_BODY,
    "specs": [
      {
        "k": "composition",
        "v": "70% merino wool · 30% silk"
      },
      {
        "k": "cut",
        "v": "Short sleeve, round neck · women"
      },
      {
        "k": "made with",
        "v": "Zimmerli of Switzerland"
      },
      {
        "k": "finish",
        "v": "Handmade, each piece unique"
      }
    ],
    "strip": [
      "composition",
      "cut",
      "made with"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "cardKicker": "70% wool / 30% silk, single jersey. Merino warmth.",
    "cardTerrain": "short sleeve · women",
    "cardTone": "ivory"
  },
  {
    "slug": "zimmerli-men-ss-vneck",
    "name": "zai by Zimmerli — Men SS V-neck",
    "group": "apparel",
    "family": "base",
    "price": 249,
    "tagline": "Close to the body",
    "img": "/assets/apparel-zimmerli-men-ss-vneck.jpg",
    "surface": "70% merino wool, 30% silk",
    "core": "Loose knitting pattern",
    "lead": BASELAYER_LEAD,
    "body": BASELAYER_BODY,
    "specs": [
      {
        "k": "composition",
        "v": "70% merino wool · 30% silk"
      },
      {
        "k": "cut",
        "v": "Short sleeve, V-neck · men"
      },
      {
        "k": "made with",
        "v": "Zimmerli of Switzerland"
      },
      {
        "k": "finish",
        "v": "Handmade, each piece unique"
      }
    ],
    "strip": [
      "composition",
      "cut",
      "made with"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "isNew": true,
    "cardKicker": "70% wool / 30% silk, single jersey. Merino warmth.",
    "cardTerrain": "short sleeve · men",
    "cardTone": "dark"
  },
  {
    "slug": "zimmerli-ladies-ls-round",
    "name": "zai by Zimmerli — Ladies LS Round",
    "group": "apparel",
    "family": "base",
    "price": 229,
    "tagline": "Close to the body",
    "img": "/assets/apparel-zimmerli-ladies-ls-round.jpg",
    "surface": "70% merino wool, 30% silk",
    "core": "Loose knitting pattern",
    "lead": BASELAYER_LEAD,
    "body": BASELAYER_BODY,
    "specs": [
      {
        "k": "composition",
        "v": "70% merino wool · 30% silk"
      },
      {
        "k": "cut",
        "v": "Long sleeve, round neck · women"
      },
      {
        "k": "made with",
        "v": "Zimmerli of Switzerland"
      },
      {
        "k": "finish",
        "v": "Handmade, each piece unique"
      }
    ],
    "strip": [
      "composition",
      "cut",
      "made with"
    ],
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "cardKicker": "70% wool / 30% silk, single jersey. Merino warmth.",
    "cardTerrain": "long sleeve · women",
    "cardTone": "ivory"
  },
  {
    "slug": "ski-jacket",
    "name": "zai Ski Jacket",
    "group": "apparel",
    "family": "outer",
    "price": 0,
    "tagline": "light beige · navy blue",
    "img": "/assets/apparel-ski-suit-men.jpg",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "light beige · navy blue",
    "cardTerrain": "from mid October",
    "cardTone": "ivory"
  },
  {
    "slug": "ski-pant",
    "name": "zai Ski Pant",
    "group": "apparel",
    "family": "outer",
    "price": 0,
    "tagline": "light beige · navy blue",
    "img": "/assets/apparel-ski-suit-men.jpg",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "light beige · navy blue",
    "cardTerrain": "from mid October",
    "cardTone": "dark"
  },
  {
    "slug": "helmet",
    "name": "zai Helmet by KASK",
    "group": "acc",
    "family": "safety",
    "price": 650,
    "tagline": "Safety and elegance combined",
    "img": "/assets/acc-helmet-kask.png",
    "surface": "Matt shell",
    "core": "Photochromic double-lens visor",
    "lead": "Developed in collaboration with the Italian manufacturer KASK.",
    "body": [
      "The double-lens visor is OTG-compatible — Over the Glass — and therefore suitable for spectacle wearers. An integrated active ventilation system lets the cooling airflow be adapted to the wearer's needs.",
      "Inner padding and ear flaps are made from an odour-neutral natural fibre developed with REDA, an Italian market leader in merino wool production. It is highly breathable, washable, and guarantees incomparable comfort."
    ],
    "specs": [
      {
        "k": "visor",
        "v": "Photochromic, adapts to ambient light"
      },
      {
        "k": "light transmission",
        "v": "VLT 31% – 24%"
      },
      {
        "k": "light absorption",
        "v": "76% – 69%"
      },
      {
        "k": "protection level",
        "v": "S2"
      },
      {
        "k": "padding",
        "v": "Odour-neutral merino fibre, developed with REDA"
      },
      {
        "k": "fit",
        "v": "Unisex · 51–63 cm"
      },
      {
        "k": "made with",
        "v": "KASK (IT)"
      }
    ],
    "strip": [
      "protection level",
      "fit",
      "made with"
    ],
    "pack": "Other visor colours and protection classes are optionally available.",
    "isNew": true,
    "cardImg": "/assets/keyed/acc-helmet-kask.png",
    "cardKicker": "Matt shell, double-lens photochromic visor, OTG fit — co-designed with KASK in Italy.",
    "cardTerrain": "unisex · 51 – 63 cm",
    "cardTone": "dark"
  },
  {
    "slug": "goggles",
    "name": "zai Goggles by KOO",
    "group": "acc",
    "family": "safety",
    "price": 260,
    "tagline": "Quick change for a good view",
    "img": "/assets/acc-goggles-koo.jpg",
    "surface": "Toric Iridium Mirror lens",
    "core": "Zeiss optics",
    "lead": "Optimum vision in all conditions, thanks to a Zeiss lens and a sliding system with locking mechanism for quick lens changes.",
    "body": [
      "The pressure-reducing design, three-layer foam and silicone strap make the goggles extremely comfortable to wear, and the ventilation system keeps vision clear and fog-free.",
      "The toric Iridium Mirror lens carries protection level S3 — 100% UV protection, glacier-compatible. An additional bad-weather lens with protection level S1 is included."
    ],
    "specs": [
      {
        "k": "optics",
        "v": "Zeiss lens, toric Iridium Mirror"
      },
      {
        "k": "protection level",
        "v": "S3 · 100% UV, glacier-compatible"
      },
      {
        "k": "second lens",
        "v": "Bad-weather lens, S1, included"
      },
      {
        "k": "lens change",
        "v": "Sliding system with locking mechanism"
      },
      {
        "k": "comfort",
        "v": "3-layer foam, silicone strap"
      },
      {
        "k": "made with",
        "v": "KOO (IT)"
      }
    ],
    "strip": [
      "optics",
      "protection level",
      "made with"
    ],
    "pack": "The bad-weather lens is included in the box.",
    "cardImg": "/assets/keyed/acc-goggles-koo.png",
    "cardKicker": "Zeiss optics for optimal vision, with an easy lens-exchange system.",
    "cardTerrain": "S3 + S1 lens included",
    "cardTone": "ivory"
  },
  {
    "slug": "beanie",
    "name": "zai Beanie Corvatsch",
    "group": "acc",
    "family": "casual",
    "price": 95,
    "tagline": "The home mountain, knitted",
    "img": "/assets/acc-beanie-corvatsch.jpg",
    "surface": "Knitted cotton",
    "core": "Corvatsch topography pattern",
    "lead": "Knitted in Switzerland, patterned after the topography of Corvatsch.",
    "body": [
      "The Corvatsch in the Engadin is zai's home mountain. Its contour lines are knitted into the band of the beanie.",
      "Knitted in Switzerland by Herr Urs in Turgi."
    ],
    "specs": [
      {
        "k": "pattern",
        "v": "Corvatsch topography"
      },
      {
        "k": "knitted by",
        "v": "Herr Urs, Turgi (CH)"
      }
    ],
    "strip": null,
    "pack": "The zai Experience Card is included with purchases from CHF 500.",
    "source": false,
    "cardImg": "/assets/keyed/acc-beanie-corvatsch.png",
    "cardKicker": "Knitted in Switzerland by Herr Urs in Turgi.",
    "cardTerrain": "Corvatsch topography knit",
    "cardTone": "ochre"
  },
  {
    "slug": "pole-carbon",
    "name": "zai Carbon",
    "group": "acc",
    "family": "tools",
    "price": 260,
    "tagline": "Travelin' light",
    "img": "/assets/acc-pole-carbon.png",
    "surface": "100% carbon",
    "core": "Ergonomic leather grip",
    "lead": "The fixed-length carbon pole — part of the zai package, and available on its own.",
    "body": POLE_BODY,
    "specs": POLE_SPECS,
    "strip": [
      "material",
      "grip",
      "lengths"
    ],
    "pack": "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
    "cardImg": "/assets/keyed/acc-pole-carbon.png",
    "cardKicker": "100% carbon, with an ergonomic leather grip.",
    "cardTerrain": "fixed length · piste",
    "cardTone": "ivory"
  },
  {
    "slug": "pole-teleskop",
    "name": "zai Carbon Teleskop",
    "group": "acc",
    "family": "tools",
    "price": 260,
    "tagline": "Travelin' light",
    "img": "/assets/acc-pole-teleskop.png",
    "surface": "100% carbon",
    "core": "Ergonomic leather grip",
    "lead": "The zai carbon pole, in the Teleskop version.",
    "body": POLE_BODY,
    "specs": POLE_SPECS,
    "strip": [
      "material",
      "grip",
      "lengths"
    ],
    "pack": "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
    "source": false,
    "cardImg": "/assets/keyed/acc-pole-teleskop.png",
    "cardKicker": "100% carbon, with an ergonomic leather grip.",
    "cardTerrain": "adjustable · all-mountain",
    "cardTone": "ochre"
  },
  {
    "slug": "pole-turas",
    "name": "zai Carbon Turas",
    "group": "acc",
    "family": "tools",
    "price": 260,
    "tagline": "Travelin' light",
    "img": "/assets/acc-pole-turas.png",
    "surface": "100% carbon",
    "core": "Ergonomic leather grip",
    "lead": "The zai carbon pole, in the Turas version.",
    "body": POLE_BODY,
    "specs": POLE_SPECS,
    "strip": [
      "material",
      "grip",
      "lengths"
    ],
    "pack": "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
    "source": false,
    "cardImg": "/assets/keyed/acc-pole-turas.png",
    "cardKicker": "100% carbon, with an ergonomic leather grip.",
    "cardTerrain": "alpine touring",
    "cardTone": "dark"
  },
  {
    "slug": "pole-freeride",
    "name": "zai Carbon Freeride",
    "group": "acc",
    "family": "tools",
    "price": 260,
    "tagline": "Travelin' light",
    "img": "/assets/acc-pole-freeride.png",
    "surface": "100% carbon",
    "core": "Ergonomic leather grip",
    "lead": "The zai carbon pole, in the Freeride version.",
    "body": POLE_BODY,
    "specs": POLE_SPECS,
    "strip": [
      "material",
      "grip",
      "lengths"
    ],
    "pack": "Included in the zai package with the Blade, Wood and Stone slate and marble models.",
    "source": false,
    "cardImg": "/assets/keyed/acc-pole-freeride.png",
    "cardKicker": "100% carbon, with an ergonomic leather grip.",
    "cardTerrain": "freeride · powder basket",
    "cardTone": "ivory"
  },
  {
    "slug": "lip-balm",
    "name": "zai Lip Balm",
    "group": "acc",
    "family": "care",
    "price": 15,
    "tagline": "Engadine craft",
    "img": "/assets/acc-lip-balm.png",
    "surface": "Engadine family recipe",
    "core": "zai tin",
    "lead": "An age-old Engadine family recipe, in a zai tin.",
    "body": [
      "Small enough for a jacket pocket, made for the hours between the first lift and the last run."
    ],
    "specs": [
      {
        "k": "format",
        "v": "Tin"
      }
    ],
    "source": false,
    "cardImg": "/assets/keyed/acc-lip-balm.png",
    "cardKicker": "An age-old Engadine family recipe in a zai tin.",
    "cardTerrain": "Engadine craft · 15 ml",
    "cardTone": "ochre"
  },
  {
    "slug": "helmet-visor",
    "name": "zai Helmet with Visor",
    "group": "acc",
    "family": "head",
    "price": 0,
    "tagline": "by KASK · black",
    "img": "/assets/keyed/acc-helmet-kask.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "by KASK · black",
    "cardTerrain": "from mid October",
    "cardTone": "dark"
  },
  {
    "slug": "helmet-no-visor",
    "name": "zai Helmet without Visor",
    "group": "acc",
    "family": "head",
    "price": 0,
    "tagline": "by KASK · black",
    "img": "/assets/keyed/acc-helmet-kask.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "by KASK · black",
    "cardTerrain": "from mid October",
    "cardTone": "dark"
  },
  {
    "slug": "goggles-new",
    "name": "zai Ski Goggles",
    "group": "acc",
    "family": "head",
    "price": 0,
    "tagline": "by KOO · new model",
    "img": "/assets/keyed/acc-goggles-koo.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "by KOO · new model",
    "cardTerrain": "from mid October",
    "cardTone": "glacier"
  },
  {
    "slug": "carbon-teleskop-new",
    "name": "zai Carbon Teleskop",
    "group": "acc",
    "family": "poles",
    "price": 0,
    "tagline": "new version",
    "img": "/assets/keyed/acc-pole-teleskop.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "new version",
    "cardTerrain": "from mid October",
    "cardTone": "ivory"
  },
  {
    "slug": "carbon-freeride-new",
    "name": "zai Carbon Freeride",
    "group": "acc",
    "family": "poles",
    "price": 0,
    "tagline": "new for 2026/27",
    "img": "/assets/keyed/acc-pole-freeride.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "new for 2026/27",
    "cardTerrain": "from mid October",
    "cardTone": "dark"
  },
  {
    "slug": "beanie-bernina",
    "name": "zai Beanie Bernina",
    "group": "acc",
    "family": "head",
    "price": 0,
    "tagline": "knitted in Switzerland",
    "img": "/assets/keyed/acc-beanie-corvatsch.png",
    "surface": "",
    "core": "",
    "lead": "",
    "body": [],
    "soon": true,
    "cardKicker": "knitted in Switzerland",
    "cardTerrain": "from mid October",
    "cardTone": "ochre"
  }
]


/** Live products, in the Shop's order. "Coming soon" items are excluded (see getSoonProducts). */
export function getProducts(group?: Group): Product[] {
  return PRODUCTS.filter((p) => !p.soon && (!group || p.group === group))
}

/** A live product by slug. Coming-soon items have no page, so they are not returned. */
export function getProduct(slug: string): Product | undefined {
  return PRODUCTS.find((p) => !p.soon && p.slug === slug)
}

/** The "New 2026/27 — from mid October" items of a group, in the Shop's order. */
export function getSoonProducts(group?: Group): Product[] {
  return PRODUCTS.filter((p) => p.soon && (!group || p.group === group))
}

/** Every entry, live and coming soon. */
export function allProducts(): Product[] {
  return PRODUCTS
}
