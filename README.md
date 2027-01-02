# Alicante Atlas

Interactive 3D map of the buildings of Alicante, Benidorm and Elche built since 1950: year, floors, homes, energy class, area rents and incomes, distance to the beach.

https://cromaniuc.github.io/alicante-map/

## Files

- `index.json`: one column per field, one entry per building record
- `places.json`: tram, bus, shops, pharmacies, schools
- `city.pmtiles`: map shapes
- `atlas.js`, `atlas.css`: the map

The files above are for Alicante. Every other city has its own folder (`benidorm/`, `elche/`) with the same data files and pages.

## Sources

Dirección General del Catastro, Generalitat Valenciana (energy certificates), INE, MIVAU (SERPAVI), Aguas de Alicante (neighbourhood limits, CC BY-NC 4.0), © OpenStreetMap contributors (ODbL). Details are on the site's sources page.

## Copyright

© 2027 Cezar Romaniuc. All rights reserved. The code and design may not be copied, modified or republished without written permission. This does not cover the data, which keeps the licences of its sources (the parts taken from OpenStreetMap stay under the ODbL), or the libraries in `vendor/`, which keep their own.
