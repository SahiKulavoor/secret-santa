// Everything written on the parchment: header, tabs, name picker, the draw, the board,
// wishlists and the photo pile.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Drawer } from "vaul";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { Gift, Scroll, Plus, Trash, ArrowUp, Check, CaretDown, Sparkle, LinkSimple, PencilSimple } from "@phosphor-icons/react";
import { EVENT, MAX_WISHES, ids, nameOf, firstName, hasWish, safeUrl, hostOf, friendlyError } from "../lib/event.js";
import { fx } from "../lib/fx.js";
import { CONFIG } from "../lib/config.js";
import { Holly } from "./Ornaments.jsx";
import { ScratchToReveal } from "./ui/ScratchToReveal.jsx";
import { NumberTicker } from "./ui/NumberTicker.jsx";
import { PhotoStack } from "./Photos.jsx";

const spring = { type: "spring", stiffness: 340, damping: 30 };
const rise = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] },
};

export function Paper({ santa, open, onBack, onPhoto }) {
  const [tab, setTab] = useState("draw");
  const scroller = useRef(null);
  const top = () => scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
  useEffect(() => {
    top(); // newer browsers return a Promise from scrollTo, which an effect must not return
  }, [tab, santa.me]);

  let body;
  if (EVENT.error) body = <Card center title="Setup problem"><p className="err">config.js: {EVENT.error}</p></Card>;
  else if (santa.error)
    body = (
      <Card center title="Couldn't connect">
        <p className="muted">Check your internet connection and reload.</p>
      </Card>
    );
  else if (!santa.ready)
    body = (
      <p className="loading">
        <span className="spinner" /> Unrolling the scroll…
      </p>
    );
  else
    body = (
      <>
        <Tabs tab={tab} setTab={setTab} wishCount={ids().filter((id) => hasWish(santa.wishes[id])).length} />
        <AnimatePresence mode="wait" initial={false}>
          {tab === "draw" ? (
            <motion.div key={"draw-" + (santa.me || "home")} {...rise}>
              {santa.me ? <MeDraw santa={santa} /> : <PickName santa={santa} />}
              <PhotoStack onPhoto={onPhoto} />
              <Board santa={santa} />
              {EVENT.note && (
                <Card title="From the organizer">
                  <p className="pre">{EVENT.note}</p>
                </Card>
              )}
              <Rules />
            </motion.div>
          ) : (
            <motion.div key="wishes" {...rise}>
              {santa.me ? (
                <MyWish santa={santa} />
              ) : (
                <Card center title="Wishlists">
                  <p className="muted">
                    Everyone's gift ideas, in one place. Pick your name on{" "}
                    <button className="link" onClick={() => setTab("draw")}>
                      The Draw
                    </button>{" "}
                    tab to add your own.
                  </p>
                </Card>
              )}
              <PhotoStack onPhoto={onPhoto} />
              <AllWishes santa={santa} />
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );

  return (
    <div className="sheet-scroll" ref={scroller}>
      <header className="p-head">
        {santa.demo && <p className="demo">Demo mode: data stays in this browser.</p>}
        <p className="p-order">
          <Holly className="holly" /> By order of Santa <Holly className="holly flip" />
        </p>
        <h1 className="p-title">{CONFIG.title}</h1>
        {EVENT.budget && <span className="budget">Budget {EVENT.budget}</span>}
      </header>

      {body}

      <footer className="p-foot">
        <p>Made with ♥ for {CONFIG.title}</p>
        <button className="back" onClick={onBack} tabIndex={open ? 0 : -1}>
          <ArrowUp size={14} weight="bold" /> Back to the room
        </button>
      </footer>
    </div>
  );
}

function Card({ title, center, children, className = "" }) {
  return (
    <section className={"card " + (center ? "center " : "") + className}>
      {title && <h2 className="c-title">{title}</h2>}
      {children}
    </section>
  );
}

// ── Tabs with a sliding brass highlight ──
function Tabs({ tab, setTab, wishCount }) {
  const items = [
    { id: "draw", label: "The Draw", Icon: Gift },
    { id: "wishes", label: "Wishlists", Icon: Scroll, count: wishCount },
  ];
  return (
    <nav className="tabs" role="tablist" aria-label="Sections">
      {items.map(({ id, label, Icon, count }) => (
        <button key={id} role="tab" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}>
          {tab === id && <motion.span layoutId="tab-pill" className="tab-pill" transition={spring} />}
          <span className="tab-in">
            <Icon size={17} weight={tab === id ? "fill" : "light"} /> {label}
            {count ? <span className="count">{count}</span> : null}
          </span>
        </button>
      ))}
    </nav>
  );
}

// ── Pick your name: eight gift tags ──
function PickName({ santa }) {
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [taken, setTaken] = useState(null);
  const [claiming, setClaiming] = useState(false);

  const pick = async (id) => {
    setBusy(id);
    const r = await santa.check(id);
    setBusy(null);
    if (r === "welcome") toast.success(`Welcome back, ${firstName(id)}!`);
    if (r === "confirm") setConfirm(id);
    if (r === "taken") setTaken(id);
  };
  const yes = async () => {
    setClaiming(true);
    const id = confirm;
    const r = await santa.claim(id);
    setClaiming(false);
    setConfirm(null);
    if (r === "ok") toast.success(`You're in, ${firstName(id)}! 🎉`);
    if (r === "taken") setTaken(id);
  };

  return (
    <Card center className="pick">
      <Gift className="big-icon" size={40} weight="duotone" />
      <h2 className="c-title">Who are you?</h2>
      <p className="muted">Tap your name tag to join, then draw the person you'll get a gift for.</p>
      <div className="tags">
        {ids().map((id, i) => {
          const p = santa.people[id] || {};
          return (
            <motion.button
              key={id}
              className={"tag" + (p.drawn ? " drawn" : p.claimed ? " joined" : "")}
              style={{ "--r": ((i * 37) % 7) - 3 + "deg" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.05 * i, ...spring } }}
              whileHover={{ y: -3, rotate: 0 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => pick(id)}
              disabled={!!busy}
            >
              <span className="tag-hole" />
              <span className="tag-name">{nameOf(id)}</span>
              <span className="tag-state">{busy === id ? "…" : p.drawn ? "drawn ✓" : p.claimed ? "joined" : "free"}</span>
            </motion.button>
          );
        })}
      </div>

      <Sheet open={!!confirm} onClose={() => setConfirm(null)} title={confirm ? `Are you ${nameOf(confirm)}?` : ""}>
        <p className="muted">Your name will be locked to this phone or browser so nobody else can see your draw. Always open the link here, in the same browser.</p>
        <div className="row-btns">
          <button className="btn-lacquer" onClick={yes} disabled={claiming}>
            {claiming ? "Locking it in…" : `Yes, I'm ${confirm ? firstName(confirm) : ""}`}
          </button>
          <button className="btn-ghost" onClick={() => setConfirm(null)}>
            No, go back
          </button>
        </div>
      </Sheet>
      <Sheet open={!!taken} onClose={() => setTaken(null)} title={taken ? `${nameOf(taken)} is already taken` : ""}>
        <p className="muted">Someone has already joined as {taken && firstName(taken)} on another phone or browser.</p>
        <p className="muted">If that's you, open the link on the phone and browser you used before. If it wasn't you, ask the organizer to unlock your name.</p>
        <button className="btn-lacquer" onClick={() => setTaken(null)}>
          OK
        </button>
      </Sheet>
    </Card>
  );
}

// ── Joined: say hello, draw, scratch to reveal ──
function MeDraw({ santa }) {
  const a = santa.assignment;
  const [revealed, setRevealed] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const btn = useRef(null);
  const card = useRef(null);

  const doDraw = async () => {
    setDrawing(true);
    const r = btn.current.getBoundingClientRect();
    const magic = fx.gather(r.left + r.width / 2, r.top + r.height / 2, 1500);
    try {
      await Promise.all([santa.draw(), magic]);
      navigator.vibrate?.(25);
      toast("Your giftee is sealed under the gold. Scratch it! ✨");
    } catch (e) {
      await magic;
      toast.error(friendlyError(e));
    }
    setDrawing(false);
  };

  const onReveal = () => {
    setRevealed(true);
    navigator.vibrate?.([30, 40, 60]);
    const r = card.current?.getBoundingClientRect();
    if (r)
      confetti({
        particleCount: 140,
        spread: 85,
        startVelocity: 38,
        origin: { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight },
        colors: ["#f6d47e", "#fff4c8", "#d21f36", "#1f7a46", "#ffffff"],
        scalar: 0.9,
        zIndex: 70,
        disableForReducedMotion: true,
      });
  };

  return (
    <>
      <section className="hello">
        <p className="eyebrow">Merry Christmas</p>
        <h2 className="hello-name">{nameOf(santa.me)}</h2>
        <button className="link small" onClick={santa.leave}>
          Not you?
        </button>
      </section>

      <Card center className="draw">
        <AnimatePresence mode="wait" initial={false}>
          {!a ? (
            <motion.div key="hat" {...rise}>
              <h2 className="c-title">Your name is in the hat</h2>
              <p className="muted">Draw the person you'll buy a gift for. You can't get yourself, and only you will ever see who you got.</p>
              <motion.button ref={btn} className="btn-gold big" onClick={doDraw} disabled={drawing} whileTap={{ scale: 0.97 }}>
                <Sparkle size={18} weight="fill" /> {drawing ? "Sprinkling the magic…" : "Draw a name"}
              </motion.button>
              <p className="small muted">
                {ids().filter((id) => santa.people[id]?.drawn).length} of {ids().length} have drawn so far.
              </p>
            </motion.div>
          ) : (
            <motion.div key="drawn" {...rise} ref={card}>
              <p className="eyebrow">You are the Secret Santa for</p>
              {revealed ? (
                <>
                  <motion.p
                    className="giftee"
                    initial={{ clipPath: "inset(0 100% 0 0)", opacity: 0.4 }}
                    animate={{ clipPath: "inset(0 0% 0 0)", opacity: 1 }}
                    transition={{ duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
                  >
                    {nameOf(a.receiver)}
                  </motion.p>
                  <p className="small muted">Keep it secret until the exchange! 🤫 Come back to this link on this phone any time to see it again.</p>
                  <button className="link small" onClick={() => setRevealed(false)}>
                    Hide the name
                  </button>
                </>
              ) : (
                <>
                  <ScratchToReveal className="scratch-card" onComplete={onReveal} label="Scratch the gold">
                    <p className="giftee under">{nameOf(a.receiver)}</p>
                  </ScratchToReveal>
                  <p className="small muted">Rub the gold away with your finger. It's hidden so nobody peeks over your shoulder.</p>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {a && (
        <Card title={revealed ? `${firstName(a.receiver)}'s wishlist` : "Your giftee's wishlist"}>
          {!revealed ? (
            <p className="muted">Reveal your name above to see their wishlist.</p>
          ) : hasWish(santa.wishes[a.receiver]) ? (
            <WishItems w={santa.wishes[a.receiver]} />
          ) : (
            <p className="muted">{firstName(a.receiver)} hasn't added anything yet. This updates live, so check back later.</p>
          )}
          {EVENT.budget && revealed && <p className="small muted">Remember the budget: {EVENT.budget}.</p>}
        </Card>
      )}
    </>
  );
}

// ── Everyone's progress ──
function Board({ santa }) {
  const list = ids();
  const drawn = list.filter((id) => santa.people[id]?.drawn).length;
  const joined = list.filter((id) => santa.people[id]?.claimed).length;
  return (
    <Card title="Everyone" className="board">
      <div className="stats">
        <div>
          <NumberTicker value={joined} className="stat-n" />
          <span className="stat-l">/ {list.length} joined</span>
        </div>
        <div>
          <NumberTicker value={drawn} className="stat-n" />
          <span className="stat-l">/ {list.length} drawn</span>
        </div>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={drawn}>
        <motion.span initial={{ width: 0 }} animate={{ width: (drawn / list.length) * 100 + "%" }} transition={{ type: "spring", stiffness: 80, damping: 20 }} />
      </div>
      <ul className="people">
        {list.map((id) => {
          const p = santa.people[id] || {};
          return (
            <li key={id} className={p.drawn ? "is-drawn" : p.claimed ? "is-joined" : ""}>
              <span className="dot" />
              <span className="pn">
                {nameOf(id)}
                {id === santa.me && <em> (you)</em>}
              </span>
              <span className="ps">
                {hasWish(santa.wishes[id]) && <Scroll size={14} weight="light" aria-label="Has a wishlist" />}
                {p.drawn ? "Drawn" : p.claimed ? "Joined" : "Not yet"}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="small muted">Nobody can see who got whom.</p>
    </Card>
  );
}

function Rules() {
  const [open, setOpen] = useState(false);
  const steps = [
    ["Join.", "Tap your own name tag. It gets locked to your phone so nobody else can open your draw. Always use the same phone and browser."],
    ["Draw.", `Tap "Draw a name", then scratch the gold to see who you got. You'll never get yourself${EVENT.exclusions?.length ? " (or your partner)" : ""}.`],
    ["Wishlist.", `On the Wishlists tab, add up to ${MAX_WISHES} gift ideas. Everyone can see everyone's list, so your Secret Santa will too.`],
    ["Shop.", `Stick to the budget${EVENT.budget ? ` of ${EVENT.budget}` : ""}. Use their wishlist for ideas; a thoughtful surprise is great too.`],
    ["Keep it secret.", "Don't tell anyone who you drew. Wrap the gift and label it with your giftee's name only."],
    ["Exchange.", "On the day, hand out the gifts, then everyone guesses who their Secret Santa was! 🎅"],
  ];
  return (
    <section className="card rules">
      <button className="rules-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <h2 className="c-title">How Secret Santa works</h2>
        <motion.span animate={{ rotate: open ? 180 : 0 }}>
          <CaretDown size={18} weight="light" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {steps.map(([b, t]) => (
              <li key={b}>
                <strong>{b}</strong> {t}
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </section>
  );
}

// ── Wishlists ──
function WishItems({ w }) {
  return (
    <>
      {w.items?.length > 0 && (
        <ul className="wish-list">
          {w.items.slice(0, MAX_WISHES).map((it, i) => {
            const url = safeUrl(it.link);
            return (
              <li key={i}>
                <span>{it.text}</span>
                {url && (
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    <LinkSimple size={13} /> {hostOf(url)}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {w.notes && <p className="wish-notes">{w.notes}</p>}
    </>
  );
}

function MyWish({ santa }) {
  const [edit, setEdit] = useState(false);
  const w = santa.wishes[santa.me];
  return (
    <Card title="Your wishlist">
      {hasWish(w) ? <WishItems w={w} /> : <p className="muted">Add up to {MAX_WISHES} gift ideas. Everyone can see your list, including your Secret Santa.</p>}
      <motion.button className="btn-lacquer" whileTap={{ scale: 0.97 }} onClick={() => setEdit(true)}>
        <PencilSimple size={16} /> {hasWish(w) ? "Edit wishlist" : "Add your wishlist"}
      </motion.button>
      <Sheet open={edit} onClose={() => setEdit(false)} title="Your wishlist" wide>
        {edit && <WishForm santa={santa} w={w} onDone={() => setEdit(false)} />}
      </Sheet>
    </Card>
  );
}

let rowKey = 0;
function WishForm({ santa, w, onDone }) {
  const [rows, setRows] = useState(() => (w?.items?.length ? w.items : [{ text: "", link: "" }]).map((r) => ({ ...r, k: ++rowKey })));
  const [notes, setNotes] = useState(w?.notes || "");
  const [saving, setSaving] = useState(false);
  const upd = (k, f, v) => setRows((rs) => rs.map((r) => (r.k === k ? { ...r, [f]: v } : r)));
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await santa.saveWish(rows, notes);
      toast.success("Wishlist saved 🎁");
      onDone();
    } catch (err) {
      toast.error(friendlyError(err));
      setSaving(false);
    }
  };
  return (
    <form className="wish-form" onSubmit={save}>
      <AnimatePresence initial={false}>
        {rows.map((r, i) => (
          <motion.div key={r.k} className="wish-row" layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
            <span className="wr-n">{i + 1}</span>
            <div className="wr-fields">
              <input value={r.text} onChange={(e) => upd(r.k, "text", e.target.value)} placeholder="Gift idea" maxLength={140} aria-label={`Gift idea ${i + 1}`} />
              <input value={r.link} onChange={(e) => upd(r.k, "link", e.target.value)} placeholder="Link (optional)" inputMode="url" aria-label={`Link ${i + 1}`} />
            </div>
            <button type="button" className="wr-x" onClick={() => setRows((rs) => rs.filter((x) => x.k !== r.k))} aria-label="Remove idea">
              <Trash size={18} weight="light" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      {rows.length < MAX_WISHES && (
        <button type="button" className="btn-ghost add" onClick={() => setRows((rs) => [...rs, { text: "", link: "", k: ++rowKey }])}>
          <Plus size={16} /> Add an idea ({rows.length}/{MAX_WISHES})
        </button>
      )}
      <label className="notes">
        Anything else? <span className="muted">(sizes, favourite colours, things you don't want)</span>
        <textarea rows={3} maxLength={600} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Size M · love coffee & dark chocolate · no candles please" />
      </label>
      <button className="btn-lacquer" type="submit" disabled={saving}>
        <Check size={16} weight="bold" /> {saving ? "Saving…" : "Save wishlist"}
      </button>
    </form>
  );
}

function AllWishes({ santa }) {
  const others = ids().filter((id) => id !== santa.me);
  return (
    <Card title={santa.me ? "Everyone else's wishlists" : "Everyone's wishlists"}>
      <p className="small muted">Up to {MAX_WISHES} ideas each. These update live.</p>
      <div className="wish-grid">
        {others.map((id, i) => (
          <motion.article key={id} className="wish-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}>
            <h3>{nameOf(id)}</h3>
            {hasWish(santa.wishes[id]) ? <WishItems w={santa.wishes[id]} /> : <p className="empty">Nothing added yet.</p>}
          </motion.article>
        ))}
      </div>
    </Card>
  );
}

// ── Bottom sheet (Vaul): drags down to close on phones, centred on desktop ──
function Sheet({ open, onClose, title, children, wide }) {
  return (
    <Drawer.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="drawer-overlay" />
        <Drawer.Content className={"drawer" + (wide ? " wide" : "")} aria-describedby={undefined}>
          <Drawer.Handle className="drawer-handle" />
          <div className="drawer-body">
            <Drawer.Title className="drawer-title">{title}</Drawer.Title>
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
