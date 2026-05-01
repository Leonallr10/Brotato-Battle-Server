import { v4 as uuidv4 } from 'uuid';
import { GameRoom } from '../game/GameRoom';
import { ServerMessage } from '../types/messages';

export interface JoinResult {
  roomId: string;
  playerId: string;
  sessionToken: string;
}

export class RoomManager {
  private rooms: Map<string, GameRoom> = new Map();
  private sessionToRoom: Map<string, { roomId: string; playerId: string }> = new Map();
  private playerToSession: Map<string, string> = new Map();

  findOrCreateRoom(): GameRoom {
    for (const room of this.rooms.values()) {
      if (room.canJoin()) {
        return room;
      }
    }
    return this.createRoom();
  }

  private createRoom(): GameRoom {
    const room = new GameRoom((roomId) => this.onRoomEmpty(roomId));
    this.rooms.set(room.id, room);
    console.log(`[RoomManager] Created room ${room.id}`);
    return room;
  }

  joinRoom(sendFn: (msg: ServerMessage) => void): JoinResult {
    const room = this.findOrCreateRoom();
    const playerId = uuidv4();
    const sessionToken = uuidv4();

    room.addClient(playerId, sessionToken, sendFn);
    this.sessionToRoom.set(sessionToken, { roomId: room.id, playerId });
    this.playerToSession.set(playerId, sessionToken);

    console.log(`[RoomManager] Player ${playerId} joined room ${room.id} (${room.getPlayerCount()} players)`);

    return { roomId: room.id, playerId, sessionToken };
  }

  getRoom(roomId: string): GameRoom | undefined {
    return this.rooms.get(roomId);
  }

  getRoomBySession(sessionToken: string): { room: GameRoom; playerId: string } | null {
    const data = this.sessionToRoom.get(sessionToken);
    if (!data) return null;

    const room = this.rooms.get(data.roomId);
    if (!room) return null;

    return { room, playerId: data.playerId };
  }

  disconnectPlayer(playerId: string): void {
    const sessionToken = this.playerToSession.get(playerId);
    if (!sessionToken) return;

    const data = this.sessionToRoom.get(sessionToken);
    if (!data) return;

    const room = this.rooms.get(data.roomId);
    if (room) {
      room.removeClient(playerId);
    }
  }

  reconnectPlayer(sessionToken: string, sendFn: (msg: ServerMessage) => void): { roomId: string; playerId: string } | null {
    const data = this.sessionToRoom.get(sessionToken);
    if (!data) return null;

    const room = this.rooms.get(data.roomId);
    if (!room) return null;

    const success = room.reconnectClient(data.playerId, sendFn);
    if (!success) return null;

    return { roomId: data.roomId, playerId: data.playerId };
  }

  private onRoomEmpty(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;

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

  getStats(): { totalRooms: number; totalPlayers: number; roomDetails: object[] } {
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
