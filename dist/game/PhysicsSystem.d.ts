import { Vec2 } from '../types/messages';
interface SpatialEntity {
    id: string;
    position: Vec2;
    radius: number;
}
export declare class SpatialHashGrid {
    private cellSize;
    private grid;
    private entityPositions;
    constructor(cellSize?: number);
    private getKey;
    clear(): void;
    insert(entity: SpatialEntity): void;
    queryRadius(center: Vec2, radius: number): string[];
}
export interface CollisionResult {
    entityAId: string;
    entityBId: string;
    overlap: number;
}
export declare class PhysicsSystem {
    private spatialGrid;
    constructor();
    rebuildGrid(entities: SpatialEntity[]): void;
    queryNearby(center: Vec2, radius: number): string[];
    checkCircleCollision(posA: Vec2, radiusA: number, posB: Vec2, radiusB: number): {
        colliding: boolean;
        overlap: number;
    };
    static distance(a: Vec2, b: Vec2): number;
    static distanceSq(a: Vec2, b: Vec2): number;
    static normalize(v: Vec2): Vec2;
    static direction(from: Vec2, to: Vec2): Vec2;
}
export {};
//# sourceMappingURL=PhysicsSystem.d.ts.map