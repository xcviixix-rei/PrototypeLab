// Boot, input, the fixed-step loop and routing sim events to render / audio / UI.
import { fitUi, toUi } from './ui/scale';
import { loadPack } from './r2d/pack';
import './ui/styles.css';
import { fishPortrait } from './r2d/fishart';
import { palette } from './r2d/limited';
import { Stage } from './render/stage';
import { setIconPixel } from './ui/icons';
import { installPixelSprites } from './ui/pixelart';
import { Game, type GameEvent, type CatchResult } from './sim/game';
import { newSave, migrate, type SaveState } from './sim/state';
import { TUNING } from './data/tuning';
import { ZONE_BY_ID } from './data/zones';
import { SPECIES_BY_ID, type ZoneId } from './data/species';
import { RARITIES } from './data/rarity';
import { FEAT_BY_ID } from './data/feats';
import { TREE_BY_ID } from './data/tree';
import { TRAP_SPOTS } from './data/zones';
import { Coach } from './ui/coach';
import { TIP_BY_ID } from './data/tutorial';
import { skinUi } from './ui/skin';
import { Hud } from './ui/hud';
import { TreeScreen } from './ui/tree';
import { Audio } from './audio/audio';
import { fmt } from './ui/fmt';

const SAVE_KEY = TUNING.save.key;
const STEP = 1 / TUNING.sim.hz;
/** ?capture (the lab's thumbnail mode) plays a throwaway game: it never reads or writes the real save. */
const CAPTURE = new URLSearchParams(location.search).has('capture');
let wantShot: (() => void) | null = null;
const booted = new Promise<void>(r => { wantShot = r; });

function loadSave(): SaveState {
  if (CAPTURE) return newSave(7);
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { console.warn('Save could not be read, starting fresh', e); }
  return newSave();
}

