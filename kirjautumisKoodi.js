import express from "express";
import bcrypt from "bcrypt";
import mysql from "mysql2/promise";

const app = express();
const router = express.Router();

const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  database: "resepti_sivusto",
  password: "",
});

app.use((req, res, next) => {
  if (!req.session.kayttaja) {
    return res.redirect("/kirjaudu");
  }
  next();
});

router.get("/rekisteroidy", (req, res) => {
  res.render("rekisteroidy");
});

router.post("/rekisteroidy", async (req, res) => {
  const { nimi, email, salasana } = req.body;

  try {
    const [olemassaOlevat] = await pool.execute(
      "SELECT * FROM kayttajat WHERE email = ?",
      [email]
    );

    if (olemassaOlevat.length > 0) {
      return res.render("rekisteroidy", {
        error: "Sähköposti on jo rekisteröity.",
      });
    }

    const hashattuSalasana = await bcrypt.hash(salasana, 10);
    await pool.execute(
      "INSERT INTO kayttajat (nimi, email, salasana) VALUES (?, ?, ?)",
      [nimi, email, hashattuSalasana]
    );
    res.redirect("/kirjaudu");
  } catch (err) {
    console.error(err);
    res.status(500).send("Rekisteröinti epäonnistui");
  }
});

// Kirjautuminen
router.get("/kirjaudu", (req, res) => {
  res.render("kirjaudu", { error: null });
});

router.post("/kirjaudu", async (req, res) => {
  const { email, salasana } = req.body;

  try {
    const [kayttajat] = await pool.execute(
      "SELECT * FROM kayttajat WHERE email = ?",
      [email]
    );

    if (kayttajat.length === 0) {
      return res.render("kirjaudu", { error: "Käyttäjää ei löydy" });
    }

    const kayttaja = kayttajat[0];

    const hash = kayttaja.salasana.toString();
    const match = await bcrypt.compare(salasana, hash);

    if (!match) {
      return res.render("kirjaudu", { error: "Virheellinen salasana" });
    }

    req.session.kayttaja = kayttaja;
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("Tietokantavirhe");
  }
});

router.get("/uloskirjautuminen", (req, res) => {
  req.session.destroy(() => {
    res.redirect("/");
  });
});

export default router;
