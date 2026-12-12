using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace souvenir.Puzzles.Components;

/// <summary>
/// Shared plumbing for puzzle components: lifetime cancellation, a hint ticker,
/// temporary markers and lazy JS module access.
/// </summary>
public abstract class PuzzleComponentBase : ComponentBase, IAsyncDisposable
{
    private readonly CancellationTokenSource _lifetime = new();
    private bool _tickerStarted;

    [Inject] private IJSRuntime JsRuntime { get; set; } = default!;

    private PuzzleJs? _js;
    internal PuzzleJs Js => _js ??= new PuzzleJs(JsRuntime);
    internal MarkerSet Markers { get; } = new();

    protected CancellationToken Lifetime => _lifetime.Token;
    protected bool IsDisposed { get; private set; }

    /// <summary>Starts a 0.5 s ticker used for progressive hints. Safe to call repeatedly.</summary>
    protected void StartTicker(Func<double, bool> onTick)
    {
        if (_tickerStarted) return;
        _tickerStarted = true;
        _ = TickAsync(onTick);
    }

    private async Task TickAsync(Func<double, bool> onTick)
    {
        const int intervalMs = 500;
        while (!_lifetime.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(intervalMs, _lifetime.Token);
            }
            catch (TaskCanceledException)
            {
                return;
            }
            if (onTick(intervalMs / 1000.0)) await RefreshAsync();
        }
    }

    /// <summary>Waits without throwing if the component goes away; returns false if it did.</summary>
    protected async Task<bool> PauseAsync(int milliseconds)
    {
        try
        {
            await Task.Delay(milliseconds, _lifetime.Token);
            return true;
        }
        catch (TaskCanceledException)
        {
            return false;
        }
    }

    protected Task RefreshAsync() => IsDisposed ? Task.CompletedTask : InvokeAsync(StateHasChanged);

    // ---------- Temporary hint highlight ----------

    /// <summary>Changes on every flash so the highlight animation replays.</summary>
    protected int FlashKey { get; private set; }
    protected bool IsFlashing { get; private set; }

    // Completing a clue during its flash must not reveal the next answer.
    protected void EndFlash()
    {
        if (!IsFlashing) return;
        FlashKey++;
        IsFlashing = false;
    }

    /// <summary>Shows the requested hint highlight briefly; it always disappears by itself.</summary>
    protected async Task FlashAsync(int milliseconds = 2700)
    {
        var key = ++FlashKey;
        IsFlashing = true;
        await RefreshAsync();
        if (!await PauseAsync(milliseconds)) return;
        if (FlashKey != key) return;
        IsFlashing = false;
        await RefreshAsync();
    }

    // ---------- Reward presented → ready to continue ----------

    /// <summary>How long the fragment collection animation takes before the host's next action.</summary>
    protected const int RewardPresentationMs = 2100;

    private bool _readyRaised;

    /// <summary>
    /// Raises the "ready to continue" callback once, after the reward presentation
    /// (or immediately for restored progress). Separate from the completion event,
    /// which has already been raised when the puzzle was solved.
    /// </summary>
    protected async Task RaiseReadyAsync(EventCallback ready, bool immediately = false)
    {
        if (_readyRaised) return;
        if (!immediately && !await PauseAsync(RewardPresentationMs)) return;
        if (_readyRaised) return;
        _readyRaised = true;
        await ready.InvokeAsync();
    }

    internal void AddMarker(Model.NormRect area, MarkerKind kind) =>
        Markers.Add(area, kind, RefreshAsync, _lifetime.Token);

    /// <summary>Called during disposal before JS is released; override to flush pending work.</summary>
    protected virtual ValueTask OnDisposingAsync() => ValueTask.CompletedTask;

    public async ValueTask DisposeAsync()
    {
        if (IsDisposed) return;
        await OnDisposingAsync();
        IsDisposed = true;
        _lifetime.Cancel();
        if (_js is not null) await _js.DisposeAsync();
        _lifetime.Dispose();
        GC.SuppressFinalize(this);
    }
}
