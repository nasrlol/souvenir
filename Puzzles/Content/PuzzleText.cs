namespace souvenir.Puzzles.Content;

/// <summary>
/// All player-facing text for the puzzle subsystem, kept apart from gameplay
/// logic so it can be localised later. Original French captions are quoted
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
        public const string Continue = "Continue";
        public const string ImageUnavailable = "This old photograph couldn't be loaded.";
        public const string ContinueAnyway = "Continue anyway";

        // Player-controlled hints
        public const string NeedHint = "Need a hint?";
        public const string AnotherHint = "Another hint";
        public const string ShowWhere = "Show me where";
        public const string HighlightAgain = "Highlight again";
        public const string ShowAnswer = "Show me the answer";
        public const string SuggestHint = "Stuck? A hint is just a tap away.";

        // Fragment collection
        public const string PiecesRecovered = "{0} of 3 pieces recovered";
        public const string NewPiece = "New piece";
        public const string AllPiecesFound = "All three pieces found — time to put the postcard back together!";
        public const string CollectionLabel = "Your torn postcard";
    }

    public static class Ellezelles
    {
        public const string Title = "Ellezelles";
        public const string Caption = "Ellezelles. — La Gare.";
        public const string Instruction = "Ellezelles station, long ago. Look closely at this old postcard.";
        public const string Completed = "You've explored Ellezelles station.";
        public const string Alt = "Old postcard of Ellezelles station: people on the platform and the tracks, the station building on the right.";

        /// <summary>The clue shown while this target is the current goal.</summary>
        public static string Prompt(string targetId) => targetId switch
        {
            PuzzleAssets.TargetCyclist => "Can you find someone with a bicycle?",
            PuzzleAssets.TargetNameSign => "Now find the station's name.",
            _ => string.Empty,
        };

        public static string TargetLabel(string targetId) => targetId switch
        {
            PuzzleAssets.TargetCyclist => "Someone with a bicycle",
            PuzzleAssets.TargetNameSign => "The station's name",
            PuzzleAssets.TargetPostmark => "Bonus: the postmark",
            _ => targetId,
        };

        public static string Observation(string targetId) => targetId switch
        {
            PuzzleAssets.TargetCyclist => "A man with his bicycle, standing right on the tracks.",
            PuzzleAssets.TargetNameSign => "The station's name sign: ELLEZELLES.",
            PuzzleAssets.TargetPostmark => "Bonus find! The postmark says this card was posted in Ellezelles on 26 November 1906.",
            _ => string.Empty,
        };

        /// <summary>Found a later goal before its clue was shown.</summary>
        public const string EarlyFind = "Good eye — you found that before I even asked!";

        public static string Hint(string targetId, int level) => (targetId, level) switch
        {
            (PuzzleAssets.TargetCyclist, 1) => "Look at the people around the tracks.",
            (PuzzleAssets.TargetCyclist, 2) => "Look between the rails, near the middle of the picture.",
            (PuzzleAssets.TargetNameSign, 1) => "Look at the station building.",
            (PuzzleAssets.TargetNameSign, 2) => "High on the wall of the building on the right, a sign carries a name.",
            _ => string.Empty,
        };

        public const string FragmentMessage = "A piece of an old postcard… rooftops and a tall pole. But where is it? Two more pieces are waiting further along the line.";
    }

    public static class Flobecq
    {
        public const string Title = "Flobecq";
        public const string Intro = "These old postcards all show Flobecq.";
        public const string Instruction = "Which postcard is this detail from?";
        public const string Completed = "You've explored old Flobecq.";

        public static string Hint(string roundId, int level) => (roundId, level) switch
        {
            ("trees", 1) => "Compare the skylines of the postcards.",
            ("trees", 2) => "Look for a road lined with very tall, bare trees.",
            ("hotel", 1) => "Read the lettering on the buildings.",
            ("hotel", 2) => "Look for a hotel's name in big letters on a street corner.",
            ("locomotive", 1) => "Look along the railway tracks.",
            ("locomotive", 2) => "Look for a locomotive with a tall chimney at the platform.",
            _ => string.Empty,
        };

        public static string Observation(string roundId) => roundId switch
        {
            "trees" => "“Rue de la gare” — the station street. Tall trees line the road.",
            "hotel" => "On this card, titled “La Station”: the Hôtel National, with a restaurant sign by the door. You may have spotted the same hotel on Rue de la gare!",
            "locomotive" => "A locomotive at the platform of Flobecq station, while people watch.",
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
            PuzzleAssets.CardRue => "Old postcard of a Flobecq street with tall trees and corner buildings.",
            PuzzleAssets.CardHotel => "Old postcard of the Hôtel National on a street corner, with the station further away.",
            PuzzleAssets.CardFacade => "Old postcard of the Flobecq station building seen from a cobbled street.",
            PuzzleAssets.CardTrain => "Old postcard of a locomotive at Flobecq station, with people on the platform.",
            _ => string.Empty,
        };

        public const string WrongPick = "Not this one — look again.";
        public const string Explored = "Explored";
        public const string MagnifierLabel = "Magnified detail from one of the postcards";
        public const string DetailCount = "Detail {0} of {1}";
        public const string FragmentMessage = "Another piece! Tall trees and more sheep in the field… but where is it? One more piece to go.";
    }

    public static class Ogy
    {
        public const string Title = "Ogy";
        public const string Caption = "Ogy. — Tout le monde descend.";
        public const string Instruction = "Last stop: Ogy. Follow the rails to the platform.";
        public const string Completed = "You've arrived at Ogy.";
        public const string HoldToArrive = "Hold to arrive";
        public const string Alt = "Old postcard of Ogy station: the platform with its canopy, the station building and the rails.";

        public static string TrackHint(int level) => level switch
        {
            1 => "Start at the glowing light on the rails.",
            2 => "Slide your finger along the rails, towards the platform on the left.",
            _ => string.Empty,
        };

        public const string ObservePrompt = "“Tout le monde descend” — “everyone gets off”, says the caption. But the station isn't empty: can you find someone on the platform?";

        public static string ObserveHint(int level) => level switch
        {
            1 => "Look along the platform, near the canopy.",
            2 => "Someone in a dark coat stands at the left end of the platform, by the canopy posts.",
            _ => string.Empty,
        };

        public static string Observation(string targetId) => targetId switch
        {
            PuzzleAssets.TargetPlatformPerson => "Someone in a dark coat and cap stands on the platform, by the canopy.",
            PuzzleAssets.TargetSignPerson => "Bonus find! Someone stands just below the station's name sign: OGY.",
            _ => string.Empty,
        };

        public const string ObserveTargetLabel = "Someone on the platform";
        public const string ObserveBonusLabel = "Someone below the name sign";
        public const string FragmentMessage = "The last piece! Time to put your torn postcard back together.";
    }

    public static class Finale
    {
        public const string Title = "The torn postcard";
        public const string Missing = "Collect all three pieces along the line to open the finale.";
        public const string ThreadQuestion = "These three stations share a distinctive architectural detail near their roofs. Can you find it?";
        public const string ThreadSolved = "The same round window, high in the gable — at every station on your walk.";
        public const string ThreadMiss = "Not quite — look near the roofs.";

        public static string ThreadHint(int level) => level switch
        {
            1 => "Look up, near the top of each station building.",
            2 => "Look for a small round shape high on each gable wall.",
            _ => string.Empty,
        };

        public static string NearMiss(string key) => key switch
        {
            "sign" => "Good eye — but each station's name is different. Look for a detail that's the same on all three.",
            "postmark" => "That's round — but it's the postmark, not part of the station.",
            _ => ThreadMiss,
        };

        public static string MemoryAlt(string memoryId) => memoryId switch
        {
            PuzzleAssets.MemoryEllezelles => "Memory from Ellezelles: the station building.",
            PuzzleAssets.MemoryFlobecq => "Memory from Flobecq: the station building.",
            PuzzleAssets.MemoryOgy => "Memory from Ogy: the station building.",
            _ => string.Empty,
        };

        public static string MemoryName(string memoryId) => memoryId switch
        {
            PuzzleAssets.MemoryEllezelles => "Ellezelles",
            PuzzleAssets.MemoryFlobecq => "Flobecq",
            PuzzleAssets.MemoryOgy => "Ogy",
            _ => string.Empty,
        };

        public const string ChooseWindow = "Round window, high on the wall";
        public const string ChooseSign = "Station name sign";
        public const string ChoosePostmark = "Postmark";

        public const string AssemblyInstruction = "Now rebuild your torn postcard. Drag each piece into the frame — or tap a piece, then tap its place.";

        public static string AssemblyHint(int level) => level switch
        {
            1 => "Look at the torn edges: matching edges fit together.",
            2 => "The piece with the station building belongs in the middle.",
            _ => string.Empty,
        };

        public const string WrongSlot = "Not quite — that piece belongs somewhere else.";
        public const string PieceLabel = "Postcard piece {0}";
        public const string SlotLabel = "Place in the {0} of the frame";
        public static readonly string[] SlotNames = ["left", "middle", "right"];

        public const string RestoredTitle = "Postcard restored!";
        public const string Caption = "Ogy. — Vue du chemin de fer.";
        public const string Reveal = "Your torn postcard shows Ogy — the station you've just reached, seen from the fields.";
        public const string Closing = "Three stations visited, one memory restored.";
        public const string RevealAlt = "Old postcard of Ogy station seen across a field with grazing sheep.";
    }
}
