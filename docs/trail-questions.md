# Gaston’s questions along Line 87

[TrailQuestions](../Services/TrailQuestions.cs) uses distances along the modern [GPX](../wwwroot/trails/trails.gpx), starting at Ellezelles. The [route parser](../Services/GpxParser.cs) removes consecutive duplicate points, leaving 542 samples and a track length of 13,232.97 m.

To reproduce the positions, convert longitude to eastings with `(lon − 3.6745) × 70600` and latitude to southings with `(50.745 − lat) × 111200`. Project each reference point onto every segment, clamping to the segment ends. For the closest projection, add the distance along that segment to the total at its start and round to the nearest metre. The offset is the gap between the reference and projection. It says nothing about the survey accuracy of a historical map pin.

| Metres | Topic | Reference latitude, longitude | Offset | Position source |
|---:|---|---|---:|---|
| 0 | Ellezelles | 50.744966351, 3.674528519 | 0 m | First GPX sample near [Rue Mont](https://ravel.wallonie.be/home/itineraires/local/ligne-87---ravel-du-pays-des-collines.html) |
| 1,269 | Rigaudrye | 50.744972, 3.691585 | 0.6 m | [Historic Rail Data, SBE1321](https://www.historicraildata.eu/S/SBE1321) |
| 2,960 | Flobecq-Planche | 50.745929, 3.714696 | 1.9 m | [Historic Rail Data, SBE500](https://www.historicraildata.eu/S/SBE500) |
| 4,740 | Pays des Collines | 50.7434972, 3.7378972 | 0.6 m | [Panoramax, JeanRonse, 1 June 2025](https://api.panoramax.xyz/?pic=0686817d-489d-4b24-af05-53247f7271e2) |
| 5,741 | Flobecq | 50.737500, 3.746940 | 51.4 m | [Chapter marker](../Services/Station.cs) near [Place de la Station](https://www.openstreetmap.org/way/560527896) |
| 7,615 | Flobecq – Ogy | 50.7294583, 3.7647593 | 0.1 m | [Panoramax, JeanRonse, 1 June 2025](https://api.panoramax.xyz/?pic=c50837e7-4b72-4f6d-9f19-d8a84cd7c986) |
| 9,182 | Ogy | 50.722330, 3.783840 | 5.6 m | [Chapter marker](../Services/Station.cs) near [Rue Pont Madeleine](https://www.openstreetmap.org/way/411119864) |
| 10,764 | Ogy – Ghoy | 50.7191043, 3.8048817 | 0.3 m | [Panoramax, JeanRonse, 1 June 2025](https://api.panoramax.xyz/?pic=f6128eed-aa25-4057-a956-26df1790f0f3) |
| 12,418 | Ghoy | 50.723789, 3.825895 | 1.5 m | [Historic Rail Data, SBE575](https://www.historicraildata.eu/S/SBE575) |
| 13,233 | Lessines | 50.726472367, 3.835547544 | 0 m | Last GPX sample by the [N42 north of town](https://ravel.wallonie.be/home/itineraires/local/ligne-87---ravel-du-pays-des-collines.html) |

## What the family can learn here

- [La Saga des Gares](https://www.lasagadesgares.be/wordpress/ellezelles/) describes the stationmaster’s home and the tracks separating at Rigaudrye. The [1941 timetable, table 87](https://www.tassignon.be/trains/PDF/Service%20de%20trains%20-%20Treindienst_19411006.pdf#page=92) gives 2.7 km from Planche to Flobecq and 3.2 + 2.6 km from Ogy via Ghoy to Lessines station. Our ride finishes before the station.
- The [park’s landscape charter, part 1, p. 156](https://environnement.wallonie.be/files/eDocs%20Environnement/legis/parcsespacesverts/parc047b.pdf#page=156) describes the Flobecq dairy, butter shipments and market tram. The modern trail takes a short road connection here, which explains the larger offset.
- The three Panoramax views locate stretches of the path for regional stories. [Wallonia’s RAVeL guide](https://ravel.wallonie.be/home/itineraires/local/ligne-87---ravel-du-pays-des-collines.html) describes local birds and [Maison des Plantes](https://www.visitmaisondesplantes.be/section/1018/decouvrir) gives regional crop totals. Neither identifies a particular sighting or plot of land. The [EuroVelo 5 stage](https://ravel.wallonie.be/home/itineraires/international/eurovelo-5/de-renaixronse-a-grammontgeraardsbergen.html) links the old line with the Dendre. Check [current route notices](https://ravel.wallonie.be/home/itineraires/local/ligne-87---ravel-du-pays-des-collines.html) for diversions near Ghoy.
- Ogy’s sheep and round window appear in the [meadow postcard](../wwwroot/puzzles/img/ogy-1-vue-du-chemin-de-fer.jpg) and [Gares belges collection](https://www.garesbelges.be/ogy.htm). The [hospital’s own history](https://www.notredamealarose.be/decouvrir/histoire/) places the Dendre beneath the hospital in town. Both questions use historical views and accounts, without assuming the player can see those landmarks.
