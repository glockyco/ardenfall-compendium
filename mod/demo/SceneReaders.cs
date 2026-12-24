using System.Collections.Generic;
using ArdenfallCompendium.Demo;

namespace ArdenfallCompendium.Reading;

public static partial class SceneReaders
{
    private static IEnumerable<ISceneReader> Own() => new ISceneReader[] { new BreakableReader(), new CreatureLevelCheck() };
}
