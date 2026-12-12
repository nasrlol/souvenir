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

    /// <summary>
    /// Shows the requested hint highlight briefly; it always disappears by itself.
    /// If targets are given, at least one of them is brought comfortably into view
    /// first (only when it isn't already), so the highlight is actually seen.
    /// </summary>
    protected async Task FlashAsync(IEnumerable<object?>? revealTargets = null, int milliseconds = 2700)
    {
        var key = ++FlashKey;
        var targets = revealTargets?.Where(t => t is not null).ToArray();
        if (targets is { Length: > 0 }) await Js.InvokeAsync<bool>("revealTargets", (object)targets);
        if (IsDisposed || key != FlashKey) return;
        IsFlashing = true;
        await RefreshAsync();
        if (!await PauseAsync(milliseconds)) return;
        if (FlashKey != key) return;
        IsFlashing = false;
        await RefreshAsync();
    }

    /// <summary>A region of an element for <see cref="FlashAsync"/> (normalised), or the whole element.</summary>
    protected static object HintTarget(ElementReference element, Model.NormRect? region = null) => region is { } r
        ? new { el = element, x1 = r.X1, y1 = r.Y1, x2 = r.X2, y2 = r.Y2 }
        : new { el = element };

    // ---------- Stage transitions ----------

    // Each mounted puzzle has one initial objective, including restored progress.
    private bool _entryPending = true;
    private bool _stageRevealPending;
    private bool _stageRevealFocus;

    /// <summary>
    /// Call when the puzzle moves to a substantially different stage. After the next
    /// render the new objective is brought into a comfortable position (only if it
    /// isn't already) and, optionally, keyboard focus moves to it.
    /// </summary>
    protected void QueueStageReveal(bool moveFocus = true)
    {
        _stageRevealPending = true;
        _stageRevealFocus = moveFocus;
    }

    /// <summary>Runs a queued stage reveal; returns true if the view had to scroll.</summary>
    protected async Task<bool> FlushStageRevealAsync(ElementReference anchor, ElementReference? focus = null)
    {
        var entering = _entryPending;
        if (!entering && !_stageRevealPending) return false;
        _entryPending = false;
        _stageRevealPending = false;
        return await Js.InvokeAsync<bool>("revealStage", anchor, entering || _stageRevealFocus ? focus : null, entering);
    }

    /// <summary>
    /// Ends any active hint highlight immediately. Call whenever the objective changes,
    /// so a highlight can never jump to (and give away) the next answer.
    /// </summary>
    protected void CancelFlash()
    {
        // Also invalidate a hint still awaiting its scroll.
        FlashKey++;
        IsFlashing = false;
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
