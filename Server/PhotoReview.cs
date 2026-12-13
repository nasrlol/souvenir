using System.Net;

// Local operator commands only. No moderation credentials or routes in the web app.
sealed partial class PhotoArchive
{
    public int Review(string[] args)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        if (args is ["reports" or "list"])
        {
            bool reportsOnly = args[0] == "reports";
            command.CommandText = """
                SELECT id, station, year, caption, submitted, thumbnail, reasons, latest
                FROM photos LEFT JOIN (
                    SELECT photo, group_concat(reason, ', ') AS reasons, max(reported) AS latest
                    FROM reports GROUP BY photo
                ) ON id = photo
                WHERE $all OR photo IS NOT NULL
                ORDER BY latest DESC, submitted DESC, id
                """;
            command.Parameters.AddWithValue("$all", !reportsOnly);
            using var reader = command.ExecuteReader();
            Console.WriteLine("""
                <!doctype html><meta charset="utf-8"><title>Time Shutter · Review</title>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <style>body{font:16px system-ui;max-width:48rem;margin:2rem auto;padding:1rem}
                article{border-top:1px solid #ccc;padding:1rem 0}img{max-width:100%}code{overflow-wrap:anywhere}</style>
                """);
            Console.WriteLine(reportsOnly ? "<h1>Reported photos</h1>" : "<h1>Community photos</h1>");
            int count = 0;
            while (reader.Read())
            {
                string id = reader.GetString(0);
                Console.WriteLine($"<article><h2>{reader.GetString(1)} · {reader.GetInt32(2)}</h2>");
                Console.WriteLine($"<img alt='' src='data:image/jpeg;base64,{Convert.ToBase64String((byte[])reader[5])}'>");
                Console.WriteLine($"<p>{WebUtility.HtmlEncode(reader.GetString(3))}</p><small>{reader.GetString(4)} UTC</small>");
                if (!reader.IsDBNull(6))
                {
                    Console.WriteLine($"<p><strong>{WebUtility.HtmlEncode(reader.GetString(6))}</strong> · {reader.GetString(7)} UTC</p>");
                    Console.WriteLine($"<p><code>dismiss {id}</code></p>");
                }
                Console.WriteLine($"<p><code>remove {id}</code></p></article>");
                count++;
            }
            Console.WriteLine($"<p>{count} photo(s)</p>");
            return 0;
        }
        if (args is ["dismiss" or "remove", var key] && Guid.TryParseExact(key, "N", out _))
        {
            command.CommandText = args[0] == "dismiss"
                ? "DELETE FROM reports WHERE photo = $id"
                : "DELETE FROM photos WHERE id = $id";
            command.Parameters.AddWithValue("$id", key);
            if (command.ExecuteNonQuery() > 0) return 0;
            Console.Error.WriteLine("No matching photo to change.");
            return 1;
        }
        Console.Error.WriteLine("Usage: photos reports | photos list | photos dismiss ID | photos remove ID");
        return 2;
    }
}
