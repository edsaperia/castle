// The castle's materials: the library's pictures under the simplest lighting there is, which a phone draws quickly, with
// the light that was worked out beforehand for each corner.
import * as THREE from 'three';
import { createMaterialLibrary, type MaterialLibrary } from '../materials/library';
import type { CastleMaterial, MeshData } from './meshData';

export interface CastleMaterials {
  library: MaterialLibrary;
  get(name: CastleMaterial): THREE.Material;
  /** How the window glass shines: the sky behind it. */
  setGlass(colour: THREE.Color): void;
}

/** Takes the sky's light by the share that gets to each corner, and adds the lamplight there. */
function lightByCorner(material: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 cornerLight;\nvarying vec4 vCornerLight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCornerLight = cornerLight;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vCornerLight;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_HEMI_LIGHTS > 0
          // Indoors the sky's light has come off walls all round, so the ground's colour does not fill the vaults.
          vec3 roomLight = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.72 + 0.16 * dot(normal, hemisphereLights[0].direction));
          // White stone all round takes most of the sky's blue out of it.
          roomLight = 1.25 * mix(roomLight, vec3((roomLight.r + roomLight.g + roomLight.b) / 3.0), 0.55);
          float indoors = 1.0 - smoothstep(0.75, 1.0, vCornerLight.a);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, roomLight * BRDF_Lambert(diffuseColor.rgb), indoors);
        #endif
        reflectedLight.indirectDiffuse *= vCornerLight.a;
        reflectedLight.indirectDiffuse += vCornerLight.rgb * diffuseColor.rgb;`);
  };
  material.customProgramCacheKey = () => 'light by corner';
  return material;
}

export function createCastleMaterials(seed: number): CastleMaterials {
  const library = createMaterialLibrary(seed);
  const made = new Map<CastleMaterial, THREE.Material>();
  const glass = new THREE.MeshBasicMaterial({ color: 0xffffff });
  made.set('Window glass', glass);
  return {
    library,
    get(name) {
      let material = made.get(name);
      if (!material) {
        const { map, normalMap } = library.get(name as Exclude<CastleMaterial, 'Window glass'>);
        const [own, bumps] = [map!.clone(), normalMap!.clone()];
        // The castle's shapes carry lengths, not shares of a repeat.
        for (const texture of [own, bumps]) texture.repeat.setScalar(1 / library.span(name as Exclude<CastleMaterial, 'Window glass'>));
        material = lightByCorner(new THREE.MeshLambertMaterial({ map: own, normalMap: bumps }));
        material.name = name;
        // Thin walls keep the light out better if their backs cast the shadow too.
        material.shadowSide = THREE.DoubleSide;
        made.set(name, material);
      }
      return material;
    },
    setGlass(colour) { glass.color.copy(colour); },
  };
}

/** The same for a prop, which has one share of the sky's light all over: that of the place it stands in. */
export function dimProp(prop: THREE.Object3D, share: number): void {
  prop.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
    const material = object.material.clone();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.skyShare = { value: share };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float skyShare;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= skyShare;\nreflectedLight.indirectSpecular *= skyShare;');
    };
    material.customProgramCacheKey = () => 'dim prop';
    object.material = material;
  });
}

export function castleGeometry({ positions, normals, uvs, light, index }: MeshData): THREE.BufferGeometry {
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.BufferAttribute(normals, 4, true))
    .setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    .setAttribute('cornerLight', new THREE.BufferAttribute(light, 4, true))
    .setIndex(new THREE.BufferAttribute(index, 1));
}
