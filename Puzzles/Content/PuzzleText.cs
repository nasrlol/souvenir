using static souvenir.Services.Language;

namespace souvenir.Puzzles.Content;

/// <summary>
/// English and French puzzle text. Original French captions are quoted
/// as printed on the postcards (where a card prints place and title in two
/// separate corners, they are joined with a dash).
///
/// Historical integrity: every statement here is either a direct visual
/// observation, a quotation of a printed caption/postmark, or an explicitly
/// fictional game device (the torn postcard). See Puzzles/README.md.
///
/// Hints are requested by the player: level 1 = subtle clue, level 2 = more
/// specific clue, level 3 = a brief highlight (no text needed).
/// </summary>
public static class PuzzleText
{
    public static class Common
    {
        public static string Continue => T("Continue", "Continuer");
        public static string ImageUnavailable => T(
            "This old photograph couldn't be loaded.",
            "Impossible de charger cette photo ancienne.");
        public static string ContinueAnyway => T("Continue anyway", "Continuer quand même");

        // Player-controlled hints
        public static string NeedHint => T("Need a hint?", "Un indice ?");
        public static string AnotherHint => T("Another hint", "Un autre indice");
        public static string ShowWhere => T("Show me where", "Montrer où chercher");
        public static string HighlightAgain => T("Highlight again", "Montrer à nouveau");
        public static string ShowAnswer => T("Show me the answer", "Voir la réponse");
        public static string SuggestHint => T(
            "Stuck? A hint is just a tap away.",
            "Un coup de pouce ? Demandez un indice.");

        // Optional enlarged view of a photograph
        public static string ZoomIn => T("Look closer", "Agrandir");
        public static string ZoomHelp => T("Swipe or scroll sideways to explore the postcard.",
            "Faites défiler la carte postale vers la gauche ou la droite pour l’explorer.");
        public static string ZoomOut => T("Whole postcard", "Carte entière");

        // Fragment collection: the torn-postcard mystery
        public static string PiecesRecovered => T("{0} of 3 pieces recovered", "Fragments retrouvés ({0} sur 3)");
        public static string NewPiece => T("New piece", "Nouveau");
        public static string CollectionLabel => T("Your torn postcard", "Votre carte postale déchirée");
        public static string MysteryQuestion => T(
            "Where was this postcard taken?",
            "Où cette photo a-t-elle été prise ?");
        public static string TalkAbout => T("Talk about it:", "Parlons-en !");

        /// <summary>What each piece visibly shows (fragment index 0..2 = Ellezelles, Flobecq, Ogy pieces).</summary>
        public static string PieceShows(int fragment) => fragment switch
        {
            0 => T(
                "rooftops, a tall pole and grazing sheep",
                "des toits, un grand poteau et des moutons qui broutent"),
            1 => T("tall trees and more sheep in the field", "de grands arbres et des moutons dans un pré"),
            2 => T("a brick building behind a hedge", "un bâtiment en briques derrière une haie"),
            _ => string.Empty,
        };

        /// <summary>Reward message derived from the actual collected pieces (any order).</summary>
        public static string CollectionMessage(int newFragment, int count, bool centreMissing) => count switch
        {
            <= 1 => string.Format(T(
                "You've found part of an old postcard: {0}. Its edges are torn, and the place it shows is still a mystery.",
                "Vous avez trouvé un fragment de carte postale. On y voit {0}. Les bords sont déchirés et le lieu reste un mystère."), PieceShows(newFragment)),
            2 when centreMissing => string.Format(T(
                "Another piece fits: {0}. The picture is beginning to appear, but the most important part — the middle — is still missing.",
                "Sur ce nouveau fragment, vous voyez {0}. L’image se dessine, mais il manque encore le plus important… le milieu !"), PieceShows(newFragment)),
            2 => string.Format(T(
                "Another piece fits: {0}. The picture is taking shape — just one piece is still missing.",
                "Sur ce nouveau fragment, vous voyez {0}. L’image prend forme. Il ne manque plus qu’un fragment !"), PieceShows(newFragment)),
            _ => T(
                "All three pieces are recovered. Somewhere along your journey, you've already seen the place they reveal.",
                "Vous avez retrouvé les trois fragments. Le lieu qu’ils révèlent, vous l’avez déjà vu au cours du voyage."),
        };
    }

