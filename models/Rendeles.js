const mongoose = require('mongoose');

const rendelesSchema = new mongoose.Schema
(
    {
        az: { type: Number, required: true, unique: true },
        pizzanev: { type: String, required: true, trim: true },
        darab: { type: Number, required: true, min: 1 },
        felvetel: { type: Date, required: true },
        kiszallitas: { type: Date },
    }
);
module.exports = mongoose.model('Rendeles', rendelesSchema, 'rendelesek');