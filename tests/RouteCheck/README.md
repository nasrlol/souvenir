# Route correctness and timing

From the repository root, run `dotnet run -c Release --project tests/RouteCheck` using .NET 11. The project links the actual shared GPX reader and ships the trail fixture to its test output. No test packages or running servers are required. A failed check exits with a nonzero status.

The reference reads the original GPX with LINQ to XML and projects each query onto every segment in double precision. It checks the same local metre projection used in the app. It measures numerical agreement, not the survey accuracy of the source GPX or a phone’s GPS sensor.

The fixture covers each vertex, each segment midpoint, and perpendicular offsets of 3, 40, 350 and 500 metres on either side of every eleventh segment. Synthetic routes also check empty input, adjacent duplicates, revisits, tied distances, fixes past an endpoint, and the final partially filled SIMD block.

The test also checks the four playable stations in order, their approximate positions on the 13.2 km trail, and their distance from it. The offline map check validates coordinate pairs in each layer and looks for road coverage near both trail endpoints. These checks catch reversed or mismatched route files that could pass a comparison against their own geometry.

For a more consistent comparison on a desktop, use a fresh PowerShell session with tiered compilation disabled. These environment variables affect the current shell and its children.

```powershell
$env:DOTNET_TieredCompilation = "0"
dotnet run -c Release --project tests/RouteCheck
$env:DOTNET_EnableHWIntrinsic = "0"
dotnet run -c Release --project tests/RouteCheck --no-build
```

The timing includes converting each point back to latitude and longitude and calling the shared matcher. It excludes XML parsing, reference calculations and assertions. The allocation figure includes the two-float result array. Disabling intrinsics exercises the .NET software implementation of vector operations. It does not measure a separately optimized scalar implementation, WebAssembly or Android.
