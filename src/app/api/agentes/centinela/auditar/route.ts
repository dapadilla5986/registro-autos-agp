import { NextResponse } from 'next/server';
import { HseqSentinelAgent } from '@/lib/agents/centinela';
import { errorInterno } from '@/lib/api';

export async function POST() {
  try {
    const result = await HseqSentinelAgent.runFleetAudit();
    return NextResponse.json(result);
  } catch (error) {
    return errorInterno('Error en auditoría centinela', error);
  }
}
