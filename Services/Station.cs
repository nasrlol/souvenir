namespace souvenir.Services;

public record Station(string Name, string Pose, string Story, string Card, string Caption, string BonusId, string BonusTitle, double Latitude, double Longitude, string? ShutterFile, string? ShutterCaption)
{
    public string Slug => Name.ToLowerInvariant();

    public static readonly Station[] All = [
        new("Ellezelles", "greeting",
            "Tickets, please! I’m Gaston, your conductor. On 1 September 1882, the line from Flobecq reached Ellezelles. Take a look at the postmark on our card. Twenty-four years had gone by. Now, can you spot the traveller with a bicycle?",
            "puzzles/img/ellezelles-la-gare-1906.jpg", "La Gare · postmarked 1906", "junction", "The junction", 50.74484, 3.67473, "ellezelles-la-gare-1906.jpg", "La Gare · postmarked 1906"),
        new("Flobecq", "pointing",
            "Flobecq! Mind the step. On 5 June 1882, this was as far as you could ride from Lessines. Later, you could change here for a tram. Look across the square. Can you find the Hôtel National?",
            "puzzles/img/flobecq-la-gare-train.jpg", "Train at the platform", "square", "The station square", 50.7375, 3.74694, "flobecq-la-gare-facade.jpg", "La Gare · station façade"),
        new("Ogy", "remembering",
            "Ogy! Everyone off! Well, that’s what the postcard says. The railway carried on through Ghoy towards Lessines. Have a look along the platform with me. Who’s still there?",
            "puzzles/img/ogy-4-tout-le-monde-descend.jpg", "Tout le monde descend", "timetable", "The lost timetable", 50.72233, 3.78384, "ogy-1-vue-du-chemin-de-fer.jpg", "Vue du chemin de fer"),
        new("Lessines", "watch",
            "The Lessines end of the trail, ladies and gentlemen. Today you can follow the old railway on foot or by bicycle. From here, the trail meets the Dendre. Thank you for riding with me.",
            "trails/lessines.jpg", "Baraque Marcel · regional view", "crossing", "The crossing", 50.72647, 3.83555, null, null)
    ];
}
