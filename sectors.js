// Saint Foy Challenge v2: the four sections. Each run sits with the lift you ride to reach its top.
// Placed by eye from the official piste map. A run that starts between two lifts goes with the one
// you would ride to get there.
(function (ns) {
  "use strict";

  ns.SECTORS = [
    { id: "marquise", name: "La Marquise", lift: "TSD La Marquise",
      runs: ["campfilluel", "grandsoliet", "toboggan", "foglietta", "liaison", "serruhaut"] },
    { id: "arpettaz", name: "L’Arpettaz", lift: "TSD L’Arpettaz",
      runs: ["arpettaz", "combes", "chapelle", "bigbosses", "serrubas", "creux"] },
    { id: "aiguille", name: "L’Aiguille", lift: "TSF L’Aiguille",
      runs: ["aiguille", "morion", "crystal", "shapper", "planveaux", "combeveaux"] },
    { id: "grandplan", name: "Grand Plan", lift: "TSD Grand Plan",
      runs: ["savonnette", "charmettes", "planbois", "renard", "batailletaz", "galopins", "marmottes"] }
  ];

  // Every run in exactly one section. The console says so if these lists drift from the run data.
  const where = {};
  for (const s of ns.SECTORS) {
    for (const id of s.runs) {
      if (where[id]) console.warn("Saint Foy: run in two sections: " + id);
      where[id] = s.id;
    }
  }
  for (const r of ns.RUNS) {
    r.sector = where[r.id] || null;
    if (!r.sector) console.warn("Saint Foy: run without a section: " + r.id);
  }
})(window.SF);