    public static class Ellezelles
    {
        public const string Title = "Ellezelles";
        public const string Caption = "Ellezelles. — La Gare.";
        public static string Instruction => T(
            "Ellezelles station, long ago. Look closely at this old postcard.",
            "Voici la gare d’Ellezelles autrefois. Observez bien cette carte postale.");
        public static string Completed => T(
            "You've explored Ellezelles station.",
            "Vous avez exploré la gare d’Ellezelles.");
        public static string Alt => T(
            "Old postcard of Ellezelles station: people on the platform and the tracks, the station building on the right.",
            "Carte postale ancienne de la gare d’Ellezelles. Des gens se tiennent sur le quai et sur les voies. La gare est à droite.");

        /// <summary>The clue shown while this target is the current goal.</summary>
        public static string Prompt(string targetId) => targetId switch
        {
            PuzzleAssets.TargetCyclist => T(
                "Someone has brought their bicycle right onto the railway tracks. Can you spot them?",
                "Quelqu’un se tient sur la voie avec son vélo. Voyez-vous cette personne ?"),
            PuzzleAssets.TargetNameSign => T(
                "Imagine arriving here by train. How would you know which station you had reached?",
                "Imaginez que vous arrivez ici en train. Comment sauriez-vous dans quelle gare vous êtes ?"),
            _ => string.Empty,
        };

        public static string TargetLabel(string targetId) => targetId switch
        {
            PuzzleAssets.TargetCyclist => T("Someone with a bicycle", "Une personne avec un vélo"),
            PuzzleAssets.TargetNameSign => T("The station's name", "Le nom de la gare"),
            PuzzleAssets.TargetPostmark => T("Bonus: the postmark", "Cachet de la poste (bonus)"),
            _ => targetId,
        };

        public static string Observation(string targetId) => targetId switch
        {
            PuzzleAssets.TargetCyclist => T(
                "There they are — a man with his bicycle, right between the rails. Look around: several other people are standing on the tracks too, facing the camera.",
                "Le voilà, cet homme avec son vélo, entre les rails ! Regardez autour de lui. D’autres personnes se tiennent aussi sur les voies, face à l’appareil photo."),
            PuzzleAssets.TargetNameSign => T(
                "The station's name sign: ELLEZELLES. The same name is printed in red along the bottom of the postcard: “Ellezelles. — La Gare.” — the station.",
                "Le panneau de la gare indique « ELLEZELLES ». Retrouvez ce nom en rouge au bas de la carte postale, dans la légende « Ellezelles. — La Gare. »."),
            PuzzleAssets.TargetPostmark => T(
                "Bonus find! The postmark says this card was posted in Ellezelles on 26 November 1906 — more than a century ago.",
                "Belle trouvaille ! Le cachet de la poste indique que cette carte a été envoyée d’Ellezelles le 26 novembre 1906, il y a plus d’un siècle."),
            _ => string.Empty,
        };

        /// <summary>Found a later goal before its clue was shown.</summary>
        public static string EarlyFind => T(
            "Good eye — you found that before I even asked!",
            "Quel coup d’œil ! Vous avez devancé ma question.");
        public static string CluesLabel => T("Clues", "Indices");
        public static string StepFound => T("found", "trouvé");
        public static string StepCurrent => T("current clue", "indice en cours");
        public static string StepLater => T("later", "à venir");

        public static string Hint(string targetId, int level) => (targetId, level) switch
        {
            (PuzzleAssets.TargetCyclist, 1) => T(
                "Look at the people standing on the tracks.",
                "Observez les personnes qui se tiennent sur les voies."),
            (PuzzleAssets.TargetCyclist, 2) => T(
                "The bicycle is between the rails, near the middle of the picture.",
                "Le vélo est entre les rails, vers le milieu de l’image."),
            (PuzzleAssets.TargetNameSign, 1) => T("Look at the station building.", "Regardez le bâtiment de la gare."),
            (PuzzleAssets.TargetNameSign, 2) => T(
                "High on the wall of the building on the right, a sign carries a name.",
                "À droite, un panneau porte un nom tout en haut du mur."),
            _ => string.Empty,
        };

        public static string PostmarkInvite => T(
            "There's one more secret hidden on this postcard…",
            "Cette carte postale cache encore un secret…");
        public static string LookAgain => T("Look again", "Regarder à nouveau");
        public static string BackToPiece => T("Back to your piece", "Revenir au fragment");
        public static string Conversation => T(
            "Why do you think so many people are standing on the tracks?",
            "À votre avis, pourquoi tant de gens se tiennent-ils sur les voies ?");
    }

