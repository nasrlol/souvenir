namespace souvenir.Services;

public sealed record RailLine(string Id, string Name, string Length, string Dashes, int Offset,
    int Mark, string Arrow, string GuidePath, string English = "", string French = "")
{
    public bool Playable => Id == "L87";
    public string Guide => $"https://ravel.wallonie.be/home/itineraires/local/{GuidePath}.html";
    public string Subtitle => Language.T(Length.Replace(',', '.'), Length) + " km" + (Playable
        ? Language.T(" (≈ 3 h on foot) · 4 stops · 8 stamps", " (≈ 3 h à pied) · 4 arrêts · 8 cachets")
        : Language.T(" · Route guide", " · Fiche parcours"));

    // Artwork and ticket borders from the LLDS prototype. Distances describe
    // the linked RAVeL sections. L87 uses the length of our playable GPX.
    public static readonly RailLine[] Network =
    [
        new("L87", "Ellezelles - Lessines", "13,2", "150 12 58 12 190 12 70 12", 0, 96, "»",
            "ligne-87---ravel-du-pays-des-collines/de-ellezelles-a-lessines"),
        new("L86", "Moustier - Basècles", "16,5", "210 14 46 14 120 14 180 14", -60, 150, "▸ ▸",
            "ligne-86",
            "The railway linked the textile workshops of Leuze-en-Hainaut with the quarries of Basècles. Look for Leuze station about 6.5 km from Moustier.",
            "La ligne reliait les ateliers de bonneterie de Leuze-en-Hainaut aux carrières de Basècles. À environ 6,5 km de Moustier, vous arrivez à la gare de Leuze."),
        new("L98", "Mons - Quiévrain", "21", "60 14 250 14 120 14 90 14", -30, -4, "»",
            "lignes-98-du-borinage/de-cuesmes-mons-a-quievrain",
            "From Cuesmes in Mons, follow the old railway west across the Borinage. Milestones, signals and bridges trace the route through the former coalfield.",
            "Depuis Cuesmes, à Mons, l’ancienne voie traverse le Borinage vers l’ouest. Bornes, signaux et ponts racontent le passé ferroviaire du bassin minier."),
        new("L142", "Jodoigne - Namur", "31,5", "240 14 100 14 70 14 160 14", -120, 230, "▸ ▸",
            "ligne-142/de-jodoigne-a-namur",
            "The trail crosses the fields of Hesbaye through Ramillies and Éghezée on the way to Namur, where the Sambre meets the Meuse.",
            "De Jodoigne à Namur, la voie traverse les champs de Hesbaye en passant par Ramillies et Éghezée. À Namur, la Sambre rejoint la Meuse."),
        new("L613", "Houffalize - Bastogne", "21", "170 14 120 14 190 14 80 14", -200, 120, "»",
            "lignes-613-et-163/de-houffalize-a-bastogne",
            "Climb through the Ardennes forest from Houffalize on the former local tramway. At Bourcy, the route joins Line 163 for the final stretch to Bastogne.",
            "Depuis Houffalize, l’ancienne ligne vicinale monte à travers les bois de l’Ardenne. À Bourcy, l’itinéraire rejoint la ligne 163 pour gagner Bastogne.")
    ];
}
