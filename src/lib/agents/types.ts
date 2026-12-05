export type VehicleTypology = 'AUTOMOVIL' | 'KANGOO' | 'PLATON' | 'FURGON' | 'CARPA';

export type DamageCode = 'R' | 'G' | 'A' | 'T' | 'M' | 'PS' | 'O';

export interface DamageDefinition {
  code: DamageCode;
  label: string;
  description: string;
  defaultSeverity: 'LEVE' | 'MODERADO' | 'GRAVE';
}

export const DAMAGE_DEFINITIONS: Record<DamageCode, DamageDefinition> = {
  R: { code: 'R', label: 'Rayón', description: 'Rayón superficial o profundo en pintura o lámina', defaultSeverity: 'LEVE' },
  G: { code: 'G', label: 'Golpe', description: 'Impacto visible con deformación de material', defaultSeverity: 'MODERADO' },
  A: { code: 'A', label: 'Abolladura', description: 'Sumido o doblado de chapa sin rotura', defaultSeverity: 'MODERADO' },
  T: { code: 'T', label: 'Roto', description: 'Vidrio, farola, espejo o fibra partida/agrietada', defaultSeverity: 'GRAVE' },
  M: { code: 'M', label: 'Manchado', description: 'Pintura manchada, decolorada o con químico', defaultSeverity: 'LEVE' },
  PS: { code: 'PS', label: 'Pintura salteada', description: 'Desprendimiento de laca o capa de pintura', defaultSeverity: 'LEVE' },
  O: { code: 'O', label: 'Otro', description: 'Cualquier otra novedad visual exterior no listada', defaultSeverity: 'LEVE' },
};

export interface AgentExecutionResult<T = unknown> {
  success: boolean;
  agentName: string;
  timestamp: string;
  summary: string;
  data?: T;
  alerts?: string[];
  blockTriggered?: boolean;
}

