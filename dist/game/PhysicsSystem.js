"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PhysicsSystem = exports.SpatialHashGrid = void 0;
const config_1 = require("../config");
class SpatialHashGrid {
    cellSize;
    grid = new Map();
    entityPositions = new Map();
    constructor(cellSize = config_1.CONFIG.physics.spatialGridCellSize) {
        this.cellSize = cellSize;
    }
    getKey(x, y) {
        const cx = Math.floor(x / this.cellSize);
        const cy = Math.floor(y / this.cellSize);
        return `${cx},${cy}`;
    }
    clear() {
        this.grid.clear();
        this.entityPositions.clear();
    }
    insert(entity) {
        const key = this.getKey(entity.position.x, entity.position.y);
        if (!this.grid.has(key)) {
            this.grid.set(key, new Set());
        }
        this.grid.get(key).add(entity.id);
        this.entityPositions.set(entity.id, entity.position);
    }
    queryRadius(center, radius) {
        const results = [];
        const minCx = Math.floor((center.x - radius) / this.cellSize);
        const maxCx = Math.floor((center.x + radius) / this.cellSize);
        const minCy = Math.floor((center.y - radius) / this.cellSize);
        const maxCy = Math.floor((center.y + radius) / this.cellSize);
        const radiusSq = radius * radius;
        for (let cx = minCx; cx <= maxCx; cx++) {
            for (let cy = minCy; cy <= maxCy; cy++) {
                const key = `${cx},${cy}`;
                const cell = this.grid.get(key);
                if (!cell)
                    continue;
                for (const entityId of cell) {
                    const pos = this.entityPositions.get(entityId);
                    if (!pos)
                        continue;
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
exports.SpatialHashGrid = SpatialHashGrid;
class PhysicsSystem {
    spatialGrid;
    constructor() {
        this.spatialGrid = new SpatialHashGrid();
    }
    rebuildGrid(entities) {
        this.spatialGrid.clear();
        for (const entity of entities) {
            this.spatialGrid.insert(entity);
        }
    }
    queryNearby(center, radius) {
        return this.spatialGrid.queryRadius(center, radius);
    }
    checkCircleCollision(posA, radiusA, posB, radiusB) {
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
    static distance(a, b) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        return Math.sqrt(dx * dx + dy * dy);
    }
    static distanceSq(a, b) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        return dx * dx + dy * dy;
    }
    static normalize(v) {
        const mag = Math.sqrt(v.x * v.x + v.y * v.y);
        if (mag === 0)
            return { x: 0, y: 0 };
        return { x: v.x / mag, y: v.y / mag };
    }
    static direction(from, to) {
        return PhysicsSystem.normalize({ x: to.x - from.x, y: to.y - from.y });
    }
}
exports.PhysicsSystem = PhysicsSystem;
//# sourceMappingURL=PhysicsSystem.js.map