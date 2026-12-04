// Debug bridge: with ?debug in the URL, every export of the app's modules becomes a window global
// (live getters, so `doc` always reflects the current design). The smoke test drives the app
// through these names; they are also handy in devtools. Loaded lazily, so it costs nothing otherwise.
export async function installDebugGlobals() {
  const namespaces = await Promise.all([
    import('./core/config.js'), import('./core/util.js'), import('./data/catalog.js'), import('./data/scenes.js'), import('./data/templates.js'), import('./packs/index.js'),
    import('./model/defaults.js'), import('./model/schema.js'), import('./model/sliders.js'), import('./model/store.js'), import('./model/countdown.js'), import('./model/templates.js'),
    import('./io/errors.js'), import('./io/zip.js'), import('./io/project.js'), import('./io/autosave.js'),
    import('./render/renderer.js'), import('./render/stage.js'), import('./render/assets.js'), import('./render/fonts.js'), import('./render/grade.js'), import('./render/color.js'), import('./render/geometry.js'), import('./render/thumbnail.js'), import('./render/scenes.js'), import('./video/mp4.js'), import('./video/encoder.js'),
    import('./ui/controls.js'), import('./ui/interaction.js'), import('./ui/export.js'), import('./ui/app.js'), import('./ui/templates.js'), import('./ui/fullscreen.js')
  ]);
  for (const ns of namespaces) {
    for (const key of Object.keys(ns)) {
      try {
        Object.defineProperty(window, key, { get: () => ns[key], configurable: true });
      } catch (err) {
        // a non-configurable built-in with the same name: skip it
      }
    }
  }
}
