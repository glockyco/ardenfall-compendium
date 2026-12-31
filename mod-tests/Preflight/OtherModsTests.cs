using System;
using ArdenfallCompendium.Preflight;
using Xunit;

namespace ArdenfallCompendium.Tests.Preflight;

public sealed class OtherModsTests
{
    private static readonly string[] Ours = { Plugin.Guid, "hotrepl.bepinex", "hotrepl.unitycommands.bepinex" };

    [Fact]
    public void Our_own_plugins_are_no_other_mod() =>
        Assert.Null(OtherMods.Refusal(Ours, Array.Empty<string>(), Array.Empty<string>()));

    [Fact]
    public void Each_place_for_mods_is_named_with_what_is_active_there()
    {
        var refusal = OtherMods.Refusal(
            new[] { Ours[0], "someone.cheats", Ours[1] }, new[] { "Early.dll" }, new[] { "survival" });

        Assert.Contains("BepInEx/plugins: someone.cheats.", refusal);
        Assert.Contains("BepInEx/patchers: Early.dll.", refusal);
        Assert.Contains("mod menu: survival.", refusal);
    }
}
