const User = require("../models/User");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");

exports.homeIndex = (req, res) => { res.render("home"); };
exports.userIndex = (req, res) => { res.render("user"); };
exports.adminIndex = (req, res) => { res.render("admin"); };

exports.registerGet = (req, res) => { res.render("register"); };
exports.registerPost = async (req, res) => {
    const existingUser = await User.findOne({ username: req.body.username });
    if (existingUser) {
        req.session.message = "This user already exists!";
        return res.redirect("/register");
    }
    const hash = await bcrypt.hash(req.body.password, 10);
    await User.create({ username: req.body.username, password: hash, role: "user" });
    req.session.message = "Sikeres regisztráció!";
    res.redirect("/login");
};

exports.loginGet = (req, res) => { res.render("login"); };
exports.loginPost = async (req, res) => {
    const user = await User.findOne({ username: req.body.username });
    if (!user) {
        req.session.message = "Sikertelen bejelentkezés!";
        return res.redirect("/login");
    }
    const ok = await bcrypt.compare(req.body.password, user.password);
    if (!ok) {
        req.session.message = "Sikertelen bejelentkezés!";
        return res.redirect("/login");
    }
    req.session.user = { id: user._id, username: user.username, role: user.role };
    if (user.role === "admin") {
        res.redirect("/admin");
    } else {
        res.redirect("/user");
    }
};

exports.adatbazisIndex = async (req, res) => {
    try {
        const db = mongoose.connection.db;
        if (!db) {
            throw new Error("Nincs aktív MongoDB kapcsolat.");
        }

        const [pizzakRaw, kategoriakRaw, rendelesek] = await Promise.all([
            db.collection("pizzak").find({}).toArray(),
            db.collection("kategoria").find({}).toArray(),
            db.collection("rendelesek").find({}).toArray()
        ]);

        const arMap = new Map();
        for (const kat of kategoriakRaw) {
            if (kat?.nev) {
                arMap.set(String(kat.nev).trim().toLowerCase(), kat.ar);
            }
        }

        const pizzak = pizzakRaw.map((pizza) => {
            const katNev = pizza?.kategorianev ? String(pizza.kategorianev).trim() : "";
            const ar = arMap.get(katNev.toLowerCase());
            return {
                nev: pizza?.nev ?? "",
                kategoria: katNev,
                ar: ar !== undefined ? ar : "Nincs megadva",
                vegetarianus: pizza?.vegetarianus
            };
        });

        res.render("adatbazis", { pizzak, rendelesek });
    } catch (err) {
        console.error("Adatbázis lekérdezési hiba:", err);
        res.status(500).send("Internal Server Error");
    }
};

const Message = require("../models/Message");

exports.kapcsolatGet = (req, res) => {
    const error = req.session.contactError || null;
    const success = req.session.contactSuccess || null;
    const formData = req.session.contactFormData || {};

    delete req.session.contactError;
    delete req.session.contactSuccess;
    delete req.session.contactFormData;

    res.render("kapcsolat", { error, success, formData });
};

exports.kapcsolatPost = async (req, res) => {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim();
    const subject = (req.body.subject || "").trim();
    const message = (req.body.message || "").trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const errors = [];

    if (!name || name.length < 2 || name.length > 80) {
        errors.push("A név megadása kötelező (2–80 karakter).");
    }
    if (!email || !emailRegex.test(email) || email.length > 120) {
        errors.push("Kérlek, adj meg egy érvényes e-mail címet.");
    }
    if (!subject || subject.length < 2 || subject.length > 120) {
        errors.push("A tárgy megadása kötelező (2–120 karakter).");
    }
    if (!message || message.length < 5 || message.length > 2000) {
        errors.push("Az üzenet megadása kötelező (legalább 5 karakter).");
    }

    if (errors.length > 0) {
        req.session.contactError = errors.join(" ");
        req.session.contactFormData = { name, email, subject, message };
        return res.redirect("/kapcsolat");
    }

    try {
        await Message.create({ name, email, subject, message });
        req.session.contactSuccess = "Köszönöm, hogy véleményedet nyílvánítottad az oldallal kapcsaolatban!";
        return res.redirect("/kapcsolat");
    } catch (err) {
        console.error("Üzenet mentési hiba:", err);
        req.session.contactError = "Hiba történt az üzenet mentése közben. Próbáld újra később!";
        req.session.contactFormData = { name, email, subject, message };
        return res.redirect("/kapcsolat");
    }
};

exports.uzenetekIndex = async (req, res) => {
    try {
        const uzenetek = await Message.find({})
            .sort({ createdAt: -1, _id: -1 })
            .lean();

        res.render("uzenetek", { uzenetek });
    } catch (err) {
        console.error("Üzenetek lekérdezési hiba:", err);
        res.status(500).send("Internal Server Error");
    }
};

