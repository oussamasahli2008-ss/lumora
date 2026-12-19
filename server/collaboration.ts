import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { validateDesignDocument } from '../src/lib/design';
import type { DesignDocument } from '../src/lib/design';
import { getAuthContextFromCookies } from './accountRoutes';
import { JsonStore } from './store';

interface ClientState {
  userId: string;
  name: string;
}

type CollaborationMessage =
  | { type: 'document:update'; document: unknown }
  | { type: 'presence:update'; name?: unknown };

function send(socket: WebSocket, payload: Record<string, unknown>) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(payload));
}

export function createCollaborationServer(server: HttpServer, store: JsonStore): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/api/collaboration', maxPayload: 20 * 1024 * 1024 });
  const rooms = new Map<string, Set<WebSocket>>();
  const states = new Map<WebSocket, ClientState>();

  const broadcastPresence = (projectId: string) => {
    const room = rooms.get(projectId);
    if (!room) return;
    const users = Array.from(room).map((socket) => states.get(socket)).filter((state): state is ClientState => Boolean(state));
    for (const socket of room) send(socket, { type: 'presence:list', users });
  };

  wss.on('connection', (socket, request) => {
    void (async () => {
      const url = new URL(request.url || '', 'http://localhost');
      const projectId = url.searchParams.get('projectId') || '';
      const origin = request.headers.origin;
      if (origin && origin !== `http://${request.headers.host}` && origin !== `https://${request.headers.host}`) {
        socket.close(1008, 'Origin not allowed');
        return;
      }
      const context = await getAuthContextFromCookies(request.headers.cookie, store);
      if (!context || !projectId) {
        socket.close(1008, 'Authentication required');
        return;
      }
      const data = await store.readData();
      const project = data.projects.find((candidate) => candidate.id === projectId && candidate.userId === context.user.id);
      if (!project) {
        socket.close(1008, 'Project not found');
        return;
      }

      const state: ClientState = { userId: context.user.id, name: context.user.name };
      states.set(socket, state);
      const room = rooms.get(projectId) ?? new Set<WebSocket>();
      room.add(socket);
      rooms.set(projectId, room);
      send(socket, { type: 'document:load', document: project.document });
      broadcastPresence(projectId);

      socket.on('message', (raw) => {
        void (async () => {
          let message: CollaborationMessage;
          try {
            message = JSON.parse(raw.toString()) as CollaborationMessage;
          } catch {
            send(socket, { type: 'error', error: 'Invalid collaboration message.' });
            return;
          }
          if (message.type === 'presence:update') {
            if (typeof message.name === 'string' && message.name.trim()) {
              state.name = message.name.trim().slice(0, 120);
              broadcastPresence(projectId);
            }
            return;
          }
          if (message.type !== 'document:update') return;

          let incoming: DesignDocument;
          try {
            incoming = validateDesignDocument(message.document);
          } catch {
            send(socket, { type: 'error', error: 'Invalid design document.' });
            return;
          }
          const currentData = await store.readData();
          const currentProject = currentData.projects.find((candidate) => candidate.id === projectId && candidate.userId === context.user.id);
          if (!currentProject) {
            socket.close(1008, 'Project not found');
            return;
          }
          if (incoming.updatedAt < currentProject.document.updatedAt) {
            send(socket, { type: 'document:conflict', document: currentProject.document });
            return;
          }
          const updated = { ...incoming };
          const persisted = await store.update((current) => {
            const target = current.projects.find((candidate) => candidate.id === projectId && candidate.userId === context.user.id);
            if (!target) return false;
            target.document = updated;
            target.updatedAt = updated.updatedAt;
            return true;
          });
          if (!persisted) {
            socket.close(1008, 'Project not found');
            return;
          }
          for (const peer of room) {
            if (peer !== socket) send(peer, { type: 'document:update', document: updated });
          }
        })().catch(() => socket.close(1011, 'Collaboration update failed'));
      });

      socket.on('close', () => {
        states.delete(socket);
        const currentRoom = rooms.get(projectId);
        currentRoom?.delete(socket);
        if (currentRoom?.size === 0) rooms.delete(projectId);
        broadcastPresence(projectId);
      });
    })().catch(() => socket.close(1011, 'Collaboration connection failed'));
  });

  return wss;
}
