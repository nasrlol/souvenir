namespace souvenir.Services;

// Only scans showing the railway at this site belong in the shutter. Focus is
// the horizontal position (percent) of the landmark in the uncropped scan.
public record RailwayCard(string Src, int Focus, string English, string French)
{
    public string Caption => Language.T(English, French);
}

// Keep source identifiers with the displayed asset. A Panoramax import date
// can be newer than the photo itself, especially on the old MapComplete posts.
public record StreetPhoto(string Src, string Date, string Author, string Source, int Heading = 0, int Alignment = 0)
{
    public string CreditLink => Source.StartsWith("https://", StringComparison.Ordinal)
        ? Source : $"https://api.panoramax.xyz/?pic={Source}";

    public string Label => Date == "archive" ? Language.T("By 2023", "≤ 2023") : Date[^4..];
    public string CreditDate => Date == "archive" ? Language.T("Published 24/07/2023", "Publié le 24/07/2023") : Date;
}

public record StationViews(StreetPhoto Earlier, StreetPhoto Recent, string? ReconstructionSource,
    StreetPhoto[] Panoramas, int Bearing = 0, StreetPhoto? Approach = null, StreetPhoto? Other = null,
    RailwayCard? Platform = null, RailwayCard? Alternate = null, StreetPhoto? Square = null)
{
    public bool HasModel => ReconstructionSource != null;
    public bool HasPanorama => Panoramas.Length > 0;
    public StreetPhoto Trackside => Approach ?? Recent;
    // At Flobecq the modern camera faces the square, on the other side of the station.
    public RailwayCard? Comparison => Square != null ? Alternate : Platform;

    private static StreetPhoto June(string name, string id, int day = 1) =>
        new($"street/{name}.webp", $"{day:00}/06/2025", "JeanRonse", id);

    public static readonly Dictionary<string, StationViews> All = new()
    {
        ["ellezelles"] = new(
            new("street/ellezelles-2020.webp", "25/07/2020", "Hugo.3329",
                "https://commons.wikimedia.org/wiki/File:Emplacement_de_l%27ancienne_gare_d%27Ellezelles.jpg"),
            June("ellezelles-2025", "d7a31aba-8f1f-48ea-a64d-5b799e7cd312", 8),
            "https://www.lasagadesgares.be/wordpress/ellezelles/",
            [new("street/ellezelles-360-2024.webp", "06/12/2024", "Mizuna", "7f9efc78-5ebd-45e9-8e82-0b9730db8836", 72)], 15,
            Other: new("street/ellezelles-other.webp", "06/12/2024", "Mizuna", "899400b2-d92c-4b25-a3d5-a78b20dad2de"),
            Platform: new(Station.All[0].Card, 74, "Rails and wagons · mailed in 1906", "Voies et wagons · envoi de 1906"),
            Alternate: new("trails/ellezelles.jpg", 62, "The island platform", "Le quai central")),
        ["flobecq"] = new(
            new("street/flobecq-2020.webp", "16/05/2020", "Ludwig Dupas",
                "https://commons.wikimedia.org/wiki/File:Gare_de_Flobecq_%281%29.jpg"),
            June("flobecq-2025", "2f02364b-9a6a-44c9-b597-bf7cf7957d70"),
            "https://www.garesbelges.be/flobecq.htm",
            [new("street/flobecq-360-2024.webp", "06/12/2024", "Mizuna", "48795200-c297-4abd-a4e0-a94f555753d9", 71),
             new("street/flobecq-360-2025.webp", "02/04/2025", "Mizuna", "713e9063-cbbc-4bcf-811f-aa27e7d8bb09", 252, 2)], 75,
            Platform: new(Station.All[1].Card, 67, "Steam train at the platform", "Train à vapeur à quai"),
            Alternate: new("trails/flobecq.jpg", 32, "Station square · c. 1910", "Place de la gare · vers 1910"),
            Square: new("street/flobecq-square-2024.webp", "06/12/2024", "Mizuna", "eb52c0f4-8ef9-4a83-b35f-a1badbe19d04")),
        ["ogy"] = new(
            new("street/ogy-archive.webp", "archive", "vjyblauw", "a5e8735c-4c55-4d1c-ac13-7280c4b1df06"),
            June("ogy-2025", "f963e78a-81e0-4d1c-b685-256cb8879318"),
            "https://www.garesbelges.be/ogy.htm", [],
            Approach: June("ogy-trail", "c06d3b9d-961a-4b8d-8c03-c8c91afa7eb5"),
            Platform: new(Station.All[2].Card, 57, "The rails beside Ogy platform", "Les rails le long du quai d’Ogy")),
        ["lessines"] = new(
            new("street/lessines-archive.webp", "archive", "vjyblauw", "243a6a35-51c8-4cdd-b775-9071ea5285a4"),
            June("lessines-2025", "84c5d9de-5f8d-4c79-ad63-7aca810713a4"),
            null, [], Approach: June("lessines-n42", "3a8566eb-4ea7-4ffa-952b-2819d5ce10c4"))
    };
}
