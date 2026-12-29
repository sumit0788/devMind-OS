/**
 * DevMind OS Real Intelligence API Client
 * Interacts with backend REST services for AST parsing, vector RAG search, 
 * multi-agent swarms, security scanning, digital twin simulation, and AI Radar.
 */

import { API_BASE_URL } from '../config/apiConfig';

const API_BASE = API_BASE_URL;

export class DevMindApi {
  private static async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = localStorage.getItem('devmind_access_token');
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(`${API_BASE}${endpoint}`, {
      credentials: 'include',
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP Error ${response.status}`);
    }

    const json = await response.json();
    return json.data as T;
  }

  // 1. Repository Intelligence & AST & AI Radar
  static async getRepoStats(repoId = 'devmind-os-main') {
    return this.request<{ scanResult: any; detection: any }>(`/intelligence/${repoId}/stats`);
  }

  static async getAIRadarReport() {
    return this.request<any>('/intelligence/radar/report');
  }

  static async triggerRepoScan(repositoryId: string, repoUrl: string) {
    return this.request<{ jobId: string; repositoryId: string; status: string }>('/intelligence/scan', {
      method: 'POST',
      body: JSON.stringify({ repositoryId, repoUrl }),
    });
  }

  static async parseFileAst(filePath?: string) {
    const query = filePath ? `?filePath=${encodeURIComponent(filePath)}` : '';
    return this.request<any>(`/intelligence/ast/parse${query}`);
  }

  static async getArchitectureGraph() {
    return this.request<{ architecture: any; dependencies: any }>('/intelligence/architecture/graph');
  }

  // 2. AI Reasoning & RAG
  static async askQuestion(question: string) {
    return this.request<any>('/reasoning/ask', {
      method: 'POST',
      body: JSON.stringify({ question }),
    });
  }

  static async searchSemanticCode(query: string) {
    return this.request<{ query: string; totalMatches: number; matches: any[] }>('/reasoning/search', {
      method: 'POST',
      body: JSON.stringify({ query }),
    });
  }

  static async explainCode(targetPath: string, symbolName?: string) {
    return this.request<any>('/reasoning/explain', {
      method: 'POST',
      body: JSON.stringify({ targetPath, symbolName }),
    });
  }

  static async analyzeImpact(targetFilePath: string) {
    return this.request<any>('/reasoning/impact', {
      method: 'POST',
      body: JSON.stringify({ targetFilePath }),
    });
  }

  static async generateDocs() {
    return this.request<any>('/reasoning/generate-docs', {
      method: 'POST',
    });
  }

  // 3. Multi-Agent Swarm System
  static async dispatchAgentPrompt(prompt: string, context?: any) {
    return this.request<any>('/agents/dispatch', {
      method: 'POST',
      body: JSON.stringify({ prompt, context }),
    });
  }

  static async listAgents() {
    return this.request<any[]>('/agents/list');
  }

  static async getAgentHistory() {
    return this.request<any[]>('/agents/history');
  }

  // 4. Enterprise Security & Quality
  static async getSecurityReport(repoId = 'devmind-os-main') {
    return this.request<any>(`/enterprise/${repoId}/security`);
  }

  static async getQualityReport(repoId = 'devmind-os-main') {
    return this.request<any>(`/enterprise/${repoId}/quality`);
  }

  static async getPerformanceReport(repoId = 'devmind-os-main') {
    return this.request<any>(`/enterprise/${repoId}/performance`);
  }

  static async getDevOpsReport(repoId = 'devmind-os-main') {
    return this.request<any>(`/enterprise/${repoId}/devops`);
  }

  static async getMonitoringStatus() {
    return this.request<any>('/enterprise/monitoring/status');
  }

  // 5. Software Digital Twin
  static async simulateTwinChange(action: string, target: string) {
    return this.request<any>('/twin/simulate', {
      method: 'POST',
      body: JSON.stringify({ action, target }),
    });
  }

  static async getDigitalTwinGraph(repoId = 'devmind-os-main') {
    return this.request<any>(`/twin/${repoId}/graph`);
  }

  static async generateDigitalTwinReport(target: string, action: string) {
    return this.request<any>('/twin/report', {
      method: 'POST',
      body: JSON.stringify({ target, action }),
    });
  }
}
