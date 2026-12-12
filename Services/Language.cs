namespace souvenir.Services;

// Each WebAssembly instance or mobile WebView hosts one player at a time.
public static class Language
{
    public static bool French { get; set; } = true;
    public static string T(string english, string french) => French ? french : english;
}
