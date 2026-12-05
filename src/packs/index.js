// Registry of optional content (see config.js and README.md). Pure: unit-tested.
// To delete an effect or a pack: delete its file and its two lines below (import + list entry).
import { PACK_CONFIG } from './config.js';

import heartWindow from './layer-effects/heart-window.js';
import archWindow from './layer-effects/arch-window.js';
import moonWindow from './layer-effects/moon-window.js';
import stampEdge from './layer-effects/stamp-edge.js';
import paperTear from './layer-effects/paper-tear.js';
import edgeFade from './layer-effects/edge-fade.js';
import dipFade from './layer-effects/dip-fade.js';
import letterbox from './layer-effects/letterbox.js';
import doubleExposure from './layer-effects/double-exposure.js';
import duotone from './layer-effects/duotone.js';
import irisReveal from './layer-effects/iris-reveal.js';
import curtainReveal from './layer-effects/curtain-reveal.js';
import floralInvite from './layer-effects/floral-invite.js';

import studioCuts from './templates/studio-cuts.js';
import floralInvites from './templates/floral-invites.js';

// Every layer effect that exists in the code, in picker order.
export const ALL_LAYER_EFFECTS = Object.freeze([
  heartWindow, archWindow, moonWindow, stampEdge, paperTear,
  edgeFade, dipFade, letterbox, doubleExposure, duotone,
  irisReveal, curtainReveal, floralInvite
]);

// Every template pack that exists in the code.
export const ALL_TEMPLATE_PACKS = Object.freeze([studioCuts, floralInvites]);

const on = (table, id) => table[id] !== false; // not listed = on, so a new file shows up by default

// What the app offers: the enabled ones.
export const LAYER_EFFECTS = Object.freeze(ALL_LAYER_EFFECTS.filter(e => on(PACK_CONFIG.layerEffects, e.id)));
export const LAYER_EFFECT_IDS = Object.freeze(['none', ...LAYER_EFFECTS.map(e => e.id)]);
export const layerEffectById = id => LAYER_EFFECTS.find(e => e.id === id) || null;

export const TEMPLATE_PACKS = Object.freeze(ALL_TEMPLATE_PACKS.filter(p => on(PACK_CONFIG.templatePacks, p.id)));
export const HIDDEN_TEMPLATE_IDS = Object.freeze(new Set(PACK_CONFIG.hiddenTemplates));
