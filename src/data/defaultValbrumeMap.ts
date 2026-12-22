import {
  ValbrumeBuilding,
  ValbrumeBuildingShape,
  ValbrumeMapData,
  ValbrumePoint,
  ValbrumeStreet,
  ValbrumeZone,
} from '../types/valbrumeMap';

export const VALBRUME_PALETTE = {
  creamGround: '#F6F1E5',
  creamBorder: '#D5C6AA',
  parcelFill: '#EFE8D7',
  parcelStroke: '#DFD4BE',
  courtyardFill: '#E9DFCC',
  courtyardStroke: '#D5C7AE',
  sageForest: '#BCCCA9',
  sageForestEdge: '#9EB38D',
  sageLight: '#D5E0CA',
  sageGarden: '#C8D6BA',
  sagePark: '#B8CAA6',
  sageTreeLight: '#97B08A',
  sageTreeDark: '#78926C',
  pineDark: '#637D5A',
  pineMid: '#77936D',
  squareStone: '#EAE0CC',
  squareStroke: '#C8B89A',
  waterFill: '#BFD2D3',
  waterStroke: '#7B9BA0',
  roadCasing: '#C9BCA4',
  roadMain: '#FFFDF8',
  roadSecondary: '#FBF7EE',
  roadAlley: '#F3ECDF',
  terracotta: '#C8785A',
  terracottaLight: '#D3896C',
  terracottaWarm: '#BE6E52',
  terracottaDeep: '#B6664B',
  terracottaStroke: '#8B4A33',
  burgundy: '#7A2334',
  burgundyDeep: '#681C2B',
  burgundyStroke: '#4A121D',
  reservedFill: '#C8785A',
  reservedStroke: '#8B4A33',
  inkPrimary: '#2E2620',
  inkSecondary: '#5F5347',
  inkMuted: '#847668',
} as const;

