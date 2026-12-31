using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Item;
using ArdenfallCompendium.Contract;
using UnityEngine;
using Kind = ArdenfallCompendium.Contract.Kind;
using Object = UnityEngine.Object;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads one kind of row from the running game.</summary>
/// <remarks>
/// The export spreads the enumeration over frames, so a reader yields each row as soon as it has it. A
/// reader whose single row takes long may yield null in between, which only hands the frame back.
///
/// A reader records what the game holds and nothing else: no labels, no defaults, no wording. When the
/// game no longer has a value, remove it from the contract instead of filling it.
/// </remarks>
public interface IReader<out TRow>
{
    IEnumerable<TRow> Read(ReadingRun run);
}

/// <summary>What the readers of one export share.</summary>
public sealed class ReadingRun
{
    private readonly Func<Sprite, string> _writeSprite;
    private readonly Func<Texture2D, string> _writeTexture;

    /// <param name="writeSprite">Writes a sprite into the export and returns the hash of its file.</param>
    /// <param name="writeTexture">Does the same with a whole texture.</param>
    public ReadingRun(Func<Sprite, string> writeSprite, Func<Texture2D, string> writeTexture)
    {
        _writeSprite = writeSprite;
        _writeTexture = writeTexture;
    }

    public List<Problem> Problems { get; } = new();

    /// <summary>The classes of effects that a spell or an enchantment has and that no reader knows.</summary>
    public SortedSet<string> UnknownEffects { get; } = new(StringComparer.Ordinal);

    /// <summary>
    /// The identity of an asset. Tests replace it, because the game's lookup table needs the engine.
    /// </summary>
    public Func<Object, Ref?> Identify { get; init; } = AssetIdentity.Of;

    /// <summary>
    /// Whether a record id belongs to a person that the game can create. Tests replace it as well.
    /// </summary>
    public Func<string, bool> IsPerson { get; init; } = GameWorld.IsPerson;

    /// <summary>
    /// Builds a row. A read that throws becomes a problem and leaves the row out, because a row with a
    /// made-up value would look like a fact.
    /// </summary>
    public TRow? Row<TRow>(Ref owner, string member, Func<TRow?> build)
        where TRow : class
    {
        try
        {
            return build();
        }
        catch (UnresolvedException missing)
        {
            Report(ProblemKind.UnresolvedReference, owner, member, missing.Message);
            return null;
        }
        catch (Exception exception)
        {
            Report(ProblemKind.ReadFailed, owner, member, exception.ToString());
            return null;
        }
    }

    public void Report(ProblemKind kind, Ref? owner, string member, string detail) =>
        Problems.Add(new Problem { Kind = kind, Owner = owner, Member = member, Detail = detail });

    /// <summary>
    /// Watches a field that the contract leaves out because no build has set it. Without this, a build that
    /// sets it would lose the value in silence.
    /// </summary>
    public void LeftOut(bool isSet, Ref? owner, string member)
    {
        if (isSet) Report(ProblemKind.UnreadMember, owner, member, "The game sets this now. Add it to the contract.");
    }

    /// <summary>
    /// The reference to an asset. Null when the game leaves the field empty. An asset that the contract
    /// has no kind for, or that has no stable identity, is a problem.
    /// </summary>
    public Ref? Ref(Object? asset, Ref owner, string member)
    {
        // Unity's own null check, because a destroyed asset is not a C# null.
        if (asset == null) return null;
        var id = Identify(asset);
        if (id == null)
            Report(ProblemKind.UnresolvedReference, owner, member, $"{asset.GetType().FullName} '{asset.name}'");
        return id;
    }

    /// <summary>The reference to a person. One who no longer exists is a problem and gives null.</summary>
    public Ref? Person(string recordId, Ref owner, string member)
    {
        if (IsPerson(recordId)) return new Ref { Kind = Kind.Person, Id = recordId };
        Report(ProblemKind.UnresolvedReference, owner, member, $"No person has the id {recordId}.");
        return null;
    }

    /// <summary>The references of a list, without its empty entries.</summary>
    public IReadOnlyList<Ref> Refs(IEnumerable<Object?>? assets, Ref owner, string member)
    {
        var refs = new List<Ref>();
        if (assets == null) return refs;
        foreach (var asset in assets)
        {
            if (Ref(asset, owner, member) is { } reference) refs.Add(reference);
        }

        return refs;
    }

