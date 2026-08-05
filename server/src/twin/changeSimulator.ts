export type SimulationAction =
  | 'DELETE_FILE'
  | 'RENAME_FILE'
  | 'DELETE_API'
  | 'RENAME_FUNCTION'
  | 'UPGRADE_REACT'
  | 'UPGRADE_EXPRESS'
  | 'REMOVE_DEPENDENCY'
  | 'SPLIT_MODULE'
  | 'MERGE_MODULES';

export interface SimulationRequest {
  action: SimulationAction;
  target: string;
  parameters?: Record<string, any>;
}

export interface SimulationResult {
  simulationId: string;
  action: SimulationAction;
  target: string;
  simulatedAt: string;
  status: 'COMPLETED';
}

export class ChangeSimulator {
  static simulateChange(req: SimulationRequest): SimulationResult {
    return {
      simulationId: `sim_${Date.now()}`,
      action: req.action,
      target: req.target,
      simulatedAt: new Date().toISOString(),
      status: 'COMPLETED',
    };
  }
}