    public static class Flobecq
    {
        public const string Title = "Flobecq";
        public static string Intro => T(
            "These old postcards all show Flobecq.",
            "Toutes ces cartes postales anciennes montrent Flobecq.");
        public static string Instruction => T(
            "Which postcard is this detail from?",
            "Sur quelle carte retrouve-t-on ce détail ?");
        public static string Completed => T(
            "You've explored old Flobecq.",
            "Vous avez exploré le Flobecq d’autrefois.");

        public static string Hint(string roundId, int level) => (roundId, level) switch
        {
            ("trees", 1) => T(
                "Compare the skylines of the postcards.",
                "Comparez les silhouettes qui se découpent sur le ciel."),
            ("trees", 2) => T(
                "Look for a road lined with very tall, bare trees.",
                "Cherchez une route bordée de très grands arbres sans feuilles."),
            ("hotel", 1) => T(
                "Look closely at the windows of each building.",
                "Observez les fenêtres de chaque bâtiment."),
            ("hotel", 2) => T(
                "Look for a tall window with lace curtains in a brick wall, on a street corner.",
                "Au coin d’une rue, cherchez une haute fenêtre aux rideaux de dentelle dans un mur de briques."),
            ("locomotive", 1) => T("Look along the railway tracks.", "Suivez les rails du regard."),
            ("locomotive", 2) => T(
                "Look for a locomotive with a tall chimney at the platform.",
                "Cherchez une locomotive à haute cheminée le long du quai."),
            _ => string.Empty,
        };

        public static string Observation(string roundId) => roundId switch
        {
            "trees" => T(
                "“Rue de la gare” — the station street. Tall trees line the road, and on the corner on the left you can read “HOTEL NATIONAL”.",
                "De grands arbres bordent la « Rue de la gare ». Au coin de la rue, à gauche, on peut lire « HOTEL NATIONAL »."),
            "hotel" => T(
                "That window belongs to the Hôtel National — the same hotel you saw on Rue de la gare, now from another viewpoint. This card is titled “La Station”.",
                "C’est une fenêtre de l’Hôtel National ! Vous avez déjà vu cet hôtel dans la rue de la gare. Sur cette carte intitulée « La Station », on le voit sous un autre angle."),
            "locomotive" => T(
                "A locomotive at the platform of Flobecq station, while people watch — on the left, a child is holding a hoop.",
                "En gare de Flobecq, des gens regardent la locomotive à quai. Sur la gauche, un enfant tient un cerceau."),
            _ => string.Empty,
        };

        public static string Caption(string cardId) => cardId switch
        {
            PuzzleAssets.CardRue => "Flobecq — Rue de la gare.",
            PuzzleAssets.CardHotel => "Flobecq — La Station",
            PuzzleAssets.CardFacade => "Flobecq La Gare.",
            PuzzleAssets.CardTrain => "Flobecq — La gare.",
            _ => string.Empty,
        };

        public static string Alt(string cardId) => cardId switch
        {
            PuzzleAssets.CardRue => T(
                "Old postcard of a Flobecq street with tall trees and corner buildings.",
                "Carte postale ancienne d’une rue de Flobecq bordée de grands arbres, avec des maisons au coin de la rue."),
            PuzzleAssets.CardHotel => T(
                "Old postcard of the Hôtel National on a street corner, with the station further away.",
                "Carte postale ancienne de l’Hôtel National au coin d’une rue. La gare se trouve plus loin."),
            PuzzleAssets.CardFacade => T(
                "Old postcard of the Flobecq station building seen from a cobbled street.",
                "Carte postale ancienne de la gare de Flobecq vue depuis une rue pavée."),
            PuzzleAssets.CardTrain => T(
                "Old postcard of a locomotive at Flobecq station, with people on the platform.",
                "Carte postale ancienne d’une locomotive en gare de Flobecq. Des gens se tiennent sur le quai."),
            _ => string.Empty,
        };

        public static string WrongPick => T("Not this one — look again.", "Essayez une autre carte.");
        public static string Explored => T("Explored", "Explorée");
        public static string MagnifierLabel(string roundId) => roundId switch
        {
            "trees" => T(
                "Magnified detail showing tall bare branches above a road.",
                "Gros plan sur de hautes branches sans feuilles au-dessus d’une route."),
            "hotel" => T(
                "Magnified detail showing a tall window with lace curtains in a brick wall.",
                "Gros plan sur une haute fenêtre aux rideaux de dentelle dans un mur de briques."),
            "locomotive" => T(
                "Magnified detail showing a tall chimney beside the tracks.",
                "Gros plan sur une haute cheminée près des rails."),
            _ => T("Magnified detail from one of the postcards", "Détail agrandi d’une des cartes postales"),
        };
        public static string DetailCount => T("Detail {0} of {1}", "Détail {0} sur {1}");
        public static string TableLabel => T("Postcards of Flobecq", "Cartes postales de Flobecq");
        public static string InspectLabel => T("Look closer at {0}", "Agrandir la carte « {0} »");
        public static string ChooseThis => T("This is the one", "C’est celle-ci");
        public static string BackToAll => T("Back to all postcards", "Revoir toutes les cartes");
        public static string Conversation => T(
            "Can you recognise the same hotel from another angle?",
            "Reconnaissez-vous le même hôtel sous un autre angle ?");
    }