// =============================================================================
// 1. ZONES: Continuous peripheral forests, historic built îlots, courtyards, gardens & 2 squares
// =============================================================================
const BASE_ZONES: ValbrumeZone[] = [
  // Continuous peripheral woodland belt — West & North-West (clipped cleanly to map frame)
  {
    id: 'zone-foret-ceinture-ouest',
    name: 'Ceinture boisée ouest et nord-ouest',
    kind: 'forest',
    points: [
      { x: 24, y: 24 },
      { x: 520, y: 24 },
      { x: 494, y: 112 },
      { x: 422, y: 164 },
      { x: 312, y: 186 },
      { x: 246, y: 256 },
      { x: 204, y: 334 },
      { x: 140, y: 374 },
      { x: 132, y: 454 },
      { x: 218, y: 504 },
      { x: 274, y: 576 },
      { x: 330, y: 696 },
      { x: 342, y: 824 },
      { x: 24, y: 824 },
    ],
    fillColor: VALBRUME_PALETTE.sageForest,
    strokeColor: VALBRUME_PALETTE.sageForestEdge,
    showLabel: false,
  },
  // Continuous peripheral woodland belt — North-East & East (mountain slopes + eastern forest)
  {
    id: 'zone-foret-ceinture-est',
    name: 'Ceinture boisée nord-est et est',
    kind: 'forest',
    points: [
      { x: 582, y: 24 },
      { x: 1176, y: 24 },
      { x: 1176, y: 594 },
      { x: 1094, y: 584 },
      { x: 1054, y: 512 },
      { x: 1038, y: 410 },
      { x: 1068, y: 320 },
      { x: 1110, y: 262 },
      { x: 1020, y: 224 },
      { x: 896, y: 194 },
      { x: 742, y: 166 },
      { x: 610, y: 122 },
    ],
    fillColor: VALBRUME_PALETTE.sageForest,
    strokeColor: VALBRUME_PALETTE.sageForestEdge,
    showLabel: false,
  },
  // Continuous southern forest fringe (valley wood along south border)
  {
    id: 'zone-foret-sud',
    name: 'Lisière boisée sud',
    kind: 'forest',
    points: [
      { x: 406, y: 824 },
      { x: 432, y: 760 },
      { x: 544, y: 738 },
      { x: 682, y: 742 },
      { x: 764, y: 774 },
      { x: 792, y: 824 },
    ],
    fillColor: VALBRUME_PALETTE.sageForest,
    strokeColor: VALBRUME_PALETTE.sageForestEdge,
    showLabel: false,
  },

  // === BUILT BLOCK PARCELS (ÎLOTS HISTORIQUES) WITH REAR GARDENS & INNER COURTYARDS ===

  // Block NW: Historic Beffroi îlot (between western loop & Rue des Tilleuls)
  {
    id: 'zone-ilot-beffroi',
    name: 'Îlot du Beffroi',
    kind: 'parcel',
    points: [
      { x: 342, y: 256 },
      { x: 482, y: 224 },
      { x: 488, y: 454 },
      { x: 472, y: 486 },
      { x: 344, y: 426 },
      { x: 338, y: 342 },
    ],
    fillColor: VALBRUME_PALETTE.parcelFill,
    strokeColor: VALBRUME_PALETTE.parcelStroke,
    showLabel: false,
  },
  {
    id: 'zone-jardin-beffroi',
    name: 'Jardin intérieur nord-ouest',
    kind: 'garden',
    points: [
      { x: 394, y: 274 },
      { x: 448, y: 268 },
      { x: 452, y: 374 },
      { x: 392, y: 382 },
    ],
    fillColor: VALBRUME_PALETTE.sageLight,
    strokeColor: '#B8CAA6',
    showLabel: false,
  },

  // Block W: Historic western îlot (north of western road)
  {
    id: 'zone-ilot-ouest-nord',
    name: 'Îlot ouest nord',
    kind: 'parcel',
    points: [
      { x: 174, y: 344 },
      { x: 326, y: 288 },
      { x: 328, y: 426 },
      { x: 174, y: 414 },
    ],
    fillColor: VALBRUME_PALETTE.parcelFill,
    strokeColor: VALBRUME_PALETTE.parcelStroke,
    showLabel: false,
  },
  {
    id: 'zone-jardin-ouest-nord',
    name: 'Jardin ouest',
    kind: 'garden',
    points: [
      { x: 226, y: 344 },
      { x: 292, y: 332 },
      { x: 294, y: 382 },
      { x: 224, y: 382 },
    ],
    fillColor: VALBRUME_PALETTE.sageLight,
    strokeColor: '#B8CAA6',
    showLabel: false,
  },

  // Block SW: Historic îlot between western lanes & Avenue de la Gare SW
  {
    id: 'zone-ilot-sud-ouest',
    name: 'Îlot sud-ouest',
    kind: 'parcel',
    points: [
      { x: 346, y: 444 },
      { x: 476, y: 504 },
      { x: 484, y: 556 },
      { x: 424, y: 662 },
      { x: 364, y: 540 },
    ],
    fillColor: VALBRUME_PALETTE.parcelFill,
    strokeColor: VALBRUME_PALETTE.parcelStroke,
    showLabel: false,
  },
  {
    id: 'zone-cour-sud-ouest',
    name: 'Cour intérieure sud-ouest',
    kind: 'courtyard',
    points: [
      { x: 396, y: 536 },
      { x: 438, y: 544 },
      { x: 432, y: 588 },
      { x: 392, y: 578 },
    ],
    fillColor: VALBRUME_PALETTE.courtyardFill,
    strokeColor: VALBRUME_PALETTE.courtyardStroke,
    showLabel: false,
  },

  // Block Center-North: Mairie, Médiathèque & Papeterie îlot
  {
    id: 'zone-ilot-centre-nord',
    name: 'Îlot centre-nord',
    kind: 'parcel',
    points: [
      { x: 500, y: 204 },
      { x: 780, y: 214 },
      { x: 800, y: 378 },
      { x: 626, y: 468 },
      { x: 504, y: 464 },
      { x: 492, y: 344 },
    ],
    fillColor: VALBRUME_PALETTE.parcelFill,
    strokeColor: VALBRUME_PALETTE.parcelStroke,
    showLabel: false,
  },
  {
    id: 'zone-jardin-centre-nord',
    name: 'Jardins arrière centre-nord',
    kind: 'garden',
    points: [
      { x: 562, y: 282 },
      { x: 724, y: 280 },
      { x: 728, y: 346 },
      { x: 566, y: 356 },
    ],
    fillColor: VALBRUME_PALETTE.sageLight,
    strokeColor: '#B8CAA6',
    showLabel: false,
  },
  {
    id: 'zone-cour-mairie',
    name: 'Cour arrière',
    kind: 'courtyard',
    points: [
      { x: 576, y: 376 },
      { x: 632, y: 376 },
      { x: 632, y: 416 },
      { x: 576, y: 416 },
    ],
    fillColor: VALBRUME_PALETTE.courtyardFill,
    strokeColor: VALBRUME_PALETTE.courtyardStroke,
    showLabel: false,
  },

  // Block Center-East: Triangle between Rue des Platanes, Ruelle du Marché & Avenue de la Gare
  {
    id: 'zone-ilot-platanes',
    name: 'Îlot des Platanes',
    kind: 'parcel',
    points: [
      { x: 632, y: 486 },
      { x: 816, y: 396 },
      { x: 778, y: 580 },
      { x: 628, y: 548 },
    ],
    fillColor: VALBRUME_PALETTE.parcelFill,
    strokeColor: VALBRUME_PALETTE.parcelStroke,
    showLabel: false,
  },
  {
    id: 'zone-jardin-platanes',
    name: 'Jardin intérieur des Platanes',
    kind: 'garden',
    points: [
      { x: 676, y: 494 },
      { x: 758, y: 462 },
      { x: 754, y: 526 },
      { x: 674, y: 522 },
    ],
    fillColor: VALBRUME_PALETTE.sageLight,
    strokeColor: '#B8CAA6',
    showLabel: false,
  },

  // Block South-Center: La Poste & south of Place du Village
  {
    id: 'zone-ilot-sud',
    name: 'Îlot sud',
    kind: 'parcel',
    points: [
      { x: 496, y: 560 },
      { x: 614, y: 560 },
      { x: 794, y: 604 },
      { x: 758, y: 730 },
      { x: 446, y: 732 },
    ],
    fillColor: VALBRUME_PALETTE.parcelFill,
    strokeColor: VALBRUME_PALETTE.parcelStroke,
    showLabel: false,
  },
  {
    id: 'zone-jardin-sud',
    name: 'Jardins arrière sud',
    kind: 'garden',
    points: [
      { x: 528, y: 650 },
      { x: 656, y: 654 },
      { x: 652, y: 702 },
      { x: 524, y: 698 },
    ],
    fillColor: VALBRUME_PALETTE.sageLight,
    strokeColor: '#B8CAA6',
    showLabel: false,
  },

  // Block East-Market: Rosalie Fleuriste, La Halle & East gardens
  {
    id: 'zone-ilot-marche-sud',
    name: 'Îlot sud du Marché',
    kind: 'parcel',
    points: [
      { x: 838, y: 426 },
      { x: 1006, y: 424 },
      { x: 1024, y: 604 },
      { x: 798, y: 586 },
    ],
    fillColor: VALBRUME_PALETTE.parcelFill,
    strokeColor: VALBRUME_PALETTE.parcelStroke,
    showLabel: false,
  },
  {
    id: 'zone-jardin-marche-sud',
    name: 'Jardin arrière du Marché',
    kind: 'garden',
    points: [
      { x: 868, y: 496 },
      { x: 966, y: 494 },
      { x: 968, y: 544 },
      { x: 866, y: 542 },
    ],
    fillColor: VALBRUME_PALETTE.sageLight,
    strokeColor: '#B8CAA6',
    showLabel: false,
  },

  // =========================================================================
  // TWO DISTINCT VALIDATED PUBLIC SQUARES (Place du Village & Place du Marché)
  // =========================================================================
  {
    id: 'zone-place-village',
    name: 'Place du Village',
    kind: 'square',
    points: [
      { x: 492, y: 466 },
      { x: 618, y: 466 },
      { x: 628, y: 482 },
      { x: 626, y: 540 },
      { x: 612, y: 554 },
      { x: 494, y: 554 },
      { x: 482, y: 538 },
      { x: 482, y: 482 },
    ],
    fillColor: VALBRUME_PALETTE.squareStone,
    strokeColor: VALBRUME_PALETTE.squareStroke,
    showLabel: true,
    labelX: 555,
    labelY: 538,
    isClickable: true,
    details: {
      address: 'Place du Village, Valbrume',
      summary: 'Place centrale au pied de la Mairie de Valbrume.',
      description:
        'Cœur administratif et paisible du village, la Place du Village s’étend devant la Mairie et le Bureau d’information touristique.',
      businessType: 'Place publique',
    },
  },
  {
    id: 'zone-place-marche',
    name: 'Place du Marché',
    kind: 'square',
    points: [
      { x: 816, y: 336 },
      { x: 938, y: 336 },
      { x: 948, y: 352 },
      { x: 948, y: 406 },
      { x: 934, y: 420 },
      { x: 818, y: 420 },
      { x: 806, y: 404 },
      { x: 806, y: 352 },
    ],
    fillColor: VALBRUME_PALETTE.squareStone,
    strokeColor: VALBRUME_PALETTE.squareStroke,
    showLabel: true,
    labelX: 877,
    labelY: 382,
    isClickable: true,
    details: {
      address: 'Place du Marché, Valbrume',
      summary: 'Place commerçante accueillant Le Marché, La Halle, Le Salon des Brumes et Rosalie Fleuriste.',
      description:
        'Reliée au cœur du village par la rue des Platanes, la Place du Marché réunit La Halle, le marché du village, les vitrines du Salon des Brumes et de Rosalie Fleuriste.',
      businessName: 'Place du Marché & Le Marché',
      businessType: 'Place publique & marché',
    },
  },
];

