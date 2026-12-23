import type { CategoryId } from './categories';

/**
 * Wörterbuch für die automatische Einsortierung. Es reichen Grundwörter: Zusammensetzungen werden
 * über das Wortende erkannt (Vollkornbrot → Brot), Umlaute und Mehrzahl gleichen sich aus.
 * Ausnahmen (Zahnpasta ist keine Pasta) stehen als ganzes Wort in der richtigen Abteilung.
 */
export const DICTIONARY: Record<Exclude<CategoryId, 'other'>, string> = {
  produce: `
    Obst, Früchte, Gemüse, Salat, Apfel, Birne, Banane, Orange, Mandarine, Clementine, Zitrone, Limette, Grapefruit,
    Traube, Trauben, Kirsche, Pflaume, Zwetschge, Zwetschgen, Aprikose, Pfirsich, Nektarine, Mango, Ananas, Kiwi, Melone, Papaya,
    Granatapfel, Feige, Dattel, Avocado, Beeren, Erdbeere, Himbeere, Heidelbeere, Brombeere, Johannisbeere, Rhabarber,
    Rüebli, Karotte, Möhre, Kartoffel, Härdöpfel, Süsskartoffel, Tomate, Gurke, Peperoni, Peperoncini, Paprika, Chili,
    Zucchetti, Zucchini, Aubergine, Zwiebel, Schalotte, Knoblauch, Knobli, Ingwer, Lauch, Sellerie, Fenchel, Kohl,
    Blumenkohl, Rotkohl, Rotkraut, Broccoli, Brokkoli, Kohlrabi, Rosenkohl, Wirz, Kabis, Chabis, Spinat, Mangold,
    Krautstiel, Spargel, Spargeln, Artischocke, Radiesli, Radieschen, Rettich, Randen, Rande, Pastinake, Kürbis, Mais, Maiskolben,
    Kefen, Pilze, Champignon, Champignons, Steinpilze, Nüsslisalat, Kopfsalat, Eisbergsalat, Rucola, Chicorée, Endivie, Lattich, Zuckerhut,
    Kresse, Sprossen, Kräuter, Basilikum, Petersilie, Peterli, Schnittlauch, Koriander, Minze, Rosmarin, Thymian, Dill,
    Suppengemüse, Bohnen, Erbsen, Marroni, Tofu`,
  bread: `
    Brot, Brötli, Brötchen, Weggli, Mutschli, Bürli, Gipfeli, Gipfel, Croissant, Zopf, Butterzopf, Baguette, Ciabatta,
    Focaccia, Toast, Toastbrot, Bagel, Semmel, Brezel, Bretzel, Laugenbrezel, Laugengipfel, Grittibänz, Fladenbrot,
    Pitabrot, Pita, Tortilla, Tortillas, Wraps, Wrap, Burgerbrötli, Burger Buns, Buns, Berliner, Schnecke, Nussgipfel,
    Wähe, Kuchen, Torte, Muffin, Cake, Hefeschnecke, Panettone, Dreikönigskuchen, Ruchbrot`,
  dairy: `
    Milch, Vollmilch, Drink, Milchdrink, Hafermilch, Haferdrink, Mandelmilch, Sojamilch, Buttermilch, Ei, Eier, Butter,
    Bratbutter, Kochbutter, Margarine, Rahm, Vollrahm, Halbrahm, Kaffeerahm, Sauerrahm, Saurer Halbrahm, Schlagrahm, Sahne,
    Schmand, Crème fraîche, Creme fraiche, Joghurt, Jogurt, Yoghurt, Quark, Skyr, Kefir, Käse, Mozzarella, Parmesan, Sbrinz,
    Gruyère, Greyerzer, Emmentaler, Appenzeller, Tilsiter, Raclette, Raclettekäse, Fondue, Fonduemischung, Feta, Halloumi,
    Ricotta, Mascarpone, Hüttenkäse, Cottage Cheese, Camembert, Brie, Gorgonzola, Gouda, Tomme, Vacherin, Reibkäse,
    Frischkäse, Philadelphia, Blévita Käse, Pudding, Vanillecreme, Caramelköpfli, Milchschnitte, Tête de Moine,
    Kuchenteig, Blätterteig, Pizzateig, Mürbeteig, Hefe, Frische Pasta, Frische Ravioli`,
  meat: `
    Fleisch, Hackfleisch, Gehacktes, Hack, Rindfleisch, Rind, Schwein, Schweinefleisch, Kalb, Kalbfleisch, Lamm, Poulet,
    Pouletbrust, Pouletbrüstli, Huhn, Hähnchen, Hühnchen, Truthahn, Pute, Trute, Ente, Schnitzel, Plätzli, Steak, Entrecôte, Filet,
    Kotelett, Braten, Voressen, Geschnetzeltes, Ragout, Gulasch, Cordon Bleu, Burger, Hamburger, Speck, Speckwürfeli, Schinken,
    Salami, Salametti, Wurst, Würstli, Würstchen, Cervelat, Bratwurst, Wienerli, Lyoner, Mortadella, Aufschnitt, Fleischkäse, Bündnerfleisch,
    Trockenfleisch, Rohschinken, Landjäger, Mostbröckli, Leberwurst, Leber, Chicken Wings, Wings, Nuggets, Fisch, Lachs,
    Rauchlachs, Forelle, Egli, Felchen, Dorsch, Kabeljau, Pangasius, Crevetten, Garnelen, Shrimps, Muscheln, Surimi`,
  pantry: `
    Teigwaren, Pasta, Nudeln, Spaghetti, Penne, Hörnli, Fusilli, Tagliatelle, Lasagne, Lasagneblätter, Ravioli, Tortellini, Gnocchi,
    Spätzli, Reis, Risotto, Milchreis, Couscous, Bulgur, Quinoa, Polenta, Griess, Linsen, Kichererbsen, Kidneybohnen, Weisse Bohnen,
    Mehl, Zucker, Puderzucker, Vanillezucker, Salz, Pfeffer, Gewürz, Gewürze, Aromat, Curry, Paprikapulver, Zimt, Muskat, Oregano,
    Bouillon, Brühe, Suppe, Sauce, Sosse, Soße, Tomatensauce, Bratensauce, Sugo, Pelati, Passata, Tomatenpüree, Tomatenmark,
    Dosentomaten, Gehackte Tomaten, Pesto, Ketchup, Senf, Mayonnaise, Mayo, Thomy, Sojasauce, Tabasco, Essig, Balsamico, Öl, Olivenöl,
    Rapsöl, Sonnenblumenöl, Sesamöl, Bratöl, Kokosöl, Kokosmilch, Dressing, Salatsauce, Konfitüre, Konfi, Gonfi, Marmelade, Honig, Nutella,
    Brotaufstrich, Erdnussbutter, Cenovis, Müesli, Müsli, Cornflakes, Haferflocken, Flocken, Birchermüesli, Granola, Kaffee, Kaffeebohnen,
    Kaffeekapseln, Kapseln, Kaffeepads, Tee, Kräutertee, Schwarztee, Ovomaltine, Ovo, Kakao, Caotina, Backpulver, Trockenhefe, Natron,
    Gelatine, Maizena, Stärke, Paniermehl, Mandeln, Gemahlene Mandeln, Haselnüsse, Baumnüsse, Rosinen, Kokosraspel, Sesam,
    Leinsamen, Kuchenmischung, Backmischung, Schokoladenpulver, Kochschokolade, Thon, Thunfisch, Sardellen, Sardinen,
    Oliven, Kapern, Essiggurken, Cornichons, Saure Gurken, Silberzwiebeln, Sauerkraut, Apfelmus, Ananas Dose, Konserve, Konserven, Büchse,
    Rösti, Stocki, Kartoffelstock, Zwieback, Knäckebrot, Reiswaffeln, Kondensmilch, Babybrei, Brei, Babynahrung, Milchpulver`,
  frozen: `
    Glace, Glacé, Eis, Glacecornets, Cornets, Speiseeis, Vanilleglace, Sorbet, Eiswürfel, Pizza, Tiefkühlpizza, Fischstäbli, Fischstäbchen, Pommes,
    Pommes frites, Frites, Kroketten, Rahmspinat, Wedges, Frühlingsrollen, Schinkengipfeli, Chäschüechli`,
  drinks: `
    Wasser, Mineralwasser, Mineral, Saft, Orangensaft, Apfelsaft, Süssmost, Most, Schorle, Sirup, Cola, Coca Cola, Coci, Pepsi, Fanta,
    Sprite, Rivella, Eistee, Ice Tea, Limonade, Limo, Citro, Tonic, Energy Drink, Red Bull, Smoothie, Bier, Wein, Weisswein,
    Rotwein, Prosecco, Sekt, Champagner, Schnaps, Rum, Gin, Vodka, Whisky, Aperol, Campari, Apfelwein, Getränke, Multivitaminsaft`,
  snacks: `
    Chips, Zweifel, Pommes Chips, Nüssli, Nüsse, Erdnüsse, Cashew, Cashews, Pistazien, Studentenfutter, Popcorn, Salzstangen, Flips, Cracker,
    Blévita, Darvida, Schokolade, Schoggi, Schoggistängeli, Schokoriegel, Riegel, Kägi fret, Kägi, Toblerone, Ragusa, Kinder Schokolade,
    Kinderschokolade, Guetzli, Guezli, Kekse, Keks, Biscuits, Biskuit, Cookies, Waffeln, Lebkuchen, Biberli, Gummibärli, Gummibärchen, Haribo,
    Bonbon, Bonbons, Zältli, Täfeli, Kaugummi, Süssigkeiten, Marshmallows, Pralinen, Mailänderli, Zimtsterne, Brunsli, Dörrfrüchte`,
  household: `
    WC-Papier, Toilettenpapier, Klopapier, Haushaltpapier, Haushaltspapier, Küchenpapier, Küchenrolle, Servietten, Papier, Abfallsack, Abfallsäcke,
    Kehrichtsack, Kehrichtsäcke, Züri-Sack, Müllsack, Müllsäcke, Müllbeutel, Kompostbeutel, Alufolie, Folie, Frischhaltefolie, Backpapier, Backtrennpapier,
    Gefrierbeutel, Zahnstocher, Waschmittel, Weichspüler, Abwaschmittel, Spülmittel, Geschirrspülmittel, Geschirrspültabs, Tabs,
    Regeneriersalz, Glanzspüler, Putzmittel, Allzweckreiniger, Reiniger, Glasreiniger, WC-Reiniger, WC-Ente, Entkalker,
    Schwamm, Schwämme, Putzlappen, Lappen, Handschuhe, Besen, Batterie, Batterien, Glühbirne, Glühbirnen, Kerze, Kerzen, Streichhölzer, Zündhölzli,
    Feuerzeug, Anzündwürfel, Holzkohle, Kohle, Klebeband, Leim, Blumen, Blumenerde, Erde, Tulpen, Dünger, Katzenfutter, Hundefutter, Tierfutter, Futter,
    Katzenstreu, Katzensand, Streu, Leckerli, Geschenkpapier, Couvert, Couverts, Briefmarken`,
  care: `
    Shampoo, Conditioner, Duschgel, Duschmittel, Dusch, Seife, Handseife, Zahnpasta, Zahnbürste, Zahnseide, Mundwasser, Mundspülung, Deo, Deodorant, Creme,
    Handcreme, Gesichtscreme, Sonnencreme, Bodylotion, Lotion, Rasierer, Rasierklingen, Rasierschaum, Wattestäbchen, Wattepads, Watte, Binden,
    Tampons, Slipeinlagen, Taschentücher, Nastüchli, Feuchttücher, Windeln, Pampers, Pflaster, Schmerzmittel, Dafalgan,
    Vitamine, Haarspray, Haargel, Haarfarbe, Lippenpomade, Labello, Make-up, Mascara, Nagellack, Abschminktücher,
    Desinfektionsmittel, Hustensirup, Nasenspray, Kondome, Kontaktlinsenmittel`,
};
