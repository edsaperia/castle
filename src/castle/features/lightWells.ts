// Light wells, with their railings and the daylight that falls down them (docs/UNDERGROUND.md).
import * as THREE from 'three';
import { feature } from '../feature';
import type { Furnishings } from '../furnish';
import { buildWell, railWells, wellsOf, type WellShape } from '../lightWells';

/** A well as it is drawn: the light in the shaft, down to the floor of the room. */
export interface Well { room: string; at: readonly [number, number]; half: number; floor: number }

declare module '../feature' {
  interface Made { 'light wells': Furnishings & { wells: readonly Well[] } }
}

export const lightWells = feature({
  name: 'light wells',

  make({ storeys, inRoom, outsideAt, standOnGround }) {
    const shapes: readonly WellShape[] = wellsOf(storeys);
    for (const shape of shapes) {
      buildWell(shape, inRoom(shape.well.room), outsideAt(shape.well.at));
      // No grass grows in it, and nothing of the garden stands there.
      standOnGround(shape.well.at);
    }
    const wells = shapes.map(({ well: { room, at, half } }): Well => ({ room, at, half, floor: (storeys.plan.rooms.find(({ id }) => id === room)!.floor - 1) * 2 }));
    return { ...railWells(shapes), wells };
  },
  props: (own) => own,

  view: () => {
    // Round, and brightest where one looks through the most of it, so that it has no edges.
    const shape = new THREE.CylinderGeometry(1, 1.25, 1, 32, 1, true).translate(0, 0.5, 0);
    return ({ castle: { dressed }, sky, rooms }) => {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { glow: { value: new THREE.Color(sky.ambient.sky).multiplyScalar(sky.ambient.strength * GLOW) } },
        vertexShader: `
          varying vec3 out3, toEye;
          varying float up;
          void main() {
            vec4 place = modelViewMatrix * vec4(position, 1.0);
            out3 = normalMatrix * normal;
            toEye = -place.xyz;
            up = position.y;
            gl_Position = projectionMatrix * place;
          }`,
        fragmentShader: `
          uniform vec3 glow;
          varying vec3 out3, toEye;
          varying float up;
          void main() {
            // The level part of the way it is looked along, for one looks at it from beside or below.
            float through = abs(dot(normalize(out3), normalize(toEye)));
            gl_FragColor = vec4(glow * through * through * smoothstep(0.0, 0.7, up) * (1.0 - smoothstep(0.75, 1.0, up)), 1.0);
            #include <colorspace_fragment>
          }`,
      });
      for (const { room, at: [x, y], half, floor } of dressed['light wells'].wells) {
        const beam = new THREE.Mesh(shape, material);
        beam.name = 'Light in a well';
        beam.scale.set(half * 0.92, -floor * 0.98, half * 0.92);
        beam.position.set(x, floor, -y);
        rooms.get(room)?.add(beam);
      }
      return { dispose: () => material.dispose() };
    };
  },
});

/** How bright the air in a well is, as a share of the sky's light. */
const GLOW = 0.05;
