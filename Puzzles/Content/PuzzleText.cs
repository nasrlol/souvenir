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

        // Fragment collection
        public static string PiecesRecovered => T("{0} of 3 pieces recovered", "Fragments retrouvés ({0} sur 3)");
        public static string NewPiece => T("New piece", "Nouveau");
        public static string AllPiecesFound => T(
            "All three pieces found — time to put the postcard back together!",
            "Vous avez les trois fragments ! Il est temps de reconstituer la carte postale.");
        public static string CollectionLabel => T("Your torn postcard", "Votre carte postale déchirée");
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
                "Can you find someone with a bicycle?",
                "Voyez-vous quelqu’un avec un vélo ?"),
            PuzzleAssets.TargetNameSign => T("Now find the station's name.", "Trouvez maintenant le nom de la gare."),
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
                "A man with his bicycle, standing right on the tracks.",
                "Un homme se tient sur la voie avec son vélo."),
            PuzzleAssets.TargetNameSign => T(
                "The station's name sign: ELLEZELLES.",
                "On lit « ELLEZELLES » sur le panneau de la gare."),
            PuzzleAssets.TargetPostmark => T(
                "Bonus find! The postmark says this card was posted in Ellezelles on 26 November 1906.",
                "Belle trouvaille ! Le cachet de la poste indique que cette carte a été envoyée d’Ellezelles le 26 novembre 1906."),
            _ => string.Empty,
        };

        /// <summary>Found a later goal before its clue was shown.</summary>
        public static string EarlyFind => T(
            "Good eye — you found that before I even asked!",
            "Quel coup d’œil ! Vous avez devancé ma question.");

        public static string Hint(string targetId, int level) => (targetId, level) switch
        {
            (PuzzleAssets.TargetCyclist, 1) => T(
                "Look at the people around the tracks.",
                "Observez les gens près des voies."),
            (PuzzleAssets.TargetCyclist, 2) => T(
                "Look between the rails, near the middle of the picture.",
                "Regardez entre les rails, vers le milieu de l’image."),
            (PuzzleAssets.TargetNameSign, 1) => T("Look at the station building.", "Regardez le bâtiment de la gare."),
            (PuzzleAssets.TargetNameSign, 2) => T(
                "High on the wall of the building on the right, a sign carries a name.",
                "À droite, un panneau porte un nom tout en haut du mur."),
            _ => string.Empty,
        };

        public static string FragmentMessage => T(
            "A piece of an old postcard… rooftops and a tall pole. But where is it?",
            "Des toits, un grand poteau… Où a-t-on pris cette photo ?");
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
            ("hotel", 1) => T("Read the lettering on the buildings.", "Lisez les inscriptions sur les façades."),
            ("hotel", 2) => T(
                "Look for a hotel's name in big letters on a street corner.",
                "À un coin de rue, cherchez le nom d’un hôtel en grandes lettres."),
            ("locomotive", 1) => T("Look along the railway tracks.", "Suivez les rails du regard."),
            ("locomotive", 2) => T(
                "Look for a locomotive with a tall chimney at the platform.",
                "Cherchez une locomotive à haute cheminée le long du quai."),
            _ => string.Empty,
        };

        public static string Observation(string roundId) => roundId switch
        {
            "trees" => T(
                "“Rue de la gare” — the station street. Tall trees line the road.",
                "De grands arbres bordent la « Rue de la gare »."),
            "hotel" => T(
                "On this card, titled “La Station”: the Hôtel National, with a restaurant sign by the door. You may have spotted the same hotel on Rue de la gare!",
                "Sur la carte « La Station », une enseigne de restaurant se trouve près de la porte de l’Hôtel National. Vous avez peut-être déjà repéré cet hôtel dans la rue de la gare !"),
            "locomotive" => T(
                "A locomotive at the platform of Flobecq station, while people watch.",
                "En gare de Flobecq, des gens regardent la locomotive à quai."),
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
                "Magnified detail showing the letters of a hotel sign.",
                "Gros plan sur les lettres d’une enseigne d’hôtel."),
            "locomotive" => T(
                "Magnified detail showing a tall chimney beside the tracks.",
                "Gros plan sur une haute cheminée près des rails."),
            _ => T("Magnified detail from one of the postcards", "Détail agrandi d’une des cartes postales"),
        };
        public static string DetailCount => T("Detail {0} of {1}", "Détail {0} sur {1}");
        public static string FragmentMessage => T(
            "Tall trees and sheep in a field… where could this be?",
            "De grands arbres, des moutons dans un pré… Où sommes-nous ?");
    }

    public static class Ogy
    {
        public const string Title = "Ogy";
        public const string Caption = "Ogy. — Tout le monde descend.";
        public static string Instruction => T(
            "Drag the glowing dot along the rails to the dashed circle.",
            "Faites glisser le point lumineux sur les rails jusqu’au cercle en pointillés.");
        public static string Completed => T("You've arrived at Ogy.", "Vous voilà à Ogy !");
        public static string HoldToArrive => T("Hold to arrive", "Maintenir pour arriver");
        public static string Alt => T(
            "Old postcard of Ogy station: the platform with its canopy, the station building and the rails.",
            "Carte postale ancienne de la gare d’Ogy. On voit le quai et son auvent, la gare et les rails.");

        public static string TrackHint(int level) => level switch
        {
            1 => T(
                "Start near the bottom right and slide up to the left.",
                "Partez du bas à droite et glissez vers le haut à gauche."),
            2 => T(
                "Lift your finger for a break. You can also hold the button below the postcard.",
                "Levez le doigt pour faire une pause. Vous pouvez aussi appuyer longuement sur le bouton sous la carte."),
            _ => string.Empty,
        };

        public static string ObservePrompt => T(
            "“Tout le monde descend” — “everyone gets off”, says the caption. But the station isn't empty: can you find someone on the platform?",
            "« Tout le monde descend », dit la légende. La gare n’est pourtant pas vide. Voyez-vous quelqu’un sur le quai ?");

        public static string ObserveHint(int level) => level switch
        {
            1 => T("Look along the platform, near the canopy.", "Regardez le long du quai, près de l’auvent."),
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
                "Bonus find! Someone stands just below the station's name sign: OGY.",
                "Belle trouvaille ! Quelqu’un se tient juste sous le panneau « OGY »."),
            _ => string.Empty,
        };

        public static string ObserveTargetLabel => T("Someone on the platform", "Une personne sur le quai");
        public static string ObserveBonusLabel => T(
            "Someone below the name sign",
            "Une personne sous le nom de la gare");
        public static string FragmentMessage => T(
            "Look at the building on this piece. What do you recognise?",
            "Regardez le bâtiment sur ce fragment. Que reconnaissez-vous ?");
    }

    public static class Finale
    {
        public static string Title => T("The torn postcard", "La carte postale déchirée");
        public static string Missing => T(
            "Collect all three pieces along the line to open the finale.",
            "Retrouvez les trois fragments le long de la ligne pour accéder à l’énigme finale.");
        public static string ThreadQuestion => T(
            "These three stations share a distinctive architectural detail near their roofs. Can you find it?",
            "Les trois gares ont un détail en commun près du toit. Saurez-vous le retrouver ?");
        public static string ThreadSolved => T(
            "All three postcards show a round window high in the gable.",
            "Sur les trois cartes, on voit une fenêtre ronde en haut du pignon.");
        public static string ThreadMiss => T("Not quite — look near the roofs.", "Presque ! Regardez près des toits.");

        public static string ThreadHint(int level) => level switch
        {
            1 => T("Look up, near the top of each station building.", "Regardez le haut de chaque bâtiment."),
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
        public static string Reveal => T(
            "Your torn postcard shows Ogy — the station you've just reached, seen from the fields.",
            "Votre carte montre la gare d’Ogy, vue depuis les champs. C’est là que vous venez d’arriver.");
        public static string Closing => T(
            "Three stations visited, one memory restored.",
            "Trois gares visitées, un souvenir retrouvé.");
        public static string RevealAlt => T(
            "Old postcard of Ogy station seen across a field with grazing sheep.",
            "Carte postale ancienne de la gare d’Ogy vue depuis un pré où broutent des moutons.");
    }
}
