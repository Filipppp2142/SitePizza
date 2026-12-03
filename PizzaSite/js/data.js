/* ==========================================================================
   Forno Vero — date statice (meniu, ingrediente, mărimi)
   Separăm datele de logică: app.js nu conține niciun preț sau nume „hardcodat".
   ========================================================================== */
"use strict";

/** Mărimile disponibile; prețul final = preț de bază × multiplicator. */
const SIZES = [
  { id: "S", label: "Mică", cm: 26, mult: 0.8 },
  { id: "M", label: "Medie", cm: 32, mult: 1.0 },
  { id: "L", label: "Mare", cm: 40, mult: 1.3 },
];

/** Bazele de sos — culoarea e folosită la randarea SVG. */
const SAUCES = {
  tomato: { label: "Sos San Marzano", fill: "url(#fv-sauce-tomato)", price: 0 },
  white: { label: "Cremă de smântână", fill: "url(#fv-sauce-white)", price: 2 },
  pesto: { label: "Pesto genovese", fill: "url(#fv-sauce-pesto)", price: 4 },
};

/**
 * Catalogul de ingrediente.
 *  - label / price: pentru constructorul de pizza
 *  - count: câte bucăți desenăm pe o pizza
 *  - r: raza aproximativă a unei bucăți (pentru algoritmul de plasare fără suprapuneri)
 */
const TOPPINGS = {
  pepperoni: { label: "Salam picant", price: 6, count: 13, r: 10, group: "carne" },
  ham: { label: "Șuncă praga", price: 6, count: 10, r: 9, group: "carne" },
  prosciutto: { label: "Prosciutto crudo", price: 9, count: 7, r: 13, group: "carne" },
  nduja: { label: "'Nduja calabreză", price: 8, count: 9, r: 8, group: "carne" },
  tuna: { label: "Ton", price: 7, count: 9, r: 8, group: "carne" },
  mushroom: { label: "Ciuperci", price: 4, count: 11, r: 9, group: "legume" },
  pepper: { label: "Ardei verde", price: 3, count: 10, r: 9, group: "legume" },
  redpepper: { label: "Ardei roșu", price: 3, count: 8, r: 9, group: "legume" },
  onion: { label: "Ceapă roșie", price: 3, count: 10, r: 8, group: "legume" },
  olive: { label: "Măsline Kalamata", price: 4, count: 12, r: 5, group: "legume" },
  tomato: { label: "Roșii cherry", price: 4, count: 9, r: 8, group: "legume" },
  corn: { label: "Porumb", price: 3, count: 22, r: 3, group: "legume" },
  artichoke: { label: "Anghinare", price: 6, count: 7, r: 9, group: "legume" },
  pineapple: { label: "Ananas", price: 4, count: 10, r: 7, group: "legume" },
  jalapeno: { label: "Jalapeño", price: 3, count: 10, r: 6, group: "legume" },
  basil: { label: "Busuioc proaspăt", price: 2, count: 8, r: 8, group: "verdețuri" },
  arugula: { label: "Rucola", price: 3, count: 12, r: 9, group: "verdețuri" },
  mozz: { label: "Mozzarella extra", price: 5, count: 8, r: 12, group: "brânzeturi" },
  gorgonzola: { label: "Gorgonzola", price: 6, count: 8, r: 9, group: "brânzeturi" },
  parmesan: { label: "Parmigiano 24 luni", price: 5, count: 16, r: 4, group: "brânzeturi" },
  truffle: { label: "Trufe negre", price: 14, count: 14, r: 5, group: "speciale" },
  chili: { label: "Chili proaspăt", price: 2, count: 8, r: 6, group: "speciale" },
};