    public static class Ogy
    {
        public const string Title = "Ogy";
        public const string Caption = "Ogy. — Tout le monde descend.";
        public static string Instruction => T(
            "Drag the glowing dot along the rails to the dashed circle to bring Ogy station into focus.",
            "Faites glisser le point lumineux sur les rails jusqu’au cercle en pointillés pour voir apparaître la gare d’Ogy.");
        public static string Completed => T("You've arrived at Ogy.", "Vous voilà à Ogy !");
        public static string HoldToArrive => T("Hold to arrive", "Maintenir pour arriver");
        public static string Alt => T(
            "Old postcard of Ogy station: the platform with its canopy, the station building and the rails.",
            "Carte postale ancienne de la gare d’Ogy. On voit le quai et son auvent, la gare et les rails.");

        public static string TrackHint(int level) => level switch
        {
            1 => T(
                "Start at the glowing light on the rails, at the bottom right.",
                "Partez du point lumineux sur les rails, en bas à droite."),
            2 => T(
                "Slide your finger along the rails towards the platform on the left — the picture clears as you go.",
                "Glissez le doigt sur les rails vers le quai, à gauche. L’image devient plus nette à mesure que vous avancez."),
            _ => string.Empty,
        };

        public static string ObservePrompt => T(
            "“Tout le monde descend” — “everyone gets off”, says the caption. But the station isn't empty: can you spot someone who's still here?",
            "« Tout le monde descend », dit la légende. La gare n’est pourtant pas vide. Qui est encore là ?");

        public static string ObserveHint(int level) => level switch
        {
            1 => T(
                "Look along the platform and around the station building.",
                "Regardez le long du quai et autour du bâtiment de la gare."),
            2 => T(
                "Someone in a dark coat stands at the left end of the platform, by the canopy posts.",
                "À l’extrémité gauche du quai, une personne en manteau sombre se tient près des poteaux de l’auvent."),
            _ => string.Empty,
        };

        public static string Observation(string targetId) => targetId switch
        {
            PuzzleAssets.TargetPlatformPerson => T(
                "Someone in a dark coat and cap stands on the platform, by the canopy.",
                "Une personne en manteau sombre et en casquette se tient sur le quai, près de l’auvent."),
            PuzzleAssets.TargetSignPerson => T(
                "Someone stands just below the station's name sign: OGY.",
                "Quelqu’un se tient juste sous le panneau « OGY »."),
            _ => string.Empty,
        };

        public static string SomeoneElse => T(
            "And there's someone else at the station too — did you notice them?",
            "Une autre personne se trouve aussi à la gare. L’avez-vous remarquée ?");
        public static string ObserveTargetLabel => T("Someone on the platform", "Une personne sur le quai");
        public static string ObserveBonusLabel => T(
            "Someone below the name sign",
            "Une personne sous le nom de la gare");
        public static string Conversation => T(
            "Which parts of Ogy station would you recognise if you saw them again?",
            "Quels détails de la gare d’Ogy reconnaîtriez-vous si vous les revoyiez ?");
    }

    public static class Finale
    {
        public static string Title => T("The torn postcard", "La carte postale déchirée");
        public static string Missing => T(
            "Collect all three pieces along the line to open the finale.",
            "Retrouvez les trois fragments le long de la ligne pour accéder à l’énigme finale.");
        public static string ThreadQuestion => T(
            "Look closely at these three station buildings. Can you find an unusual detail that appears on all of them?",
            "Observez ces trois gares. Saurez-vous repérer un détail inhabituel qu’elles ont en commun ?");
        public static string ThreadSolved => T(
            "The same round window, high in the gable, appears on all three postcards.",
            "Sur les trois cartes, on voit la même fenêtre ronde en haut du pignon.");
        public static string ThreadMiss => T(
            "Not quite — look for something unusual that all three share.",
            "Presque ! Cherchez un détail inhabituel qui se retrouve sur les trois gares.");

