import { Vec2 } from '../types/messages';
import { CONFIG } from '../config';

interface SpatialEntity {
  id: string;
  position: Vec2;
  radius: number;
}

export class SpatialHashGrid {
  private cellSize: number;
  private grid: Map<string, Set<string>> = new Map();
  private entityPositions: Map<string, Vec2> = new Map();

  constructor(cellSize: number = CONFIG.physics.spatialGridCellSize) {
    this.cellSize = cellSize;
  }

  private getKey(x: number, y: number): string {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    return `${cx},${cy}`;
  }

  clear(): void {
    this.grid.clear();
    this.entityPositions.clear();
  }

  insert(entity: SpatialEntity): void {
    const key = this.getKey(entity.position.x, entity.position.y);
    if (!this.grid.has(key)) {
      this.grid.set(key, new Set());
    }
    this.grid.get(key)!.add(entity.id);
    this.entityPositions.set(entity.id, entity.position);
  }

  queryRadius(center: Vec2, radius: number): string[] {
    const results: string[] = [];
    const minCx = Math.floor((center.x - radius) / this.cellSize);
    const maxCx = Math.floor((center.x + radius) / this.cellSize);
    const minCy = Math.floor((center.y - radius) / this.cellSize);
    const maxCy = Math.floor((center.y + radius) / this.cellSize);

    const radiusSq = radius * radius;

    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cy = minCy; cy <= maxCy; cy++) {
        const key = `${cx},${cy}`;
        const cell = this.grid.get(key);
        if (!cell) continue;

        for (const entityId of cell) {
          const pos = this.entityPositions.get(entityId);
          if (!pos) continue;

          const dx = pos.x - center.x;
          const dy = pos.y - center.y;
          if (dx * dx + dy * dy <= radiusSq) {
            results.push(entityId);
          }
        }
      }
    }

    return results;
  }
}

export interface CollisionResult {
  entityAId: string;
  entityBId: string;
  overlap: number;
}

export class PhysicsSystem {
  private spatialGrid: SpatialHashGrid;

  constructor() {
    this.spatialGrid = new SpatialHashGrid();
  }

  rebuildGrid(entities: SpatialEntity[]): void {
    this.spatialGrid.clear();
    for (const entity of entities) {
      this.spatialGrid.insert(entity);
    }
  }

  queryNearby(center: Vec2, radius: number): string[] {
    return this.spatialGrid.queryRadius(center, radius);
  }

  checkCircleCollision(
    posA: Vec2, radiusA: number,
    posB: Vec2, radiusB: number
  ): { colliding: boolean; overlap: number } {
    const dx = posB.x - posA.x;
    const dy = posB.y - posA.y;
    const distSq = dx * dx + dy * dy;
    const minDist = radiusA + radiusB;

    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      return { colliding: true, overlap: minDist - dist };
    }
    return { colliding: false, overlap: 0 };
  }

  static distance(a: Vec2, b: Vec2): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  static distanceSq(a: Vec2, b: Vec2): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return dx * dx + dy * dy;
  }

  static normalize(v: Vec2): Vec2 {
    const mag = Math.sqrt(v.x * v.x + v.y * v.y);
    if (mag === 0) return { x: 0, y: 0 };
    return { x: v.x / mag, y: v.y / mag };
  }

  static direction(from: Vec2, to: Vec2): Vec2 {
    return PhysicsSystem.normalize({ x: to.x - from.x, y: to.y - from.y });
  }
}