/** Meniul. `price` = prețul pentru mărimea medie (32 cm), în lei. */
const MENU = [
  {
    id: "margherita",
    name: "Margherita",
    price: 34,
    tags: ["clasica", "veg"],
    desc: "Sos San Marzano, fior di latte, busuioc proaspăt și ulei de măsline extravirgin. Definiția prin excelență.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["mozz", "basil"] },
    badge: "Cea mai comandată",
  },
  {
    id: "diavola",
    name: "Diavola",
    price: 42,
    tags: ["clasica", "picanta"],
    desc: "Salam picant calabrez, mozzarella, chili proaspăt și un strop de miere iute la final.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["pepperoni", "chili"] },
  },
  {
    id: "quattro",
    name: "Quattro Formaggi",
    price: 46,
    tags: ["veg", "speciala"],
    desc: "Bază albă, mozzarella, gorgonzola dolce, parmigiano 24 de luni și pecorino romano.",
    pizza: { sauce: "white", cheese: 2, toppings: ["mozz", "gorgonzola", "parmesan"] },
  },
  {
    id: "capricciosa",
    name: "Capricciosa",
    price: 45,
    tags: ["clasica"],
    desc: "Șuncă praga, ciuperci champignon, inimi de anghinare și măsline Kalamata.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["ham", "mushroom", "artichoke", "olive"] },
  },
  {
    id: "prosciutto",
    name: "Prosciutto e Rucola",
    price: 49,
    tags: ["speciala"],
    desc: "Prosciutto crudo di Parma maturat 18 luni, rucola, parmigiano ras și reducție de balsamic.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["prosciutto", "arugula", "parmesan"] },
    badge: "Recomandarea chef-ului",
  },
  {
    id: "vegetariana",
    name: "Ortolana",
    price: 39,
    tags: ["veg"],
    desc: "Ardei copți, ciuperci, ceapă roșie, porumb dulce și roșii cherry — grădina, pe aluat.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["pepper", "redpepper", "mushroom", "onion", "corn"] },
  },
  {
    id: "pesto",
    name: "Genovese",
    price: 44,
    tags: ["veg", "speciala"],
    desc: "Pesto de busuioc făcut în casă, mozzarella, roșii cherry confiate și parmigiano.",
    pizza: { sauce: "pesto", cheese: 1, toppings: ["tomato", "parmesan", "basil"] },
  },
  {
    id: "hawaii",
    name: "Hawaii",
    price: 41,
    tags: ["clasica"],
    desc: "Șuncă și ananas. Controversată academic, iubită empiric. Lăsăm datele să vorbească.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["ham", "pineapple"] },
  },
  {
    id: "inferno",
    name: "Inferno",
    price: 47,
    tags: ["picanta", "speciala"],
    desc: "'Nduja calabreză, jalapeño, ceapă roșie și chili. Nu pentru cei slabi de inimă.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["nduja", "jalapeno", "onion", "chili"] },
    badge: "🌶 Nivel 3/3",
  },
  {
    id: "tartufo",
    name: "Tartufo Nero",
    price: 58,
    tags: ["veg", "speciala"],
    desc: "Cremă de smântână, ciuperci de pădure, fior di latte și trufe negre rase la masă.",
    pizza: { sauce: "white", cheese: 1, toppings: ["mushroom", "truffle", "parmesan"] },
  },
  {
    id: "tonno",
    name: "Tonno e Cipolla",
    price: 43,
    tags: ["clasica"],
    desc: "Ton în ulei de măsline, ceapă roșie de Tropea și măsline Kalamata.",
    pizza: { sauce: "tomato", cheese: 1, toppings: ["tuna", "onion", "olive"] },
  },
  {
    id: "bufalina",
    name: "Bufalina",
    price: 48,
    tags: ["veg", "speciala"],
    desc: "Mozzarella di bufala campana DOP adăugată după coacere, roșii cherry și busuioc.",
    pizza: { sauce: "tomato", cheese: 0, toppings: ["mozz", "tomato", "basil"] },
  },
];

const CATEGORIES = [
  { id: "toate", label: "Toate" },
  { id: "clasica", label: "Clasice" },
  { id: "veg", label: "Vegetariene" },
  { id: "picanta", label: "Picante" },
  { id: "speciala", label: "Specialități" },
];

const TAG_LABELS = { clasica: "Clasică", veg: "Veg", picanta: "Picantă", speciala: "Specialitate" };

/** Coduri promoționale: procent de reducere. */
const PROMO_CODES = { TEHNICI10: 10, STUDENT15: 15 };

const DELIVERY = { fee: 9, freeOver: 100 };

/** Program: [deschidere, închidere] în ore; 25 = 01:00 a doua zi. Index 0 = duminică. */
const SCHEDULE = [
  [12, 23], [11, 23], [11, 23], [11, 23], [11, 23], [11, 25], [11, 25],
];
