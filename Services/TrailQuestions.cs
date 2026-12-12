namespace souvenir.Services;

public sealed record TrailTopic(int Metres, string Place, string Question, string Answer,
    string Quiz, string[] Choices, int Correct, string Explanation, string SourceUrl);

public static class TrailQuestions
{
    // Distances follow trails.gpx from Ellezelles. See docs/trail-questions.md for the projections.
    private const string Timetable = "https://www.tassignon.be/trains/PDF/Service%20de%20trains%20-%20Treindienst_19411006.pdf#page=92";
    private const string Ellezelles = "https://www.lasagadesgares.be/wordpress/ellezelles/";

    // Language can change mid-ride. Reuse each translation on subsequent GPS updates.
    private static TrailTopic[]? english, french;
    public static TrailTopic[] All => Language.French ? (french ??= Create()) : (english ??= Create());

    private static TrailTopic[] Create() =>
    [
        new(0, "Ellezelles",
            Language.T("How far did the stationmaster walk to work?", "Le chef de gare venait de loin pour travailler ?"),
            Language.T("Just down the stairs! His home was above the station. The main building came down in 1995, but the little signal cabin survived.",
                "Il lui suffisait de descendre l’escalier ! Il habitait à l’étage de la gare. En 1995, on a démonté le bâtiment principal. La petite cabine de signalisation a survécu."),
            Language.T("Who lived upstairs at Ellezelles station?", "Qui habitait à l’étage de la gare d’Ellezelles ?"),
            [Language.T("The driver", "Le machiniste"), Language.T("The stationmaster", "Le chef de gare"), Language.T("The conductor", "Le contrôleur")],
            1, Language.T("The stationmaster had the upstairs flat and a garden near the crossing.",
                "Le chef de gare avait son logement à l’étage et un jardin près du passage à niveau."),
            Ellezelles),

        new(1269, "Rigaudrye",
            Language.T("Why check my ticket so soon after Ellezelles?", "Pourquoi vérifier mon billet dès la sortie d’Ellezelles ?"),
            Language.T("Because the tracks split at Rigaudrye! One branch led to Zottegem, the other to Lessines. We know them today as lines 82 and 87.",
                "Parce qu’à Rigaudrye, les voies se séparaient ! Une branche partait vers Zottegem, l’autre vers Lessines. On les connaît aujourd’hui sous les numéros 82 et 87."),
            Language.T("Our train takes line 87 towards Lessines. Where did the other branch lead?", "Notre train prend la ligne 87 vers Lessines. Où menait l’autre branche ?"),
            ["Ath", "Tournai", "Zottegem"],
            2, Language.T("The branch towards Zottegem opened in 1885. Two tracks linked the junction to Ellezelles.",
                "La branche vers Zottegem a ouvert en 1885. Deux voies reliaient la bifurcation à Ellezelles."),
            Ellezelles),

        new(2960, "Flobecq-Planche",
            Language.T("Did I hear you call out Flobecq twice?", "Vous avez annoncé deux fois Flobecq ?"),
            Language.T("Good ears! On my 1941 timetable, Flobecq (Planche) and Flobecq have separate entries. Travelling towards Lessines, you came to Planche first.",
                "Vous avez l’oreille fine ! Sur mon horaire de 1941, Flobecq (Planche) et Flobecq ont chacun leur ligne. Vers Lessines, on passait d’abord par Planche."),
            Language.T("Which name fits between Rigaudrye and Flobecq on the timetable?", "Quel nom manque entre Rigaudrye et Flobecq sur l’horaire ?"),
            ["Flobecq (Planche)", "Ogy", "Ghoy"],
            0, Language.T("The timetable gives 2.7 km of railway between Planche and Flobecq station.",
                "L’horaire indique 2,7 km de voie ferrée entre Planche et la gare de Flobecq."),
            Timetable),

        new(4740, "Pays des Collines",
            Language.T("Who else might be watching the fields?", "Qui surveille les champs du haut du ciel ?"),
            Language.T("I’d keep an eye out for a buzzard or a kestrel in the nature park. And back in Ellezelles, there’s an owl with a lovely nickname, the White Lady.",
                "Dans le parc naturel, je guetterais la buse ou le faucon crécerelle. Et du côté d’Ellezelles, une chouette porte un joli surnom, la Blanche Dame."),
            Language.T("Which bird do people in Ellezelles call the White Lady?", "À Ellezelles, quel oiseau surnomme-t-on la Blanche Dame ?"),
            [Language.T("A heron", "Un héron"), Language.T("An owl", "Une chouette"), Language.T("A stork", "Une cigogne")],
            1, Language.T("The White Lady is an owl. Other birds of prey, like kestrels, hunt small rodents in these fields.",
                "La Blanche Dame est une chouette. D’autres rapaces, comme le faucon crécerelle, chassent les petits rongeurs dans les champs."),
            "https://ravel.wallonie.be/home/itineraires/local/ligne-87---ravel-du-pays-des-collines.html"),

        new(5741, "Flobecq",
            Language.T("What did the dairy near the station send by train?", "Qu’expédiait la laiterie du quartier de la gare ?"),
            Language.T("Butter, by the kilo! The local cooperative sent it by rail to places including Blaton and Saint-Ghislain. Farmers could also take a steam tram to sell their produce at Ath market.",
                "Du beurre, par kilos ! La coopérative l’envoyait par train, entre autres à Blaton et à Saint-Ghislain. Les fermiers pouvaient aussi prendre le tram à vapeur pour vendre leurs produits au marché d’Ath."),
            Language.T("What did Flobecq’s dairy send by rail to Blaton?", "Quel produit de la laiterie de Flobecq partait en train vers Blaton ?"),
            [Language.T("Butter", "Du beurre"), Language.T("Cream", "De la crème"), Language.T("Cheese", "Du fromage")],
            0, Language.T("Butter travelled by train. The station district also had a chicory factory and several breweries.",
                "Le beurre voyageait en train. Dans le quartier de la gare, il y avait aussi une fabrique de chicorée et plusieurs brasseries."),
            "https://environnement.wallonie.be/files/eDocs%20Environnement/legis/parcsespacesverts/parc047b.pdf#page=156"),

        new(7615, "Flobecq – Ogy",
            Language.T("What did local families grow for the pharmacy?", "Que cultivaient les familles du coin pour la pharmacie ?"),
            Language.T("Medicinal plants! In 1929, growers around Flobecq, Lessines and Deux-Acren devoted 150 hectares to them. By the 1950s, that trade had almost disappeared here.",
                "Des plantes médicinales ! En 1929, on leur consacrait 150 hectares autour de Flobecq, Lessines et Deux-Acren. Dans les années 1950, cette culture avait presque disparu dans la région."),
            Language.T("What crop does Flobecq’s Maison des Plantes remember?", "Quelle culture la Maison des Plantes de Flobecq fait-elle découvrir ?"),
            [Language.T("Hops for beer", "Le houblon pour la bière"), Language.T("Flax for linen", "Le lin pour le tissu"), Language.T("Medicinal plants", "Les plantes médicinales")],
            2, Language.T("Flobecq alone accounted for 23 hectares of medicinal plants in 1929.",
                "En 1929, rien qu’à Flobecq, les plantes médicinales occupaient 23 hectares."),
            "https://www.visitmaisondesplantes.be/section/1018/decouvrir"),

        new(9182, "Ogy",
            Language.T("Who’s waiting in the meadow on the Ogy postcard?", "Qui attend dans le pré sur la carte d’Ogy ?"),
            Language.T("A flock of sheep! One has a dark coat. Look beyond the hedge for the round window high in the station wall. Passenger trains stopped serving Ogy in 1960.",
                "Un troupeau de moutons ! L’un d’eux a la laine sombre. Derrière la haie, cherchez la fenêtre ronde en haut du pignon de la gare. En 1960, les trains de voyageurs ont cessé de desservir Ogy."),
            Language.T("What shape is the little window under the roof peak on the meadow postcard?", "Sur la carte du pré, quelle forme a la petite fenêtre sous la pointe du toit ?"),
            [Language.T("Square", "Carrée"), Language.T("Round", "Ronde"), Language.T("Triangular", "Triangulaire")],
            1, Language.T("Look high on the gable, just beneath the ridge. Architects call that round opening an oculus.",
                "Regardez tout en haut du pignon, sous la pointe du toit. Les architectes appellent cette ouverture ronde un oculus."),
            "https://www.garesbelges.be/ogy.htm"),

        new(10764, "Ogy – Ghoy",
            Language.T("Which cycling route follows our old railway?", "Quel itinéraire à vélo emprunte notre ancienne voie ferrée ?"),
            Language.T("EuroVelo 5! On the stage from Renaix to Grammont, cyclists trade the old track bed for the banks of the Dendre.",
                "L’EuroVelo 5 ! Sur l’étape de Renaix à Grammont, les cyclistes quittent l’ancienne voie ferrée pour rejoindre les berges de la Dendre."),
            Language.T("Which river does this cycling stage follow to Grammont?", "Quelle rivière longe-t-on à vélo pour rejoindre Grammont sur cette étape ?"),
            [Language.T("The Scheldt", "L’Escaut"), Language.T("The Meuse", "La Meuse"), Language.T("The Dendre", "La Dendre")],
            2, Language.T("The Dendre path leads into Grammont, also called Geraardsbergen.",
                "Le RAVeL de la Dendre rejoint le centre de Grammont, aussi appelée Geraardsbergen."),
            "https://ravel.wallonie.be/home/itineraires/international/eurovelo-5/de-renaixronse-a-grammontgeraardsbergen.html"),

        new(12418, "Ghoy",
            Language.T("Why did trains go farther than we do?", "Pourquoi les trains allaient-ils plus loin que nous ?"),
            Language.T("The train went right to Lessines station. In 1941 the railway listed 2.6 km from Ghoy to that station. Our game ends earlier, at the N42 on the edge of town.",
                "Le train allait jusqu’à la gare de Lessines. En 1941, l’horaire comptait encore 2,6 km de rails depuis Ghoy. Notre jeu s’arrête plus tôt, à la N42, aux portes de la ville."),
            Language.T("Ogy to Ghoy was 3.2 km, then 2.6 km to Lessines station. How far in all?", "D’Ogy à Ghoy, 3,2 km. De Ghoy à la gare de Lessines, 2,6 km. Combien en tout ?"),
            [Language.T("5.8 km", "5,8 km"), Language.T("5.6 km", "5,6 km"), Language.T("6.2 km", "6,2 km")],
            0, Language.T("Ghoy to Lessines was 2.6 km. Add 3.2 km from Ogy to Ghoy and the whole run was 5.8 km.",
                "De Ghoy à Lessines, on comptait 2,6 km. Ajoutez les 3,2 km d’Ogy à Ghoy et vous obtenez 5,8 km en tout."),
            Timetable),

        new(13233, "Lessines",
            Language.T("How did goods leave Lessines before the railway?", "Avant le chemin de fer, comment les marchandises quittaient-elles Lessines ?"),
            Language.T("By water, for one! Merchants sent cloth down the Dendre. In town, that river passes right under the old hospital of Notre-Dame à la Rose.",
                "Par bateau, entre autres ! Les marchands expédiaient des draps sur la Dendre. En ville, cette rivière passe juste sous l’ancien hôpital Notre-Dame à la Rose."),
            Language.T("Which building in Lessines has the Dendre running beneath it?", "Sous quel bâtiment de Lessines coule la Dendre ?"),
            [Language.T("The station", "La gare"), Language.T("The old hospital", "L’ancien hôpital"), Language.T("The town hall", "L’hôtel de ville")],
            1, Language.T("Alix de Rosoit founded the hospital. It was already there when a charter recorded a gift in June 1243.",
                "Alix de Rosoit a fondé l’hôpital. Il existait déjà lorsqu’une charte a consigné un don en juin 1243."),
            "https://www.notredamealarose.be/decouvrir/histoire/")
    ];
}
