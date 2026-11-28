const mongoose = require('mongoose');

const pizzaSchema = new mongoose.Schema
(
    {
        nev: { type: String, required: true, unique: true, trim: true },
        kategorianev: { type: String, required: true, trim: true },
        vegetarianus: { type: Boolean, required: false },
    }
);
module.exports = mongoose.model('Pizza', pizzaSchema, 'pizzak');