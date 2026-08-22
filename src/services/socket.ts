import { io, Socket } from 'socket.io-client';
import { BACKEND_URL } from '../config/apiConfig';

const SOCKET_URL = BACKEND_URL;

class SocketService {
  private socket: Socket | null = null;

  public connect(): Socket {
    if (!this.socket) {
      this.socket = io(SOCKET_URL, {
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });

      this.socket.on('connect', () => {
        console.log('[DevMind OS Telemetry] Socket.IO Connected:', this.socket?.id);
      });

      this.socket.on('disconnect', () => {
        console.log('[DevMind OS Telemetry] Socket.IO Disconnected');
      });
    }

    return this.socket;
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  public joinProject(projectId: string): void {
    this.connect().emit('join_project', projectId);
  }

  public joinRepoScan(repositoryId: string): void {
    this.connect().emit('join_repo_scan', repositoryId);
  }

  public askReasoningQuestion(question: string, repositoryId?: string): void {
    this.connect().emit('ask_reasoning_question', { question, repositoryId });
  }

  public dispatchMultiAgentPrompt(prompt: string): void {
    this.connect().emit('dispatch_multi_agent_prompt', { prompt });
  }

  public executeTwinSimulation(action: string, target: string): void {
    this.connect().emit('execute_twin_simulation', { action, target });
  }
}

export const socketService = new SocketService();
