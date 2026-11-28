const User = require("../models/User");
const bcrypt = require("bcrypt");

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
    req.session.message = "Successful registration! You can log in.";
    res.redirect("/login");
};

exports.loginGet = (req, res) => { res.render("login"); };
exports.loginPost = async (req, res) => {
    const user = await User.findOne({ username: req.body.username });
    if (!user) {
        req.session.message = "Login failed!";
        return res.redirect("/login");
    }
    const ok = await bcrypt.compare(req.body.password, user.password);
    if (!ok) {
        req.session.message = "Login failed!";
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

        const [pizzakRaw, kategoriakRaw, rendelesek] = await Promise.all([
            db.collection("pizzak").find({}).toArray(),
            db.collection("kategoria").find({}).toArray(),
            db.collection("rendeles").find({}).toArray()
        ]);

        // Kategória ára
        const arMap = new Map();
        kategoriakRaw.forEach(kat => {
            const katNev = (kat.nev || kat.kategorianev || kat.kategoria || "").toString().trim().toLowerCase();
            if (katNev) {
                arMap.set(katNev, kat.ar);
            }
        });

        // Pizzák összekapcsolása a kategória árával
        const pizzak = pizzakRaw.map(pizza => {
            const katNev = (pizza.kategorianev || pizza.kategoria || "").toString().trim();
            const ar = arMap.get(katNev.toLowerCase());
            return {
                nev: pizza.nev,
                kategoria: katNev,
                ar: ar !== undefined ? ar : "Nincs megadva"
            };
        });

        res.render("adatbazis", { pizzak, rendelesek });
    } catch (err) {
        console.error("Adatbázis lekérdezési hiba:", err);
        res.status(500).send("Internal Server Error");
    }
};

exports.logout = (req, res) => {
    req.session.destroy(() => { res.redirect("/"); });
};