// =============================================================================
// 2. COHERENT STREET NETWORK (Clipped cleanly at map borders, zero overflow)
// =============================================================================
const BASE_STREETS: ValbrumeStreet[] = [
  // Avenue de la Gare (SW entry up to Place du Village perimeter)
  {
    id: 'st-avenue-gare-ouest',
    name: 'Avenue de la Gare (sud-ouest)',
    roadType: 'main',
    width: 18,
    smooth: true,
    showLabel: false,
    points: [
      { x: 374, y: 816 },
      { x: 428, y: 678 },
      { x: 492, y: 554 },
    ],
  },
  // Avenue de la Gare (Place du Village SE -> La Poste -> Gare -> East valley exit)
  {
    id: 'st-avenue-gare',
    name: 'Avenue de la Gare',
    roadType: 'main',
    width: 18,
    smooth: true,
    showLabel: true,
    labelOffsetPercent: 46,
    points: [
      { x: 616, y: 554 },
      { x: 752, y: 584 },
      { x: 924, y: 614 },
      { x: 1168, y: 624 },
    ],
  },
  // Rue des Tilleuls (Place du Village NW -> Médiathèque -> North mountain road)
  {
    id: 'st-rue-tilleuls',
    name: 'Rue des Tilleuls',
    roadType: 'main',
    width: 17,
    smooth: true,
    showLabel: true,
    labelOffsetPercent: 34,
    points: [
      { x: 496, y: 466 },
      { x: 484, y: 344 },
      { x: 492, y: 214 },
      { x: 526, y: 114 },
      { x: 554, y: 32 },
    ],
  },
  // Rue des Platanes (Place du Village NE -> Papeterie Les Premières Pages -> Place du Marché W)
  {
    id: 'st-rue-platanes',
    name: 'Rue des Platanes',
    roadType: 'main',
    width: 17,
    smooth: true,
    showLabel: true,
    labelOffsetPercent: 48,
    points: [
      { x: 626, y: 478 },
      { x: 716, y: 432 },
      { x: 806, y: 386 },
    ],
  },
  // North-East road from Place du Marché -> East forest exit
  {
    id: 'st-route-nord-est',
    name: 'Route forestière nord-est',
    roadType: 'secondary',
    width: 15,
    smooth: true,
    showLabel: false,
    points: [
      { x: 948, y: 346 },
      { x: 1052, y: 274 },
      { x: 1168, y: 230 },
    ],
  },
  // West forest road -> Village west crossroads -> Place du Village W
  {
    id: 'st-voie-ouest',
    name: 'Route ouest',
    roadType: 'secondary',
    width: 15,
    smooth: true,
    showLabel: false,
    points: [
      { x: 32, y: 412 },
      { x: 184, y: 424 },
      { x: 338, y: 434 },
      { x: 412, y: 466 },
      { x: 482, y: 496 },
    ],
  },
  // North-west historic loop: West crossroads -> Beffroi -> Rue des Tilleuls
  {
    id: 'st-liaison-beffroi',
    name: 'Ruelle nord-ouest',
    roadType: 'alley',
    width: 13,
    smooth: true,
    showLabel: false,
    points: [
      { x: 338, y: 434 },
      { x: 334, y: 344 },
      { x: 346, y: 266 },
      { x: 414, y: 224 },
      { x: 490, y: 216 },
    ],
  },
  // South-west historic lane: West crossroads -> Avenue de la Gare SW
  {
    id: 'st-ruelle-sud-ouest',
    name: 'Ruelle sud-ouest',
    roadType: 'alley',
    width: 13,
    smooth: true,
    showLabel: false,
    points: [
      { x: 338, y: 434 },
      { x: 358, y: 536 },
      { x: 428, y: 678 },
    ],
  },
  // East link: Place du Marché S -> Avenue de la Gare
  {
    id: 'st-liaison-marche-gare',
    name: 'Ruelle sud du Marché',
    roadType: 'secondary',
    width: 14,
    smooth: true,
    showLabel: false,
    points: [
      { x: 832, y: 420 },
      { x: 810, y: 504 },
      { x: 788, y: 590 },
    ],
  },
  // Forest footpath connecting north road to NE road
  {
    id: 'st-sentier-foret',
    name: 'Sentier forestier',
    roadType: 'footpath',
    width: 7,
    smooth: true,
    showLabel: false,
    points: [
      { x: 526, y: 114 },
      { x: 668, y: 120 },
      { x: 824, y: 158 },
      { x: 966, y: 224 },
      { x: 1052, y: 274 },
    ],
  },
  // Railway line directly serving La Gare (12, avenue de la Gare) along its rear platform
  {
    id: 'st-voie-ferree',
    name: 'Voie ferrée',
    roadType: 'railway',
    width: 6,
    smooth: true,
    showLabel: false,
    points: [
      { x: 794, y: 816 },
      { x: 848, y: 718 },
      { x: 900, y: 666 },
      { x: 962, y: 668 },
      { x: 1054, y: 666 },
      { x: 1168, y: 664 },
    ],
  },
];

