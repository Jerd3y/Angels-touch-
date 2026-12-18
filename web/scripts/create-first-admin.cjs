// Manual setup only. Never replace or promote an existing account.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const db = new PrismaClient();

async function main() {
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (process.env.VERCEL_ENV !== 'production' || !email || !password || password.length < 32 || Buffer.byteLength(password) > 72) {
    throw new Error('Missing production setup configuration');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await db.$transaction(async tx => {
    if (await tx.user.count({ where: { role: 'admin' } })) {
      console.log('Administrator already exists. No changes.');
      return;
    }
    if (await tx.user.findUnique({ where: { email }, select: { id: true } })) {
      console.log('Email already registered. No changes.');
      return;
    }
    const user = await tx.user.create({
      data: { email, fullName: 'Shop Administrator', role: 'admin', passwordHash },
    });
    if (user.status !== 'active' || user.role !== 'admin' || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new Error('Account check failed');
    }
  }, { isolationLevel: 'Serializable', timeout: 15000 });
  const owner = await db.user.findUnique({ where: { email } });
  if (owner?.role === 'admin' && owner.status === 'active' && await bcrypt.compare(password, owner.passwordHash)) {
    console.log('Active administrator and initial password verified.');
  }
}
main().catch(() => { console.error('Admin setup failed. Check configuration.'); process.exitCode = 1; })
  .finally(() => db.$disconnect());
