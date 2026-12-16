"use client";

import { EffectComposer, N8AO, SelectiveBloom, Vignette } from "@react-three/postprocessing";

/** Layer the LED strips live on so bloom ignores the sky and the sun. */
export const BLOOM_LAYER = 11;

type SceneEffectsProps = {
  night: boolean;
};

/** Filmic look: bloom on the LED rim, contact-scale AO, slight vignette. */
export function SceneEffects({ night }: SceneEffectsProps) {
  return (
    <EffectComposer enableNormalPass={false} multisampling={0}>
      <N8AO
        halfRes
        aoRadius={1.4}
        intensity={night ? 0.45 : 0.9}
        distanceFalloff={0.6}
        aoSamples={8}
      />
      <SelectiveBloom
        selectionLayer={BLOOM_LAYER}
        ignoreBackground
        mipmapBlur
        luminanceThreshold={0.92}
        luminanceSmoothing={0.25}
        intensity={night ? 0.28 : 0.18}
        radius={0.65}
      />
      <Vignette eskil={false} offset={0.22} darkness={night ? 0.5 : 0.28} />
    </EffectComposer>
  );
}
