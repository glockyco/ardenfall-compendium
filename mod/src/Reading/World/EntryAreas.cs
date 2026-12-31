using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Audio;
using Ardenfall.ChemistryEngine;
using Ardenfall.Crime;
using Ardenfall.Item;
using Ardenfall.Mechanics;
using Ardenfall.UI;
using Ardenfall.Utility;
using ArdenfallCompendium.Contract;
using UnityEngine;
using UnityEngine.Events;

namespace ArdenfallCompendium.Reading;

/// <summary>Which component types act on a player who only walks in.</summary>
/// <remarks>
/// `DemoRetireBoundry` is in neither list. It ends a character, but only after the player uses it and says yes,
/// and it has no trigger. An auto save, a jump pad and water are areas too, so that a reader need not know which
/// types were judged harmless.
/// </remarks>
public static class EntryComponents
{
    /// <summary>The exact types that `EntryAreaReader` reads.</summary>
    public static readonly HashSet<Type> Read = new()
    {
        typeof(SavePoint),
        typeof(StatusEffectTrigger),
        typeof(DamageTrigger),
        typeof(DamageTriggerChild),
        typeof(JumpPad),
        typeof(WaterVolume),
        typeof(PuzzleVolumeTrigger),
        typeof(DistanceTrigger),
        typeof(SpawningWhirlpool),
        typeof(TeleportPit),
        typeof(WaterVolumeChild),
        typeof(PlayerEnterRumorVolume),
    };

    /// <summary>Not a reason to leave a class out. Another reader reads it.</summary>
    public const string OwnRow = "Has a row of its own.";
    private const string Surroundings = "Changes only what the player sees and hears.";
    private const string Interaction = "Acts when the player uses it, not on entry.";
    private const string Fight = "Belongs to an enemy, which fights whoever comes near.";
    private const string Elements = "Reacts to fire, water and other elements.";

    /// <summary>The types that watch the player or have a trigger, and why they are no entry area.</summary>
    public static readonly Dictionary<Type, string> LeftOut = new()
    {
        [typeof(Ardenfall.Door)] = OwnRow,
        [typeof(PickablePlant)] = OwnRow,
        [typeof(StaticContainer)] = OwnRow,
        [typeof(ArmorMannequin)] = OwnRow,
        [typeof(LocalNPCSpawner)] = OwnRow,
        [typeof(WazumoEgg)] = OwnRow,
        [typeof(Minko)] = OwnRow,
        [typeof(DestructableVines)] = OwnRow,
        [typeof(NPCRandomSpawner)] = OwnRow,
        [typeof(RandomEncounterPoint)] = OwnRow,
        [typeof(RegionVolume)] = OwnRow,
        [typeof(OwnedStaticsVolume)] = "Gives owners and keys to the rows inside, which name them.",
        [typeof(InteriorVolume)] = "Tells the game that someone is in a building. In 0.8.3.22 only a developer's text asks for it.",
        [typeof(CrimeDetectionVolume)] = "Watches for stolen goods, not for the player.",
        [typeof(AmbienceVolume)] = Surroundings,
        [typeof(ArdenAudioSphere)] = Surroundings,
        [typeof(ArdenAudioVolume)] = Surroundings,
        [typeof(MusicVolume)] = Surroundings,
        [typeof(InteriorFilterVolume)] = Surroundings,
        [typeof(WeatherCollider)] = Surroundings,
        [typeof(WeatherVolume)] = Surroundings,
        [typeof(CameraShakePoint)] = Surroundings,
        [typeof(FollowCameraOnLine)] = Surroundings,
        [typeof(SimpleLODCuller)] = Surroundings,
        [typeof(SimpleParticleCulling)] = Surroundings,
        [typeof(GameObjectCuller)] = Surroundings,
        [typeof(SimpleDialogInteractable)] = Interaction,
        [typeof(DialogLock)] = Interaction,
        [typeof(AddStatusEffectToPlayer)] = "Acts when an event calls it. `EntryAreaReader` follows the events of an area.",
        [typeof(SimpleDestructable)] = "Acts when something breaks it.",
        [typeof(SpawnOnHit)] = "Acts when it falls on something.",
        [typeof(ElementReactor)] = Elements,
        [typeof(ElementReactorChild)] = Elements,
        [typeof(SimpleElementReactor)] = Elements,
        [typeof(GreedBossController)] = Fight,
        [typeof(TowerShooter)] = Fight,
        [typeof(BalanceTestVolumeV2)] = "Asks a developer which enemies to create in a test area.",
        // It appears in whichever scene first asks for the camera, until one stays from the world's own scene.
        [typeof(CameraManager)] = "The game makes it itself. No scene holds one.",
    };
}

