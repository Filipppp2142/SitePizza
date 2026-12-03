# 🍕 Forno Vero — site pentru o pizzerie napoletană

Site de o pagină pentru o pizzerie fictivă, realizat pentru disciplina **Tehnici de programare**.
Scris în **HTML5, CSS3 și JavaScript (ES2020)** simplu: fără framework-uri, fără pas de build și fără imagini externe.

## Cum se rulează

Deschide `index.html` în orice browser modern (merge și cu dublu-click). Nu trebuie instalat nimic.

## Funcționalități

| Zonă | Ce face |
|---|---|
| **Imagini de pizza procedurale** | Fiecare pizza este un SVG generat în timp real din rețeta ei (sos, brânză, ingrediente). Un PRNG determinist (Mulberry32 + hash FNV-1a) face ca aceeași rețetă să dea mereu aceeași imagine. |
| **Meniu** | Filtre pe categorii (cu numărători), căutare care ignoră diacriticele, găsește și după ingrediente și evidențiază potrivirea, sortare, alegerea mărimii cu recalcularea prețului. |
| **Constructor de pizza** | Mărime, bază, cantitatea de mozzarella și până la 6 toppinguri, cu imaginea și prețul actualizate live. „Surprinde-mă" folosește amestecarea Fisher–Yates. |
| **Coș** | Sertar lateral, cantități, coduri promoționale (`STUDENT15`, `TEHNICI10`), bară de progres spre livrarea gratuită. Salvat în `localStorage`. |
| **Finalizare comandă** | `<dialog>` nativ, validarea câmpurilor (telefon românesc, adresă), datele sunt reținute pentru data viitoare, urmărire simulată a comenzii. |
| **Extra** | Temă luminoasă/întunecată (urmează setarea sistemului), „Deschis acum" calculat din program (inclusiv după miezul nopții), carusel de recenzii cu swipe, numere animate, apariții la scroll. |
| **Accesibilitate** | HTML semantic, `aria-*`, navigare din tastatură, focus vizibil, link de salt la conținut, respectă `prefers-reduced-motion`. |
| **Responsive** | Aspect adaptat de la telefoane de 360px până la ecrane late, cu meniu pentru mobil. |

## Structură

```
PizzaSite/
├── index.html      # structura paginii (secțiuni semantice)
├── css/style.css   # sistemul de design: variabile CSS, teme, componente, responsive
└── js/
    ├── data.js     # doar date: meniu, ingrediente, mărimi, program, coduri promo
    ├── pizza.js    # randare SVG procedurală (modul pur, nu atinge DOM-ul)
    └── app.js      # logica aplicației, împărțită în module
```

### Decizii de proiectare

- **Datele sunt separate de logică.** O pizza nouă înseamnă un singur obiect nou în `data.js`. Imaginea ei se generează automat.
- **Module mici, fiecare cu o singură responsabilitate** (`Menu`, `Cart`, `CartUI`, `Builder`, `Checkout`, `Carousel`…), fiecare cu propriul `init()`.
- **Flux de date unidirecțional pentru coș.** `Cart` deține starea, `commit()` o salvează și anunță abonații, iar `CartUI` redesenează interfața. Toate totalurile se calculează într-un singur loc (`Cart.totals()`).
- **Delegarea evenimentelor.** Un singur listener pe grila meniului gestionează toate cardurile.
- **Securitate.** Textul introdus de utilizator trece prin `escapeHtml()` înainte să fie inserat în DOM.
- **Scripturi clasice (fără module ES)**, ca site-ul să meargă și din `file://`, fără server.
