using Microsoft.AspNetCore.Components;
using static souvenir.Services.Language;

namespace souvenir.Components;

public partial class TrailPuzzle
{
    [Parameter] public int Metres { get; set; }

    // Distances along the supplied GPX to the four playable chapters.
    private static readonly int[] Distances = [0, 5740, 9180, 13230];
    private const string Answer = "MARCEL";
    private int nearest = -1, game, step, aim;
    private bool uncovered, street, enlarged, solved, focusHeading;
    private readonly HashSet<int> details = [];
    private string message = "";
    private ElementReference heading;
    private static string Pressed(bool value) => value ? "true" : "false";

    protected override void OnParametersSet()
    {
        int next = 0;
        while (next + 1 < Distances.Length && Metres > (Distances[next] + Distances[next + 1]) / 2)
            next++;
        if (next == nearest) return;
        game = nearest = next;
        Reset();
    }

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (!focusHeading) return;
        focusHeading = false;
        await heading.FocusAsync();
    }

    private void Move(int direction)
    {
        game = (game + direction + Distances.Length) % Distances.Length;
        Reset();
        focusHeading = true;
    }

    private void Reset()
    {
        uncovered = street = true;
        enlarged = solved = false;
        step = 0;
        aim = 50;
        details.Clear();
        message = "";
    }

    private string Title => game switch
    {
        0 => T("A street from memory", "La rue de mémoire"),
        1 => T("The vanishing point", "Le point de fuite"),
        2 => T("Two sides of Ogy", "Les deux faces d’Ogy"),
        _ => T("The missing name", "Le nom manquant")
    };

    private string Prompt => game switch
    {
        0 when uncovered => T("Study the little white building together. Turn the card over when you’re ready.",
            "Observez ensemble le petit bâtiment blanc. Quand vous êtes prêts, retournez la carte."),
        0 => T("Take turns answering from memory.", "Répondez de mémoire, chacun à votre tour."),
        1 => T("Where do the two rails on the right seem to meet? Slide the ring until the guides follow the rails.",
            "Où les deux rails de droite semblent-ils se rejoindre ? Déplacez le cercle pour aligner les pointillés sur les rails."),
        2 => T("Compare the street and platform views. Pick two details visible in both photographs.",
            "Comparez la rue et le quai. Choisissez deux détails visibles sur les deux photos."),
        _ => T("Read the print below the crossing. Tap the letters to spell the word after “Baraque”.",
            "Lisez la légende sous le passage à niveau. Touchez les lettres pour former le mot qui suit « Baraque ».")
    };

    private string Explanation => game switch
    {
        0 => T("Good memory! On the right, the little pointed tower rises above a round opening. Did you spot the woman by the door?",
            "Quelle mémoire ! À droite, le clocher pointu surplombe l’ouverture ronde. Avez-vous remarqué la dame près de la porte ?"),
        1 => T("You found the vanishing point! Parallel rails seem closer together as they recede into the distance.",
            "Vous avez trouvé le point de fuite ! Les rails parallèles semblent se rapprocher à mesure qu’ils s’éloignent."),
        2 => T("That’s it! The Ogy sign is on the lower wing. It appears on the left from the street and on the right from the tracks.",
            "Bravo ! Le nom d’Ogy figure sur l’aile basse. Elle est à gauche depuis la rue et à droite depuis les voies."),
        _ => T("Baraque Marcel! That’s the name printed on this Lessines card. The exact spot remains a mystery.",
            "Baraque Marcel ! C’est le nom imprimé sur cette carte de Lessines. L’emplacement précis reste un mystère.")
    };

    private void Hint() => message = game switch
    {
        0 => T("Remember which side it’s on, the shape of the roof and the opening above the door.",
            "Retenez le côté de la rue, la forme du toit et celle de l’ouverture au-dessus de la porte."),
        1 => T("Aim just left of the distant lamps, about four fifths of the way across.",
            "Visez juste à gauche des réverbères du fond, aux quatre cinquièmes de l’image."),
        _ => T("Compare the roof heights and the little pale sign on the end wall.",
            "Comparez la hauteur des toits et le petit panneau clair sur le mur du pignon.")
    };

    private string MemoryQuestion => step switch
    {
        0 => T("Which side was it on?", "De quel côté était-il ?"),
        1 => T("How did the tower end?", "Comment se terminait le clocher ?"),
        _ => T("What shape was the opening above the door?", "Quelle forme avait l’ouverture au-dessus de la porte ?")
    };

    private string MemoryChoice(int index) => step switch
    {
        0 => index == 0 ? T("Left", "À gauche") : T("Right", "À droite"),
        1 => index == 0 ? T("A point", "En pointe") : T("A dome", "En dôme"),
        _ => index == 0 ? T("Square", "Carrée") : T("Round", "Ronde")
    };

    private void Flip()
    {
        uncovered = !uncovered;
        message = "";
    }

    private void Recall(int choice)
    {
        if (choice != (step == 1 ? 0 : 1))
        {
            message = T("Take another peek at the card. You can keep your place.",
                "Regardez encore la carte. Vous reprendrez à la même question.");
            return;
        }
        message = "";
        solved = ++step == 3;
    }

    // Coordinates in gallery/flobecq.jpg (1280 × 816). Project the two
    // foreground rails to y = 456, where they converge near x = 1030.
    private int AimX => (aim * 1280 + 50) / 100;
    private string Guide => $"M394 772 L{AimX} 456 L730 772";
    private void Aim(ChangeEventArgs args)
    {
        if (int.TryParse(args.Value?.ToString(), out var value)) aim = value;
        message = "";
    }

    private void CheckAim()
    {
        solved = Math.Abs(AimX - 1030) <= 38;
        if (solved) aim = 80;
        else message = aim < 80
            ? T("Follow the right rail a little farther to the right.", "Suivez le rail de droite un peu plus à droite.")
            : T("The ring is over the platform. Try a little farther left.", "Le cercle est sur le quai. Revenez un peu à gauche.");
    }

    private static string Detail(int i) => i switch
    {
        0 => T("Name board", "Nom de la gare"),
        1 => T("Rails", "Rails"),
        2 => T("Platform canopy", "Marquise du quai"),
        _ => T("Two roof heights", "Toits décalés")
    };

    private void Compare(int i)
    {
        if (i is 1 or 2)
        {
            message = i == 1
                ? T("The rails run across the platform view. Look at the road in the other picture.",
                    "Les rails longent le quai. Sur l’autre carte, on voit la rue.")
                : T("The canopy shelters passengers on the platform. Can you see it on the street side?",
                    "La marquise abrite les voyageurs sur le quai. La voyez-vous côté rue ?");
            return;
        }
        if (!details.Add(i)) details.Remove(i);
        solved = details.Count == 2;
        message = details.Count == 1 ? T("One match! Find one more.", "Un détail en commun ! Encore un.") : "";
    }

    private string Spelling => Answer[..step].PadRight(Answer.Length, '·');
    private void Spell(char letter)
    {
        if (solved) return;
        if (letter != Answer[step])
        {
            message = T($"Look for the letter {Answer[step]} in the caption.", $"Cherchez la lettre {Answer[step]} dans la légende.");
            return;
        }
        message = "";
        solved = ++step == Answer.Length;
    }
}