/// <summary>Reads the components that act on a player who walks in.</summary>
public sealed class EntryAreaReader : ISceneReader
{
    public void Read(ReadingRun run, CellScene cell, SceneRows rows) => new EntryAreaReading(run, cell, rows).Read();
}

/// <summary>The entry areas of one scene.</summary>
internal sealed class EntryAreaReading
{
    private static readonly HiddenField<SpawningWhirlpool, float> WhirlpoolRadius = new("detectRadius");
    private static readonly HiddenField<DistanceTrigger, float> Distance = new("distance");
    private static readonly HiddenField<TeleportPit, bool> ShowsMessage = new("enableMessage");
    private static readonly HiddenField<TeleportPit, string> Message = new("message");
    private static readonly HiddenField<TeleportPit, bool> SparesFlying = new("ignoreIfLevitating");
    private static readonly HiddenField<TeleportPit, UnityEvent> PitMessage = new("onMessageAppear");
    private static readonly HiddenField<TeleportPit, UnityEvent> PitTeleport = new("onTeleport");
    private static readonly HiddenField<WaterVolume, LeveledStatusEffect?> WaterEffect = new("statusEffect");

    private readonly ReadingRun _run;
    private readonly CellScene _cell;
    private readonly SceneRows _rows;

    public EntryAreaReading(ReadingRun run, CellScene cell, SceneRows rows)
    {
        _run = run;
        _cell = cell;
        _rows = rows;
    }

