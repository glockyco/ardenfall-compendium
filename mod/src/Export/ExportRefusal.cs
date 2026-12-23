using System;

namespace ArdenfallCompendium.Export;

/// <summary>Why the export does not go on, with a code that the controller can tell apart.</summary>
public sealed class ExportRefusal : Exception
{
    public ExportRefusal(string code, string message)
        : base(message) => Code = code;

    public string Code { get; }
}