    public Icon? Icon(Sprite? sprite, Color? tint)
    {
        if (sprite == null) return null;
        return new Icon
        {
            Sha256 = _writeSprite(sprite),
            Tint = tint is { } color && color != Color.white
                ? "#" + ColorUtility.ToHtmlStringRGBA(color).ToLowerInvariant()
                : null,
        };
    }

    public string? ImageSha256(Sprite? sprite) => sprite == null ? null : _writeSprite(sprite);

    public string ImageSha256(Texture2D texture) => _writeTexture(texture);
}

/// <summary>
/// The game points at something that does not exist, and what depends on it cannot be read. The place that
/// catches it reports the reference and leaves that part out, as the game does.
/// </summary>
public sealed class UnresolvedException : Exception
{
    public UnresolvedException(string message)
        : base(message)
    {
    }
}

/// <summary>The identity that the game itself gives an object.</summary>
public static class AssetIdentity
{
    private static readonly (Type Type, Kind Kind)[] Kinds =
    {
        (typeof(ItemData), Kind.Item),
        (typeof(global::Ardenfall.ItemCategory), Kind.ItemCategory),
        (typeof(global::Ardenfall.Item.ItemTag), Kind.ItemTag),
        (typeof(ItemListAsset), Kind.LootList),
        (typeof(global::Ardenfall.TradeDiscount), Kind.TradeDiscount),
        (typeof(PotionRecipe), Kind.Recipe),
        (typeof(SpellData), Kind.Spell),
        (typeof(StatusEffectData), Kind.Effect),
        (typeof(EnchantmentData), Kind.Enchantment),
        (typeof(CharacterData), Kind.Character),
        (typeof(CharacterRace), Kind.Race),
        (typeof(Ardenfall.UI.RacePreset), Kind.PlayableRace),
        (typeof(StatType), Kind.Stat),
        (typeof(PerkAsset), Kind.Perk),
        (typeof(TraitType), Kind.Trait),
        (typeof(global::Ardenfall.Faction), Kind.Faction),
        (typeof(MapData), Kind.Map),
        (typeof(CellData), Kind.Cell),
        (typeof(LocationAsset), Kind.Place),
        (typeof(Ardenfall.Questing.QuestData), Kind.Quest),
        (typeof(Ardenfall.Dialog.DialogFlowGraph), Kind.Dialogue),
        (typeof(Ardenfall.UI.TutorialAsset), Kind.Tutorial),
        (typeof(Ardenfall.Shop.ShopDataAsset), Kind.Shop),
        (typeof(Ardenfall.Crime.CrimeRegionAsset), Kind.CrimeRegion),
        (typeof(KnowledgeAsset), Kind.Knowledge),
        (typeof(RumorData), Kind.Rumour),
    };

    /// <summary>
    /// The lookup table's GUID, or the asset name for an asset the table leaves out, such as a spell.
    /// </summary>
    /// <remarks>
    /// Dialogue graphs of different quests share names, such as the graph of each quest giver. Only the
    /// attached quest tells them apart.
    /// </remarks>
    public static Ref? Of(Object asset)
    {
        foreach (var (type, kind) in Kinds)
        {
            if (!type.IsInstanceOfType(asset)) continue;
            var table = BuiltLookupTable.Instance;
            var id = table.IsInTable(asset) ? table.GetGuid(asset) : asset.name;
            if (asset is Ardenfall.Dialog.DialogFlowGraph { AttachedQuest: var quest } && quest != null
                && !table.IsInTable(asset) && Of(quest) is { } owner)
            {
                id = $"{owner.Id}/{asset.name}";
            }

            return string.IsNullOrWhiteSpace(id) ? null : new Ref { Kind = kind, Id = id };
        }

        return null;
    }
}