    public void Read()
    {
        Each<TeleportPit>((pit, owner) =>
        {
            var when = SparesFlying.Of(pit)
                ? Blank.Check(CheckKind.Other, typeof(TeleportPit).FullName!) with
                {
                    Who = Blank.Player,
                    Name = nameof(PlayerCharacter.IsLevitating),
                    Negated = true,
                }
                : null;
            // The game takes the first checkpoint until the player came by another one.
            var move = Effect(EntryEffectKind.MovesPlayer, pit) with
            {
                Targets = pit.GetComponentsInChildren<TeleportPitCheckpoint>(includeInactive: true)
                    .Select(_cell.PositionOf).ToList(),
            };
            if (move.Targets.Count == 0) throw new InvalidOperationException("The area has no place to put the player.");
            var effects = new List<EntryEffect> { move };
            if (ShowsMessage.Of(pit)) effects.Insert(0, Effect(EntryEffectKind.ShowsMessage, pit) with { Text = Message.Of(pit) });
            effects.AddRange(Events(PitMessage.Of(pit), EntryMoment.Enter, owner));
            effects.AddRange(Events(PitTeleport.Of(pit), EntryMoment.Enter, owner));
            return (Triggers(pit), effects.Select(effect => effect with { When = when }));
        });

        Each<PlayerEnterRumorVolume>((volume, owner) => (
            // `VolumeVisual.PointInOABB` tests against a cube of one metre in the object's own space.
            new[] { Shapes.Box(_cell, volume.transform, Vector3.zero, Vector3.one, AreaShapeKind.Box) },
            _run.Ref(volume.rumor, owner, "PlayerEnterRumorVolume.rumor") is { } rumour
                ? One(Effect(EntryEffectKind.StartsRumour, volume) with { Subjects = new[] { rumour } })
                : Array.Empty<EntryEffect>()));

        Each<SavePoint>((point, _) => (Triggers(point), One(Effect(EntryEffectKind.SavesGame, point))));

        Each<StatusEffectTrigger>((trigger, owner) => (
            Triggers(trigger),
            One(Effect(EntryEffectKind.AppliesEffect, trigger) with
            {
                Subjects = Effects(trigger.effects.Select(effect => effect.StatusEffect), owner, "StatusEffectTrigger.effects"),
            })));

        Each<DamageTrigger>((trigger, owner) =>
        {
            var added = trigger.statusEffects.Select(effect => effect.StatusEffect);
            if (trigger.applyLeveledDamage)
                added = added.Concat(trigger.leveledStatusEffects.Select(effect => effect.StatusEffect));
            var effect = Effect(EntryEffectKind.Harms, trigger) with
            {
                Subjects = Effects(added, owner, "DamageTrigger.statusEffects"),
            };
            return (
                Triggers(trigger).Concat(trigger.GetComponentsInChildren<DamageTriggerChild>(includeInactive: true)
                    .Where(child => CellScene.IsOnBelow(child, trigger)).SelectMany(Triggers)),
                One(effect));
        });

        Each<JumpPad>((pad, _) => (Triggers(pad), One(Effect(EntryEffectKind.Launches, pad))));

        // The game measures from the player with the height left out.
        Each<SpawningWhirlpool>((whirlpool, _) => (
            new[] { Shapes.Sphere(_cell.PositionOf(whirlpool), WhirlpoolRadius.Of(whirlpool), anyHeight: true) },
            One(Effect(EntryEffectKind.Harms, whirlpool))));

        Each<PuzzleVolumeTrigger>((trigger, owner) => (
            Triggers(trigger),
            trigger.triggerFilter.HasFlag(PuzzleVolumeTrigger.TriggerFilter.Player)
                ? Events(trigger.onCharacterEnter, EntryMoment.Enter, owner)
                    .Concat(Events(trigger.onCharacterLeave, EntryMoment.Leave, owner))
                    .Concat(Events(trigger.onCharacterStay, EntryMoment.Stay, owner))
                : Array.Empty<EntryEffect>()));

        // It measures from the camera, which stays close to the player.
        Each<DistanceTrigger>((trigger, owner) => (
            new[] { Shapes.Sphere(_cell.PositionOf(trigger), Distance.Of(trigger)) },
            Events(trigger.onEnterDistance, trigger.triggerOnce ? EntryMoment.FirstEnter : EntryMoment.Enter, owner)
                .Concat(Events(trigger.onLeaveDistance, EntryMoment.Leave, owner))
                .Select(effect => trigger.triggerChance >= 1
                    ? effect
                    : effect with
                    {
                        When = Blank.Check(CheckKind.Chance, typeof(DistanceTrigger).FullName!) with
                        {
                            Amount = GraphValue.NumberOf(trigger.triggerChance),
                        },
                    })));

        Each<WaterVolume>((water, owner) =>
        {
            var swim = Effect(EntryEffectKind.Swims, water);
            var added = _run.Ref(WaterEffect.Of(water)?.StatusEffect, owner, "WaterVolume.statusEffect");
            var surfaces = water.GetComponentsInChildren<Collider>(includeInactive: true);
            // `WaterVolume.IsPointInWater` needs one, so this water is only a picture.
            if (surfaces.Length == 0) return (Array.Empty<AreaShape>(), Array.Empty<EntryEffect>());
            return (
                surfaces.Select(surface => Water(_cell, water, surface)),
                added == null
                    ? One(swim)
                    : new[] { swim, Effect(EntryEffectKind.AppliesEffect, water) with { Subjects = new[] { added } } });
        });

        foreach (var type in _cell.Components.GroupBy(component => component.GetType()))
        {
            if (EntryComponents.Read.Contains(type.Key) || EntryComponents.LeftOut.ContainsKey(type.Key)
                || !GameCode.WatchesPlayer(type.Key))
                continue;
            _run.Report(
                ProblemKind.UnreadComponent, _cell.CellRef, type.Key.FullName!, $"{type.Count()} in the scene can act on a player who walks in.");
        }
    }

    private void Each<T>(Func<T, Ref, (IEnumerable<AreaShape> Shapes, IEnumerable<EntryEffect> Effects)> read)
        where T : MonoBehaviour =>
        // A subclass can act in another way, and the check above reports it.
        _cell.Each(
            _run,
            Kind.EntryArea,
            _rows.EntryAreas,
            _cell.All<T>().Where(component => component.GetType() == typeof(T)),
            (component, owner, placed) =>
            {
                var (shapes, effects) = read(component, owner);
                var does = effects.ToList();
                // An event that only plays a sound or an animation leaves nothing.
                if (does.Count == 0) return null;
                var inside = shapes.ToList();
                return new EntryArea
                {
                    Id = owner.Id,
                    HasSavedId = placed.HasSavedId,
                    GameClass = component.GetType().Name,
                    Position = placed.Position,
                    PresentAtStart = placed.PresentAtStart,
                    Shapes = inside.Count > 0
                        ? inside
                        : throw new InvalidOperationException("The component has no trigger collider."),
                    Graph = null,
                    Node = null,
                    Effects = does,
                };
            });

