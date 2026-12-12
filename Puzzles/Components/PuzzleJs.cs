using Microsoft.JSInterop;

namespace souvenir.Puzzles.Components;

/// <summary>
/// Lazily imports the puzzle JS module (wwwroot/puzzles/puzzles.js) without any
/// change to index.html, and swallows the errors that occur when the page is
/// torn down mid-call.
/// </summary>
internal sealed class PuzzleJs(IJSRuntime js) : IAsyncDisposable
{
    private Task<IJSObjectReference>? _module;

    // Only ever awaited inside the guarded methods below.
#pragma warning disable BL0016
    private Task<IJSObjectReference> Module =>
        _module ??= js.InvokeAsync<IJSObjectReference>("import", "./puzzles/puzzles.js").AsTask();
#pragma warning restore BL0016

    // Keep the URLs in a single JS argument. Passing a string[] straight to
    // params object[] spreads it and the browser fetches one URL per character.
    public ValueTask PreloadAsync(params string[] urls) => InvokeVoidAsync("preload", (object)urls);

    public async ValueTask<IJSObjectReference?> BindAsync(string identifier, params object?[] args)
    {
        try
        {
            var module = await Module;
            return await module.InvokeAsync<IJSObjectReference>(identifier, args);
        }
        catch (Exception ex) when (IsTeardown(ex))
        {
            return null;
        }
    }

    public async ValueTask InvokeVoidAsync(string identifier, params object?[] args)
    {
        try
        {
            var module = await Module;
            await module.InvokeVoidAsync(identifier, args);
        }
        catch (Exception ex) when (IsTeardown(ex))
        {
        }
    }

    public async ValueTask<T?> InvokeAsync<T>(string identifier, params object?[] args)
    {
        try
        {
            var module = await Module;
            return await module.InvokeAsync<T>(identifier, args);
        }
        catch (Exception ex) when (IsTeardown(ex))
        {
            return default;
        }
    }

    public static async ValueTask DisposeBindingAsync(IJSObjectReference? binding)
    {
        if (binding is null) return;
        try
        {
            await binding.InvokeVoidAsync("dispose");
            await binding.DisposeAsync();
        }
        catch (Exception ex) when (IsTeardown(ex))
        {
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_module is null) return;
        try
        {
            var module = await _module;
            await module.DisposeAsync();
        }
        catch (Exception ex) when (IsTeardown(ex))
        {
        }
    }

    private static bool IsTeardown(Exception ex) =>
        ex is JSDisconnectedException or TaskCanceledException or ObjectDisposedException or JSException;
}
