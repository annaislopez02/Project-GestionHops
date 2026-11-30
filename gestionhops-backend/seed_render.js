const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('fricke2026', 10);
  await prisma.usuario.upsert({
    where: { rut: '19.876.543-2' },
    update: { password: hash, rol: 'JEFE_BODEGA' },
    create: {
      rut: '19.876.543-2',
      nombre: 'Jefe Bodega Hospital Fricke',
      email: 'bodega@hospitalfricke.cl',
      password: hash,
      rol: 'JEFE_BODEGA',
    },
  });
  console.log('USUARIO_CREADO_OK: 19.876.543-2 / fricke2026');
}

main().catch(console.error).finally(() => prisma.$disconnect());