// =============================================================================
// 3. VALIDATED PUBLIC LANDMARKS & SHOPS (All flush on street / square frontage)
// =============================================================================
const LANDMARK_BUILDINGS: ValbrumeBuilding[] = [
  {
    id: 'bldg-mairie',
    name: "Mairie & Bureau d'information touristique",
    mapLabel: 'Mairie &\nInfo tourisme',
    category: 'landmark',
    shape: 'u_shape',
    x: 556,
    y: 443,
    width: 64,
    height: 34,
    rotation: 0,
    wingRatio: 0.42,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '1',
    showLabelOnMap: true,
    labelOffsetX: 2,
    labelOffsetY: -34,
    isHidden: false,
    details: {
      address: '1, place du Village',
      summary: 'Mairie de Valbrume et Bureau d’information touristique à la même adresse.',
      description:
        'Située au 1, place du Village, la Mairie abrite également le Bureau d’information touristique. On y retrouve les plans du village, les conseils de promenade et les renseignements utiles aux visiteurs.',
      businessName: 'Mairie & Bureau d’information touristique',
      businessType: 'Mairie & accueil touristique',
    },
  },
  {
    id: 'bldg-beffroi',
    name: 'Le Beffroi',
    mapLabel: 'Le Beffroi',
    category: 'landmark',
    shape: 'chamfered',
    x: 360,
    y: 320,
    width: 28,
    height: 28,
    rotation: 0,
    color: VALBRUME_PALETTE.burgundyDeep,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '2',
    showLabelOnMap: true,
    labelOffsetX: 36,
    labelOffsetY: -4,
    isHidden: false,
    details: {
      summary: 'Tour horloge emblématique du village de Valbrume.',
      description:
        'Repère familier visible depuis les ruelles du bourg, le Beffroi veille sur Valbrume entre les maisons anciennes et la rue des Tilleuls.',
      businessName: 'Le Beffroi',
      businessType: 'Monument du village',
    },
  },
  {
    id: 'bldg-mediatheque',
    name: 'Médiathèque',
    mapLabel: 'Médiathèque',
    category: 'landmark',
    shape: 'l_shape',
    x: 526,
    y: 236,
    width: 46,
    height: 32,
    rotation: 3,
    wingRatio: 0.48,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '3',
    showLabelOnMap: true,
    labelOffsetX: 30,
    labelOffsetY: -24,
    isHidden: false,
    details: {
      address: '8, rue des Tilleuls',
      summary: 'Lieu calme dédié aux livres, revues et lectures de saison.',
      description:
        'Installée au 8, rue des Tilleuls, la Médiathèque de Valbrume accueille petits et grands lecteurs dans un cadre chaleureux au bord de la forêt.',
      businessName: 'Médiathèque de Valbrume',
      businessType: 'Équipement culturel',
    },
  },
  {
    id: 'bldg-poste',
    name: 'La Poste',
    mapLabel: 'La Poste',
    category: 'landmark',
    shape: 'l_shape',
    x: 700,
    y: 601,
    width: 48,
    height: 28,
    rotation: 12,
    wingRatio: 0.48,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '4',
    showLabelOnMap: true,
    labelOffsetX: -2,
    labelOffsetY: 28,
    isHidden: false,
    details: {
      address: '4, avenue de la Gare',
      summary: 'Bureau de poste du village, à quelques pas de la Gare.',
      description:
        'Au 4, avenue de la Gare, La Poste de Valbrume assure le départ des lettres, cartes postales et envois du Club Sticky.',
      businessName: 'La Poste',
      businessType: 'Service postal',
      linkUrl: '/poste',
      linkLabel: 'Ouvrir le Bureau de Poste',
    },
  },
  {
    id: 'bldg-gare',
    name: 'Gare',
    mapLabel: 'Gare',
    category: 'landmark',
    shape: 'rect',
    x: 924,
    y: 641,
    width: 62,
    height: 24,
    rotation: 4,
    color: VALBRUME_PALETTE.burgundyDeep,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '5',
    showLabelOnMap: true,
    labelOffsetX: 2,
    labelOffsetY: 40,
    isHidden: false,
    details: {
      address: '12, avenue de la Gare',
      summary: 'Petite gare rurale reliée à la vallée, voisine de La Poste.',
      description:
        'Située au 12, avenue de la Gare et directement longée par la voie ferrée, la Gare de Valbrume accueille les voyageurs venus découvrir le village.',
      businessName: 'Gare de Valbrume',
      businessType: 'Transport',
    },
  },
  {
    id: 'bldg-salon-brumes',
    name: 'Le Salon des Brumes',
    mapLabel: 'Le Salon\ndes Brumes',
    category: 'commerce',
    shape: 'rect',
    x: 874,
    y: 317,
    width: 50,
    height: 26,
    rotation: 0,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '6',
    showLabelOnMap: true,
    labelOffsetX: 0,
    labelOffsetY: -28,
    isHidden: false,
    details: {
      address: 'Place du Marché',
      summary: 'Adresse conviviale installée sur la place du Marché.',
      description:
        'Donnant directement sur la place du Marché, Le Salon des Brumes est un lieu apprécié des habitants de Valbrume pour faire une pause chaleureuse.',
      businessName: 'Le Salon des Brumes',
      businessType: 'Commerce du village',
    },
  },
  {
    id: 'bldg-rosalie-fleuriste',
    name: 'Rosalie Fleuriste',
    mapLabel: 'Rosalie\nFleuriste',
    category: 'commerce',
    shape: 'l_shape',
    x: 908,
    y: 440,
    width: 48,
    height: 28,
    rotation: 0,
    wingRatio: 0.48,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '7',
    showLabelOnMap: true,
    labelOffsetX: 0,
    labelOffsetY: 30,
    isHidden: false,
    details: {
      address: 'Place du Marché',
      summary: 'Boutique florale sur la place du Marché.',
      description:
        'Située place du Marché, Rosalie Fleuriste compose bouquets de saison et arrangements inspirés par la montagne et les bois alentour.',
      businessName: 'Rosalie Fleuriste',
      businessType: 'Fleuriste',
      characterName: 'Rosalie',
    },
  },
  {
    id: 'bldg-papeterie',
    name: 'Papeterie Les Premières Pages',
    mapLabel: 'Papeterie\nLes Premières Pages',
    category: 'commerce',
    shape: 'rect',
    x: 696,
    y: 414,
    width: 48,
    height: 24,
    rotation: -27,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '8',
    showLabelOnMap: true,
    labelOffsetX: -14,
    labelOffsetY: -34,
    isHidden: false,
    details: {
      address: 'Rue des Platanes',
      summary: 'Papeterie illustrée installée rue des Platanes.',
      description:
        'Installée le long de la rue des Platanes, entre la place du Village et la place du Marché, la Papeterie Les Premières Pages propose carnets, cartes et papeterie délicate.',
      businessName: 'Papeterie Les Premières Pages',
      businessType: 'Papeterie',
      linkUrl: '/boutique',
      linkLabel: 'Découvrir la boutique',
    },
  },
  {
    id: 'bldg-halle',
    name: 'La Halle',
    mapLabel: 'La Halle',
    category: 'landmark',
    shape: 'rect',
    x: 970,
    y: 392,
    width: 30,
    height: 44,
    rotation: 0,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '9',
    showLabelOnMap: true,
    labelOffsetX: 34,
    labelOffsetY: 3,
    isHidden: false,
    details: {
      address: 'Place du Marché',
      summary: 'Halle couverte du village en bordure de la place du Marché.',
      description:
        'Adossée à la place du Marché, La Halle abrite les étals du marché et les rencontres saisonnières des habitants de Valbrume.',
      businessName: 'La Halle',
      businessType: 'Équipement communal & marché',
    },
  },
  {
    id: 'bldg-salle-communale',
    name: 'Salle communale',
    mapLabel: 'Salle\ncommunale',
    category: 'landmark',
    shape: 'rect',
    x: 416,
    y: 496,
    width: 46,
    height: 26,
    rotation: 23,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    mapNumber: '10',
    showLabelOnMap: true,
    labelOffsetX: 10,
    labelOffsetY: 30,
    isHidden: false,
    details: {
      summary: 'Salle communale de Valbrume, proche de la place du Village.',
      description:
        'Située à deux pas de la place du Village, la Salle communale accueille les assemblées, ateliers et fêtes du village tout au long de l’année.',
      businessName: 'Salle communale',
      businessType: 'Équipement communal',
    },
  },
];