    private IEnumerable<AreaShape> Triggers(Component component)
    {
        // Unity tells a rigid body about the triggers of all objects below it, except those of another body.
        var body = component.GetComponent<Rigidbody>();
        var colliders = body == null
            ? component.GetComponents<Collider>()
            : component.GetComponentsInChildren<Collider>(includeInactive: true)
                .Where(collider => collider.GetComponentInParent<Rigidbody>(includeInactive: true) == body
                    && CellScene.IsOnBelow(collider, component));
        return colliders.Where(collider => collider.enabled && collider.isTrigger).Select(collider => Shapes.Of(_cell, collider));
    }

    private IReadOnlyList<Ref> Effects(IEnumerable<StatusEffectData?> effects, Ref owner, string member) =>
        _run.Refs(effects, owner, member).Distinct().ToList();

    /// <summary>Follows an event through the components that only pass it on after a while.</summary>
    private IEnumerable<EntryEffect> Events(UnityEventBase source, EntryMoment on, Ref owner)
    {
        var passed = new HashSet<MonoBehaviour>();
        var pending = new Queue<PersistentCall>(PersistentCalls.Of(source));
        while (pending.Count > 0)
        {
            var call = pending.Dequeue();
            if (EventTargets.OnlyShows(call.Target)) continue;
            switch (call.Target)
            {
                case DelayTrigger delay when call.Method == nameof(DelayTrigger.Trigger):
                    if (!passed.Add(delay)) break;
                    foreach (var next in PersistentCalls.In(delay)) pending.Enqueue(next);
                    break;
                case ProjectileShooter shooter when call.Method == nameof(ProjectileShooter.Shoot):
                    yield return Effect(EntryEffectKind.Harms, shooter) with { On = on };
                    break;
                case AddStatusEffectToPlayer adder when call.Method == nameof(AddStatusEffectToPlayer.Apply):
                    yield return Effect(EntryEffectKind.AppliesEffect, adder) with
                    {
                        On = on,
                        Subjects = Effects(
                            EventTargets.Given(adder).Select(effect => effect.StatusEffect), owner, "AddStatusEffectToPlayer.statusEffectsToApply"),
                    };
                    break;
                default:
                    var name = $"{call.Target.GetType().Name}.{call.Method}";
                    _run.Report(ProblemKind.UnreadComponent, owner, name, "An event of the area calls this.");
                    yield return Blank.EntryEffect(EntryEffectKind.Unread, name) with { On = on };
                    break;
            }
        }
    }

    private static EntryEffect Effect(EntryEffectKind kind, MonoBehaviour component) =>
        Blank.EntryEffect(kind, component.GetType().Name);

    private static EntryEffect[] One(EntryEffect effect) => new[] { effect };

    /// <summary>
    /// The water below a surface, to the depth at which `WaterVolume.IsPointInWater` ends. The game casts a ray
    /// down onto the surface, so a mesh counts only where it has a triangle above.
    /// </summary>
    private static AreaShape Water(CellScene cell, WaterVolume water, Collider collider)
    {
        var surface = Shapes.Of(cell, collider);
        if (surface is not { Width: { } width, Height: { } height, Depth: { } depth })
            throw new InvalidOperationException("No reader for round water.");
        var level = height.X == 0 && height.Z == 0 && width.Y == 0 && depth.Y == 0;
        // The box around a surface that is turned out of the level stands upright.
        var size = level ? Math.Abs(height.Y) : Math.Abs(width.Y) + Math.Abs(height.Y) + Math.Abs(depth.Y);
        return surface with
        {
            Kind = level ? surface.Kind : AreaShapeKind.Mesh,
            Position = surface.Position with { Y = surface.Position.Y - water.WaterHeight / 2 },
            Width = level ? width : new Edge3 { X = Math.Abs(width.X) + Math.Abs(height.X) + Math.Abs(depth.X), Y = 0, Z = 0 },
            Height = new Edge3 { X = 0, Y = size + water.WaterHeight, Z = 0 },
            Depth = level ? depth : new Edge3 { X = 0, Y = 0, Z = Math.Abs(width.Z) + Math.Abs(height.Z) + Math.Abs(depth.Z) },
        };
    }
}