exports.diagramIndex = async (req, res) => {
    try {
        const db = mongoose.connection.db;
        if (!db) {
            throw new Error("Nincs aktív MongoDB kapcsolat.");
        }

        const rendelesek = await db.collection("rendelesek").find({}).toArray();

        // Pizza neve -> összes rendelt darabszám
        const darabMap = new Map();
        for (const r of rendelesek) {
            const pizzaNev = r?.pizzanev ? String(r.pizzanev).trim() : "Ismeretlen";
            const dbSzam = Number(r?.darab) || 0;
            darabMap.set(pizzaNev, (darabMap.get(pizzaNev) || 0) + dbSzam);
        }

        // Darabszám szerint csökkenő sorrendben rendezve
        const chartRows = Array.from(darabMap.entries())
            .map(([nev, darab]) => ({ nev, darab }))
            .sort((a, b) => b.darab - a.darab);

        const labels = chartRows.map((item) => item.nev);
        const values = chartRows.map((item) => item.darab);
        const osszesDarab = values.reduce((acc, n) => acc + n, 0);

        res.render("diagram", {
            labels,
            values,
            chartRows,
            osszesDarab,
            rendelesDb: rendelesek.length
        });
    } catch (err) {
        console.error("Diagram lekérdezési hiba:", err);
        res.status(500).send("Internal Server Error");
    }
};

const { ObjectId } = require("mongodb");

exports.crudIndex = async (req, res) => {
    try {
        const db = mongoose.connection.db;
        if (!db) {
            throw new Error("Nincs aktív MongoDB kapcsolat.");
        }

        const [pizzak, kategoriak] = await Promise.all([
            db.collection("pizzak").find({}).sort({ nev: 1 }).toArray(),
            db.collection("kategoria").find({}).sort({ nev: 1 }).toArray()
        ]);

        const editId = req.query.edit || null;
        let editPizza = null;
        if (editId && ObjectId.isValid(editId)) {
            editPizza = await db.collection("pizzak").findOne({ _id: new ObjectId(editId) });
        }

        const notice = req.session.crudNotice || null;
        const error = req.session.crudError || null;
        delete req.session.crudNotice;
        delete req.session.crudError;

        res.render("crud", {
            pizzak,
            kategoriak,
            editPizza,
            notice,
            error
        });
    } catch (err) {
        console.error("CRUD betöltési hiba:", err);
        res.status(500).send("Internal Server Error");
    }
};

exports.crudCreate = async (req, res) => {
    try {
        const db = mongoose.connection.db;
        const nev = (req.body.nev || "").trim();
        const kategorianev = (req.body.kategorianev || "").trim();
        const vegetarianus = req.body.vegetarianus === "on" || req.body.vegetarianus === "true";

        if (!nev || !kategorianev) {
            req.session.crudError = "A pizza neve és a kategória megadása kötelező.";
            return res.redirect("/crud");
        }

        await db.collection("pizzak").insertOne({
            nev,
            kategorianev,
            vegetarianus
        });

        req.session.crudNotice = `Új pizza hozzáadva: ${nev}.`;
        return res.redirect("/crud");
    } catch (err) {
        console.error("CRUD létrehozási hiba:", err);
        req.session.crudError = "Hiba történt az új pizza mentésekor.";
        return res.redirect("/crud");
    }
};

exports.crudUpdate = async (req, res) => {
    try {
        const db = mongoose.connection.db;
        const { id } = req.params;
        const nev = (req.body.nev || "").trim();
        const kategorianev = (req.body.kategorianev || "").trim();
        const vegetarianus = req.body.vegetarianus === "on" || req.body.vegetarianus === "true";

        if (!ObjectId.isValid(id)) {
            req.session.crudError = "Érvénytelen azonosító.";
            return res.redirect("/crud");
        }

        if (!nev || !kategorianev) {
            req.session.crudError = "A pizza neve és a kategória nem lehet üres.";
            return res.redirect(`/crud?edit=${id}`);
        }

        const result = await db.collection("pizzak").updateOne(
            { _id: new ObjectId(id) },
            { $set: { nev, kategorianev, vegetarianus } }
        );

        if (result.matchedCount === 0) {
            req.session.crudError = "A módosítandó pizza nem található.";
            return res.redirect("/crud");
        }

        req.session.crudNotice = `Pizza frissítve: ${nev}.`;
        return res.redirect("/crud");
    } catch (err) {
        console.error("CRUD módosítási hiba:", err);
        req.session.crudError = "Hiba történt a módosítás mentésekor.";
        return res.redirect("/crud");
    }
};

exports.crudDelete = async (req, res) => {
    try {
        const db = mongoose.connection.db;
        const { id } = req.params;

        if (!ObjectId.isValid(id)) {
            req.session.crudError = "Érvénytelen azonosító.";
            return res.redirect("/crud");
        }

        const result = await db.collection("pizzak").deleteOne({ _id: new ObjectId(id) });
        if (result.deletedCount === 0) {
            req.session.crudError = "A törlendő pizza nem található.";
            return res.redirect("/crud");
        }

        req.session.crudNotice = "A pizza sikeresen törölve lett.";
        return res.redirect("/crud");
    } catch (err) {
        console.error("CRUD törlési hiba:", err);
        req.session.crudError = "Hiba történt a törlés során.";
        return res.redirect("/crud");
    }
};

exports.logout = (req, res) => {
    req.session.destroy(() => { res.redirect("/"); });
};