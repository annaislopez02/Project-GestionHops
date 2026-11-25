import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateMovimientoDto } from './dto/create-movimiento.dto';
import { UpdateMovimientoDto } from './dto/update-movimiento.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MovimientosService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateMovimientoDto) {
    const {
      tipo_movimiento,
      cantidad,
      dispositivo_id,
      bodega_origen_id,
      bodega_destino_id,
      lote,
      rut_paciente,
      episodio_clinico,
    } = dto as any;

    if (cantidad <= 0) {
      throw new BadRequestException('La cantidad debe ser mayor a 0');
    }

    // Validación de trazabilidad clínica al paciente
    if (tipo_movimiento === 'SALIDA_PACIENTE' && !rut_paciente) {
      throw new BadRequestException(
        'Se requiere rut_paciente para registrar una salida clínica a paciente',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const dispositivo = await tx.dispositivo.findUnique({
        where: { id: dispositivo_id },
      });

      if (!dispositivo) {
        throw new NotFoundException('Dispositivo o insumo no encontrado');
      }

      // 1. Si es SALIDA, SALIDA_PACIENTE o TRASPASO: validar y descontar stock en bodega origen
      if (
        tipo_movimiento === 'SALIDA' ||
        tipo_movimiento === 'SALIDA_PACIENTE' ||
        tipo_movimiento === 'TRASPASO'
      ) {
        if (!bodega_origen_id) {
          throw new BadRequestException(
            'Se requiere bodega_origen_id para SALIDA, SALIDA_PACIENTE o TRASPASO',
          );
        }

        const invOrigen = await tx.inventario.findFirst({
          where: {
            bodega_id: bodega_origen_id,
            dispositivo_id,
            ...(lote ? { lote } : {}),
          },
        });

        if (!invOrigen || invOrigen.cantidad_actual < cantidad) {
          throw new BadRequestException(
            'Stock insuficiente en la bodega de origen para el lote seleccionado',
          );
        }

        const nuevoStock = invOrigen.cantidad_actual - cantidad;
        const nuevoEstado =
          nuevoStock <= dispositivo.stock_minimo
            ? 'STOCK_CRITICO'
            : invOrigen.estado;

        await tx.inventario.update({
          where: { id: invOrigen.id },
          data: {
            cantidad_actual: nuevoStock,
            estado: nuevoEstado,
          },
        });
      }

      // 2. Si es INGRESO o TRASPASO: sumar stock en bodega destino (o crear registro por lote)
      if (tipo_movimiento === 'INGRESO' || tipo_movimiento === 'TRASPASO') {
        if (!bodega_destino_id) {
          throw new BadRequestException(
            'Se requiere bodega_destino_id para INGRESO o TRASPASO',
          );
        }

        const invDestino = await tx.inventario.findFirst({
          where: {
            bodega_id: bodega_destino_id,
            dispositivo_id,
            ...(lote ? { lote } : {}),
          },
        });

        if (invDestino) {
          const stockActualizado = invDestino.cantidad_actual + cantidad;
          await tx.inventario.update({
            where: { id: invDestino.id },
            data: {
              cantidad_actual: stockActualizado,
              estado:
                stockActualizado > dispositivo.stock_minimo
                  ? 'DISPONIBLE'
                  : 'STOCK_CRITICO',
            },
          });
        } else {
          await tx.inventario.create({
            data: {
              bodega_id: bodega_destino_id,
              dispositivo_id,
              lote: lote || null,
              cantidad_actual: cantidad,
              estado:
                cantidad > dispositivo.stock_minimo
                  ? 'DISPONIBLE'
                  : 'STOCK_CRITICO',
            },
          });
        }
      }

      // 3. Registrar el movimiento auditado completo
      return tx.movimiento.create({
        data: {
          usuario_id: dto.usuario_id!,
          dispositivo_id,
          bodega_origen_id: bodega_origen_id || null,
          bodega_destino_id: bodega_destino_id || null,
          tipo_movimiento,
          cantidad,
          lote: lote || null,
          rut_paciente: rut_paciente || null,
          episodio_clinico: episodio_clinico || null,
          observacion: dto.observacion || null,
        },
        include: {
          usuario: {
            select: {
              id: true,
              nombre: true,
              rut: true,
              rol: true,
              servicio_clinico: true,
            },
          },
          dispositivo: true,
          bodega_origen: true,
          bodega_destino: true,
        },
      });
    });
  }

  // Reconstruir el trayecto gráfico completo de un insumo / lote hasta el paciente
  async obtenerTrayectoCompleto(dispositivoId: number, lote?: string) {
    const dispositivo = await this.prisma.dispositivo.findUnique({
      where: { id: dispositivoId },
      include: {
        inventarios: {
          where: lote ? { lote } : undefined,
          include: { bodega: true },
        },
      },
    });

    if (!dispositivo) {
      throw new NotFoundException('Dispositivo no encontrado');
    }

    const movimientos = await this.prisma.movimiento.findMany({
      where: {
        dispositivo_id: dispositivoId,
        ...(lote ? { lote } : {}),
      },
      include: {
        usuario: {
          select: {
            id: true,
            nombre: true,
            rut: true,
            rol: true,
            servicio_clinico: true,
          },
        },
        bodega_origen: true,
        bodega_destino: true,
      },
      orderBy: { fecha_hora: 'asc' },
    });

    const pasosFlujo = movimientos.map((mov, index) => {
      let tituloEtapa = 'Movimiento Registrado';
      let ubicacionDetalle = '';

      if (mov.tipo_movimiento === 'INGRESO') {
        tituloEtapa = 'Ingreso a Bodega Central';
        ubicacionDetalle = mov.bodega_destino?.nombre || 'Bodega Central';
      } else if (mov.tipo_movimiento === 'TRASPASO') {
        tituloEtapa = 'Traspaso a Unidad Clínica';
        ubicacionDetalle = `${mov.bodega_origen?.nombre || 'Origen'} → ${mov.bodega_destino?.nombre || 'Destino'}`;
      } else if (mov.tipo_movimiento === 'SALIDA_PACIENTE') {
        tituloEtapa = 'Consumo Clínico en Paciente';
        ubicacionDetalle = `Desde ${mov.bodega_origen?.nombre || 'Unidad Clínica'} → Paciente`;
      } else if (mov.tipo_movimiento === 'SALIDA') {
        tituloEtapa = 'Egreso / Ajuste de Stock';
        ubicacionDetalle = mov.bodega_origen?.nombre || 'Bodega';
      }

      return {
        paso: index + 1,
        id_movimiento: mov.id,
        tipo_movimiento: mov.tipo_movimiento,
        titulo_etapa: tituloEtapa,
        ubicacion: ubicacionDetalle,
        cantidad: mov.cantidad,
        lote: mov.lote,
        fecha_hora: mov.fecha_hora,
        responsable: {
          nombre: mov.usuario?.nombre,
          rut: mov.usuario?.rut,
          rol: mov.usuario?.rol,
          servicio_clinico: mov.usuario?.servicio_clinico,
        },
        paciente: mov.rut_paciente
          ? {
              rut_paciente: mov.rut_paciente,
              episodio_clinico: mov.episodio_clinico,
            }
          : null,
        observacion: mov.observacion,
      };
    });

    return {
      insumo: {
        id: dispositivo.id,
        codigo_deis: dispositivo.codigo_deis,
        codigo_gs1: dispositivo.codigo_gs1,
        nombre: dispositivo.nombre,
        categoria: dispositivo.categoria,
        stock_minimo: dispositivo.stock_minimo,
      },
      stock_por_bodega: dispositivo.inventarios,
      total_etapas: pasosFlujo.length,
      trayecto: pasosFlujo,
    };
  }

  findAll() {
    return this.prisma.movimiento.findMany({
      include: {
        usuario: {
          select: {
            id: true,
            nombre: true,
            rut: true,
            rol: true,
            servicio_clinico: true,
          },
        },
        dispositivo: true,
        bodega_origen: true,
        bodega_destino: true,
      },
      orderBy: { fecha_hora: 'desc' },
    });
  }

  findOne(id: number) {
    return this.prisma.movimiento.findUnique({
      where: { id },
      include: {
        usuario: true,
        dispositivo: true,
        bodega_origen: true,
        bodega_destino: true,
      },
    });
  }

  update(id: number, updateMovimientoDto: UpdateMovimientoDto) {
    return this.prisma.movimiento.update({
      where: { id },
      data: updateMovimientoDto as any,
    });
  }

  remove(id: number) {
    return this.prisma.movimiento.delete({
      where: { id },
    });
  }
}