        public static string ThreadHint(int level) => level switch
        {
            1 => T("Look up, near the roofs.", "Levez les yeux vers les toits."),
            2 => T(
                "Look for a small round shape high on each gable wall.",
                "Cherchez une petite forme ronde en haut de chaque pignon."),
            _ => string.Empty,
        };

        public static string NearMiss(string key) => key switch
        {
            "sign" => T(
                "Good eye — but each station's name is different. Look for a detail that's the same on all three.",
                "Bien vu ! Chaque gare porte un nom différent. Cherchez un détail identique sur les trois bâtiments."),
            "postmark" => T(
                "That's round — but it's the postmark, not part of the station.",
                "Vous avez repéré le cachet rond de la poste. Cherchez maintenant une forme ronde sur la gare."),
            _ => ThreadMiss,
        };

        public static string MemoryAlt(string memoryId) => memoryId switch
        {
            PuzzleAssets.MemoryEllezelles => T(
                "Memory from Ellezelles: the station building.",
                "Souvenir d’Ellezelles. Le bâtiment de la gare."),
            PuzzleAssets.MemoryFlobecq => T(
                "Memory from Flobecq: the station building.",
                "Souvenir de Flobecq. Le bâtiment de la gare."),
            PuzzleAssets.MemoryOgy => T(
                "Memory from Ogy: the station building.",
                "Souvenir d’Ogy. Le bâtiment de la gare."),
            _ => string.Empty,
        };

        public static string MemoryName(string memoryId) => memoryId switch
        {
            PuzzleAssets.MemoryEllezelles => "Ellezelles",
            PuzzleAssets.MemoryFlobecq => "Flobecq",
            PuzzleAssets.MemoryOgy => "Ogy",
            _ => string.Empty,
        };

        public static string MemoriesLabel => T("Station memories", "Souvenirs des gares");
        public static string TrayLabel => T("Loose postcard pieces", "Fragments à placer");
        public static string ChooseWindow => T("Round window, high on the wall", "Fenêtre ronde en haut du mur");
        public static string ChooseSign => T("Station name sign", "Panneau portant le nom de la gare");
        public static string ChoosePostmark => T("Postmark", "Cachet de la poste");

        public static string AssemblyInstruction => T(
            "Now rebuild your torn postcard. Drag each piece into the frame — or tap a piece, then tap its place.",
            "Reconstituez la carte postale. Glissez chaque fragment dans le cadre ou touchez un fragment puis sa place.");

        public static string AssemblyHint(int level) => level switch
        {
            1 => T(
                "Look at the torn edges: matching edges fit together.",
                "Observez les déchirures. Les bords doivent s’emboîter."),
            2 => T(
                "The piece with the station building belongs in the middle.",
                "Le fragment avec la gare va au milieu."),
            _ => string.Empty,
        };

        public static string WrongSlot => T(
            "Not quite — that piece belongs somewhere else.",
            "Essayez de placer ce fragment ailleurs.");
        public static string PieceLabel => T("Postcard piece {0}", "Fragment {0} de la carte postale");
        public static string SlotLabel => T("Place in the {0} of the frame", "Placer le fragment {0} dans le cadre");
        private static readonly string[] EnglishSlots = ["left", "middle", "right"];
        private static readonly string[] FrenchSlots = ["à gauche", "au milieu", "à droite"];
        public static string[] SlotNames => French ? FrenchSlots : EnglishSlots;

        public static string RestoredTitle => T("Postcard restored!", "Carte postale reconstituée !");
        public const string Caption = "Ogy. — Vue du chemin de fer.";
        public static string SeenBefore => T("You've seen this station before.", "Vous avez déjà vu cette gare.");
        public static string Reveal => T(
            "You discovered Ogy from beside the railway tracks. Now see the same station from across the fields.",
            "Vous avez découvert la gare d’Ogy depuis le bord des voies. Regardez-la maintenant depuis l’autre côté du pré.");
        public static string Closing => T(
            "Three stations visited. One memory restored.",
            "Trois gares visitées. Un souvenir retrouvé.");
        public static string EarlierView => T(
            "Earlier: Ogy from beside the tracks",
            "Plus tôt, la gare d’Ogy vue du bord des voies");
        public static string EarlierAlt => T(
            "The earlier postcard of Ogy station, seen from beside the tracks.",
            "La première carte postale de la gare d’Ogy, vue du bord des voies.");
        public static string RevealAlt => T(
            "Old postcard of Ogy station seen across a field with grazing sheep.",
            "Carte postale ancienne de la gare d’Ogy vue depuis un pré où broutent des moutons.");
    }
}
