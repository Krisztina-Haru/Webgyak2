const router = require("express").Router();
const controller = require("../controllers/mainController");

function isAdmin(req, res, next) {
    const user = req.session?.user || req.user;
    if (!user) {
        return res.redirect("/login");
    }
    if (user.role !== "admin") {
        return res.status(403).send("Hozzáférés megtagadva: csak adminisztrátoroknak.");
    }
    next();
}

isLoggedIn=(req,res,next)=>{
    if(req.session.user){return next();}
    res.redirect("/login");
}
isAdmin=(req,res,next)=>{
    if(req.session.user && req.session.user.role==="admin"){return next();}
    res.redirect("/");
}

router.get("/", controller.homeIndex);
router.get("/register", controller.registerGet);
router.post("/register", controller.registerPost);
router.get("/login", controller.loginGet);
router.post("/login", controller.loginPost);
router.get("/logout", controller.logout);
router.get("/user", isLoggedIn, controller.userIndex);
router.get("/admin", isAdmin, controller.adminIndex);

//ADATBÁZIS AAAH
router.get("/adatbazis", controller.adatbazisIndex);

//KAPCSOLAT
router.get("/kapcsolat", controller.kapcsolatGet);
router.post("/kapcsolat", controller.kapcsolatPost);
router.get("/uzenetek", isLoggedIn, controller.uzenetekIndex);

//DIAGRAM
router.get("/diagram", controller.diagramIndex);

//CRUD - CREATE, READ, UPDATE, DELETE
router.get("/crud", isAdmin, controller.crudIndex);
router.post("/crud/create", isAdmin, controller.crudCreate);
router.post("/crud/update/:id", isAdmin, controller.crudUpdate);
router.post("/crud/delete/:id", isAdmin, controller.crudDelete);

module.exports = router;