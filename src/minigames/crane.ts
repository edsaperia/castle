// A camera that goes between two views as a crane does, for the minigames seen from high over a room's floor.
import type { View } from '../player/walk';

/** Smoothly from 0 to 1. */
export const ease = (k: number) => {
  const t = Math.min(1, Math.max(0, k));
  return t * t * (3 - 2 * t);
};
/** Where a view looks at the floor, and how far off that is. */
const lookedAt = (view: View, floorY: number) => {
  const ahead = { x: -Math.sin(view.yaw) * Math.cos(view.pitch), y: Math.sin(view.pitch), z: -Math.cos(view.yaw) * Math.cos(view.pitch) };
  const far = Math.max(0.3, (floorY - view.y) / Math.min(-0.05, ahead.y));
  return { x: view.x + ahead.x * far, z: view.z + ahead.z * far, far };
};
/**
 * Between two views as a crane moves: what is looked at goes evenly across the floor, the camera turns evenly, and its
 * distance and how narrowly it sees go up or down by the same share in each moment, so that it neither leaps nor lingers.
 */
export const between = (from: View, to: View, k: number, floorY: number): View => {
  const [a, b] = [lookedAt(from, floorY), lookedAt(to, floorY)];
  const turn = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
  const [yaw, pitch] = [from.yaw + turn * k, from.pitch + (to.pitch - from.pitch) * k];
  const far = a.far * (b.far / a.far) ** k;
  const zoom = (from.zoom ?? 1) * ((to.zoom ?? 1) / (from.zoom ?? 1)) ** k;
  const [x, z] = [a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k];
  return {
    x: x + Math.sin(yaw) * Math.cos(pitch) * far, y: floorY - Math.sin(pitch) * far, z: z + Math.cos(yaw) * Math.cos(pitch) * far,
    yaw, pitch, zoom, sightFrom: to.sightFrom ?? from.sightFrom,
  };
};
