namespace souvenir.Services;

public record Station(string Name, string Pose, string Story, string French, string Card, string EnglishCaption, string BonusId, string EnglishTitle, double Latitude, double Longitude, string? ShutterFile, string? EnglishShutterCaption)
{
    public string Slug => Name.ToLowerInvariant();
    public string Caption => Language.T(EnglishCaption, BonusId switch
    {
        "junction" => "La Gare · cachet de 1906",
        "square" => "Train à quai",
        "crossing" => "Baraque Marcel · vue de la région",
        _ => EnglishCaption
    });
    public string BonusTitle => Language.T(EnglishTitle, BonusId switch
    {
        "junction" => "La bifurcation",
        "square" => "La place de la gare",
        "timetable" => "L’horaire perdu",
        "crossing" => "Le passage à niveau",
        _ => EnglishTitle
    });

    public string? ShutterCaption => Language.French ? BonusId switch
    {
        "junction" => Caption,
        "square" => "La Gare · façade de la gare",
        _ => EnglishShutterCaption
    } : EnglishShutterCaption;

    public static readonly Station[] All = [
        new("Ellezelles", "greeting",
            "Tickets, please! I’m Gaston, your conductor. On 1 September 1882, the line from Flobecq reached Ellezelles. Take a look at the postmark on our card. Twenty-four years had gone by. Now, can you spot the traveller with a bicycle?",
            "Vos billets, s’il vous plaît ! Moi, c’est Gaston, votre chef de train. Le premier septembre 1882, le chemin de fer arrive à Ellezelles, en venant de Flobecq. Regardez le cachet de la poste sur notre carte. 1906… Déjà vingt-quatre ans ! Et le voyageur à bicyclette, vous le voyez ?",
        "puzzles/img/ellezelles-la-gare-1906.jpg", "La Gare · postmarked 1906", "junction", "The junction", 50.744986, 3.674503, "ellezelles-la-gare-1906.jpg", "La Gare · postmarked 1906"),
        new("Flobecq", "pointing",
            "Flobecq! Mind the step. On 5 June 1882, this was as far as you could ride from Lessines. Later, you could change here for a tram. Look across the square. Can you find the Hôtel National?",
            "Flobecq ! Attention à la marche, mesdames et messieurs. Le 5 juin 1882, quand on venait de Lessines, le train s’arrêtait ici. Plus tard, on pouvait y prendre le tram. Regardez de l’autre côté de la place. Vous voyez l’Hôtel National ?",
        "puzzles/img/flobecq-la-gare-train.jpg", "Train at the platform", "square", "The station square", 50.7375, 3.74694, "flobecq-la-gare-facade.jpg", "La Gare · station façade"),
        new("Ogy", "remembering",
            "Ogy! Everyone off! Well, that’s what the postcard says. The railway carried on through Ghoy towards Lessines. Have a look along the platform with me. Who’s still there?",
            "Ogy ! Tout le monde descend ! Enfin… c’est ce que dit la carte postale. La ligne continuait vers Lessines, en passant par Ghoy. Venez donc avec moi sur le quai. Qui est encore là ?",
        "puzzles/img/ogy-4-tout-le-monde-descend.jpg", "Tout le monde descend", "timetable", "The lost timetable", 50.72233, 3.78384, "ogy-1-vue-du-chemin-de-fer.jpg", "Vue du chemin de fer"),
        new("Lessines", "watch",
            "The Lessines end of the trail, ladies and gentlemen. Today you can follow the old railway on foot or by bicycle. From here, the trail leads towards the Dendre. Thank you for riding with me.",
            "Mesdames et messieurs, voici la fin de notre promenade, du côté de Lessines. Aujourd’hui, on peut suivre l’ancienne voie ferrée à pied ou à vélo. D’ici, l’itinéraire mène vers la Dendre. Merci d’avoir fait ce petit voyage avec moi !",
        "trails/lessines.jpg", "Baraque Marcel · regional view", "crossing", "The crossing", 50.72647, 3.83555, null, null)
    ];
}
