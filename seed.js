require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const Kategoria = require('./models/Kategoria');
const Pizza = require('./models/Pizza');
const Rendeles = require('./models/Rendeles');

function unquote(val) {
  if (val === undefined || val === null) return '';
  return String(val).trim().replace(/^"(.*)"$/, '$1').trim();
}

function readLines(filePath) {
  const fullPath = path.join(__dirname, filePath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\uFEFF/, '').trim())
    .filter((line) => line.length > 0);
}

function parseBool(val) {
  const v = unquote(val).toLowerCase();
  return v === '1' || v === 'true' || v === 'igen';
}

function parseDate(val) {
  const cleaned = unquote(val);
  if (!cleaned) return null;
  // "2005-11-12 11:21:00" -> ISO formátumra alakítva
  const iso = cleaned.includes('T') ? cleaned : cleaned.replace(' ', 'T');
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function seed() {
  try {
    const uri = process.env.MONGODB_PASSW || process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('Hiányzik a MONGODB_PASSW (vagy MONGODB_URI) környezeti változó!');
    }

    await mongoose.connect(uri);
    console.log('Kapcsolódva a MongoDB Atlas adatbázishoz.');

    // 1. kategoria.txt -> nev;ar
    const katLines = readLines('data/kategoria.txt');
    const kategoriak = [];
    katLines.forEach((line, idx) => {
      const parts = line.split(';').map(unquote);
      if (idx === 0 && parts[0]?.toLowerCase() === 'nev') return;
      if (parts.length >= 2) {
        kategoriak.push({
          nev: parts[0],
          ar: Number(parts[1]),
        });
      }
    });

    // 2. pizza.txt -> nev;kategorianev;vegetarianus
    const pizzaLines = readLines('data/pizza.txt');
    const pizzak = [];
    pizzaLines.forEach((line, idx) => {
      const parts = line.split(';').map(unquote);
      if (idx === 0 && parts[0]?.toLowerCase() === 'nev') return;
      if (parts.length >= 3) {
        pizzak.push({
          nev: parts[0],
          kategorianev: parts[1],
          vegetarianus: parseBool(parts[2]),
        });
      }
    });

    // 3. rendeles.txt -> az;pizzanev;darab;felvetel;kiszallitas
    const rendLines = readLines('data/rendeles.txt');
    const rendelesek = [];
    rendLines.forEach((line, idx) => {
      const parts = line.split(';').map(unquote);
      if (idx === 0 && parts[0]?.toLowerCase() === 'az') return;
      if (parts.length >= 4) {
        rendelesek.push({
          az: Number(parts[0]),
          pizzanev: parts[1],
          darab: Number(parts[2]),
          felvetel: parseDate(parts[3]),
          kiszallitas: parts[4] ? parseDate(parts[4]) : null,
        });
      }
    });

    if (kategoriak.length) {
      await Kategoria.insertMany(kategoriak, { ordered: false }).catch((e) => {
        if (e.code !== 11000) throw e;
      });
    }
    if (pizzak.length) {
      await Pizza.insertMany(pizzak, { ordered: false }).catch((e) => {
        if (e.code !== 11000) throw e;
      });
    }
    if (rendelesek.length) {
      await Rendeles.insertMany(rendelesek, { ordered: false }).catch((e) => {
        if (e.code !== 11000) throw e;
      });
    }

    console.log(
      `Feltöltés kész! Kategóriák: ${kategoriak.length}, Pizzák: ${pizzak.length}, Rendelések: ${rendelesek.length}`
    );
  } catch (err) {
    console.error('Hiba a seed során:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
