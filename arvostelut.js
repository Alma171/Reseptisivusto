import express from "express";
import mysql from "mysql2/promise";

const router = express.Router();
const app = express();

app.use(express.urlencoded({ extended: true })); // Käsittelee url-enkoodatut lomakkeet
app.use(express.json());

const pool = mysql.createPool({
  host: "localhost",
  user: "root",
  database: "resepti_sivusto",
  password: "",
});

app.use((req, res, next) => {
  res.locals.kayttaja = req.session.kayttaja;
  next();
});

router.post("/arvostele/:reseptiId", async (req, res) => {
  const { tahdet, kommentti } = req.body;
  const kayttajaId = req.session.kayttaja?.id;
  const reseptiId = req.params.reseptiId;

  if (!kayttajaId) return res.redirect("/kirjaudu");

  try {
    await pool.execute(
      "INSERT INTO arvostelut (kayttaja_id, resepti_id, tahdet, kommentti) VALUES (?, ?, ?, ?)",
      [kayttajaId, reseptiId, tahdet, kommentti]
    );
    res.redirect(`/recepti-id/${reseptiId}`);
  } catch (err) {
    console.error(err);
    res.status(500).send("Arvostelun tallennus epäonnistui");
  }
});

router.get("/resepti/:id", async (req, res) => {
  const reseptiId = req.params.id;

  try {
    const [reseptit] = await pool.execute(
      "SELECT * FROM reseptit WHERE id = ?",
      [reseptiId]
    );
    const [arvostelut] = await pool.execute(
      "SELECT * FROM arvostelut WHERE resepti_id = ?",
      [reseptiId]
    );
    const [keskiarvo] = await pool.execute(
      "SELECT AVG(tahdet) AS keskiarvo FROM arvostelut WHERE resepti_id = ?",
      [reseptiId]
    );

    if (reseptit.length === 0) return res.status(404).send("Reseptiä ei löydy");

    res.render("resepti", {
      resepti: reseptit[0],
      arvostelut,
      keskiarvo: keskiarvo[0].keskiarvo,
      kayttaja: req.session.kayttaja,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Virhe reseptin haussa");
  }
});

router.get("/:id", async (req, res) => {
  const reseptiId = req.params.id;
  try {
    const [arvostelut] = await pool.execute(
      "SELECT * FROM arvostelut WHERE resepti_id =? ORDER BY luotu DESC",
      [reseptiId]
    );

    let keskiarvo = null;
    if (arvostelut.length > 0) {
      const avg =
        arvostelut.reduce((sum, arvostelu) => sum + arvostelu.tahdet, 0) /
        arvostelut.length;
      keskiarvo = avg;
    }

    res.render("arvostelut", { arvostelut, keskiarvo, reseptiId, kayttaja : req.session.kayttaja });
  } catch (err) {
    console.error(err);
    res.status(500).send("Virhe arvostelujen haussa");
  }
});

export default router;
