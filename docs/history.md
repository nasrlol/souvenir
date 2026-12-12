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

## Reading the pictures

The [puzzle notes](../Puzzles/README.md) identify details visible in the scans, including the 26 November 1906 postmark on the Ellezelles card. That date belongs to the mailing. The original photograph could predate it. The line continued beyond Ogy, even though its postcard tells everyone to get off. We cannot identify the particular train or establish the writer’s intent.

Gaston is a fictional conductor with a synthetic voice. The cab ride and the three [supplied films](../resources/ai-renders/) are reconstructions. The camera shutter uses the original postcard scans. The railway worker portrait has no confirmed location, date or identity.

The [film collection](../Components/StationFilms.razor) associates the Flobecq and Ogy films with their respective chapters. The Flobecq film shows a poster for festivities on 8 June 1882. The railway opening date was 5 June. The Ogy finale pairs its meadow view with the matching film. The montage spans multiple places and is available from the collection. No film in this set has been confirmed for Ellezelles or Lessines.
