// import 'dotenv/config';
// import bcrypt from 'bcrypt';
// import { PrismaClient } from '@prisma/client';

// const prisma = new PrismaClient();
// const sauces = ['Saus', 'Sambal Mercon', 'Sambal Matah', 'Bumbu Woku'];

// const menuRows = [
//   ['M01', 'Ceker Mercon', 'Ceker', 17000, false, true],
//   ['M02', 'Dakbal Mercon', 'Ceker', 25000, false, true],
//   ['M03', 'Ceker Mix Sayap', 'Ceker', 30000, false, true],
//   ['M37', 'Ceker Mix Bakso Mercon', 'Ceker', 20000, false, true],
//   ['M04', 'Bakso Mercon', 'Bakso Mercon', 15000, false, true],
//   ['M05', 'Sayap Mercon (2 Sayap)', 'Sayap Mercon', 17000, false, true],
//   ['M06', 'Sayap Mercon (3 Sayap)', 'Sayap Mercon', 24000, false, true],
//   ['M07', 'Sayap Mercon (4 Sayap)', 'Sayap Mercon', 30000, false, true],
//   ['M08', 'Sayap Mercon (5 Sayap)', 'Sayap Mercon', 36000, false, true],
//   ['M09', 'Sayap Mercon (6 Sayap)', 'Sayap Mercon', 42000, false, true],
//   ['M10', 'Sayap Mercon (7 Sayap)', 'Sayap Mercon', 48000, false, true],
//   ['M11', 'Sayap Mercon (8 Sayap)', 'Sayap Mercon', 54000, false, true],
//   ['M12', 'Spicy Chicken Wings (4 pcs)', 'Spicy Chicken Wings', 14000, true, true],
//   ['M13', 'Spicy Chicken Wings (5 pcs)', 'Spicy Chicken Wings', 17000, true, true],
//   ['M14', 'Spicy Chicken Wings (8 pcs)', 'Spicy Chicken Wings', 27000, true, true],
//   ['M15', 'Spicy Chicken Wings (10 pcs)', 'Spicy Chicken Wings', 32000, true, true],
//   ['M16', 'Spicy Chicken Wings (15 pcs)', 'Spicy Chicken Wings', 45000, true, true],
//   ['M17', 'Chicken Pop (Size M)', 'Chicken Pop', 17000, true, true],
//   ['M18', 'Chicken Pop (Size L)', 'Chicken Pop', 21000, true, true],
//   ['M19', 'Kulit Crispy (Size M)', 'Kulit Crispy', 17000, true, true],
//   ['M20', 'Kulit Crispy (Size L)', 'Kulit Crispy', 21000, true, true],
//   ['M21', 'Sayap Mercon 1 + Nasi', 'Paket Nasi', 13000, false, false],
//   ['M22', 'Sayap Mercon 2 + Nasi', 'Paket Nasi', 20000, false, false],
//   ['M23', 'Sayap Mercon 3 + Nasi', 'Paket Nasi', 26000, false, false],
//   ['M24', '2pcs Chicken Wings + Nasi', 'Paket Nasi', 11000, true, false],
//   ['M25', '4pcs Chicken Wings + Nasi', 'Paket Nasi', 18000, true, false],
//   ['M26', '6pcs Chicken Wings + Nasi', 'Paket Nasi', 24000, true, false],
//   ['M27', 'Chicken Pop + Nasi', 'Paket Nasi', 18000, true, false],
//   ['M28', 'Kulit Crispy + Nasi', 'Paket Nasi', 18000, true, false],
//   ['M29', 'Nasi', 'Paket Nasi', 5000, false, false],
//   ['M38', 'Indomie Goreng', 'Indomie', 8000, false, false],
//   ['M39', 'Indomie Goreng + Telor', 'Indomie', 13000, false, false],
//   ['M30', 'Nutrisari', 'Minuman', 5000, false, false],
//   ['M31', 'Tea Jus', 'Minuman', 4000, false, false],
//   ['M32', 'Good Day', 'Minuman', 7000, false, false],
//   ['M33', 'Chocolatos', 'Minuman', 7000, false, false],
//   ['M34', 'Teh Pucuk', 'Minuman', 5000, false, false],
//   ['M35', 'Floridina', 'Minuman', 5000, false, false],
//   ['M36', 'Sanqua', 'Minuman', 3000, false, false]
// ];

// async function hashPassword (password) {
//   return bcrypt.hash(password, 10);
// }

// async function seed () {
//   const adminName = 'Admin Warung';
//   const adminPassword = 'admin#123';
//   const printerName = 'ANDROID-KASIR-01';
//   const printerPassword = 'printer-rawbt-58mm';

//   for (const [id, name, category, price, hasSauces, canAddRice] of menuRows) {
//     const variantsJson = {
//       sauces: hasSauces ? sauces : [],
//       can_add_rice: canAddRice
//     };

//     await prisma.menu.upsert({
//       where: { id },
//       create: { id, name, category, price, variantsJson, isAvailable: true },
//       update: { name, category, price, variantsJson, isAvailable: true }
//     });
//   }

//   const [adminPasswordHash, printerPasswordHash] = await Promise.all([
//     hashPassword(adminPassword),
//     hashPassword(printerPassword)
//   ]);

//   await prisma.user.upsert({
//     where: { name: adminName },
//     create: { name: adminName, passwordHash: adminPasswordHash, role: 'admin' },
//     update: { passwordHash: adminPasswordHash, role: 'admin' }
//   });

//   await prisma.user.upsert({
//     where: { name: printerName },
//     create: { name: printerName, passwordHash: printerPasswordHash, role: 'printer' },
//     update: { passwordHash: printerPasswordHash, role: 'printer' }
//   });
// }

// seed()
//   .catch((error) => {
//     console.error('Failed to seed database:', error);
//     process.exitCode = 1;
//   })
//   .finally(async () => {
//     await prisma.$disconnect();
//   });