async function boot() {
  await loadPack();
  const save = loadSave();

  let game = new Game(save);
  const view = new Stage(document.getElementById('game') as HTMLCanvasElement, ev => onDown(ev));
  view.onFail = () => { game.save.settings.art = 'pixel'; hud.toast('That art style needs WebGL, which is not available here. Back to full colour.'); };
  let shownZone: ZoneId = game.run.zone;
  view.setZone(shownZone);
  const audio = new Audio();
  audio.setZone(ZONE_BY_ID[shownZone].index);

  /** A point in the world, in interface pixels. */
  const screenOf = (x: number, y: number, z: number) => toUi(view.toScreen(x, y, z));

  const persist = () => {
    if (CAPTURE) return;
    game.stampSave();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(game.save)); } catch { /* storage full or blocked */ }
  };

  installPixelSprites();
  const applySettings = () => {
    const s = game.save.settings;
    audio.vol = { master: s.master, sfx: s.sfx, music: s.music };
    audio.applyVolume();
    view.shakeScale = s.shake;
    fitUi(s.uiSize);
    const styled = view.setStyle(s.art);
    void skinUi(palette(), game.save.settings.art);
    setIconPixel(true);
    document.body.classList.add('pixel-ui');
    return styled;
  };

  let netDrag: { x: number; z: number; r: number } | null = null;

  const setGame = (g: Game) => {
    game = g;
    hud.setGame(game);
    tree.setGame(game);
    coach.setGame(game);
    applySettings();
  };

  const hud: Hud = new Hud(game, {
    buy: id => {
      if (game.buy(id)) persist();
      else audio.click();
    },
    settingsChanged: () => { applySettings(); persist(); },
    reset: () => {
      localStorage.removeItem(SAVE_KEY);
      setGame(new Game(newSave()));
    },
    exportSave: () => btoa(unescape(encodeURIComponent(JSON.stringify(game.save)))),
    importSave: text => {
      try {
        setGame(new Game(migrate(JSON.parse(decodeURIComponent(escape(atob(text)))))));
        persist();
        return true;
      } catch { return false; }
    },
    click: () => audio.click(),
    openTree: () => { coach.note('tree'); tree.open('view'); },
    prestige: () => {
      hud.closePanel();
      const p = game.prestige();
      persist();
      audio.prestige();
      hud.flash('#ffffff', 0.9 * game.save.settings.flash);
      hud.toast(`The sea gives back <b>${p} Pearls</b>.`);
      tree.open('prestige');
    },
    netMode: on => { document.body.classList.toggle('net-mode', on); if (!on) { netDrag = null; view.netPreview = null; } },
    keep: () => { if (game.keepFish()) { audio.buy(); persist(); } else audio.click(); },
    sonar: () => { if (!game.pingSonar()) audio.click(); },
    haulAll: () => { if (!game.haulAll()) audio.click(); },
    skipOrder: () => { if (game.skipOrder()) audio.whoosh(); },
    portrait: fishPortrait,
  }, screenOf);

  const tree = new TreeScreen(game, {
    bought: id => { coach.note('treeBuy'); audio.unlock(); const max = TREE_BY_ID[id].costs.length; hud.toast(`<b>${TREE_BY_ID[id].name}</b>${max > 1 ? ` ${game.tree(id)}/${max}` : ''} grows on the Tide Tree.`); persist(); },
    start: () => {
      game.refreshRunStart();
      tree.close();
      hud.setGame(game);
      persist();
      hud.toast(`Run ${game.meta.prestiges + 1} begins. You are stronger now.`);
    },
    close: () => { tree.close(); persist(); },
    click: () => audio.click(),
    respec: () => { if (game.respec()) { audio.buy(); persist(); } },
  });
  const coach = new Coach(game, hud.root, screenOf, hud, persist);
  await applySettings();

  // ---------------------------------------------------------------- zone changes

  let switching = false;
  const fade = document.createElement('div');
  fade.id = 'travelfade';
  document.getElementById('ui')!.appendChild(fade);
  const syncZone = async () => {
    if (switching || game.run.zone === shownZone) return;
    switching = true;
    const z = ZONE_BY_ID[game.run.zone];
    fade.textContent = z.name;
    await fade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, fill: 'forwards' }).finished;
    view.setZone(z.id);
    void skinUi(palette(), game.save.settings.art);
    audio.setZone(z.index);
    shownZone = z.id;
    await new Promise(r => setTimeout(r, 350));
    await fade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).finished;
    switching = false;
    // Arrival notes: a coach tip the first time (GDD §10.5), a toast on later visits.
    const intro = TIP_BY_ID['zone:' + z.id];
    if (intro && !coach.handles(intro.id)) hud.toast(intro.text);
  };

  // ---------------------------------------------------------------- event routing

  let simScale = 1;
  let sonarT = 9;
  let endingOn = false;
  let slowT = 0;
  let pauseT = 0;
  let lastTier = 0;

  // New-fish cards from trap hauls wait in line, so none is dropped when one haul holds several.
  const newCards: { f: CatchResult; at: { x: number; y: number }; isNew: boolean }[] = [];
  let newCardBusy = false;
  const pumpNew = () => {
    if (newCardBusy) return;
    const c = newCards.shift();
    if (!c) return;
    newCardBusy = true;
    hud.card(c.f, c.at, c.isNew);
    setTimeout(() => { newCardBusy = false; pumpNew(); }, 1500 + c.f.rarity * 300);
  };

  const handle = (e: GameEvent) => {
    coach.onEvent(e);
    switch (e.t) {
      case 'cast': audio.cast(); break;
      case 'land':
        audio.plop();
        view.splash(e.x, e.z, 0.5);
        view.ripple(e.x, e.z, 1.2);
        if (e.upstream) { const p = screenOf(e.x, 0.6, e.z); hud.pop(p.x, p.y - 26, 'Upstream! +luck', '', '#9fe6ff'); }
        break;
      case 'tap':
        view.ripple(e.x, e.z, e.effective ? 0.8 : 0.35);
        if (e.rod >= -1) view.tapSplash(e.x, e.z, e.effective);
        if (e.rod >= 0) audio.bloop(e.count, e.effective);
        break;
      case 'reelTap': {
        const r = game.rods[e.rod];
        const done = e.total - e.left;
        view.ripple(r.x, r.z, 0.9);
        view.tapSplash(r.x, r.z, true);
        audio.bloop(4 + done * 2, true);
        if (e.gold) { audio.goldPull(); view.perfectFlash(e.rod); view.splash(r.x, r.z, 0.5); view.addShake(0.08); }
        if (e.rarity >= 2 && done > 0) {
          const col = RARITIES[e.rarity].color;
          view.emit(r.x, 0.1, r.z, 4 + e.rarity * 3 * done / e.total, col, 1.6, { up: 1.2, size: 0.18, life: 0.6, gravity: 1 });
        }
        if (done > 0 && !e.auto && e.left > 0) view.addShake(0.03);
        break;
      }
      case 'bite': {
        const r = game.rods[e.rod];
        audio.bite();
        view.ripple(r.x, r.z, 1.5);
        view.splash(r.x, r.z, 0.35);
        break;
      }
      case 'beat': { audio.tick(); const r = game.rods[e.rod]; view.ripple(r.x, r.z, 0.6); } break;
      case 'fightTap': {
        const k = game.reel?.progress ?? 0.5;
        audio.bloop(3 + Math.round(k * 10), true);
        view.ripple(e.x, e.z, e.strong ? 1.4 : 0.9);
        view.tapSplash(e.x, e.z, true);
        view.addShake(e.strong ? 0.1 : 0.05);
        hud.tugPulse();
        if (e.gold) { audio.goldPull(); view.perfectFlash(e.rod); view.addShake(0.12); }
        break;
      }
      case 'surge': {
        const r = game.rods[e.rod];
        audio.splash(0.8);
        view.splash(r.x, r.z, 0.9);
        view.addShake(0.2);
        break;
      }
      case 'hook': {
        const r = game.rods[e.rod];
        view.ripple(r.x, r.z, 1.6);
        audio.hook(e.perfect);
        const p = screenOf(r.x, 0.8, r.z);
        if (e.perfect) {
          view.perfectFlash(e.rod);
          hud.pop(p.x, p.y - 30, game.feverOn() ? 'FEVER!' : 'PERFECT!', 'perfect');
          view.addShake(0.15);
        } else hud.pop(p.x, p.y - 30, 'Hooked!', '');
        if (e.rod === 0) view.oneShot('hook');
        break;
      }
      case 'reelStart': {
        const r = game.rods[e.rod];
        const col = RARITIES[e.result.rarity].color;
        view.emit(r.x, 0.1, r.z, 30, col, 2.5, { up: 1.5, size: 0.25, life: 1, gravity: 1 });
        hud.flash(col, 0.18 * game.save.settings.flash);
        audio.reel(true, 0.5);
        view.addShake(0.3);
        break;
      }
      case 'reelEnd': {
        audio.reel(false);
        if (!e.landed) {
          audio.snap();
          const r = game.rods[e.rod];
          const p = screenOf(r.x, 0.8, r.z);
          hud.pop(p.x, p.y - 30, 'It got away…', 'miss');
          view.addShake(0.4);
          if (e.rod === 0) view.oneShot('miss');
        }
        break;
      }
      case 'catch': onCatch(e); break;
      case 'miss': {
        if (e.rod < 0) break; // a touched anglerfish light: the decoy event shows it
        const r = game.rods[e.rod];
        const p = screenOf(r.x, 0.6, r.z);
        audio.miss();
        hud.pop(p.x, p.y - 30, 'It broke free!', 'miss');
        view.splash(r.x, r.z, 0.7);
        if (e.rod === 0) view.oneShot('miss');
        break;
      }
      case 'streakTier':
        audio.streakTier();
        if (e.first) hud.toast(`Streak <b>${e.streak}</b>! The music picks up…`);
        break;
      case 'slip':
        // Short streaks end quietly: the meter shows it.
        if (e.lost < TUNING.streak.tellLoss) break;
        audio.slip(e.forgiven);
        hud.slip(e);
        break;
      case 'reveal':
        hud.rebuildTabs();
        hud.pulseTab(e.feature.replace('tab:', ''));
        // Later runs re-open the tabs quietly: the player already knows them.
        if (game.meta.prestiges > 0 && (e.feature.startsWith('tab:') || e.feature === 'orders')) break;
        audio.unlock();
        if (!coach.handles(e.feature === 'ability:net' ? 'net' : e.feature)) hud.toast(revealText(e.feature));
        break;
      case 'seen':
        hud.markNew(e.item);
        if (e.item === 'trap' && game.run.traps.length === 0) hud.toast('<b>Trap #1</b> is in the Gear tab: a pot that fishes by itself between your casts.');
        break;
      case 'purchase':
        if (e.item.startsWith('node:')) break;
        audio.buy();
        if (e.item === 'trap' && !coach.handles('trapown')) hud.toast(`Trap #${game.run.traps.length} bought! It catches fish by itself: click it (or press ${game.run.traps.length}) to sell what it caught.`);
        if (e.item.startsWith('rod:')) hud.toast('Rod upgraded! Catches are worth more.');
        if (e.item === 'almanac') hud.toast('The <b>Almanac</b>: Golden, Albino, Giant and Cursed fish can now appear.');
        if (e.item === 'aquarium') hud.toast('The <b>Aquarium</b>: after a Rare+ catch, click <b>Keep</b> to let it earn 1% of its value every second.');
        persist();
        break;
      case 'trapFish': {
        const sp = TRAP_SPOTS[e.trap];
        view.trapFishIn(e.trap, e.rarity);
        view.splash(sp.x, sp.z, 0.3);
        view.ripple(sp.x, sp.z, 0.7);
        if (e.rarity >= 2) { audio.tick(); const p = screenOf(sp.x, 1.6, sp.z); hud.pop(p.x, p.y - 14, RARITIES[e.rarity].name + '!', '', RARITIES[e.rarity].color); }
        else audio.tick();
        break;
      }
      case 'trapFull': {
        const sp = TRAP_SPOTS[e.trap];
        audio.coin(2);
        view.ripple(sp.x, sp.z, 1.4);
        break;
      }
      case 'trapHaul': {
        // The coins are already credited; this is only the show. New fish each get their card, one after another.
        const sp = TRAP_SPOTS[e.trap];
        view.trapHaul(e.trap, e.fish);
        audio.whoosh();
        e.fish.forEach((f, j) => {
          const best = f.rarity >= 2 || j === e.fish.length - 1;
          setTimeout(() => {
            audio.coin(Math.min(6, 1 + f.rarity));
            if (f.rarity >= 3) audio.stinger(f.rarity);
            const p = screenOf(sp.x, 1.8, sp.z);
            const isNew = f.newMarks !== 0;
            hud.pop(p.x + (j % 2 ? 10 : -10), p.y - 10 - j * 2, '+' + fmt(f.value) + (isNew ? ' NEW' : ''), 'r' + f.rarity, f.rarity >= 1 ? RARITIES[f.rarity].color : '#ffe36a');
            if (best) hud.flyCoins(p, Math.min(10, 2 + f.rarity * 2));
            const sps = SPECIES_BY_ID[f.speciesId];
            if (isNew) newCards.push({ f, at: screenOf(sp.x, 2.8, sp.z), isNew: (f.newMarks & 1) !== 0 });
            else if (f.rarity >= 4 || f.mutation || sps.junk && f.rarity > 0) hud.card(f, screenOf(sp.x, 2.8, sp.z), false);
            pumpNew();
          }, 80 + j * TUNING.traps.popGap * 1000);
        });
        if (e.full && !e.travel) { const p = screenOf(sp.x, 2.6, sp.z); hud.pop(p.x, p.y - 36, `Full pot +${Math.round(TUNING.traps.fullBonus * 100)}%`, 'perfect', '#ffe36a'); }
        persist();
        break;
      }
      case 'eventStart':
        audio.horn();
        hud.flash('#ffe08a', 0.25 * game.save.settings.flash);
        break;
      case 'eventEnd': hud.toast(`${e.def.name} is over.`); break;
      case 'order':
        if (e.done) { audio.unlock(); setTimeout(() => audio.coin(5), 250); hud.orderDone(e.order.reward, e.pearl); }
        break;
      case 'mark': break;
      case 'feat':
        audio.unlock();
        hud.toast(`Feat: <b>${FEAT_BY_ID[e.id].name}</b> — +${e.pearls} Pearls banked`);
        break;
      case 'gull': {
        audio.gull();
        const p = screenOf(e.x, e.y, e.z);
        if (e.coins) { hud.pop(p.x, p.y, '+' + fmt(e.coins), '', '#ffe36a'); hud.flyCoins(p, 6); audio.coin(4); }
        else if (e.buff) hud.pop(p.x, p.y, TUNING.buffs[e.buff].name + '!', 'perfect');
        view.emit(e.x, e.y, e.z, 18, '#ffffff', 2, { up: 1, size: 0.16, life: 0.7, gravity: 4 });
        break;
      }
      case 'flotsam': {
        audio.splash(0.6);
        const p = screenOf(e.x, 0.4, e.z);
        if (e.coins) { hud.pop(p.x, p.y, '+' + fmt(e.coins), '', '#ffe36a'); hud.flyCoins(p, 5); audio.coin(3); }
        else if (e.buff) hud.pop(p.x, p.y, TUNING.buffs[e.buff].name + '!', 'perfect');
        view.splash(e.x, e.z, 0.8);
        view.emit(e.x, 0.3, e.z, 14, '#c89058', 2, { up: 2, size: 0.3, life: 0.6, gravity: 8 });
        view.ripple(e.x, e.z, 1.4);
        break;
      }
      case 'buff': hud.toast(`<b>${TUNING.buffs[e.id].name}</b>: ${TUNING.buffs[e.id].desc} for ${e.seconds} s`); break;
      case 'net': {
        view.netThrow(e.x, e.z, e.r);
        audio.whoosh();
        audio.splash(1.2);
        const p = screenOf(e.x, 0.8, e.z);
        hud.pop(p.x, p.y - 30, e.count ? `Netted ${e.count}!` : 'Empty net…', e.count ? 'perfect' : 'miss');
        view.ripple(e.x, e.z, 2);
        break;
      }
      case 'curse': {
        const r = game.rods[e.rod];
        const p = screenOf(r.x, 0.8, r.z);
        hud.pop(p.x, p.y - 50, `CURSED rod for ${e.seconds}s!`, 'flinch', '#d9a6ff');
        audio.curse();
        break;
      }
      case 'fever':
        if (e.on) { audio.streakTier(); audio.horn(); hud.flash('#ff8a3a', 0.4 * game.save.settings.flash); hud.toast('<b>FEVER!</b> Instant bites, every hook Perfect!'); }
        break;
      case 'keepOffer': break;
      case 'kept': hud.toast(`<b>${SPECIES_BY_ID[e.fish.speciesId].name}</b> swims into the aquarium${e.replaced ? ` (replacing ${SPECIES_BY_ID[e.replaced.speciesId].name})` : ''}.`); break;
      case 'travel': void syncZone(); persist(); break;
      case 'prestige': break;
      case 'sonar': view.sonar(); audio.sonar(); sonarT = 0; break;
      case 'decoy': {
        if (!e.hit) break;
        audio.miss();
        view.ripple(e.x, e.z, 1.4);
        view.emit(e.x, 0.2, e.z, 24, '#b0ff8a', 2, { up: 1, size: 0.2, life: 0.8, gravity: 2 });
        const p = screenOf(e.x, 0.6, e.z);
        hud.pop(p.x, p.y - 30, 'An anglerfish light! −streak', 'miss');
        view.addShake(0.3);
        break;
      }
      case 'maw':
        audio.rumble(0.3);
        view.addShake(0.35);
        hud.toast(e.catchable ? '<b>The Deepmaw</b> surfaces! Cast at its shadow… if you dare.' : 'Something <b>enormous</b> passes beneath you. You will need the <b>Titan Line</b> and the <b>Leviathan Hook</b>.');
        break;
      case 'boss':
        if (e.phase === 0 && e.attempt === 1) { audio.roar(); view.addShake(1); hud.flash('#ff3a2a', 0.4 * game.save.settings.flash); }
        else if (e.phase === 0) { audio.snap(); hud.toast('It shook you off! Back to <b>The Pull</b>…'); view.addShake(0.6); }
        else if (e.phase === 2) { audio.roar(); view.addShake(0.7); hud.toast('<b>The Dive!</b> It drags your other lines down. Tap each bobber back up!'); }
        else if (e.phase === 3) { audio.horn(); view.addShake(0.5); hud.toast('<b>The Surface!</b> Eight surges, faster and faster. Keep tapping!'); }
        break;
      case 'bossRing': {
        const p = screenOf(e.x, 0.8, e.z);
        if (e.result === 'miss') { audio.miss(); hud.pop(p.x, p.y - 30, 'Too slow!', 'miss'); }
        else { audio.hook(e.result === 'perfect'); hud.pop(p.x, p.y - 30, e.result === 'perfect' ? 'PERFECT!' : 'Got it!', e.result === 'perfect' ? 'perfect' : ''); view.addShake(0.25); }
        view.ripple(e.x, e.z, 0.6);
        view.splash(e.x, e.z, 0.8);
        break;
      }
      case 'deepmaw': {
        view.leap(e.result, e.x, e.z);
        audio.roar();
        audio.stinger(5);
        view.addShake(1.2);
        view.punchIn(0, -5.5, 0.6);
        hud.flash('#ffffff', 0.8 * game.save.settings.flash);
        const p = screenOf(e.x, 2, e.z);
        hud.pop(p.x, p.y, '+' + fmt(e.result.value), '', RARITIES[5].color);
        persist();
        setTimeout(() => { endingOn = true; hud.ending(() => { endingOn = false; view.rise = 0; persist(); hud.toast('<b>Tidal</b> waters: every fish is worth ×10. The Log still has empty pages…'); }); }, 6500);
        break;
      }
    }
  };

  const onCatch = (e: Extract<GameEvent, { t: 'catch' }>) => {
    const r = e.result;
    const sp = SPECIES_BY_ID[r.speciesId];
    const isNew = (r.newMarks & 1) !== 0;
    const minor = r.source !== 'player';
    view.leap(r, e.x, e.z);
    const p = screenOf(e.x, 1.4, e.z);
    hud.pop(p.x, p.y - 10, '+' + fmt(r.value), 'r' + r.rarity, r.rarity >= 1 ? RARITIES[r.rarity].color : '#ffe36a');
    if (r.flawless) { hud.pop(p.x, p.y - 44, 'FLAWLESS!', 'perfect'); audio.hook(true); }
    if (minor && r.rarity < 3 && !r.mutation && !isNew) return;
    audio.splash(Math.min(1.5, sp.length));
    audio.stinger(r.rarity);
    setTimeout(() => audio.coin(Math.min(6, 1 + r.rarity)), 380);
    setTimeout(() => hud.flyCoins(screenOf(e.x, 1.8, e.z), Math.min(12, 2 + r.rarity * 2)), 250);
    if (r.rarity >= 2 || isNew || sp.junk || r.trophy || r.mutation) setTimeout(() => hud.card(r, screenOf(e.x, 2.6 + r.rarity * 0.4, e.z), isNew), 300);
    view.addShake(0.08 + r.rarity * 0.12);
    if (r.rarity >= 2 && e.rod === 0) setTimeout(() => view.oneShot(r.rarity >= 4 ? 'celebrate_big' : 'celebrate_small'), 350);
    if (r.rarity >= 3) view.punchIn(e.x, e.z, r.rarity >= 4 ? 0.9 : 0.5);
    if (r.rarity === 4) { slowT = 0.5; hud.flash(RARITIES[4].color, 0.35 * game.save.settings.flash); }
    if (r.rarity >= 5) { pauseT = 1.2; hud.flash(RARITIES[5].color, 0.6 * game.save.settings.flash); }
    if (r.mutation === 'golden') hud.flash('#ffd23a', 0.3 * game.save.settings.flash);
  };

  // ---------------------------------------------------------------- input

  const onDown = (ev: PointerEvent) => {
    audio.start();
    if (hud.isModalOpen() || tree.isOpen() || endingOn || ev.button !== 0) return;
    // Gulls first: they fly above the water, so test them in screen space.
    for (const gl of game.gulls) {
      const s = view.toScreen(gl.x, gl.y, gl.z);
      if (Math.hypot(s.x - ev.clientX, s.y - ev.clientY) < 40) { game.clickGull(gl.id); return; }
    }
    const hit = view.pick(ev.clientX, ev.clientY);
    if (!hit) return;
    if (!hud.netArmed && game.clickFlotsam(hit.x, hit.z)) return;
    if (hud.netArmed && game.netReady()) {
      netDrag = { x: hit.x, z: hit.z, r: 0.8 };
      view.netPreview = netDrag;
      return;
    }
    game.pointerDown(hit.x, hit.z);
  };
  window.addEventListener('pointermove', ev => {
    if (!netDrag) return;
    const hit = view.pick(ev.clientX, ev.clientY);
    if (!hit) return;
    netDrag.r = Math.min(TUNING.net.maxRadius, Math.max(0.8, Math.hypot(hit.x - netDrag.x, hit.z - netDrag.z)));
  });
  // Hover a trap to see what is inside (GDD §4.9): a small list, rebuilt with textContent.
  const trapTip = document.createElement('div');
  trapTip.style.cssText = 'position:absolute;z-index:30;pointer-events:none;display:none;padding:6px 9px;background:#14182ee6;border:1px solid #5a6490;border-radius:4px;color:#f2f4ff;font-size:13px;line-height:1.35;white-space:nowrap;';
  document.getElementById('ui')!.appendChild(trapTip);
  let hoverTrap = -1, hoverPt = { x: 0, y: 0 };
  const refreshTrapTip = () => {
    const t = hoverTrap >= 0 ? game.run.traps[hoverTrap] : null;
    if (!t || hud.isModalOpen() || tree.isOpen()) { trapTip.style.display = 'none'; return; }
    const cap = game.trapCapacity();
    trapTip.textContent = '';
    const head = document.createElement('div');
    head.textContent = `Trap #${hoverTrap + 1}: ${t.fish.length}/${cap}`;
    head.style.fontWeight = 'bold';
    trapTip.appendChild(head);
    const news = game.trapNewFlags(hoverTrap);
    for (const [k, f] of t.fish.entries()) {
      const row = document.createElement('div');
      const dot = document.createElement('span');
      dot.textContent = '\u25A0 ';
      dot.style.color = RARITIES[f.rarity].color;
      row.appendChild(dot);
      row.appendChild(document.createTextNode((SPECIES_BY_ID[f.speciesId]?.name ?? f.speciesId) + (news[k] ? '  NEW!' : '')));
      if (news[k]) row.style.color = '#ffe36a';
      trapTip.appendChild(row);
    }
    const foot = document.createElement('div');
    foot.style.opacity = '0.75';
    foot.textContent = t.phase === 'full' ? 'Full: click to sell all (+25%)'
      : t.phase === 'hauling' ? 'Hauling...'
      : `Next fish in ${Math.max(1, Math.ceil(game.trapCatchTime() - t.fillT))} s` + (t.fish.length ? ' \u00B7 click to sell all' : '');
    trapTip.appendChild(foot);
    const p = toUi(hoverPt);
    trapTip.style.left = Math.round(p.x + 14) + 'px';
    trapTip.style.top = Math.round(p.y + 14) + 'px';
    trapTip.style.display = 'block';
  };
  window.addEventListener('pointermove', ev => {
    if (!(ev.target instanceof HTMLCanvasElement)) { hoverTrap = -1; refreshTrapTip(); return; }
    const hit = view.pick(ev.clientX, ev.clientY);
    hoverTrap = hit ? game.trapAt(hit.x, hit.z) : -1;
    hoverPt = { x: ev.clientX, y: ev.clientY };
    refreshTrapTip();
  });
  setInterval(() => { if (hoverTrap >= 0) refreshTrapTip(); }, 250);
  window.addEventListener('pointerup', () => {
    if (netDrag) {
      game.throwNet(netDrag.x, netDrag.z, netDrag.r);
      netDrag = null;
      view.netPreview = null;
      hud.netArmed = false;
      document.body.classList.remove('net-mode');
    }
  });
  window.addEventListener('keydown', ev => {
    if (ev.repeat) return;
    if (ev.code === 'Space') {
      ev.preventDefault();
      audio.start();
      game.reelNearest();
    }
    if (/^Digit[1-6]$/.test(ev.code) && !hud.isModalOpen() && !tree.isOpen() && !endingOn) {
      audio.start();
      game.trapClick(Number(ev.code.slice(5)) - 1);
    }
    if (ev.code === 'KeyH' && !hud.isModalOpen() && !tree.isOpen() && !endingOn) game.haulAll();
    if (ev.code === 'Escape') {
      audio.start();
      if (tree.isOpen()) { if (game.meta.prestiges > 0 && !game.run.firstCast && game.run.runTime < 1) return; tree.close(); return; }
      if (hud.netArmed) { hud.netArmed = false; document.body.classList.remove('net-mode'); return; }
      hud.toggleSettings();
    }
    if (ev.code === 'F3') { ev.preventDefault(); devOn = !devOn; }
    // Trailer capture (GDD §14 Phase 4): F8 hides the whole UI; M makes your next catch a Mythic.
    if (ev.code === 'F8') {
      ev.preventDefault();
      trailer = !trailer;
      document.body.classList.toggle('trailer', trailer);
      if (trailer) devOn = false;
      else hud.toast('Trailer mode off');
    }
    if (trailer && ev.code === 'KeyM') { game.forcedRarity = 5; audio.click(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  window.addEventListener('beforeunload', persist);

  // ---------------------------------------------------------------- loop

  let devOn = false;
  let quakeT = 0;
  let trailer = false;
  let acc = 0;
  let time = 0;
  let saveT = 0;
  let fpsT = 0, frames = 0, fps = 0;

  const frame = (dt: number) => {
    if (pauseT > 0) { pauseT -= dt; simScale = 0; }
    else if (slowT > 0) { slowT -= dt; simScale = 0.3; }
    else simScale = hud.isModalOpen() || tree.isOpen() || switching || endingOn ? 0 : coach.slow;
    if (endingOn) view.rise = Math.min(1, view.rise + dt / 30);
    const sdt = dt * simScale;
    acc += sdt;
    let n = 0;
    while (acc >= STEP && n < 20) { game.step(STEP); acc -= STEP; n++; }
    if (n === 20) acc = 0;
    for (const e of game.drainEvents()) handle(e);
    if (game.run.zone !== shownZone) void syncZone();

    const tier = game.streakTier();
    if (tier !== lastTier) { audio.setTier(tier); lastTier = tier; }
    view.glow = game.feverOn() ? 1 : Math.min(1, tier / 3);
    if (game.zoneIndex >= 3) {
      // Light pools on the dark water: the lantern, the sonar wave, anglerfish lights.
      sonarT += dt;
      const extra: { x: number; z: number; r: number; s: number }[] = [];
      if (sonarT < 1.3) extra.push({ x: 0, z: -1.2, r: 0.5 + sonarT * 23, s: 0.6 * (1 - sonarT / 1.3) });
      for (const d of game.decoys.slice(0, 2)) extra.push({ x: d.x, z: d.z, r: 1.4, s: 0.5 });
      const lift = game.event?.def.special === 'bloom' ? 0.85 : game.sonarOn() ? 0.45 : 0;
      view.setLights(game.zoneIndex === 3 ? game.lanternRadius() : 6, extra, lift);
    }
    // Event weather: rain for the Rainstorm and the Squall, tremors for the Trench Quake.
    const evId = game.event?.def.id;
    view.rain = evId === 'rain' ? 0.75 : evId === 'squall' ? 1 : 0;
    if (evId === 'quake') { quakeT -= dt; if (quakeT <= 0) { quakeT = 2 + Math.random() * 2; view.addShake(0.35); audio.rumble(0.18); } }
    if (game.reel) audio.reel(true, game.reel.progress);

    time += dt;
    hud.update(dt);
    coach.update(dt, hud.isModalOpen() || switching || endingOn || trailer, tree.isOpen() ? 'tree' : null);
    view.render(game, dt);

    saveT += dt;
    if (saveT >= TUNING.save.everySeconds) { saveT = 0; persist(); }
    frames++; fpsT += dt;
    if (fpsT >= 0.5) { fps = frames / fpsT; frames = 0; fpsT = 0; }
    hud.setDev(devOn ? devText() : null);
  };

  const devText = () => {
    const shop = game.shop().filter(e => e.affordable).length;
    return `fps ${fps.toFixed(0)}  ${view.info()}
run ${Math.floor(game.run.runTime)}s  zone ${game.run.zone}  coins ${fmt(game.run.coins)}  income ${fmt(game.incomePerSecond())}/s
streak ${game.streak.toFixed(1)}  luck(S) ${game.luck('S').toFixed(2)}  shadows ${game.shadows.length}  gulls ${game.gulls.length}
affordable ${shop}  rod ${game.rods[0].state}  traps ${game.run.traps.map(t => t.phase[0] + t.fish.length).join(' ')}  pearls ${game.meta.pearls}+${game.meta.pearlsBanked}`;
  };

  let last = performance.now();
  const loop = (now: number) => {
    const gap = (now - last) / 1000;
    const dt = Math.min(0.1, gap);
    last = now;
    // A hidden tab pauses requestAnimationFrame: catch the game up by the real time that passed (no offline fill when closed).
    if (gap > 1 && !CAPTURE && !hud.isModalOpen() && !tree.isOpen() && !switching && !endingOn) {
      game.fastForward(gap - dt);
      const evs = game.drainEvents().filter(e => e.t !== 'trapFish' && e.t !== 'trapFull');
      for (const e of evs.slice(-30)) handle(e);
    }
    frame(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // ---------------------------------------------------------------- debug API (GDD §13)
  (window as unknown as Record<string, unknown>).__ll = {
    get game() { return game; },
    get state() { return game.save; },
    view, hud, audio, tree,
    /** Advances the game by dt seconds in fixed steps and renders one frame. */
    step(dt: number) { let t = dt; while (t > 0) { const d = Math.min(0.05, t); frame(d); t -= d; } },
    grant(c: number) { game.grant(c); },
    pearls(n: number) { game.meta.pearls += n; },
    forceRarity(r: number) { game.forcedRarity = r; },
    seed(n: number) { setGame(new Game(newSave(n))); },
    /** Jumps straight to a zone (marks it visited). */
    zone(id: ZoneId) { game.run.maxZone = Math.max(game.run.maxZone, ZONE_BY_ID[id].index); game.buy('travel:' + id); },
    save: persist,
  };

  document.getElementById('loading')!.classList.add('done');
  wantShot?.();
}

// Thumbnail scene for the lab's home page: the River in mid-run, three traps soaking (one full) and a bite on the rod.
(window as unknown as Record<string, unknown>).labCapture = {
  async prepare() {
    await booted;
    const ll = (window as unknown as { __ll: { game: Game; step(dt: number): void; zone(id: ZoneId): void; seed(n: number): void } }).__ll;
    ll.seed(21);
    const g = ll.game;
    g.save.settings.tips = false;
    g.grant(50e6);
    ll.zone('river');
    await new Promise(r => setTimeout(r, 3000)); // the travel fade holds the simulation until it is over
    g.buy('trap'); ll.step(47);
    g.buy('trap'); ll.step(20);
    g.buy('trap'); ll.step(6);
    for (let i = 0; i < 200; i++) ll.step(0.05); // toasts expire with the game clock
    g.pointerDown(-1.5, -7);
    ll.step(0.6);
    // Keep the rod waiting with a full countdown arc: the game clock runs on while the shot is taken.
    g.rods[0].biteTimer = g.rods[0].biteStart = 60;
    document.getElementById('toasts')!.innerHTML = '';
    document.getElementById('loading')?.remove();
  },
};

function revealText(f: string): string {
  const map: Record<string, string> = {
    'tab:shop': 'The <b>Shop</b> is open! Spend coins on upgrades.',
    'tab:bait': 'New: the <b>Bait</b> shop. Better bait, better luck.',
    'tab:gear': 'New: <b>Gear</b>. Rods and <b>traps</b>.',
    'tab:log': 'The <b>Fish Log</b> opened. Every new mark banks Pearls!',
    'tab:travel': 'New waters await in <b>Travel</b>…',
    'ability:net': 'The <b>Net</b> is yours: click the NET button, then drag a circle over small shadows.',
    'ability:almanac': 'Mutations unlocked!',
    'ability:winch': '<b>Winch</b>: the HAUL ALL button (or H) pulls every trap that has fish.',
    'ability:aquarium': 'Your <b>Aquarium</b> is on the deck.',
    'orders': 'The fishmonger has <b>Orders</b> for you (top right). Fill them for bonus coins!',
    'prestige': '🐚 <b>The sea is calling…</b> You can now <b>Return to the Sea</b> for Pearls.',
  };
  return map[f] ?? `New: <b>${f}</b>`;
}

boot().catch(err => {
  console.error(err);
  const l = document.getElementById('loading');
  if (l) l.innerHTML = `<h1>Oops</h1><p style="font-weight:800">${String(err)}</p>`;
});
