"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RoomManager = void 0;
const uuid_1 = require("uuid");
const GameRoom_1 = require("../game/GameRoom");
class RoomManager {
    rooms = new Map();
    sessionToRoom = new Map();
    playerToSession = new Map();
    findOrCreateRoom() {
        for (const room of this.rooms.values()) {
            if (room.canJoin()) {
                return room;
            }
        }
        return this.createRoom();
    }
    createRoom() {
        const room = new GameRoom_1.GameRoom((roomId) => this.onRoomEmpty(roomId));
        this.rooms.set(room.id, room);
        console.log(`[RoomManager] Created room ${room.id}`);
        return room;
    }
    joinRoom(sendFn) {
        const room = this.findOrCreateRoom();
        const playerId = (0, uuid_1.v4)();
        const sessionToken = (0, uuid_1.v4)();
        room.addClient(playerId, sessionToken, sendFn);
        this.sessionToRoom.set(sessionToken, { roomId: room.id, playerId });
        this.playerToSession.set(playerId, sessionToken);
        console.log(`[RoomManager] Player ${playerId} joined room ${room.id} (${room.getPlayerCount()} players)`);
        return { roomId: room.id, playerId, sessionToken };
    }
    getRoom(roomId) {
        return this.rooms.get(roomId);
    }
    getRoomBySession(sessionToken) {
        const data = this.sessionToRoom.get(sessionToken);
        if (!data)
            return null;
        const room = this.rooms.get(data.roomId);
        if (!room)
            return null;
        return { room, playerId: data.playerId };
    }
    disconnectPlayer(playerId) {
        const sessionToken = this.playerToSession.get(playerId);
        if (!sessionToken)
            return;
        const data = this.sessionToRoom.get(sessionToken);
        if (!data)
            return;
        const room = this.rooms.get(data.roomId);
        if (room) {
            room.removeClient(playerId);
        }
    }
    reconnectPlayer(sessionToken, sendFn) {
        const data = this.sessionToRoom.get(sessionToken);
        if (!data)
            return null;
        const room = this.rooms.get(data.roomId);
        if (!room)
            return null;
        const success = room.reconnectClient(data.playerId, sendFn);
        if (!success)
            return null;
        return { roomId: data.roomId, playerId: data.playerId };
    }
    onRoomEmpty(roomId) {
        const room = this.rooms.get(roomId);
        if (!room)
            return;
        // Clean up session mappings for this room
        for (const [token, data] of this.sessionToRoom) {
            if (data.roomId === roomId) {
                this.playerToSession.delete(data.playerId);
                this.sessionToRoom.delete(token);
            }
        }
        this.rooms.delete(roomId);
        console.log(`[RoomManager] Room ${roomId} removed (empty)`);
    }
    getStats() {
        const roomDetails = Array.from(this.rooms.values()).map(r => ({
            id: r.id,
            state: r.getRoomState(),
            players: r.getPlayerCount(),
        }));
        return {
            totalRooms: this.rooms.size,
            totalPlayers: this.sessionToRoom.size,
            roomDetails,
        };
    }
}
exports.RoomManager = RoomManager;
//# sourceMappingURL=RoomManager.js.map