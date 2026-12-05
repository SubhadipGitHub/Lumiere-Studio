# Optional content packs

Everything in this folder is **optional**: layer effects (cut-outs, fades, reveals, overlays) and extra
template packs. You can hide or delete any of it without touching the rest of the app, and without
breaking saved designs. A project file, editable copy or autosave that used something you removed opens
with *None* in its place, and the app says one setting couldn't be read.

```
packs/
  config.js                 ← the on/off switches (start here)
  index.js                  ← the list of everything that exists (import + list entry per item)
  layer-effects/
    helpers.js              ← shared maths (not an effect)
    heart-window.js …       ← one file per effect
  templates/
    studio-cuts.js          ← one file per template pack (one gallery category)
    floral-invites.js       ← invitation cards (floral-invite effect + the invite-card layout)
```

## Hide something (reversible)

Edit `config.js`:

| To hide… | Change |
|---|---|
| a layer effect | `'iris-reveal': false` in `layerEffects`. Templates that use it disappear with it. |
| a whole template pack | `'studio-cuts': false` in `templatePacks`. Its category pill disappears. |
| one template (built-in or pack) | add its id to `hiddenTemplates`, e.g. `['wedding-loading']`. |

Then `npm run check`, commit, release.

## Delete something for good

- **A layer effect:** delete `layer-effects/<id>.js`, then remove its `import` line and its entry in
  `ALL_LAYER_EFFECTS` in `index.js`, and its line in `config.js`. Then delete (or switch to another effect)
  the pack templates that used it: search the pack files for `layer: '<id>'`. If you miss one, the unit
  tests name it. (Just *switching an effect off* in `config.js` needs none of this: its templates hide themselves.)
- **A template pack:** delete `templates/<pack>.js` and its `import` line + `ALL_TEMPLATE_PACKS` entry in
  `index.js`, and its line in `config.js`.
- **One pack template:** delete its `{ … }` block from the pack file.

The unit tests (`tests/unit/packs.test.js`) catch the usual slips: a config line for an effect that no
longer exists, two items with the same id, or a template that fails validation.

## Add a layer effect

Copy an existing effect file and change it. An effect is
`{ id, name, kind, desc, strengthLabel, strength, icon, draw(ctx, env) }`:

- `kind`: `'Cut-out' | 'Fade' | 'Reveal' | 'Overlay'` (shown as a badge in the picker).
- `strength`: the default (0..1) the slider jumps to when the effect is picked.
- `icon`: inner SVG markup for a 24 × 24 picker icon (static text only, never user input).
- `draw(ctx, env)`: see `helpers.js` for `env`. Use only `ctx` and `env`: no `document`, no globals,
  no `Math.random()` (use `mulberry32(env.seed)`), no `ctx.filter`. Stills (`env.poster`) must show the
  finished look, and with `env.loop` the frame at `t = duration` must equal `t = 0`: the smoke test checks
  both for every effect.

Then add it to `index.js` (import + `ALL_LAYER_EFFECTS`) and `config.js`.

## Add a template pack

Copy `templates/studio-cuts.js`: `{ id, category, hint, templates: [...] }`. Templates use the same
format as `src/data/templates.js`, plus `fx.layer` / `fx.layerStrength`. Add the pack to `index.js` and
`config.js`. The unit tests check every template against the design schema.

## Which ones are popular?

The app has no analytics: photos and designs never leave the device, and the page's security policy
blocks all network requests. To decide what to keep, ask your audience (a poll in a post, GitHub
Discussions), or watch which templates people share.
