// Manual, time-limited recovery for one existing administrator.
// Never call this script from the regular build or account creation flow.
const { PrismaClient } = require('@prisma/client');
const { createHash } = require('node:crypto');
const bcrypt = require('bcryptjs');

const db = new PrismaClient();
async function main() {
  const [expectedDigest, expires] = process.argv.slice(2);
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  const ttl = Number(expires) - Date.now();
  if (process.env.VERCEL_ENV !== 'production' || !(ttl > 0 && ttl <= 900000) ||
      !email || createHash('sha256').update(email).digest('hex') !== expectedDigest) {
    throw new Error('guard');
  }
  if (!password || password.trim().length < 8 || Buffer.byteLength(password) > 72) {
    console.error('Password must contain at least 8 characters and at most 72 bytes.');
    throw new Error('length');
  }
  const where = { email, role: 'admin', status: 'active' };
  const current = await db.user.findFirst({ where });
  if (!current) throw new Error('account');
  if (!await bcrypt.compare(password, current.passwordHash)) {
    const passwordHash = await bcrypt.hash(password, 12);
    const change = await db.user.updateMany({
      where: { ...where, id: current.id, passwordHash: current.passwordHash },
      data: { passwordHash },
    });
    if (change.count !== 1) throw new Error('concurrent change');
    console.log('Updated one active administrator.');
  }
  const verified = await db.user.findFirst({ where: { ...where, id: current.id } });
  if (!verified || !(await bcrypt.compare(password, verified.passwordHash))) throw new Error('verification');
  console.log('Administrator password verified against database.');
}
main().catch(() => {
  console.error('Recovery stopped. Check the account and recovery parameters.');
  process.exitCode = 1;
}).finally(() => db.$disconnect());
