import { sembrarRevision } from './seed-revision';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Poblando base de datos inicial de Grupo AGP...');

  // Este seed BORRA todas las tablas: nunca en producción salvo que se fuerce a propósito.
  if (process.env.NODE_ENV === 'production' && process.env.SEED_FORZAR !== 'si') {
    throw new Error('Seed bloqueado en producción (borra todos los datos). Use SEED_FORZAR=si solo si está seguro.');
  }

  // Limpiar datos previos (los hijos primero: Vehiculo usa onDelete: Restrict)
  await prisma.auditLog.deleteMany();
  await prisma.revisionMensualItem.deleteMany();
  await prisma.revisionMensual.deleteMany();
  await prisma.fichaRevisionItem.deleteMany();
  await prisma.alertaHseq.deleteMany();
  await prisma.danoExterior.deleteMany();
  await prisma.asignacionRecorrido.deleteMany();
  await prisma.checklistElementosMinimos.deleteMany();
  await prisma.checklistChips.deleteMany();
  await prisma.checklistDocumentos.deleteMany();
  await prisma.entregaRecepcion.deleteMany();
  await prisma.conductor.deleteMany();
  await prisma.vehiculo.deleteMany();

  // 1. Conductores Autorizados (Nómina Oficial Grupo AGP)
  const listaConductoresOficiales = [
    { nombres: 'Liliana Chaves' },
    { nombres: 'Andres Guerrero' },
    { nombres: 'Walter Aleman' },
    { nombres: 'Jonathan Gonzalez' },
    { nombres: 'Jhon Cruz' },
    { nombres: 'Camilo Benitez' },
    { nombres: 'Bertulfo Lerma' },
    { nombres: 'Alejandro Perez' },
    { nombres: 'Victor Ramirez' },
    { nombres: 'Mauricio Mantilla' },
    { nombres: 'Oscar Parada' },
    { nombres: 'Carlos Parrado' },
    { nombres: 'Juan Ahogado' },
    { nombres: 'Alexander Valasquez' },
    { nombres: 'Christian Piwek' },
    { nombres: 'Douglas Ospina' },
    { nombres: 'Felipe Guerrero' },
    { nombres: 'Kelvis Rumbo' },
    { nombres: 'Cristian Bautista' },
  ];

  for (const c of listaConductoresOficiales) {
    await prisma.conductor.create({
      data: {
        nombres: c.nombres,
        activo: true,
        autorizadoHseq: true,
      },
    });
  }

  const conductor1 = await prisma.conductor.findFirstOrThrow({ where: { nombres: { contains: 'Liliana Chaves' } } });
  const conductor2 = await prisma.conductor.findFirstOrThrow({ where: { nombres: { contains: 'Andres Guerrero' } } });
  const conductor3 = await prisma.conductor.findFirstOrThrow({ where: { nombres: { contains: 'Walter Aleman' } } });
  const jefePlanta = await prisma.conductor.findFirstOrThrow({ where: { nombres: { contains: 'Jonathan Gonzalez' } } });

  console.log(`✅ ${listaConductoresOficiales.length} Conductores creados`);

  // 2. Vehículos de la Flota (5 tipologías de acuerdo con el formato V4.00)
  const vehiculos = [
    {
      placa: 'WLM-452',
      tipoPlantilla: 'AUTOMOVIL',
      marca: 'Chevrolet',
      modelo: '2023',
      clase: 'Automóvil Sedán',
      chasisVin: '9BGKD19X0PG102948',
      motor: 'B12D1-9874102',
      cilindraje: '1200 cc',
      color: 'Gris Plata',
      combustible: 'Corriente',
      tipoEnergia: 'Gasolina',
      kilometrajeActual: 42350,
      propietario: 'AGP REPRESENTACIONES S.A.S.',
      idPropietario: '900.123.456-7',
      fechaCompra: '2023-03-15',
      qrToken: 'AGP-VEH-WLM452',
      habilitadoHseq: true,
    },
    {
      placa: 'FRZ-891',
      tipoPlantilla: 'KANGOO',
      marca: 'Renault',
      modelo: '2024',
      clase: 'Furgoneta Utilitaria',
      chasisVin: '8A1KC0E80PL891023',
      motor: 'K4M-8451092',
      cilindraje: '1600 cc',
      color: 'Blanco Ártico',
      combustible: 'Corriente',
      tipoEnergia: 'Gasolina',
      kilometrajeActual: 28100,
      propietario: 'AGP REPRESENTACIONES S.A.S.',
      idPropietario: '900.123.456-7',
      fechaCompra: '2024-01-20',
      qrToken: 'AGP-VEH-FRZ891',
      habilitadoHseq: true,
    },
    {
      placa: 'THL-304',
      tipoPlantilla: 'PLATON',
      marca: 'Nissan',
      modelo: '2023',
      clase: 'Camioneta Doble Cabina Platón',
      chasisVin: '3N6DD23T5PK304918',
      motor: 'YD25-1092837',
      cilindraje: '2500 cc',
      color: 'Gris Oscuro Metalizado',
      combustible: 'N/A',
      tipoEnergia: 'Diesel',
      kilometrajeActual: 67800,
      propietario: 'AGP REPRESENTACIONES S.A.S.',
      idPropietario: '900.123.456-7',
      fechaCompra: '2023-06-10',
      qrToken: 'AGP-VEH-THL304',
      habilitadoHseq: true,
    },
    {
      placa: 'SZO-715',
      tipoPlantilla: 'FURGON',
      marca: 'Chevrolet NHR',
      modelo: '2022',
      clase: 'Camión Furgón Cerrado',
      chasisVin: '8AGNHR71EPN715092',
      motor: '4JB1-9028371',
      cilindraje: '2800 cc',
      color: 'Blanco',
      combustible: 'N/A',
      tipoEnergia: 'Diesel',
      kilometrajeActual: 115400,
      propietario: 'AGP REPRESENTACIONES S.A.S.',
      idPropietario: '900.123.456-7',
      fechaCompra: '2022-08-05',
      qrToken: 'AGP-VEH-SZO715',
      habilitadoHseq: true,
    },
    {
      placa: 'UYN-928',
      tipoPlantilla: 'CARPA',
      marca: 'Foton Aumark',
      modelo: '2024',
      clase: 'Camión Carpa / Estacas',
      chasisVin: 'LVBV3PBA0PA928301',
      motor: 'ISF2.8-8761234',
      cilindraje: '2800 cc',
      color: 'Azul / Carpa Negra',
      combustible: 'N/A',
      tipoEnergia: 'Diesel',
      kilometrajeActual: 34200,
      propietario: 'AGP REPRESENTACIONES S.A.S.',
      idPropietario: '900.123.456-7',
      fechaCompra: '2024-04-12',
      qrToken: 'AGP-VEH-UYN928',
      habilitadoHseq: true,
    },
  ];

  for (const v of vehiculos) {
    await prisma.vehiculo.create({ data: v });
  }
  console.log('✅ 5 Vehículos oficiales creados para las 5 tipologías');

  // 3. Inspección inicial de entrega para WLM-452 (Automóvil) con daños preexistentes
  const entregaAuto = await prisma.entregaRecepcion.create({
    data: {
      vehiculoPlaca: 'WLM-452',
      quienEntregaId: jefePlanta.id,
      quienRecibeId: conductor1.id,
      fechaEntrega: new Date('2026-10-28T08:00:00Z'),
      kilometraje: 42350,
      tipoEvento: 'ENTREGA',
      observacionesGenerales: 'Entrega de turno matutino. Vehículo en óptimas condiciones mecánicas con leve rayón en puerta trasera derecha.',
      estadoAprobacion: 'APROBADO',
    },
  });

  await prisma.checklistDocumentos.create({
    data: {
      entregaId: entregaAuto.id,
      tarjetaPropiedadEntrega: 'OK',
      tarjetaPropiedadRecibe: 'OK',
      manualVehiculoEntrega: 'OK',
      manualVehiculoRecibe: 'OK',
      soatEntrega: 'OK',
      soatRecibe: 'OK',
      polizaTodoRiesgoEntrega: 'OK',
      polizaTodoRiesgoRecibe: 'OK',
      tecnomecanicaEntrega: 'OK',
      tecnomecanicaRecibe: 'OK',
      revisionGasesEntrega: 'OK',
      revisionGasesRecibe: 'OK',
      picoPlacaSolidarioEntrega: 'NA',
      picoPlacaSolidarioRecibe: 'NA',
      stickerSegurosEntrega: 'OK',
      stickerSegurosRecibe: 'OK',
      observaciones: 'Documentación al día, SOAT vigente hasta Diciembre 2026.',
    },
  });

  await prisma.checklistChips.create({
    data: {
      entregaId: entregaAuto.id,
      chipPeajeEntrega: 'OK',
      chipPeajeRecibe: 'OK',
      chipGasolinaEntrega: 'OK',
      chipGasolinaRecibe: 'OK',
      chipSatelitalEntrega: 'OK',
      chipSatelitalRecibe: 'OK',
      observaciones: 'Chips Flypass y Terpel activos y funcionales.',
    },
  });

  await prisma.checklistElementosMinimos.create({
    data: {
      entregaId: entregaAuto.id,
      cableReinicioEntrega: 'OK',
      cableReinicioRecibe: 'OK',
      extintorEntrega: 'OK',
      extintorRecibe: 'OK',
      gatoHidraulicoEntrega: 'OK',
      gatoHidraulicoRecibe: 'OK',
      linternaEntrega: 'OK',
      linternaRecibe: 'OK',
      llantaRepuestoEntrega: 'OK',
      llantaRepuestoRecibe: 'OK',
      botiquinEntrega: 'OK',
      botiquinRecibe: 'OK',
      observaciones: 'Kit de carretera completo con fecha de recarga de extintor al día.',
    },
  });

  // Daño preexistente en el automóvil
  await prisma.danoExterior.create({
    data: {
      entregaId: entregaAuto.id,
      vehiculoPlaca: 'WLM-452',
      tipoCodigo: 'R',
      nombreCodigo: 'Rayón',
      coordX: 42.5,
      coordY: 65.0,
      vista: 'VISTA_1',
      severidad: 'LEVE',
      esPreexistente: true,
      notas: 'Rayón superficial de 10cm en guardabarro trasero derecho',
    },
  });

  console.log('✅ Inspección de entrega y daños registrados');

  // 4. Asignaciones de Recorrido Históricas y Actuales (Formato V1.00)
  await prisma.asignacionRecorrido.create({
    data: {
      vehiculoPlaca: 'WLM-452',
      conductorId: conductor1.id,
      fecha: new Date('2026-11-04T07:30:00Z'),
      puntoInicial: 'Sede Principal AGP (Bogotá)',
      puntoEntrega: 'Cliente Tecnodiesel (Fontibón)',
      puntoFinal: 'Sede Principal AGP (Bogotá)',
      horaInicio: '08:15',
      horaFin: '11:45',
      kilometrajeInicio: 42350,
      kilometrajeFin: 42385,
      estado: 'FINALIZADO',
      momentoNovedad: 'SIN_NOVEDAD',
      observacionesNovedades: 'Sin novedad. Recorrido fluido y entrega realizada a satisfacción.',
      severidadNovedad: 'SIN_NOVEDAD',
    },
  });

  await prisma.asignacionRecorrido.create({
    data: {
      vehiculoPlaca: 'FRZ-891',
      conductorId: conductor2.id,
      fecha: new Date('2026-11-04T09:00:00Z'),
      puntoInicial: 'Bodega Yumbo',
      puntoEntrega: 'Zona Franca del Pacífico',
      puntoFinal: 'Bodega Yumbo',
      horaInicio: '09:30',
      horaFin: null,
      kilometrajeInicio: 28100,
      kilometrajeFin: null,
      estado: 'EN_CURSO',
      momentoNovedad: 'SIN_NOVEDAD',
      observacionesNovedades: 'Despacho de repuestos de alta precisión en curso.',
      severidadNovedad: 'SIN_NOVEDAD',
    },
  });

  await prisma.asignacionRecorrido.create({
    data: {
      vehiculoPlaca: 'THL-304',
      conductorId: conductor3.id,
      fecha: new Date('2026-11-03T14:00:00Z'),
      puntoInicial: 'Sede Medellín',
      puntoEntrega: 'Mina El Roble',
      puntoFinal: 'Sede Medellín',
      horaInicio: '14:30',
      horaFin: '19:15',
      kilometrajeInicio: 67720,
      kilometrajeFin: 67800,
      estado: 'FINALIZADO',
      momentoNovedad: 'EN_RUTA',
      observacionesNovedades: 'Al inicio: Sin novedad. Durante el recorrido: Se presentó pinchazo en llanta trasera izquierda km 42, reemplazada con repuesto. Al final: Requiere vulcanizado urgente de llanta auxiliar.',
      severidadNovedad: 'LEVE',
    },
  });

  // 5. Log de Auditoría ISO 9001
  await prisma.auditLog.create({
    data: {
      entidad: 'SISTEMA',
      entidadId: 'AGP-ROOT',
      accion: 'INICIALIZACION',
      actor: 'Sistema Agéntico AGP',
      detalles: 'Base de datos inicializada bajo el marco ISO 9001:2015 con 5 vehículos y 4 conductores.',
    },
  });

  console.log('✅ Asignaciones y auditoría sembradas con éxito.');

  // 6. Formato V3.00: ficha y revisiones mensuales
  await sembrarRevision(prisma);
}

main()
  .catch((e) => {
    console.error('Error al sembrar base de datos:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

