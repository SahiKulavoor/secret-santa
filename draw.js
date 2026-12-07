// Draw logic: who may give to whom, and how to pick a name so the
// draw can always finish (nobody is ever left with only themselves).

export function slugify(name) {
  const s = String(name)
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "person";
}

export function isExcluded(a, b, exclusions = []) {
  return exclusions.some((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
}

export function allowedFn(exclusions) {
  return (giver, receiver) => giver !== receiver && !isExcluded(giver, receiver, exclusions);
}

// Can every giver still be matched to a different receiver? (Kuhn's algorithm)
export function hasPerfectMatching(givers, receivers, allowed) {
  if (givers.length !== receivers.length) return false;
  const owner = new Map(); // receiver -> giver
  const tryGiver = (g, seen) => {
    for (const r of receivers) {
      if (!allowed(g, r) || seen.has(r)) continue;
      seen.add(r);
      if (!owner.has(r) || tryGiver(owner.get(r), seen)) {
        owner.set(r, g);
        return true;
      }
    }
    return false;
  };
  return givers.every((g) => tryGiver(g, new Set()));
}

// Names `me` may draw right now: allowed for me AND the rest of the draw
// can still complete afterwards.
export function drawCandidates(me, remainingGivers, remainingReceivers, exclusions) {
  const allowed = allowedFn(exclusions);
  const others = remainingGivers.filter((g) => g !== me);
  return remainingReceivers.filter(
    (r) => allowed(me, r) && hasPerfectMatching(others, remainingReceivers.filter((x) => x !== r), allowed)
  );
}

export function randomInt(n) {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n; // avoid modulo bias
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}

export const randomPick = (arr) => arr[randomInt(arr.length)];

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
