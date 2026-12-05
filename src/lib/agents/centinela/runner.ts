import { HseqSentinelAgent } from './index';

async function main() {
  console.log('🛡️  Ejecutando Agente Centinela HSEQ (Modo Directo)...');
  const res = await HseqSentinelAgent.runFleetAudit();

  console.log('\n📊 RESULTADOS DE LA AUDITORÍA DE FLOTA:');
  console.log(`- Estado general: ${res.success ? 'CONFORME' : 'CON OBSERVACIONES'}`);
  console.log(`- Resumen: ${res.summary}`);

  if (res.data) {
    console.log(`- Vehículos inspeccionados: ${res.data.vehiculosInspeccionados}`);
    console.log(`- Bloqueos de seguridad activos: ${res.data.bloqueosAplicados}`);
    console.log(`- Alertas generadas: ${res.data.alertasGeneradas}`);

    if (res.data.ticketsMantenimientoSugeridos.length > 0) {
      console.log('\n🔧 TICKETS DE MANTENIMIENTO ENVIADOS A MANTOIA:');
      for (const t of res.data.ticketsMantenimientoSugeridos) {
        console.log(`  • [${t.prioridad}] ${t.placa} -> ${t.causaFalla} (${t.tipo})`);
      }
    }
  }
}

main()
  .catch((e) => {
    console.error('Error en ejecución del Agente Centinela:', e);
    process.exit(1);
  })
  .finally(() => {
    process.exit(0);
  });

