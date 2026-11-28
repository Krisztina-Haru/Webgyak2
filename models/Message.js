const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    nev: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    targy: { type: String, required: true, trim: true },
    uzenet: { type: String, required: true, trim: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Message", messageSchema, "messages");