// Work-in-progress / Provisional items (strictly hidden on public & A5 print)
const PROVISIONAL_BUILDINGS: ValbrumeBuilding[] = [
  {
    id: 'bldg-atelier-reliure',
    name: "Atelier de reliure d'Élise Morille",
    mapLabel: "Atelier de reliure\nd'Élise Morille",
    category: 'commerce',
    shape: 'rect',
    x: 752,
    y: 348,
    width: 42,
    height: 26,
    rotation: 0,
    color: VALBRUME_PALETTE.burgundy,
    strokeColor: VALBRUME_PALETTE.burgundyStroke,
    isClickable: true,
    isLandmark: true,
    showLabelOnMap: true,
    labelOffsetX: 0,
    labelOffsetY: -26,
    isHidden: false,
    isProvisional: true,
    revealEditionLabel: 'Ouverture prochaine — adresse à définir',
    details: {
      summary: 'Atelier de reliure artisanale (ouverture prochaine — emplacement à définir).',
      description:
        'Apparaît comme un logement ordinaire sur le plan public et la version A5 tant que son ouverture n’est pas annoncée dans le Club Sticky.',
      businessName: "Atelier de reliure d'Élise Morille",
      businessType: 'Reliure artisanale',
      characterName: 'Élise Morille',
    },
  },
];

// =============================================================================
// 4. DETERMINISTIC HISTORIC VILLAGE RESIDENTIAL FABRIC (~120–145 houses)
//    Truly terraced wall-to-wall mitoyennes in historic center, varied shapes/sizes,
//    gradually spacing out toward peripheral forest & mountain, zero collisions!
// =============================================================================
interface RowSpec {
  p1: ValbrumePoint;
  p2: ValbrumePoint;
  side: 1 | -1;
  setback: number;
  gap: number;
  baseWidth: number;
  baseDepth: number;
  streetAddress?: string;
  startNum?: number;
  numStep?: number;
  seed: number;
  dense?: boolean;
}

const HOUSE_COLORS = [
  VALBRUME_PALETTE.terracotta,
  VALBRUME_PALETTE.terracottaLight,
  VALBRUME_PALETTE.terracottaWarm,
  VALBRUME_PALETTE.terracottaDeep,
];

function sampleCurveForPlacement(st: ValbrumeStreet): ValbrumePoint[] {
  const pts = st.points;
  if (pts.length < 2) return pts;
  const out: ValbrumePoint[] = [];
  if (st.smooth === false || pts.length === 2) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const steps = Math.max(8, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return out;
  }
  const tension = 0.22;
  const stepsPerSeg = 20;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;
    for (let s = 0; s <= stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const mt = 1 - t;
      out.push({
        x:
          mt * mt * mt * p1.x +
          3 * mt * mt * t * cp1x +
          3 * mt * t * t * cp2x +
          t * t * t * p2.x,
        y:
          mt * mt * mt * p1.y +
          3 * mt * mt * t * cp1y +
          3 * mt * t * t * cp2y +
          t * t * t * p2.y,
      });
    }
  }
  return out;
}

function cornersOf(b: ValbrumeBuilding, pad = 0): ValbrumePoint[] {
  const hw = b.width / 2 + pad;
  const hh = b.height / 2 + pad;
  const rad = ((b.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ].map((p) => ({
    x: b.x + p.x * cos - p.y * sin,
    y: b.y + p.x * sin + p.y * cos,
  }));
}

function ptInPoly(p: ValbrumePoint, poly: ValbrumePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const inter = yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi || 1e-9) + xi;
    if (inter) inside = !inside;
  }
  return inside;
}

function segsHit(a: ValbrumePoint, b: ValbrumePoint, c: ValbrumePoint, d: ValbrumePoint): boolean {
  const ccw = (p1: ValbrumePoint, p2: ValbrumePoint, p3: ValbrumePoint) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function polysHit(a: ValbrumePoint[], b: ValbrumePoint[]): boolean {
  for (let i = 0; i < a.length; i++) {
    const a1 = a[i];
    const a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      const b1 = b[j];
      const b2 = b[(j + 1) % b.length];
      if (segsHit(a1, a2, b1, b2)) return true;
    }
  }
  return ptInPoly(a[0], b) || ptInPoly(b[0], a);
}

function ptToSegDist(p: ValbrumePoint, a: ValbrumePoint, b: ValbrumePoint): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
}

function distPtToPoly(p: ValbrumePoint, poly: ValbrumePoint[]): number {
  if (ptInPoly(p, poly)) return 0;
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = ptToSegDist(p, poly[i], poly[(i + 1) % poly.length]);
    if (d < best) best = d;
  }
  return best;
}

