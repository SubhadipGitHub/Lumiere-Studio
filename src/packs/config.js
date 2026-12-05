// ┌──────────────────────────────────────────────────────────────────────────────────────────┐
// │  OPTIONAL CONTENT: switch layer effects, template packs and single templates on or off.  │
// └──────────────────────────────────────────────────────────────────────────────────────────┘
// Nothing here can break a saved design: a design (project file, editable copy, autosave) that
// used something you switch off or delete opens with "None" in its place.
// How to add or delete content for good: see src/packs/README.md. Run `npm run check` afterwards.

export const PACK_CONFIG = Object.freeze({
  // Layer effects in Sparkles & FX → Layer Effects. false = hidden (the file stays).
  // Templates that use a hidden effect are hidden with it.
  layerEffects: Object.freeze({
    'heart-window': true,
    'arch-window': true,
    'moon-window': true,
    'stamp-edge': true,
    'paper-tear': true,
    'edge-fade': true,
    'dip-fade': true,
    'letterbox': true,
    'double-exposure': true,
    'duotone': true,
    'iris-reveal': true,
    'curtain-reveal': true,
    'floral-invite': true
  }),

  // Template packs in the Templates tab (each pack is one category). false = hidden.
  templatePacks: Object.freeze({
    'studio-cuts': true,
    'floral-invites': true
  }),

  // Single templates to leave out of the gallery, by id: built-in (src/data/templates.js) or
  // from a pack. Example: ['wedding-loading', 'iris-in']
  hiddenTemplates: Object.freeze([])
});
