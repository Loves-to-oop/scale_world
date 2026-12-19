
// ---------- the game, play by play, from the official record ----------
// The information used here was obtained free of charge from and is copyrighted by Retrosheet (www.retrosheet.org).
// Each play: who (the batter, or the runner for a steal), what happened, where, and where everyone ended up: B is the batter, 1-3 the runners
// on those bases, H home (a run), x out. The words are Retrosheet's. The record doesn't give the pitches, so the balls and strikes before each
// result are made up to fit it (fouls count as strikes, the rule both leagues used in 1903).
const NAMES = { Beaumont: "Ginger Beaumont", Clarke: "Fred Clarke", Leach: "Tommy Leach", Wagner: "Honus Wagner", Bransfield: "Kitty Bransfield", Ritchey: "Claude Ritchey", Sebring: "Jimmy Sebring", Phelps: "Ed Phelps", Phillippe: "Deacon Phillippe",
  Dougherty: "Patsy Dougherty", Collins: "Jimmy Collins", Stahl: "Chick Stahl", Freeman: "Buck Freeman", Parent: "Freddy Parent", LaChance: "Candy LaChance", Ferris: "Hobe Ferris", Criger: "Lou Criger", Young: "Cy Young", "O'Brien": "Jack O'Brien", Farrell: "Duke Farrell" };
