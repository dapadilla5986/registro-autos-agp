import { CoordinatorAgent } from '../src/lib/agents/coordinator';
import { VehicleProfileAgent } from '../src/lib/agents/perfilador';
import { DamageVisionAgent } from '../src/lib/agents/vision';
import { TripDispatchAgent } from '../src/lib/agents/despacho';
import { HseqSentinelAgent } from '../src/lib/agents/centinela';
import { IsoComplianceAgent } from '../src/lib/agents/iso';
import { ConversationalDispatchAgent } from '../src/lib/agents/conversacional';
import { prisma } from '../src/lib/prisma';

async function runFullVerificationSuite() {
  console.log('═══════════════════════════════════════════════════════════════════════');
  console.log('   PRUEBA INTEGRAL Y FORENSE: SISTEMA AGÉNTICO VEHICULAR (GRUPO AGP)   ');
  console.log('═══════════════════════════════════════════════════════════════════════\n');

  let passedTests = 0;
  let totalTests = 7;

  // TEST 1: VehicleProfileAgent (Resolución por QR y validación de conductor)
  try {
    console.log('🧪 TEST 1: VehicleProfileAgent (Resolución QR & Licencias)');
    const res = await VehicleProfileAgent.resolveProfile({ qrToken: 'AGP-VEH-WLM452' });
    if (res.success && res.data?.plantillaVisual.tipo === 'AUTOMOVIL') {
      console.log('   ✅ PASS: QR decodificado y plantilla AUTOMOVIL asignada correctamente.');
      passedTests++;
    } else {
      console.log('   ❌ FAIL:', res.summary);
    }
  } catch (e) {
    console.log('   ❌ EXCEPTION:', e);
  }

  // TEST 2: DamageVisionAgent (Control de Odómetro y Daños 2D)
  try {
    console.log('\n🧪 TEST 2: DamageVisionAgent (Odómetro & Análisis Diferencial)');
    const v = await prisma.vehiculo.findUnique({ where: { placa: 'WLM-452' } });
    const res = await DamageVisionAgent.analyzeInspection({
      vehiculoPlaca: 'WLM-452',
      kilometrajeReportado: (v?.kilometrajeActual || 42400) + 25,
      danosMarcados: [
        { tipoCodigo: 'R', coordX: 42.5, coordY: 65.0, vista: 'VISTA_1', descripcion: 'Rayón preexistente' },
        { tipoCodigo: 'G', coordX: 80.0, coordY: 20.0, vista: 'VISTA_2', descripcion: 'Golpe nuevo en bomper' },
      ],
    });
    if (res.success && res.data?.danosPreexistentesTotal === 1 && res.data?.danosNuevosTotal === 1) {
      console.log('   ✅ PASS: Diferenciación exacta (1 preexistente vs 1 nuevo daño).');
      passedTests++;
    } else {
      console.log('   ❌ FAIL:', res.summary);
    }
  } catch (e) {
    console.log('   ❌ EXCEPTION:', e);
  }

  // TEST 3: TripDispatchAgent (Regla ISO 1.4: Abortar si novedad compromete seguridad)
  try {
    console.log('\n🧪 TEST 3: TripDispatchAgent (Regla ISO 1.4: Prevención de Riesgos)');
    const cond = await prisma.conductor.findFirst();
    const resRiesgo = await TripDispatchAgent.registrarSalida({
      vehiculoPlaca: 'WLM-452',
      conductorId: cond!.id,
      puntoInicial: 'Sede Principal',
      puntoEntrega: 'Fontibón',
      puntoFinal: 'Sede Principal',
      novedadesInicio: 'Fuga severa de líquido de frenos en llanta delantera',
    });
    if (!resRiesgo.success && resRiesgo.blockTriggered) {
      console.log('   ✅ PASS: Despacho abortado y vehículo bloqueado ante novedad de seguridad.');
      // Restaurar estado
      await HseqSentinelAgent.desbloquearVehiculo('WLM-452', 'Prueba de seguridad concluida', 'Test Runner');
      passedTests++;
    } else {
      console.log('   ❌ FAIL: No se activó el bloqueo preventivo.');
    }
  } catch (e) {
    console.log('   ❌ EXCEPTION:', e);
  }

  // TEST 4: HseqSentinelAgent (Auditoría Integral de Flota)
  try {
    console.log('\n🧪 TEST 4: HseqSentinelAgent (Auditoría Integral de Seguridad)');
    const audit = await HseqSentinelAgent.runFleetAudit();
    if (audit.success && audit.data) {
      console.log(`   ✅ PASS: Auditoría ejecutada sobre ${audit.data.vehiculosInspeccionados} vehículos.`);
      passedTests++;
    } else {
      console.log('   ❌ FAIL:', audit.summary);
    }
  } catch (e) {
    console.log('   ❌ EXCEPTION:', e);
  }

  // TEST 5: IsoComplianceAgent (Generación XLSX V1.00 & V4.00)
  try {
    console.log('\n🧪 TEST 5: IsoComplianceAgent (Generación XLSX Original)');
    const expV1 = await IsoComplianceAgent.exportarControlAsignacion();
    const entrega = await prisma.entregaRecepcion.findFirst();
    const expV4 = await IsoComplianceAgent.exportarEntregaRecepcion(entrega!.id);
    if (expV1.success && expV4.success && expV4.data!.buffer.length > 4000000) {
      console.log(`   ✅ PASS: Libros generados fidedignamente (V1.00: ${expV1.data?.buffer.length}b, V4.00: ${expV4.data?.buffer.length}b).`);
      passedTests++;
    } else {
      console.log('   ❌ FAIL en generación Excel');
    }
  } catch (e) {
    console.log('   ❌ EXCEPTION:', e);
  }

  // TEST 6: ConversationalDispatchAgent (Procesamiento NLP Tipo WhatsApp)
  try {
    console.log('\n🧪 TEST 6: ConversationalDispatchAgent (NLP Tipo WhatsApp)');
    const chat = await ConversationalDispatchAgent.procesarMensaje({
      mensaje: 'Consultar estado del furgon SZO-715',
    });
    if (chat.success && chat.data?.intencionDetectada === 'CONSULTAR_ESTADO') {
      console.log('   ✅ PASS: Intención detectada y respuesta contextual emitida.');
      passedTests++;
    } else {
      console.log('   ❌ FAIL:', chat.summary);
    }
  } catch (e) {
    console.log('   ❌ EXCEPTION:', e);
  }

  // TEST 7: CoordinatorAgent (Orquestador Multi-Agente Swarm)
  try {
    console.log('\n🧪 TEST 7: CoordinatorAgent (Métricas Globales Swarm)');
    const swarm = await CoordinatorAgent.obtenerEstadoEquipoAgentes();
    if (swarm.agentes.length === 5 && swarm.metricas.totalVehiculos === 5) {
      console.log(`   ✅ PASS: Swarm coordinado con ${swarm.agentes.length} agentes activos.`);
      passedTests++;
    } else {
      console.log('   ❌ FAIL en estado del coordinador');
    }
  } catch (e) {
    console.log('   ❌ EXCEPTION:', e);
  }

  console.log('\n═══════════════════════════════════════════════════════════════════════');
  console.log(`   CALIFICACIÓN FINAL: ${passedTests}/${totalTests} PRUEBAS SUPERADAS (${Math.round((passedTests/totalTests)*100)}%)   `);
  console.log('═══════════════════════════════════════════════════════════════════════');
}

runFullVerificationSuite()
  .catch(console.error)
  .finally(() => process.exit(0));
