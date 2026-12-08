/**
 * Objets 3D NACRE construits en code (aucun modele a telecharger) :
 * l'orbe nacre (Voile), la poignee de deplacement des panneaux (Mousse)
 * et la trame au sol (Trame). Module sans effet de bord (evalue deux fois).
 */
import {
  BufferGeometry,
  CapsuleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from '@iwsdk/core';

export const NACRE = {
  encre: '#0C1224',
  marine: '#3D6E8C',
  champagne: '#E8C981',
  peche: '#E7A894',
  lilas: '#C4B0DC',
  sarcelle: '#7BA3A0',
  sable: '#F4EFE6',
  perle: '#F2E4D4',
} as const;

/** Orbe vocal : perle irisee + halo champagne. */
export function createPearlOrb(): Group {
  const group = new Group();
  const pearl = new Mesh(
    new SphereGeometry(0.075, 64, 48),
    new MeshPhysicalMaterial({
      color: new Color(NACRE.perle),
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      iridescence: 1,
      iridescenceIOR: 1.6,
      iridescenceThicknessRange: [180, 720],
      sheen: 1,
      sheenColor: new Color(NACRE.lilas),
      emissive: new Color(NACRE.champagne),
      emissiveIntensity: 0.08,
    }),
  );
  pearl.name = 'pearl';
  group.add(pearl);
  const halo = new Mesh(
    new TorusGeometry(0.105, 0.004, 16, 96),
    new MeshStandardMaterial({
      color: new Color(NACRE.champagne),
      emissive: new Color(NACRE.champagne),
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.85,
    }),
  );
  halo.name = 'halo';
  group.add(halo);
  return group;
}

/** Poignee « Mousse » sous chaque panneau : la saisir deplace le panneau. */
export function createGrip(): Group {
  const group = new Group();
  const bar = new Mesh(
    new CapsuleGeometry(0.012, 0.16, 8, 24),
    new MeshPhysicalMaterial({
      color: new Color(NACRE.perle),
      roughness: 0.35,
      clearcoat: 1,
      iridescence: 0.6,
      transparent: true,
      opacity: 0.9,
    }),
  );
  bar.rotation.z = Math.PI / 2;
  group.add(bar);
  return group;
}

/** Trame au sol : grille fine en arc, sous le poste. */
export function createTrame(): Group {
  const group = new Group();
  const positions: number[] = [];
  const r0 = 0.6;
  const r1 = 2.2;
  for (let a = -80; a <= 80; a += 10) {
    const t = (a * Math.PI) / 180;
    positions.push(Math.sin(t) * r0, 0, -Math.cos(t) * r0);
    positions.push(Math.sin(t) * r1, 0, -Math.cos(t) * r1);
  }
  for (let r = r0; r <= r1 + 1e-6; r += 0.2) {
    for (let a = -80; a < 80; a += 4) {
      const t0 = (a * Math.PI) / 180;
      const t1 = ((a + 4) * Math.PI) / 180;
      positions.push(Math.sin(t0) * r, 0, -Math.cos(t0) * r);
      positions.push(Math.sin(t1) * r, 0, -Math.cos(t1) * r);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const lines = new LineSegments(
    geometry,
    new LineBasicMaterial({
      color: new Color(NACRE.champagne),
      transparent: true,
      opacity: 0.22,
    }),
  );
  group.add(lines);
  return group;
}