const LEFTY = new Set(["Beaumont", "Clarke", "Bransfield", "Sebring", "Dougherty", "Stahl", "Freeman"]);
const ev = (b, k, loc, mv, text) => ({ b, k, loc, mv, text });
const HALVES = [
  [ev("Beaumont", "F", 8, "Bx", "Beaumont flied out to center."), ev("Clarke", "Pf", 2, "Bx", "Clarke popped to the catcher in foul territory."), ev("Leach", "Tgr", 9, "B3", "Leach tripled: a ground-rule triple into the overflow crowd."),
    ev("Wagner", "S", 7, "B1 3H", "Wagner singled to left; Leach scored, the first run in World Series history."), ev("Wagner", "SB", 0, "1-2", "Wagner stole second."), ev("Bransfield", "E", 4, "B1 2-3", "Bransfield reached on an error by Ferris; Wagner to third."),
    ev("Bransfield", "SBE", 0, "1-3 3H", "Bransfield stole second; Criger's throw got away, Wagner scored and Bransfield went to third."), ev("Ritchey", "BB", 0, "B1", "Ritchey walked."), ev("Ritchey", "SB", 0, "1-2", "Ritchey stole second."),
    ev("Sebring", "S", 7, "B1 3H 2H", "Sebring singled to left; Bransfield and Ritchey scored."), ev("Phelps", "KE", 0, "B1 1-3", "Phelps struck out, but Criger let the third strike get away and Phelps reached first; Sebring to third."), ev("Phillippe", "K", 0, "Bx", "Phillippe struck out.")],
  [ev("Dougherty", "K", 0, "Bx", "Dougherty struck out."), ev("Collins", "K", 0, "Bx", "Collins struck out."), ev("Stahl", "S", 7, "B1", "Stahl singled to left."), ev("Freeman", "F", 9, "Bx", "Freeman flied out to right.")],
  [ev("Beaumont", "K", 0, "Bx", "Beaumont struck out."), ev("Clarke", "SX", 7, "Bx", "Clarke singled to left, but was thrown out trying for second (left fielder to second baseman)."), ev("Leach", "F", 7, "Bx", "Leach flied out to left.")],
  [ev("Parent", "K", 0, "Bx", "Parent struck out."), ev("LaChance", "K", 0, "Bx", "LaChance struck out."), ev("Ferris", "K", 0, "Bx", "Ferris struck out.")],
  [ev("Wagner", "P", 5, "Bx", "Wagner popped to third."), ev("Bransfield", "Tgr", 9, "B3", "Bransfield tripled to right: a ground-rule triple into the overflow crowd."), ev("Ritchey", "K", 0, "Bx", "Ritchey struck out."),
    ev("Sebring", "S", 9, "B1 3H", "Sebring singled to right; Bransfield scored."), ev("Phelps", "G", "1-3", "Bx", "Phelps grounded out, pitcher to first.")],
  [ev("Criger", "G", "5-3", "Bx", "Criger grounded out, third to first."), ev("Young", "G", "4-3", "Bx", "Young grounded out, second to first."), ev("Dougherty", "F", 8, "Bx", "Dougherty flied out to center.")],
  [ev("Phillippe", "P", 6, "Bx", "Phillippe popped to shortstop."), ev("Beaumont", "E", 4, "B1", "Beaumont reached on an error by Ferris."), ev("Clarke", "S", 7, "B1 1-2", "Clarke singled to left; Beaumont to second."), ev("Leach", "S", 8, "B1 2H 1-2", "Leach singled to center; Beaumont scored, Clarke to second."),
    ev("Wagner", "P", 6, "Bx", "Wagner popped to shortstop."), ev("Bransfield", "FC", "4-6", "B1 1x", "Bransfield forced Leach at second, second baseman to shortstop.")],
  [ev("Collins", "F", 7, "Bx", "Collins flied out to left."), ev("Stahl", "F", 8, "Bx", "Stahl flied out to center."), ev("Freeman", "S", 3, "B1", "Freeman singled to first."), ev("Parent", "E", 5, "B1 1-3", "Parent reached on an error by Leach; Freeman to third."), ev("LaChance", "G", "1-3", "Bx", "LaChance grounded out, pitcher to first.")],
  [ev("Ritchey", "G", "5-3", "Bx", "Ritchey grounded out, third to first."), ev("Sebring", "G", "5-3", "Bx", "Sebring grounded out, third to first."), ev("Phelps", "S", 9, "B1", "Phelps singled to right."), ev("Phillippe", "P", 4, "Bx", "Phillippe popped to second.")],
  [ev("Ferris", "K", 0, "Bx", "Ferris struck out."), ev("Criger", "G", "6-3", "Bx", "Criger grounded out, shortstop to first."), ev("Young", "F", 7, "Bx", "Young flied out to left.")],
  [ev("Beaumont", "Pf", 5, "Bx", "Beaumont popped to third in foul territory."), ev("Clarke", "K", 0, "Bx", "Clarke struck out."), ev("Leach", "S", 5, "B1", "Leach singled to third."), ev("Wagner", "BB", 0, "B1 1-2", "Wagner walked; Leach to second."), ev("Bransfield", "FC", "4-6", "B1 1x", "Bransfield forced Wagner at second, second baseman to shortstop.")],
  [ev("Dougherty", "P", 4, "Bx", "Dougherty popped to second."), ev("Collins", "G", "4-3", "Bx", "Collins grounded out, second to first."), ev("Stahl", "Kc", 0, "Bx", "Stahl was called out on strikes.")],
  [ev("Ritchey", "G", "6-3", "Bx", "Ritchey grounded out, shortstop to first."), ev("Sebring", "HRi", 8, "BH", "Sebring hit an inside-the-park home run to center: the first home run in World Series history."), ev("Phelps", "F", 9, "Bx", "Phelps flied out to right."), ev("Phillippe", "G", "6-3", "Bx", "Phillippe grounded out, shortstop to first.")],
  [ev("Freeman", "T", 9, "B3", "Freeman tripled to right."), ev("Parent", "Tgr", 7, "B3 3H", "Parent tripled to left, a ground-rule triple into the overflow crowd; Freeman scored."), ev("LaChance", "F", 7, "Bx 3H", "LaChance flied to left; Parent scored after the catch."),
    ev("Ferris", "HBP", 0, "B1", "Ferris was hit by a pitch."), ev("Criger", "K", 0, "Bx", "Criger struck out."), ev("Young", "K", 0, "Bx", "Young struck out.")],
  [ev("Beaumont", "G", "6-3", "Bx", "Beaumont grounded out, shortstop to first."), ev("Clarke", "F", 9, "Bx", "Clarke flied out to right."), ev("Leach", "T", 9, "B3", "Leach tripled to right."), ev("Wagner", "BB", 0, "B1", "Wagner walked."),
    ev("Leach", "CS", "2-4-2", "3x", "Leach was caught stealing home: catcher to second baseman and back to the catcher.")],
  [ev("Dougherty", "P", 6, "Bx", "Dougherty popped to shortstop."), ev("Collins", "G", "6-3", "Bx", "Collins grounded out, shortstop to first."), ev("Stahl", "F", 8, "Bx", "Stahl flied out to center.")],
  [ev("Bransfield", "F", 8, "Bx", "Bransfield flied out to center."), ev("Ritchey", "G", "5-3", "Bx", "Ritchey grounded out, third to first."), ev("Sebring", "G", "4-3", "Bx", "Sebring grounded out, second to first.")],
  [ev("Freeman", "E", 6, "B1", "Freeman reached on an error by Wagner."), ev("Parent", "S", 7, "B1 1-2", "Parent singled to left; Freeman to second."), ev("LaChance", "F", 7, "Bx 2-3", "LaChance flied to left; Freeman to third."), ev("Ferris", "S", 8, "B1 3H 1-2", "Ferris singled to center; Freeman scored, Parent to second."),
    ev("O'Brien", "K", 0, "Bx", "O'Brien, batting for Criger, struck out."), ev("Farrell", "G", "1-3", "Bx", "Farrell, batting for Young, grounded out, pitcher to first. Pittsburgh wins, 7 to 3.")]];
const EVENTS = []; HALVES.forEach((h, hi) => h.forEach((e, k) => EVENTS.push({ ...e, half: hi, last: k === h.length - 1, i: EVENTS.length })));
const HALF_NAME = hi => `${hi % 2 ? "Bottom" : "Top"} of the ${["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"][hi >> 1]}`;
