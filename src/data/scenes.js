// Illustrated sample scenes for templates. Pure data: the painters live in render/scenes.js.
//
// A template fills every slot that still holds a sample with one of these scenes, so a template
// looks finished before any photo is uploaded. Their asset ids are `sample-<id>`: like the five
// default placeholders they are generated on the device, never saved into project files or autosave,
// and redrawn whenever a design that uses them is opened.
export const SCENES = Object.freeze([
  { id: 'sunset', name: 'Golden Sunset' },
  { id: 'beach', name: 'Seaside Dusk' },
  { id: 'starry', name: 'Starry Night' },
  { id: 'bokeh', name: 'Fairy-Light Bokeh' },
  { id: 'rings', name: 'Gold Rings' },
  { id: 'mandap', name: 'Marigold Mandap' },
  { id: 'florals', name: 'Blush Florals' },
  { id: 'city', name: 'City Lights' },
  { id: 'mountains', name: 'Misty Peaks' },
  { id: 'lanterns', name: 'Sky Lanterns' },
  { id: 'petals', name: 'Rose Petals' },
  { id: 'champagne', name: 'Champagne Toast' },
  { id: 'calendar', name: 'Circled Date' },
  { id: 'haldi', name: 'Haldi Marigolds' },
  { id: 'letter', name: 'Love Letter' }
]);

export const SCENE_IDS = Object.freeze(SCENES.map(s => s.id));

export const sceneAssetId = sceneId => `sample-${sceneId}`;

// 'sample-sunset' -> 'sunset'; null for anything that isn't a scene (incl. the sample-0..4 placeholders).
export function sceneIdOf(assetId) {
  const m = /^sample-([a-z]+)$/.exec(assetId || '');
  return m && SCENE_IDS.includes(m[1]) ? m[1] : null;
}

export const scenePhotoName = sceneId => `Sample · ${(SCENES.find(s => s.id === sceneId) || { name: sceneId }).name}`;