function buildHistoricResidentialFabric(): ValbrumeBuilding[] {
  const streetObstacles = BASE_STREETS.map((st) => ({
    samples: sampleCurveForPlacement(st),
    clearance: st.width / 2 + 4.5,
  }));

  const squarePolys = BASE_ZONES.filter((z) => z.kind === 'square').map((z) => z.points);

  // Reserved UI frame boxes (Cartouche top-left, readable A5 Legend bottom-left, Compass bottom-right)
  const uiExclusionBoxes: ValbrumePoint[][] = [
    [
      { x: 34, y: 34 },
      { x: 294, y: 34 },
      { x: 294, y: 174 },
      { x: 34, y: 174 },
    ],
    [
      { x: 34, y: 540 },
      { x: 332, y: 540 },
      { x: 332, y: 814 },
      { x: 34, y: 814 },
    ],
    [
      { x: 1038, y: 678 },
      { x: 1166, y: 678 },
      { x: 1166, y: 814 },
      { x: 1038, y: 814 },
    ],
  ];

  // Integrate shops & civic buildings flush into terraced rows (mitoyens without overlap)
  const landmarkObstacles = LANDMARK_BUILDINGS.map((b) => cornersOf(b, 0.5));

  const placed: ValbrumeBuilding[] = [];
  const placedInnerPolys: ValbrumePoint[][] = [];

  const isValidPlacement = (cand: ValbrumeBuilding): boolean => {
    const fullPoly = cornersOf(cand, 0);
    // Keep strictly inside map frame
    for (const p of fullPoly) {
      if (p.x < 44 || p.x > 1156 || p.y < 44 || p.y > 804) return false;
    }
    // Never overlap UI overlays
    for (const box of uiExclusionBoxes) {
      if (polysHit(fullPoly, box)) return false;
    }
    // Never overlap any public square
    for (const sq of squarePolys) {
      if (polysHit(fullPoly, sq)) return false;
    }
    // Never overlap any street, lane, path, or railway
    for (const st of streetObstacles) {
      for (const s of st.samples) {
        if (distPtToPoly(s, fullPoly) < st.clearance) return false;
      }
    }
    // Never encroach on landmarks
    for (const lm of landmarkObstacles) {
      if (polysHit(fullPoly, lm)) return false;
    }
    // Allow flush mitoyenne party-wall touching, forbid interior overlap
    const innerPoly = cornersOf(cand, -1.5);
    for (const existing of placedInnerPolys) {
      if (polysHit(innerPoly, existing)) return false;
    }
    return true;
  };

  // Curated terraced rows (dense mitoyennes in historic center, spacing out into forest periphery)
  const rows: RowSpec[] = [
    // === HISTORIC CORE: TERRACED ROWS AROUND PLACE DU VILLAGE ===
    { p1: { x: 496, y: 556 }, p2: { x: 612, y: 556 }, side: 1, setback: 4.5, gap: 0, baseWidth: 21, baseDepth: 19, streetAddress: 'place du Village', startNum: 2, numStep: 1, seed: 21, dense: true },
    { p1: { x: 480, y: 506 }, p2: { x: 480, y: 546 }, side: -1, setback: 4.5, gap: 0, baseWidth: 19, baseDepth: 18, streetAddress: 'place du Village', startNum: 8, numStep: 1, seed: 22, dense: true },
    { p1: { x: 628, y: 492 }, p2: { x: 628, y: 542 }, side: 1, setback: 4.5, gap: 0, baseWidth: 20, baseDepth: 18, streetAddress: 'place du Village', startNum: 10, numStep: 1, seed: 23, dense: true },

    // === HISTORIC CORE: TERRACED ROWS AROUND PLACE DU MARCHÉ ===
    { p1: { x: 814, y: 334 }, p2: { x: 850, y: 334 }, side: -1, setback: 4, gap: 0, baseWidth: 18, baseDepth: 20, streetAddress: 'place du Marché', startNum: 1, numStep: 1, seed: 31, dense: true },
    { p1: { x: 900, y: 334 }, p2: { x: 940, y: 334 }, side: -1, setback: 4, gap: 0, baseWidth: 19, baseDepth: 19, streetAddress: 'place du Marché', startNum: 4, numStep: 1, seed: 32, dense: true },
    { p1: { x: 842, y: 422 }, p2: { x: 886, y: 422 }, side: 1, setback: 4.5, gap: 0, baseWidth: 20, baseDepth: 19, streetAddress: 'place du Marché', startNum: 7, numStep: 1, seed: 34, dense: true },

    // === HISTORIC CORE: RUE DES PLATANES (Wall-to-wall mitoyennes flanking Papeterie) ===
    { p1: { x: 626, y: 472 }, p2: { x: 804, y: 382 }, side: -1, setback: 12.5, gap: 0, baseWidth: 20, baseDepth: 19, streetAddress: 'rue des Platanes', startNum: 1, numStep: 2, seed: 51, dense: true },
    { p1: { x: 632, y: 480 }, p2: { x: 810, y: 390 }, side: 1, setback: 12.5, gap: 0, baseWidth: 20, baseDepth: 19, streetAddress: 'rue des Platanes', startNum: 2, numStep: 2, seed: 52, dense: true },

    // === HISTORIC CORE: RUE DES TILLEULS (Wall-to-wall center -> sparser northward) ===
    { p1: { x: 492, y: 454 }, p2: { x: 484, y: 226 }, side: -1, setback: 12.5, gap: 0, baseWidth: 21, baseDepth: 19, streetAddress: 'rue des Tilleuls', startNum: 1, numStep: 2, seed: 41, dense: true },
    { p1: { x: 496, y: 454 }, p2: { x: 488, y: 256 }, side: 1, setback: 12.5, gap: 0, baseWidth: 21, baseDepth: 20, streetAddress: 'rue des Tilleuls', startNum: 2, numStep: 2, seed: 42, dense: true },
    { p1: { x: 494, y: 204 }, p2: { x: 522, y: 120 }, side: -1, setback: 13.5, gap: 3.5, baseWidth: 22, baseDepth: 18, streetAddress: 'rue des Tilleuls', startNum: 17, numStep: 2, seed: 43 },
    { p1: { x: 496, y: 198 }, p2: { x: 524, y: 122 }, side: 1, setback: 13.5, gap: 4.5, baseWidth: 23, baseDepth: 18, streetAddress: 'rue des Tilleuls', startNum: 14, numStep: 2, seed: 44 },
    { p1: { x: 530, y: 102 }, p2: { x: 550, y: 46 }, side: 1, setback: 15, gap: 9, baseWidth: 24, baseDepth: 18, streetAddress: 'rue des Tilleuls', startNum: 20, numStep: 2, seed: 45 },

    // === HISTORIC CORE: WESTERN BOURG (Reorganized seamlessly without Grande Place) ===
    // Main western street (Place du Village W <-> Western Crossroads) — dense mitoyennes both sides
    { p1: { x: 344, y: 432 }, p2: { x: 478, y: 490 }, side: -1, setback: 11.5, gap: 0, baseWidth: 20, baseDepth: 19, seed: 71, dense: true },
    { p1: { x: 342, y: 438 }, p2: { x: 476, y: 498 }, side: 1, setback: 11.5, gap: 0, baseWidth: 20, baseDepth: 19, seed: 72, dense: true },
    // West road heading out of the crossroads toward the western forest (mitoyennes near core -> sparser west)
    { p1: { x: 330, y: 430 }, p2: { x: 186, y: 422 }, side: -1, setback: 11.5, gap: 0, baseWidth: 21, baseDepth: 19, seed: 101, dense: true },
    { p1: { x: 330, y: 436 }, p2: { x: 200, y: 428 }, side: 1, setback: 11.5, gap: 0.4, baseWidth: 21, baseDepth: 19, seed: 102, dense: true },
    { p1: { x: 180, y: 420 }, p2: { x: 70, y: 410 }, side: -1, setback: 13, gap: 8.5, baseWidth: 23, baseDepth: 18, seed: 106 },
    { p1: { x: 188, y: 428 }, p2: { x: 76, y: 418 }, side: 1, setback: 13, gap: 10, baseWidth: 23, baseDepth: 18, seed: 107 },

    // North-west Beffroi lane (dense mitoyennes forming the Beffroi historic block)
    { p1: { x: 334, y: 422 }, p2: { x: 334, y: 274 }, side: -1, setback: 10.5, gap: 0, baseWidth: 20, baseDepth: 18, seed: 73, dense: true },
    { p1: { x: 340, y: 422 }, p2: { x: 340, y: 276 }, side: 1, setback: 10.5, gap: 0, baseWidth: 19, baseDepth: 18, seed: 74, dense: true },
    { p1: { x: 348, y: 262 }, p2: { x: 414, y: 222 }, side: -1, setback: 10.5, gap: 0.4, baseWidth: 20, baseDepth: 18, seed: 75, dense: true },
    { p1: { x: 354, y: 268 }, p2: { x: 480, y: 222 }, side: 1, setback: 10.5, gap: 0, baseWidth: 20, baseDepth: 18, seed: 76, dense: true },
    { p1: { x: 418, y: 220 }, p2: { x: 482, y: 214 }, side: -1, setback: 10.5, gap: 0.5, baseWidth: 20, baseDepth: 17, seed: 77, dense: true },

    // South-west lane (West Crossroads -> Avenue de la Gare SW) — dense mitoyennes
    { p1: { x: 340, y: 446 }, p2: { x: 358, y: 538 }, side: -1, setback: 10.5, gap: 0, baseWidth: 20, baseDepth: 18, seed: 81, dense: true },
    { p1: { x: 344, y: 446 }, p2: { x: 364, y: 538 }, side: 1, setback: 10.5, gap: 0, baseWidth: 20, baseDepth: 18, seed: 82, dense: true },
    { p1: { x: 362, y: 544 }, p2: { x: 422, y: 668 }, side: -1, setback: 11, gap: 1.0, baseWidth: 21, baseDepth: 18, seed: 83, dense: true },
    { p1: { x: 366, y: 544 }, p2: { x: 426, y: 666 }, side: 1, setback: 11, gap: 0, baseWidth: 20, baseDepth: 18, seed: 84, dense: true },

    // === AVENUE DE LA GARE (Dense terraced frontage flanking La Poste & Gare) ===
    { p1: { x: 626, y: 554 }, p2: { x: 960, y: 614 }, side: -1, setback: 13, gap: 0, baseWidth: 21, baseDepth: 19, streetAddress: 'avenue de la Gare', startNum: 1, numStep: 2, seed: 61, dense: true },
    { p1: { x: 622, y: 558 }, p2: { x: 890, y: 608 }, side: 1, setback: 13, gap: 0, baseWidth: 21, baseDepth: 19, streetAddress: 'avenue de la Gare', startNum: 2, numStep: 2, seed: 62, dense: true },
    { p1: { x: 964, y: 616 }, p2: { x: 1140, y: 622 }, side: -1, setback: 14, gap: 7.5, baseWidth: 23, baseDepth: 18, streetAddress: 'avenue de la Gare', startNum: 19, numStep: 2, seed: 63 },
    { p1: { x: 488, y: 562 }, p2: { x: 432, y: 676 }, side: -1, setback: 13, gap: 0, baseWidth: 20, baseDepth: 19, streetAddress: 'avenue de la Gare', startNum: 25, numStep: 2, seed: 64, dense: true },
    { p1: { x: 492, y: 566 }, p2: { x: 436, y: 680 }, side: 1, setback: 13, gap: 0, baseWidth: 21, baseDepth: 19, streetAddress: 'avenue de la Gare', startNum: 26, numStep: 2, seed: 65, dense: true },
    { p1: { x: 422, y: 694 }, p2: { x: 382, y: 798 }, side: -1, setback: 15, gap: 7.5, baseWidth: 24, baseDepth: 18, seed: 66 },
    { p1: { x: 428, y: 696 }, p2: { x: 390, y: 798 }, side: 1, setback: 15, gap: 7.5, baseWidth: 24, baseDepth: 18, seed: 67 },

    // === EAST LINK (Place du Marché S -> Avenue de la Gare) — Wall-to-wall mitoyennes ===
    { p1: { x: 830, y: 428 }, p2: { x: 792, y: 580 }, side: -1, setback: 11.5, gap: 0, baseWidth: 20, baseDepth: 18, seed: 85, dense: true },
    { p1: { x: 836, y: 428 }, p2: { x: 798, y: 580 }, side: 1, setback: 11.5, gap: 0, baseWidth: 20, baseDepth: 18, seed: 86, dense: true },

    // === INNER COURTYARD / BACK-ROW HISTORIC HOUSES (Rich îlot fabric) ===
    { p1: { x: 560, y: 202 }, p2: { x: 758, y: 216 }, side: 1, setback: 2, gap: 2.5, baseWidth: 22, baseDepth: 18, seed: 91 },
    { p1: { x: 648, y: 254 }, p2: { x: 794, y: 278 }, side: 1, setback: 2, gap: 2.0, baseWidth: 22, baseDepth: 18, seed: 92 },
    { p1: { x: 492, y: 706 }, p2: { x: 704, y: 710 }, side: 1, setback: 2, gap: 3.5, baseWidth: 23, baseDepth: 18, seed: 93 },
    { p1: { x: 856, y: 554 }, p2: { x: 998, y: 562 }, side: -1, setback: 2, gap: 4.5, baseWidth: 22, baseDepth: 17, seed: 94 },

    // === OUTER RURAL ROADS (Progressively spacing out into eastern forest) ===
    { p1: { x: 958, y: 338 }, p2: { x: 1126, y: 244 }, side: -1, setback: 13.5, gap: 9.5, baseWidth: 23, baseDepth: 18, seed: 103 },
    { p1: { x: 968, y: 344 }, p2: { x: 1122, y: 254 }, side: 1, setback: 13.5, gap: 10.5, baseWidth: 23, baseDepth: 18, seed: 104 },
  ];

  let counter = 1;
  const usedAddresses = new Set<string>(
    LANDMARK_BUILDINGS.map((b) => (b.details?.address || '').trim().toLowerCase()).filter(Boolean)
  );
  const nextStreetNum = new Map<string, number>();

  for (const row of rows) {
    const dx = row.p2.x - row.p1.x;
    const dy = row.p2.y - row.p1.y;
    const totalLen = Math.hypot(dx, dy);
    if (totalLen < 12) continue;
    const ux = dx / totalLen;
    const uy = dy / totalLen;
    const nx = -uy * row.side;
    const ny = ux * row.side;
    const baseAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

    let dist = 0;
    let stepIdx = 0;
    while (dist + 13 <= totalLen) {
      const h = (row.seed * 37 + stepIdx * 19 + stepIdx * stepIdx * 3) % 100;
      // Richer authentic historic width & depth variation
      const wVar = ((h % 11) - 5) * 1.4; // -7 to +7
      const dVar = (((h >> 2) % 9) - 4) * 1.3; // -5.2 to +5.2
      const width = Math.max(14, Math.min(31, Math.round(row.baseWidth + wVar)));
      const depth = Math.max(13, Math.min(26, Math.round(row.baseDepth + dVar)));

      if (dist + width > totalLen + 3) break;

      // Subtle organic facade stagger in historic core (never robotic alignment)
      const facadeJitter = row.dense ? ((h % 3) - 1) * 0.65 : ((h % 5) - 2) * 1.0;
      const rotJitter = row.dense ? (((h >> 1) % 3) - 1) * 0.7 : (((h >> 1) % 5) - 2) * 1.2;
      const along = dist + width / 2;
      const across = row.setback + depth / 2 + facadeJitter;

      const cx = Math.round((row.p1.x + ux * along + nx * across) * 10) / 10;
      const cy = Math.round((row.p1.y + uy * along + ny * across) * 10) / 10;

      // Varied architectural footprints (rectangles, L-shapes, courtyard U-shapes on larger lots)
      let shape: ValbrumeBuildingShape = 'rect';
      if (h % 9 === 0 && width >= 19 && depth >= 16) shape = 'u_shape';
      else if (h % 4 === 0) shape = 'l_shape';

      const color = HOUSE_COLORS[h % HOUSE_COLORS.length];

      let residentialAddresses: string[] | undefined;
      if (row.streetAddress && row.startNum !== undefined) {
        const step = row.numStep ?? 2;
        const parityKey = `${row.streetAddress.toLowerCase()}#${step === 2 ? row.startNum % 2 : 'all'}`;
        let num = Math.max(row.startNum, nextStreetNum.get(parityKey) ?? row.startNum);
        while (usedAddresses.has(`${num}, ${row.streetAddress}`.toLowerCase())) {
          num += step;
        }
        const formatted = `${num}, ${row.streetAddress}`;
        residentialAddresses = [formatted];
        nextStreetNum.set(parityKey, num + step);
      }

      const candidate: ValbrumeBuilding = {
        id: `bldg-hab-${String(counter).padStart(3, '0')}`,
        name: residentialAddresses ? `Maison — ${residentialAddresses[0]}` : `Habitation ${counter}`,
        category: 'habitation',
        shape,
        x: cx,
        y: cy,
        width,
        height: depth,
        rotation: Math.round((baseAngleDeg + rotJitter) * 10) / 10,
        ...(shape !== 'rect' ? { wingRatio: 0.44 + ((h % 5) * 0.02) } : {}),
        color,
        strokeColor: VALBRUME_PALETTE.terracottaStroke,
        isClickable: false,
        isLandmark: false,
        showLabelOnMap: false,
        isHidden: false,
        ...(residentialAddresses ? { residentialAddresses } : {}),
        details: {
          ...(residentialAddresses ? { address: residentialAddresses[0] } : {}),
          summary: '',
          description: '',
        },
      };

      if (isValidPlacement(candidate)) {
        placed.push(candidate);
        placedInnerPolys.push(cornersOf(candidate, -1.5));
        if (residentialAddresses?.[0]) {
          usedAddresses.add(residentialAddresses[0].toLowerCase());
        }
        counter += 1;
      }

      const gapVar = row.gap > 2 ? ((h % 5) - 2) * 1.2 : 0;
      dist += width + Math.max(0, row.gap + gapVar);
      stepIdx += 1;
    }
  }

  return placed;
}

