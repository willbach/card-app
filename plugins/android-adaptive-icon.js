const { withFinalizedMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// The launcher shows 72dp of a 108dp layer. A 22% inset on each edge
// keeps the full square artwork at 84% of the visible diameter.
const icon = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@color/iconBackground"/>
  <foreground>
    <inset android:inset="22%">
      <layer-list>
        <item android:drawable="@mipmap/ic_launcher_foreground"/>
        <item android:drawable="@drawable/fold_icon_edges"/>
      </layer-list>
    </inset>
  </foreground>
</adaptive-icon>
`;

// Fade only the outer paper texture into the matching rose background.
// The card itself starts more than 5% in from the edge.
const edges = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="60dp" android:height="60dp"
    android:viewportWidth="100" android:viewportHeight="100">
${[0, 90, 180, 270].map(rotation => `  <group android:rotation="${rotation}" android:pivotX="50" android:pivotY="50">
    <path android:pathData="M0,0 H100 V5 H0 Z">
      <aapt:attr name="android:fillColor">
        <gradient android:startX="0" android:startY="0" android:endX="0" android:endY="5"
            android:startColor="@color/iconBackground" android:endColor="#00B35157"/>
      </aapt:attr>
    </path>
  </group>`).join('\n')}
</vector>
`;

// Expo generates its launcher resources first. Leave legacy bitmaps intact.
module.exports = config => withFinalizedMod(config, ['android', async mod => {
  const res = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res');
  const icons = path.join(res, 'mipmap-anydpi-v26');
  await fs.mkdir(path.join(res, 'drawable'), { recursive: true });
  await fs.writeFile(path.join(res, 'drawable/fold_icon_edges.xml'), edges);
  for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
    await fs.writeFile(path.join(icons, name), icon);
  }
  return mod;
}]);
