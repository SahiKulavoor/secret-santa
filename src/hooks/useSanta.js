// Live Secret Santa state: signs in at page load (while the door question is up),
// watches everyone's status and wishlists, and exposes the actions the paper needs.
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import * as store from "../lib/store.js";
import { drawCandidates, randomPick, shuffle } from "../lib/draw.js";
import { EVENT, P, ids, friendlyError, userError, MAX_WISHES, safeUrl } from "../lib/event.js";

export function useSanta() {
  const [s, setS] = useState({
    error: null,
    people: {},
    wishes: {},
    me: null,
    assignment: null,
    loaded: { people: false, wishes: false, me: false },
  });
  const patch = (p) => setS((x) => ({ ...x, ...(typeof p === "function" ? p(x) : p) }));
  const started = useRef(false);

  useEffect(() => {
    if (started.current || EVENT.error) return;
    started.current = true;
    (async () => {
      try {
        await store.init();
      } catch (e) {
        console.error(e);
        return patch({ error: e });
      }
      const onErr = (e) => toast.error(friendlyError(e));
      store.watchCol(P.people, (people) => patch((x) => ({ people, loaded: { ...x.loaded, people: true } })), onErr);
      store.watchCol(P.wishes, (wishes) => patch((x) => ({ wishes, loaded: { ...x.loaded, wishes: true } })), onErr);
      let me = null;
      let assignment = null;
      const saved = store.prefs.get("me");
      if (saved && EVENT.names[saved]) {
        try {
          const c = await store.get(P.claim(saved));
          if (c && c.uid === store.uid) {
            me = saved;
            assignment = await store.get(P.assign(saved)).catch(() => null);
          } else store.prefs.remove("me");
        } catch {
          store.prefs.remove("me"); // unlocked by the organizer and taken by someone else
        }
      }
      patch((x) => ({ me, assignment, loaded: { ...x.loaded, me: true } }));
    })();
  }, []);

  const ready = s.loaded.people && s.loaded.wishes && s.loaded.me;

  const enter = useCallback(async (id) => {
    store.prefs.set("me", id);
    const assignment = await store.get(P.assign(id)).catch(() => null);
    patch({ me: id, assignment });
  }, []);

  // → "welcome" (this browser already owns the name), "confirm" (free) or "taken"
  const check = useCallback(
    async (id) => {
      try {
        const existing = await store.get(P.claim(id));
        if (existing) {
          await enter(id);
          return "welcome";
        }
        return "confirm";
      } catch (e) {
        if (e?.code === "permission-denied") return "taken";
        toast.error(friendlyError(e));
        return "error";
      }
    },
    [enter]
  );

  const claim = useCallback(
    async (id) => {
      try {
        await store.batch([
          { op: "set", path: P.claim(id), data: { uid: store.uid } },
          { op: "set", path: P.person(id), data: { claimed: true }, merge: true },
        ]);
        await enter(id);
        return "ok";
      } catch (e) {
        if (e?.code === "permission-denied") return "taken";
        toast.error(friendlyError(e));
        return "error";
      }
    },
    [enter]
  );

  const leave = useCallback(() => {
    store.prefs.remove("me");
    patch({ me: null, assignment: null });
  }, []);

  const draw = useCallback(async () => {
    const me = s.me;
    const receiver = await store.tx(async (t) => {
      const existing = await t.get(P.assign(me));
      if (existing) return existing.receiver;
      const pool = (await t.get(P.pool)) || { taken: [] };
      const all = ids();
      const ppl = await Promise.all(all.map((id) => t.get(P.person(id))));
      const givers = all.filter((id, i) => !ppl[i]?.drawn);
      const receivers = all.filter((id) => !pool.taken.includes(id));
      if (!givers.includes(me)) throw userError("Looks like you've already drawn. Refresh the page.");
      const options = drawCandidates(me, givers, receivers, EVENT.exclusions);
      if (!options.length) throw userError("No valid name is left for you. Please tell the organizer.");
      const r = randomPick(options);
      t.set(P.assign(me), { receiver: r });
      t.set(P.pool, { taken: shuffle([...pool.taken, r]) }); // shuffled so the order reveals nothing
      t.set(P.person(me), { claimed: true, drawn: true }, true);
      return r;
    });
    patch({ assignment: { receiver } });
    return receiver;
  }, [s.me]);

  const saveWish = useCallback(
    async (items, notes) => {
      const rows = items
        .map((r) => ({ text: String(r.text || "").trim().slice(0, 140), link: safeUrl(r.link).slice(0, 500) }))
        .filter((r) => r.text)
        .slice(0, MAX_WISHES);
      await store.set(P.wish(s.me), { items: rows, notes: String(notes || "").trim().slice(0, 600), updatedAt: Date.now() });
    },
    [s.me]
  );

  return { ...s, ready, demo: store.DEMO, check, claim, leave, draw, saveWish };
}
