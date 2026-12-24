using ArdenfallCompendium.Contract;

/// <summary>The record to start from and the name of the files to write.</summary>
internal static class Root
{
    public const string File = "snapshot";
    public const string Source = "contract/src";
    public static readonly Type Type = typeof(Snapshot);
}