/// <summary>The authored assets of a type.</summary>
public static class GameAssets
{
    /// <summary>
    /// The assets of the lookup table and those that are only loaded, such as spells, by identity. An
    /// asset without an identity is a runtime object and stays out, as do the game's own clones.
    /// </summary>
    public static IReadOnlyList<(Ref Id, T Asset)> All<T>()
        where T : Object
    {
        var assets = new HashSet<T>(BuiltLookupTable.GetAssetsOfType<T>());
        foreach (var loaded in Resources.FindObjectsOfTypeAll<T>())
        {
            if (!loaded.name.Contains("(Clone)")) assets.Add(loaded);
        }

        var found = new List<(Ref Id, T Asset)>(assets.Count);
        foreach (var asset in assets)
        {
            if (AssetIdentity.Of(asset) is { } id) found.Add((id, asset));
        }

        // Unity returns loaded objects in no particular order, and two exports of one build must agree.
        found.Sort((left, right) => string.CompareOrdinal(left.Id.Id, right.Id.Id));
        return found;
    }
}

/// <summary>Small conversions that every reader needs.</summary>
public static class Values
{
    /// <summary>Text a player can read, or null for an empty field.</summary>
    public static string? Text(string? value) => string.IsNullOrWhiteSpace(value) ? null : value;

    public static LevelRule Level(LevelValue level) => new()
    {
        FromArea = level.automatic,
        Offset = level.automatic ? level.addValue : 0,
        Fixed = level.automatic ? null : level.value,
    };

    public static IReadOnlyList<CountedRef> Counted(
        ReadingRun run, IEnumerable<CountedItemData?>? items, Ref owner, string member)
    {
        var refs = new List<CountedRef>();
        if (items == null) return refs;
        foreach (var counted in items)
        {
            if (counted != null && run.Ref(counted.item, owner, member) is { } item)
                refs.Add(new CountedRef { Ref = item, Count = counted.count });
        }

        return refs;
    }

    public static IReadOnlyList<CountedRef> Counted(
        ReadingRun run, IEnumerable<CountedItemListAsset?>? lists, Ref owner, string member)
    {
        var refs = new List<CountedRef>();
        if (lists == null) return refs;
        foreach (var counted in lists)
        {
            if (counted != null && run.Ref(counted.list, owner, member) is { } list)
                refs.Add(new CountedRef { Ref = list, Count = counted.count });
        }

        return refs;
    }

    public static Contract.ItemFilter? Filter(
        ReadingRun run, global::Ardenfall.ItemFilter? filter, Ref owner, string member)
    {
        if (filter == null) return null;
        run.LeftOut(filter.blacklistItemDatas.Count > 0, owner, member + ".blacklistItemDatas");
        if (filter.whitelistItemData.Count == 0) return null;
        var gone = filter.whitelistItemData.Count(item => item == null);
        if (gone > 0)
        {
            run.Report(
                ProblemKind.UnresolvedReference,
                owner,
                member + ".whitelistItemData",
                $"Gone from the game: {gone} of {filter.whitelistItemData.Count} listed items.");
        }

        return new Contract.ItemFilter { Only = run.Refs(filter.whitelistItemData, owner, member) };
    }

    /// <summary>What a merchant deals in. A category without a list of items covers everything.</summary>
    public static Contract.ItemFilter Trade(
        ReadingRun run, global::Ardenfall.ItemFilter? filter, Ref owner, string member) =>
        Filter(run, filter, owner, member) ?? new Contract.ItemFilter { Only = null };

    public static AppliedEffect? Applied(ReadingRun run, LeveledStatusEffect? effect, Ref owner, string member) =>
        effect != null && run.Ref(effect.StatusEffect, owner, member) is { } reference
            ? new AppliedEffect
            {
                Effect = reference,
                Level = effect.Level,
                Lifetime = effect.Lifetime,
                Stacking = Stacking(effect.StackMode),
            }
            : null;

    public static IReadOnlyList<AppliedEffect> Applied(
        ReadingRun run, IEnumerable<LeveledStatusEffect?>? effects, Ref owner, string member)
    {
        var applied = new List<AppliedEffect>();
        if (effects == null) return applied;
        foreach (var effect in effects)
        {
            if (Applied(run, effect, owner, member) is { } row) applied.Add(row);
        }

        return applied;
    }

    public static Stacking Stacking(StatusEffectData.StackMode mode) => new()
    {
        Type = mode.type.ToString(),
        Factor = mode.stackFactor,
        AddedLevel = null,
        MaxLevel = mode.maxLevel < 0 ? null : mode.maxLevel,
    };
}
