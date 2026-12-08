import { createComponent, defineComponents, Types } from '@iwsdk/core';

/** Marque un groupe-fenetre du poste (poignee + panneau). */
export const NacreWindow = createComponent('NacreWindow', {
  key: { type: Types.String, default: '' },
});

/** Marque l'orbe vocal. */
export const VoiceOrb = createComponent('VoiceOrb', {});

export default defineComponents([NacreWindow, VoiceOrb]);
