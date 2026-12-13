# Line 87 source notes

[Historic Rail Data](https://www.historicraildata.eu/site/en/histori-/content/line/144/general) traces Line 87 from Bassilly to Tournai via Lessines and Renaix (Ronse). The four playable chapters follow a shorter stretch of the modern RAVeL from Ellezelles to the N42 north of Lessines. They draw on photographs, timetables and local stories from different periods.

## What the sources establish

| Place | Evidence | How it informs the game |
|---|---|---|
| Ellezelles | [En Lignes, issue 87, p. 65](https://tassignon.be/trains/PDF/EnLignes_087.pdf#page=65) and [the municipality of Silly](https://www.silly.be/loisirs-tourisme/tourisme/patrimoine/ancien-pont-du-chemin-de-fer/) | Lessines to Flobecq opened on 5 June 1882. The line reached Ellezelles on 1 September 1882 and Renaix on 15 October 1883. The route from Ellezelles to Zottegem opened on 1 July 1885. The game uses the familiar later numbers 87 and 82. |
| Ellezelles station | [La Saga des Gares](https://www.lasagadesgares.be/wordpress/ellezelles/) | Both lines served the station. The tracks divided at Rigaudrye. The stationmaster lived upstairs and had a garden near the crossing. The waiting room occupied the wing facing Flobecq. The main building was dismantled in 1995, so it will be missing from the live camera view. |
| Flobecq | [SNCV timetable, February–May 1936, table 403](https://www.tassignon.be/trains/PDF/IO-OR-19360202-19360514-SNCV-Trains-Bus.pdf#page=95) | In the Flobecq to Ath direction, service 81 left Flobecq station at 5.30 a.m. on Ath market days, usually Thursdays. The timetable supports a specific example of a tram connection at the railway station. |
| Flobecq countryside | [Maison des Plantes](https://www.visitmaisondesplantes.be/section/1018/decouvrir) | The museum reports 150 hectares of medicinal plants around Deux-Acren, Lessines and Flobecq in 1929, including 23 hectares in Flobecq. The crop totals tell us nothing about the freight on a specific train. |
| Ogy | [Service de trains, 6 October 1941, table 87](https://www.tassignon.be/trains/PDF/Service%20de%20trains%20-%20Treindienst_19411006.pdf#page=92) | The sequence towards Lessines is Ellezelles, Rigaudrye, Flobecq (Planche), Flobecq, Ogy, Ghoy and Lessines. Read the distance column in the opposite direction for Lessines–Ghoy (2.6 km) and Ghoy–Ogy (3.2 km). These are railway distances. The order does not imply that every train called at every stop. |
| Lessines | [Notre-Dame à la Rose, hospital history](https://www.notredamealarose.be/decouvrir/histoire/) | The Dendre carried cloth and passes beneath the hospital. Alix de Rosoit founded the hospital. June 1243 dates its oldest surviving charter. The institution already existed at that point. |
| Lessines crossing | [1941 timetable, table 87](https://www.tassignon.be/trains/PDF/Service%20de%20trains%20-%20Treindienst_19411006.pdf#page=92) and [the supplied postcard](../resources/postcards/lessines/lessines-baraque-marcel-05b.jpg) | The railway lists Lessines and Lessines (Carrières) separately. The card reads *Lessines. — Baraque Marcel.* The white 2 on the hut is visible in the scan. The exact location of the crossing remains unverified, so the game omits the camera comparison here. |

## Map and physical visits

[Wallonia’s official RAVeL route](https://ravel.wallonie.be/home/itineraires/local/ligne-87---ravel-du-pays-des-collines.html) gives the trail length as 13 km, with a start at Rue Mont, a brief road connection at Flobecq and a finish at the N42. The closure notice covers the section from Rue de Houtain in Ghoy to the N42 and the Dendre trail. The signposted diversion goes through central Lessines. The app uses the device calendar to show the warning from 5 October 2026 through the planned end date of 26 March 2027. The GPX still shows the usual route. Check the official notice and follow local signs when visiting.

The [supplied GPX](../wwwroot/trails/trails.gpx) measures about 13.23 km in the game’s local map projection. The background uses modern [OpenStreetMap](https://www.openstreetmap.org/copyright) features. The [station list](../Services/Station.cs) uses approximate locations near the [TEC Ancienne Gare stops](https://horaires.tec-ht.be/m_87_lignecomplete.pdf#page=2) at Ellezelles and Ogy and the [former Flobecq station](https://fr.wikipedia.org/wiki/Gare_de_Flobecq).

| Chapter | Distance along the GPX | Reference point |
|---|---:|---|
| Ellezelles | 0 km | The trail starts near the former station at Rue Mont. |
| Flobecq | 5.74 km | The nearest point on the trail is about 51 m from the station coordinates. |
| Ogy | 9.18 km | The game places the marker on the trail near the former station. |
| Lessines | 13.23 km | The game ends at the N42, before the railway station in town. |

This explains why the game has roughly 4.05 km left after Ogy while the 1941 timetable gives 5.8 km to Lessines station. GPS measures progress along the modern path. Players align the camera with the postcard by eye.

The [local street and path layer](../wwwroot/trails/local-streets.json) uses OpenStreetMap features within roughly 700 metres of the trail. See the [map checks](../tests/RouteCheck/README.md) for coverage and licensing. [Gaston’s questions](trail-questions.md) use ten points along the GPX. Some are regional stories. Their locations indicate a place to listen, without identifying a particular field or building.

## Reading the pictures

The [puzzle notes](../Puzzles/README.md) identify details visible in the scans, including the 26 November 1906 postmark on the Ellezelles card. That date belongs to the mailing. The original photograph could predate it. The line continued beyond Ogy, even though its postcard tells everyone to get off. We cannot identify the particular train or establish the writer’s intent.

Gaston is a fictional conductor with a synthetic voice. The cab ride and the three [supplied films](../resources/ai-renders/) are reconstructions. The railway worker portrait has no confirmed location, date or identity.

Time Shutter opens with an original postcard scan at Ellezelles, Flobecq and Ogy. At Lessines it uses the earlier blue gateway view credited below. Visitors can compare these images with [community photos](../README.md) at the same stop. Contributors supply the years and captions. These details have not been independently verified.

The [film collection](../Components/StationFilms.razor) associates the Flobecq and Ogy films with their respective chapters. The Flobecq film shows a poster for festivities on 8 June 1882. The railway opening date was 5 June. The Ogy finale pairs its meadow view with the matching film. The montage spans multiple places and is available from the collection. No film in this set has been confirmed for Ellezelles or Lessines.

## Street photos and panoramas

In **Compare → Photos**, the live camera and indoor demo use [outlines traced on the original scans](../wwwroot/js/history/station-cutouts.js) to place the Ellezelles, Flobecq and Ogy station buildings over a new view. The placement is illustrative. The viewpoints differ, and the Ellezelles passenger building was demolished in 1995. At Lessines the gateway has no verified railway postcard, so the comparison uses recent photos.

The [street photographs](../wwwroot/street/) and their adapted WebP copies are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The game credits the photographer and links to the source under each view. [StationViews.cs](../Services/StationViews.cs) maps the source IDs and dates to the local images. All are resized and recompressed. The Ellezelles and Flobecq June 2025 images are cropped. The Ellezelles 2024 track view is a flat projection from a spherical photograph.

| Place | Images and authors | What can be compared |
|---|---|---|
| Ellezelles | [Hugo.3329, July 2020](https://commons.wikimedia.org/wiki/File:Emplacement_de_l%27ancienne_gare_d%27Ellezelles.jpg), [Mizuna, December 2024](https://api.panoramax.xyz/?pic=899400b2-d92c-4b25-a3d5-a78b20dad2de), [JeanRonse, June 2025](https://api.panoramax.xyz/?pic=d7a31aba-8f1f-48ea-a64d-5b799e7cd312) | The two recent cameras were about 2.3 m apart looking east along the track bed. The 2020 picture shows the other side. The [December 2024 panorama by Mizuna](https://api.panoramax.xyz/?pic=7f9efc78-5ebd-45e9-8e82-0b9730db8836) is at the crossing. |
| Flobecq | [Ludwig Dupas, May 2020](https://commons.wikimedia.org/wiki/File:Gare_de_Flobecq_%281%29.jpg), [JeanRonse, June 2025](https://api.panoramax.xyz/?pic=2f02364b-9a6a-44c9-b597-bf7cf7957d70) | The street side of the station from different positions on the square. |
| Flobecq square | [Station square, circa 1910](https://commons.wikimedia.org/wiki/File:GarePlaceFlobecq1910.jpg) and [Mizuna, 6 December 2024](https://api.panoramax.xyz/?pic=eb52c0f4-8ef9-4a83-b35f-a1badbe19d04) | The newer WebP is a flat projection of the panorama. Compare the gable on the left and the houses across the square. The live shutter also offers the platform side with a steam train. |
| Flobecq 360° | Mizuna, [6 December 2024](https://api.panoramax.xyz/?pic=48795200-c297-4abd-a4e0-a94f555753d9) and [2 April 2025](https://api.panoramax.xyz/?pic=713e9063-cbbc-4bcf-811f-aa27e7d8bb09) | A nearby crossing seen from opposite lanes. The recorded positions differ by about 19 m. These panoramas are retained as source material. The Photos view uses still photographs for alignment. |
| Ogy | [vjyblauw, published by July 2023](https://api.panoramax.xyz/?pic=a5e8735c-4c55-4d1c-ac13-7280c4b1df06), JeanRonse, June 2025 [crossing](https://api.panoramax.xyz/?pic=f963e78a-81e0-4d1c-b685-256cb8879318) and [approach](https://api.panoramax.xyz/?pic=c06d3b9d-961a-4b8d-8c03-c8c91afa7eb5) | The shutter uses the [platform postcard](../wwwroot/puzzles/img/ogy-4-tout-le-monde-descend.jpg) with the rails in view. The 2025 approach looks along the former track bed from a different position. The crossing sign appears in both recent crossing views. |
| Lessines | [vjyblauw, published by July 2023](https://api.panoramax.xyz/?pic=243a6a35-51c8-4cdd-b775-9071ea5285a4), JeanRonse, June 2025 [gateway](https://api.panoramax.xyz/?pic=84c5d9de-5f8d-4c79-ad63-7aca810713a4) and [crossing](https://api.panoramax.xyz/?pic=3a8566eb-4ea7-4ffa-952b-2819d5ce10c4) | Both gateway views are about 195 m before the N42. The N42 view stands alone. |

Two images came to Panoramax through MapComplete in 2024. The earlier contributions at [Ogy](https://www.openstreetmap.org/changeset/138927502) and [Lessines](https://www.openstreetmap.org/changeset/138929514) establish publication by 24 July 2023. The original files have no capture date.

## Reconstructing the stations

The three models use the [project’s postcards](../resources/postcards/) for the outlines, gables, openings and canopies. Window layouts hidden in the photographs, distances, colours, the surrounding fields and most furnishings are interpretations. The models are independent station scenes. They cannot establish exact property boundaries, former track alignments or the date of a scan.

- [La Saga des Gares](https://www.lasagadesgares.be/wordpress/ellezelles/) describes the three-bay block, waiting room, service court, three passenger tracks and island shelter at Ellezelles.
- [Flobecq](https://www.garesbelges.be/flobecq.htm) uses the station square, hotel and platform views for the brick station and iron canopy.
- [Ogy](https://www.garesbelges.be/ogy.htm) uses the meadow, frontage and platform views for the round gable openings, fence, pole and sheltered platform.
- Lessines has no station reconstruction. The route ends before the urban station and the location of the Baraque Marcel postcard remains unconfirmed.

## Gaston and the train

The cab, map markers and 3D platforms use the same station designs. Their placement beside the moving train is illustrative. The four poses in the [Blender project](../Character-Designs/gaston-blender-meshy/) supply the greeting, pointing, remembering and watch scenes. The game adds the jump from the portrait, speech motion and camera angles. See the [export and playback notes](performance.md#rebuilding-gaston).

The locomotive is an interpretation. Its driving wheel diameter of 1.80 m and 4-4-2 wheel arrangement draw on the [Belgian Type 15](https://rixke.tassignon.be/spip.php?article707=&lang=fr) and [Monographies des Locomotives](https://www.tassignon.be/trains/machiniste/005/machiniste_005.htm). The [operating handbook](https://www.tassignon.be/trains/livret/livret_www.htm) provides historical context. The game synthesises four exhaust beats per driving wheel revolution. The whistle, braking, rail spacing and steam release are sound design choices. No particular engine or recording has been identified for these journeys.

## Other lines

Ticket artwork and the cancellation mark come from the supplied LLDS HTML prototype. The other tickets point to Wallonia’s guides for [L86](https://ravel.wallonie.be/home/itineraires/local/ligne-86.html), [L98](https://ravel.wallonie.be/home/itineraires/local/lignes-98-du-borinage/de-cuesmes-mons-a-quievrain.html), [L142](https://ravel.wallonie.be/home/itineraires/local/ligne-142/de-jodoigne-a-namur.html) and [L613 with L163](https://ravel.wallonie.be/home/itineraires/local/lignes-613-et-163/de-houffalize-a-bastogne.html). Their distances apply to the selected RAVeL sections. L87 is the playable route.
