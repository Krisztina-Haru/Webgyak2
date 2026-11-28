require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const MongoStore = require("connect-mongo");

const app = express();

const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

if (!mongoUri) 
{
    console.error("Hiányzik a MONGODB_URI a .env fájlban!")
}

mongoose
  .connect(mongoUri)
  .then(() => console.log("MongoDB csatlakoztatva."))
  .catch((err) => {
    console.error("MongoDB kapcsolódási hiba:", err.message);
    process.exit(1);
  });

app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "titkos-kulcs-csereles-kotelezo",
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: process.env.SESSION_MONGO_URI || mongoUri,
      collectionName: "sessions",
    }),
  })
);

app.use((req, res, next) => {
  const currentUser = req.session.user || null;
  res.locals.user = currentUser;
  res.locals.isAuthenticated = Boolean(currentUser);
  res.locals.isAdmin = Boolean(currentUser && currentUser.role === "admin");
  res.locals.message = req.session.message || "";
  req.session.message = "";
  next();
});

// Fő router
app.use("/", require("./routes/mainRouter"));

// 404 oldal
app.use((req, res) => {
  res.status(404).send("A keresett oldal nem található.");
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Szerver fut: http://localhost:${port}`);
});