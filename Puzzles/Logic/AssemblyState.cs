using souvenir.Puzzles.Model;

namespace souvenir.Puzzles.Logic;

public enum PlaceOutcome { Snapped, WrongSlot, Returned, AlreadyPlaced, Invalid }

/// <summary>
/// Finale step B: put the torn pieces back into the frame. Each piece has one
/// correct slot. Drops are forgiving (enlarged slot areas) and a tap-to-place
/// path gives the same result without dragging.
/// </summary>
public sealed class AssemblyState
{
    private readonly IReadOnlyList<NormRect> _slots;
    private readonly int[] _correctSlot;
    private readonly int?[] _placedIn;
    private readonly double _forgiveness;

    /// <param name="slots">Slot areas in normalised board coordinates.</param>
    /// <param name="correctSlotForPiece">For each piece index, the index of its slot.</param>
    /// <param name="forgiveness">How much each slot area is enlarged for drops (fraction of its size).</param>
    public AssemblyState(IReadOnlyList<NormRect> slots, IReadOnlyList<int> correctSlotForPiece, double forgiveness = 0.4)
    {
        if (slots.Count == 0 || slots.Count != correctSlotForPiece.Count)
            throw new ArgumentException("Each piece needs exactly one slot.");
        if (correctSlotForPiece.Distinct().Count() != slots.Count || correctSlotForPiece.Any(s => s < 0 || s >= slots.Count))
            throw new ArgumentException("Slots must be a one-to-one mapping.");
        _slots = slots;
        _correctSlot = correctSlotForPiece.ToArray();
        _placedIn = new int?[slots.Count];
        _forgiveness = forgiveness;
    }

    public int PieceCount => _correctSlot.Length;
    public int? SelectedPiece { get; private set; }
    public int Misplacements { get; private set; }
    public bool AssistanceUsed { get; private set; }
    public int PlacedCount => _placedIn.Count(p => p is not null);
    public bool IsComplete => PlacedCount == PieceCount;

    public bool IsPlaced(int piece) => IsValidPiece(piece) && _placedIn[piece] is not null;
    public int CorrectSlotOf(int piece) => _correctSlot[piece];

    /// <summary>The piece currently sitting in a slot, if any.</summary>
    public int? PieceInSlot(int slot)
    {
        for (var i = 0; i < _placedIn.Length; i++)
            if (_placedIn[i] == slot) return i;
        return null;
    }

    /// <summary>Tap-to-place step 1: select (or deselect) a loose piece.</summary>
    public void Select(int piece)
    {
        if (!IsValidPiece(piece) || IsPlaced(piece)) return;
        SelectedPiece = SelectedPiece == piece ? null : piece;
    }

    public void ClearSelection() => SelectedPiece = null;

    /// <summary>Tap-to-place step 2: put the selected piece into a slot.</summary>
    public PlaceOutcome PlaceSelected(int slot)
    {
        if (SelectedPiece is not int piece) return PlaceOutcome.Invalid;
        var outcome = PlaceInSlot(piece, slot);
        if (outcome == PlaceOutcome.Snapped) SelectedPiece = null;
        return outcome;
    }

    public PlaceOutcome PlaceInSlot(int piece, int slot)
    {
        if (!IsValidPiece(piece) || slot < 0 || slot >= _slots.Count) return PlaceOutcome.Invalid;
        if (IsPlaced(piece)) return PlaceOutcome.AlreadyPlaced;
        if (slot != _correctSlot[piece])
        {
            Misplacements++;
            return PlaceOutcome.WrongSlot;
        }
        _placedIn[piece] = slot;
        return PlaceOutcome.Snapped;
    }

    /// <summary>
    /// Drag-and-drop: the piece's centre was released at (x, y) in board coordinates.
    /// Snaps if it is anywhere inside the enlarged correct slot; a release over another
    /// empty slot counts as a misplacement; anywhere else simply returns to the tray.
    /// </summary>
    public PlaceOutcome Drop(int piece, double x, double y)
    {
        if (!IsValidPiece(piece)) return PlaceOutcome.Invalid;
        if (IsPlaced(piece)) return PlaceOutcome.AlreadyPlaced;

        var correct = _correctSlot[piece];
        if (_slots[correct].Inflate(_forgiveness).Contains(x, y))
        {
            _placedIn[piece] = correct;
            if (SelectedPiece == piece) SelectedPiece = null;
            return PlaceOutcome.Snapped;
        }

        for (var s = 0; s < _slots.Count; s++)
        {
            if (s == correct || PieceInSlot(s) is not null) continue;
            if (_slots[s].Contains(x, y))
            {
                Misplacements++;
                return PlaceOutcome.WrongSlot;
            }
        }
        return PlaceOutcome.Returned;
    }

    /// <summary>"Show me": places the next loose piece and records assistance.</summary>
    public int? AutoPlaceNext()
    {
        for (var i = 0; i < _placedIn.Length; i++)
        {
            if (_placedIn[i] is not null) continue;
            AssistanceUsed = true;
            _placedIn[i] = _correctSlot[i];
            if (SelectedPiece == i) SelectedPiece = null;
            return i;
        }
        return null;
    }

    private bool IsValidPiece(int piece) => piece >= 0 && piece < _correctSlot.Length;
}
