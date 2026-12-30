// Saint Foy Challenge v2: data.
// Map space is the piste map's pixel space (1600 x 1239). Run lines, lifts, bar pins and
// labels were traced by eye from the published piste map, so positions are approximate.
// Lengths are estimates, scaled so the resort totals 43 km (the published figure).
(function (ns) {
  "use strict";

  ns.MAP = { w: 1600, h: 1239 };
  ns.TOTAL_KM = 43;
  ns.FIXED_KM = 2.0; // Natur' Crystal Dark: the one length kept as it is

  // c: green | blue | red | black (the colour the published map prints)
  // ung: ungroomed (tan Natur' area).
  ns.RUNS = [
    { id: "campfilluel", name: "Camp Filluel", c: "red", km: 2.4, pts: [[388, 236], [332, 262], [276, 288], [226, 316], [184, 350], [158, 388], [148, 420], [170, 440], [220, 436], [268, 418], [318, 398], [360, 380]] },
    { id: "grandsoliet", name: "Grand Solliet", c: "blue", km: 2.6, pts: [[398, 238], [460, 262], [520, 280], [575, 292], [612, 306], [618, 328], [590, 348], [530, 360], [470, 372], [410, 392], [360, 420], [320, 440], [290, 450], [240, 448], [205, 432]] },
    { id: "toboggan", name: "Le Toboggan", c: "red", km: 1.1, pts: [[560, 310], [540, 336], [520, 356], [500, 378], [478, 402], [460, 420]] },
    { id: "foglietta", name: "Foglietta", c: "red", km: 2.3, pts: [[520, 350], [505, 378], [490, 400], [470, 420], [452, 440], [430, 452], [400, 460]] },
    { id: "liaison", name: "Liaison Plan des Veaux", c: "red", km: 0.8, pts: [[612, 300], [632, 330], [660, 352], [690, 366], [700, 388]] },
    { id: "planveaux", name: "Plan des Veaux", c: "red", km: 1.2, pts: [[690, 372], [712, 346], [748, 328], [790, 316], [830, 308], [880, 300], [905, 296]] },
    { id: "serruhaut", name: "Crêt Serru du Haut", c: "black", km: 0.9, pts: [[616, 352], [632, 384], [646, 414], [660, 440], [668, 456]] },
    { id: "combeveaux", name: "Combe des Veaux", c: "red", km: 1.3, pts: [[700, 390], [712, 420], [735, 448], [760, 470], [772, 492]] },
    { id: "aiguille", name: "L’Aiguille", c: "red", km: 2.8, pts: [[1268, 186], [1200, 206], [1130, 230], [1060, 256], [1000, 278], [950, 292], [905, 302], [885, 340], [866, 376], [845, 412], [815, 448], [786, 482]] },
    { id: "morion", name: "Natur’ Morion", c: "black", ung: true, km: 1.3, pts: [[1292, 198], [1240, 186], [1180, 190], [1120, 210], [1060, 236], [1000, 262], [950, 282], [910, 300]] },
    { id: "shapper", name: "Natur’ Shapper’s Paradise", c: "black", ung: true, km: 1.2, pts: [[806, 328], [834, 344], [852, 372], [850, 406], [824, 436], [790, 446], [752, 434], [728, 406]] },
    { id: "crystal", name: "Natur’ Crystal Dark", c: "black", ung: true, km: 2.0, fixed: true, pts: [[1206, 246], [1200, 280], [1186, 310], [1162, 342], [1134, 372], [1100, 402], [1060, 434], [1028, 454], [1000, 466]] },
    { id: "creux", name: "Creux de Formeïan", c: "red", km: 1.1, pts: [[905, 395], [930, 412], [958, 430], [985, 452], [1000, 468]] },
    { id: "combes", name: "Les Combes", c: "blue", km: 1.6, pts: [[786, 498], [830, 486], [868, 476], [900, 492], [898, 540], [920, 600], [945, 640], [958, 676], [932, 708], [898, 738]] },
    { id: "chapelle", name: "La Chapelle", c: "blue", km: 2.4, pts: [[900, 460], [850, 466], [800, 480], [740, 498], [680, 508], [620, 516], [565, 526], [520, 540], [470, 560], [430, 580], [380, 600], [340, 626], [330, 652], [360, 678], [420, 688], [500, 700], [580, 700], [650, 702], [720, 718], [790, 730], [850, 742], [880, 742]] },
    { id: "arpettaz", name: "L’Arpettaz", c: "red", km: 1.5, pts: [[776, 490], [790, 520], [798, 548], [806, 572], [818, 600], [840, 636], [862, 668], [878, 700]] },
    { id: "bigbosses", name: "The Big Bosses", c: "red", km: 2.2, pts: [[935, 622], [922, 644], [910, 672], [902, 700], [896, 722], [888, 740]] },
    { id: "serrubas", name: "Crêt Serru du Bas", c: "blue", km: 1.1, pts: [[632, 520], [640, 552], [648, 586], [654, 614], [650, 636]] },
    { id: "charmettes", name: "Les Charmettes", c: "blue", km: 1.3, pts: [[752, 872], [780, 850], [810, 832], [846, 812], [872, 800], [902, 790]] },
    { id: "savonnette", name: "La Savonnette", c: "red", km: 1.3, pts: [[912, 826], [930, 850], [948, 872], [966, 890], [988, 906], [1010, 920]] },
    { id: "planbois", name: "Plan Bois", c: "blue", km: 2.0, pts: [[932, 748], [990, 772], [1050, 786], [1110, 800], [1170, 816], [1230, 830], [1290, 846], [1350, 858], [1404, 860], [1392, 880], [1340, 896], [1280, 904], [1220, 902], [1160, 918], [1120, 932], [1080, 950], [1050, 966]] },
    { id: "renard", name: "Natur’ Renard", c: "blue", ung: true, km: 1.1, pts: [[1216, 910], [1240, 896], [1268, 880], [1300, 872], [1346, 866], [1386, 864]] },
    { id: "batailletaz", name: "Retour Bataillettaz", c: "red", km: 0.9, pts: [[930, 988], [900, 1008], [872, 1028], [842, 1050], [812, 1068]] },
    { id: "galopins", name: "Galopins", c: "green", km: 0.6, pts: [[1012, 940], [1014, 972], [1010, 1000], [1000, 1024], [988, 1040]] },
    { id: "marmottes", name: "Marmottes", c: "green", km: 0.4, pts: [[1106, 1002], [1118, 1030], [1150, 1046], [1190, 1052]] }
  ];

  ns.LIFTS = [
    { name: "TSD La Marquise", pts: [[285, 690], [392, 236]] },
    { name: "TSD L’Arpettaz", pts: [[880, 740], [925, 448]] },
    { name: "TSF L’Aiguille", pts: [[790, 490], [1262, 178]] },
    { name: "TSD Grand Plan", pts: [[1098, 1040], [900, 732]] }
  ];
  ns.CARPETS = [
    { name: "Tapis Marmottes", pts: [[1108, 1052], [1178, 1058]] },
    { name: "Tapis Galopins", pts: [[976, 1008], [1010, 1000]] }
  ];

  // Bars: one tick each. Pins sit on the nearest restaurant symbol on the map.
  ns.BARS = [
    { id: "pitch", name: "The Pitch", type: "Bar and pizza", x: 975, y: 1075 },
    { id: "lamallama", name: "Lama Llama", type: "Bar on the slopes", x: 800, y: 1072 },
    { id: "moulinettes", name: "Les Moulinettes", type: "Bar and restaurant, terrace", x: 1248, y: 1032 },
    { id: "m1580", name: "1580m", type: "Brewery restaurant", x: 322, y: 640 },
    { id: "colonnes", name: "La Maison à Colonnes", type: "Restaurant and bar", x: 885, y: 625 },
    { id: "stgermain", name: "Le Saint Germain", type: "Wine bar", x: 1140, y: 1100 },
    { id: "lew", name: "Le W", type: "Lounge bar", x: 1180, y: 1112 },
    { id: "brevettes", name: "Les Brévettes", type: "Mountain restaurant and cafe", x: 885, y: 765 },
    { id: "marquises", name: "Les Marquises", type: "Mountain bar and restaurant", x: 785, y: 745 }
  ];

  // Labels printed on the render. Not clickable.
  ns.PLACES = [
    { t: "Pointe de la Foglietta", s: "2930 m", x: 710, y: 24 },
    { t: "Col de l’Aiguille", s: "2622 m", x: 1262, y: 160 },
    { t: "Rocher de Pierre d’Arbine", s: "2647 m", x: 1420, y: 132 },
    { t: "La Marquise", s: "2425 m", x: 405, y: 212 },
    { t: "Sainte-Foy", s: "1550 m", x: 1080, y: 1122 },
    { t: "La Bataillette", x: 800, y: 1098 },
    { t: "Bon Conseil", x: 1250, y: 958 },
    { t: "Zone freestyle", x: 950, y: 492 },
    { t: "Boarder cross", x: 632, y: 602 }
  ];

  // Tan ungroomed areas, drawn under the pistes.
  ns.TAN = [
    [[742, 350], [790, 326], [838, 334], [862, 374], [856, 416], [820, 444], [772, 450], [734, 424], [728, 384]],
    [[1020, 246], [1080, 226], [1150, 204], [1220, 186], [1296, 178], [1298, 206], [1240, 224], [1170, 242], [1100, 262], [1040, 272]],
    [[1196, 226], [1226, 240], [1214, 286], [1186, 330], [1140, 378], [1088, 424], [1040, 462], [1000, 482], [982, 462], [1010, 428], [1062, 382], [1112, 334], [1160, 286], [1184, 250]],
    [[1248, 872], [1282, 862], [1310, 870], [1302, 896], [1270, 906], [1246, 896]],
    [[612, 524], [640, 520], [652, 548], [646, 582], [622, 590], [610, 560]]
  ];

  // Km: scale the estimates so the resort totals TOTAL_KM. The fixed run keeps its length.
  let fixedSum = 0, estSum = 0;
  for (const r of ns.RUNS) { if (r.fixed) fixedSum += r.km; else estSum += r.km; }
  const scale = (ns.TOTAL_KM - fixedSum) / estSum;
  for (const r of ns.RUNS) r.kmF = r.fixed ? r.km : r.km * scale;
})(window.SF = window.SF || {});
