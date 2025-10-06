import express from "express";
import fetch from "node-fetch";
import path from "path";
import { fileURLToPath } from "url";
import session from "express-session";
import kirjautumisRouter from "./kirjautumisKoodi.js";
import arvostelutRouter from "./arvostelut.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(
  session({
    secret: "salainen-avain",
    resave: false,
    saveUninitialized: false,
  })
);
app.use((req, res, next) => {
  res.locals.kayttaja = req.session.kayttaja || null;
  next();
});

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "includes")));
app.use(express.json());

app.use("/", kirjautumisRouter);
app.use("/arvostelut", arvostelutRouter);
app.use(express.urlencoded({ extended: true })); // Varmistetaan, että POST-pyynnöt toimivat
app.use(express.json()); // JSON-tukitoiminto POST-pyyntöjen käsittelyyn

function varmistaKirjautuminen(req, res, next) {
  if (!req.session.kayttaja) {
    return res.redirect("/");
  }
  next();
}

app.use("/arvostelut", varmistaKirjautuminen, arvostelutRouter);


async function haeRecepti(nimi) {
  try {
    const url = `https://www.themealdb.com/api/json/v1/1/search.php?s=${nimi.toLowerCase()}`;
    const vastaus = await fetch(url);

    if (!vastaus.ok) {
      throw new Error(`Tietoja ei löytynyt recepteille: ${nimi}`);
    }

    const data = await vastaus.json();
    if (!data.meals) {
      return null;
    }

    return data.meals.map((resepti) => ({
      nimi: resepti.strMeal,
      kuva: resepti.strMealThumb,
      id: resepti.idMeal,
      ohjeet: resepti.strInstructions,
    }));
  } catch (error) {
    console.error(`Virhe haettaessa reseptiä: ${error.message}`);
    return null;
  }
}

const kategoriat = [
  { idCategory: "1", strCategory: "Beef" },
  { idCategory: "2", strCategory: "Chicken" },
  { idCategory: "3", strCategory: "Dessert" },
  { idCategory: "4", strCategory: "Lamb" },
  { idCategory: "5", strCategory: "Miscellaneous" },
  { idCategory: "6", strCategory: "Pasta" },
  { idCategory: "7", strCategory: "Pork" },
  { idCategory: "8", strCategory: "Seafood" },
  { idCategory: "9", strCategory: "Side" },
  { idCategory: "10", strCategory: "Starter" },
  { idCategory: "11", strCategory: "Vegan" },
  { idCategory: "12", strCategory: "Vegetarian" },
  { idCategory: "13", strCategory: "Breakfast" },
  { idCategory: "14", strCategory: "Goat" },
];

app.get("/", (req, res) => {
  res.render("index", { kategoriat, kayttaja: req.session.kayttaja });
});

app.get("/recepti-id/:id", async (req, res) => {
  const id = req.params.id;

  try {
    const vastaus = await fetch(
      `https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`
    );
    const data = await vastaus.json();

    if (!data.meals || data.meals.length === 0) {
      return res.status(404).render("error", {
        message: `Resepti ID:llä ${id} ei löytynyt.`,
      });
    }

    const resepti = data.meals[0];

    const tiedot = {
      nimi: resepti.strMeal,
      kuva: resepti.strMealThumb,
      ainekset: Array.from(
        { length: 20 },
        (_, i) => resepti[`strIngredient${i + 1}`]
      ).filter((a) => a && a.trim() !== ""),
      ohjeet: resepti.strInstructions,
      linkki: resepti.strSource,
      id: resepti.idMeal,
    };

    res.render("Recepti", { tiedot });
  } catch (err) {
    console.error(err);
    res.status(500).render("error", {
      message: "Tapahtui virhe reseptiä haettaessa.",
    });
  }
});

app.get("/kategoriat/:id", async (req, res) => {
  const katId = req.params.id;

  console.log("Haettu kategoria ID:", katId);

  if (!kategoriat || kategoriat.length === 0) {
    return res.status(500).send("<h1>Kategoria-tietoja ei ole ladattu!</h1>");
  }

  const kategoria = kategoriat.find((kat) => kat.idCategory === katId);

  if (!kategoria) {
    return res.status(400).send("<h1>Kategoriaa ei löydy!</h1>");
  }

  const kategoriaNimi = kategoria.strCategory;

  try {
    const vastaus = await fetch(
      `https://www.themealdb.com/api/json/v1/1/filter.php?c=${kategoriaNimi}`
    );

    if (!vastaus.ok) {
      throw new Error(`Kategoriaa ${kategoriaNimi} ei löytynyt`);
    }

    const data = await vastaus.json();

    const reseptit = data.meals
      ? data.meals.map((rese) => ({
          nimi: rese.strMeal,
          kuva: rese.strMealThumb,
          id: rese.idMeal,
        }))
      : [];

    res.render("kategoria", { katId: kategoriaNimi, reseptit });
  } catch (error) {
    console.error(error);
    res.status(404).send(`<h1>Kategoria ${kategoriaNimi} ei löytynyt!</h1>`);
  }
});

app.post("/search", async (req, res) => {
  const haku = req.body.search;
  if (!haku) {
    return res.status(400).send("<h1>Hakusana on tyhjä!</h1>");
  }

  const reseptit = await haeRecepti(haku);

  if (!reseptit || reseptit.length === 0) {
    return res.status(404).render("error", {
      message: `Reseptiä haulla "${haku}" ei löytynyt!`,
    });
  }

  res.render("hakutulokset", { hakusana: haku, reseptit });
});

app.listen(PORT, () => {
  console.log(`Palvelin käynnissä: http://localhost:${PORT}`);
});
