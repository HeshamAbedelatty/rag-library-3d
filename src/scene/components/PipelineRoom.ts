import * as THREE from 'three';
import { STATION_POS, VECTOR_SPACE } from '../layout';
import { htmlLabel } from '../htmlLabels';

interface Lane {
  z: number;
  color: number;
  label: string;
}

const LANES: Lane[] = [
  { z: STATION_POS.intake.z, color: 0x0f766e, label: 'INDEXING' },
  { z: STATION_POS.question.z, color: 0xd97706, label: 'QUERY' },
];

/** Flat floor arrow pointing +x, tinted per lane. */
function floorArrow(color: number): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, -0.22);
  shape.lineTo(0.1, -0.22);
  shape.lineTo(0.1, -0.38);
  shape.lineTo(0.6, 0);
  shape.lineTo(0.1, 0.38);
  shape.lineTo(0.1, 0.22);
  shape.lineTo(-0.55, 0.22);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
}

/**
 * The pipeline stage: a neutral floor, two coloured lanes with direction
 * arrows, lane titles, and the platform that gives the vector space its
 * own clear area behind the indexing lane. No furniture or decoration.
 */
export class PipelineRoom {
  readonly group = new THREE.Group();

  constructor() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 26),
      new THREE.MeshStandardMaterial({ color: 0xeceae4, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.02, -1);
    floor.receiveShadow = true;
    this.group.add(floor);

    const grid = new THREE.GridHelper(34, 34, 0xcfc9bd, 0xdcd6c9);
    const gridMaterial = grid.material as THREE.Material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.5;
    grid.position.set(0, 0.005, -1);
    this.group.add(grid);

    for (const lane of LANES) {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 3.0),
        new THREE.MeshBasicMaterial({
          color: lane.color,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
        })
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.02, lane.z);
      this.group.add(strip);

      const title = htmlLabel(lane.label, 'hl-lane');
      title.element.style.color = `#${lane.color.toString(16).padStart(6, '0')}`;
      title.position.set(-12.6, 3.6, lane.z);
      this.group.add(title);

      // Direction arrows between consecutive stations on this lane.
      const xs =
        lane.z < 0
          ? [-6.75, -2.25]
          : [-6.75, 0, 6.75];
      for (const x of xs) {
        const arrow = floorArrow(lane.color);
        arrow.position.set(x, 0.045, lane.z);
        this.group.add(arrow);
      }
    }

    // Short floor arrows linking the shared VECTOR DB to each lane, so the
    // connection reads even in Overview.
    const dbX = STATION_POS.cabinet.x;
    const toIndexing = floorArrow(0x0f766e);
    toIndexing.rotation.y = Math.PI / 2; // arrow points -z, toward INDEXING
    toIndexing.position.set(dbX, 0.045, STATION_POS.cabinet.z - 1.7);
    const toQuery = floorArrow(0xd97706);
    toQuery.rotation.y = -Math.PI / 2; // arrow points +z, toward QUERY
    toQuery.position.set(dbX, 0.045, STATION_POS.cabinet.z + 1.6);
    this.group.add(toIndexing, toQuery);

    // Platform under the vector space — marks it as its own zone.
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(9.0, 0.22, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 })
    );
    slab.position.set(VECTOR_SPACE.center.x, 0.11, VECTOR_SPACE.center.z);
    slab.receiveShadow = true;
    slab.castShadow = true;
    this.group.add(slab);
  }
}
