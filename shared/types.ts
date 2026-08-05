export interface DevMindTelemetry {
 timestamp: string;
 version: string;
 status: 'healthy' | 'degraded' | 'unhealthy';
}
