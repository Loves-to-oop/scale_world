renderer.setAnimationLoop = f => { window.LOOP = f; };
setTimeout(async () => { const W = ms => new Promise(r => setTimeout(r, ms));
  try { begin(); await W(50); setSpeed(-4);
    console.log(`LOG day 0: the purple beam over the first cell is ${TUMC.flash.visible ? "SHOWING" : "gone"}`);
    let peakJ = 0, fell = 0, lastDeep = 0, tInvDeep = null;
    for (let day = 0; day <= 1100; day += 2) { tumorStep(2);
      if (day % 100 === 0 || day === 1100) {
        const live = TUM.cells.filter(c => !c.dead && !c.inLymph), J = live.filter(c => Math.abs(c.y - ybm(c.x, c.z)) < 0.45).length;
        if (J < peakJ * 0.97) fell++; peakJ = Math.max(peakJ, J);
        const top = Math.max(...live.map(c => c.y)), deep = TUM.deepest || 0;
        if (TUM.invaded && tInvDeep === null) tInvDeep = [day, deep];
        console.log(`LOG day ${day}: ${live.length} cells drawn · ${J} at the junction · deepest ${(deep / 10).toFixed(2)} mm below the membrane · top of the tumour ${(top - ybm(TUM.sx, TUM.sz)).toFixed(2)} m from the membrane`); }
      if (day % 40 === 0) await W(1); }
    if (tInvDeep) { const months = (1100 - tInvDeep[0]) / 30.4; console.log(`LOG after invasion began (day ${tInvDeep[0]}): thickened ${(((TUM.deepest || 0) - tInvDeep[1]) / 10).toFixed(2)} mm in ${months.toFixed(1)} months = ${((((TUM.deepest || 0) - tInvDeep[1]) / 10) / months).toFixed(3)} mm a month (Liu 2006 median for this type: 0.12)`); }
    console.log(`LOG the junction part of the tumour shrank ${fell} times (0 = it stays while the tumour thickens downward)`);
  } catch (e) { console.log("ERR " + e.message + " " + e.stack); } }, 1500);