const HISTORIC_HABITATIONS = buildHistoricResidentialFabric();

/**
 * Validated, permanent dataset for the historic mountain & forest village of Valbrume.
 * ViewBox 1200 x 848 matches ISO A5 landscape (210mm x 148.5mm).
 */
export const DEFAULT_VALBRUME_MAP: ValbrumeMapData = {
  schemaVersion: 2,
  updatedAt: 1767315600000,
  publishedAt: 1767315600000,
  meta: {
    title: 'VALBRUME',
    subtitle: 'Plan touristique et communal',
    municipalityLabel: 'Village entre montagne et forêt',
    editionLabel: 'Commune de Valbrume',
    scaleLabel: '100 m',
    coatOfArmsUrl: '',
    viewBoxWidth: 1200,
    viewBoxHeight: 848,
    backgroundColor: VALBRUME_PALETTE.creamGround,
    showGrid: true,
    showCompass: true,
    showLegend: true,
    showCoatOfArms: true,
  },
  zones: BASE_ZONES,
  streets: BASE_STREETS,
  buildings: [...LANDMARK_BUILDINGS, ...HISTORIC_HABITATIONS, ...PROVISIONAL_BUILDINGS],
  decorations: [
    // Subtle stone fountain on Place du Village
    {
      id: 'deco-fontaine-village',
      kind: 'fountain',
      x: 555,
      y: 498,
      scale: 0.88,
    },
    // Continuous peripheral mountain forest conifers & woodland clusters
    { id: 'deco-pine-nw1', kind: 'pine_cluster', x: 84, y: 208, scale: 1.1 },
    { id: 'deco-pine-nw2', kind: 'pine_cluster', x: 164, y: 224, scale: 1.15 },
    { id: 'deco-pine-nw3', kind: 'pine', x: 242, y: 196, scale: 1.0 },
    { id: 'deco-pine-nw4', kind: 'tree_cluster', x: 96, y: 296, scale: 1.05 },
    { id: 'deco-pine-nw5', kind: 'pine_cluster', x: 150, y: 316, scale: 0.95 },
    { id: 'deco-pine-n1', kind: 'pine_cluster', x: 344, y: 78, scale: 1.15 },
    { id: 'deco-pine-n2', kind: 'pine_cluster', x: 432, y: 82, scale: 1.1 },
    { id: 'deco-pine-n3', kind: 'pine', x: 382, y: 136, scale: 0.95 },
    { id: 'deco-pine-n4', kind: 'tree_cluster', x: 306, y: 128, scale: 1.0 },
    { id: 'deco-pine-ne1', kind: 'pine_cluster', x: 664, y: 76, scale: 1.15 },
    { id: 'deco-pine-ne2', kind: 'pine_cluster', x: 770, y: 84, scale: 1.2 },
    { id: 'deco-pine-ne3', kind: 'pine_cluster', x: 882, y: 88, scale: 1.15 },
    { id: 'deco-pine-ne4', kind: 'pine_cluster', x: 996, y: 80, scale: 1.2 },
    { id: 'deco-pine-ne5', kind: 'pine_cluster', x: 1106, y: 108, scale: 1.15 },
    { id: 'deco-pine-ne6', kind: 'tree_cluster', x: 944, y: 154, scale: 1.05 },
    { id: 'deco-pine-ne7', kind: 'pine', x: 1054, y: 168, scale: 1.0 },
    { id: 'deco-pine-ne8', kind: 'pine_cluster', x: 1126, y: 184, scale: 1.0 },
    { id: 'deco-pine-e1', kind: 'pine_cluster', x: 1114, y: 342, scale: 1.15 },
    { id: 'deco-pine-e2', kind: 'tree_cluster', x: 1090, y: 426, scale: 1.05 },
    { id: 'deco-pine-e3', kind: 'pine_cluster', x: 1122, y: 504, scale: 1.1 },
    { id: 'deco-pine-w1', kind: 'pine_cluster', x: 78, y: 492, scale: 1.1 },
    { id: 'deco-pine-w2', kind: 'tree_cluster', x: 162, y: 512, scale: 1.05 },
    { id: 'deco-pine-w3', kind: 'pine', x: 238, y: 534, scale: 0.95 },
    { id: 'deco-pine-s1', kind: 'tree_cluster', x: 544, y: 780, scale: 1.05 },
    { id: 'deco-pine-s2', kind: 'pine_cluster', x: 662, y: 778, scale: 1.1 },
    { id: 'deco-pine-s3', kind: 'pine', x: 472, y: 784, scale: 0.95 },
    // Discreet garden & courtyard trees inside historic blocks
    { id: 'deco-tree-g1', kind: 'tree', x: 422, y: 346, scale: 0.68 },
    { id: 'deco-tree-g2', kind: 'tree', x: 626, y: 312, scale: 0.72 },
    { id: 'deco-tree-g3', kind: 'tree', x: 682, y: 306, scale: 0.68 },
    { id: 'deco-tree-g4', kind: 'tree', x: 716, y: 498, scale: 0.7 },
    { id: 'deco-tree-g5', kind: 'tree', x: 582, y: 676, scale: 0.72 },
    { id: 'deco-tree-g6', kind: 'tree', x: 916, y: 518, scale: 0.7 },
    { id: 'deco-tree-g7', kind: 'tree', x: 258, y: 358, scale: 0.65 },
    { id: 'deco-tree-v1', kind: 'tree', x: 500, y: 482, scale: 0.65 },
    { id: 'deco-tree-v2', kind: 'tree', x: 610, y: 482, scale: 0.65 },
    { id: 'deco-tree-v4', kind: 'tree', x: 932, y: 352, scale: 0.65 },
  ],
  labels: [],
};
