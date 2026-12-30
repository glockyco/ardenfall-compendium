using System;
using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.Crime;
using Ardenfall.Mechanics;
using ArdenfallCompendium.Contract;
using UnityEngine;
using UnityEngine.Events;

namespace ArdenfallCompendium.Reading;

public static partial class EntryComponents
{
    static partial void AddOwn()
    {
        Read.Add(typeof(TeleportPit));
        Read.Add(typeof(WaterVolumeChild));
        Read.Add(typeof(PlayerEnterRumorVolume));
        LeftOut.Add(typeof(DestructableVines), OwnRow);
        LeftOut.Add(typeof(NPCRandomSpawner), OwnRow);
        LeftOut.Add(typeof(RandomEncounterPoint), OwnRow);
        LeftOut.Add(typeof(RegionVolume), OwnRow);
        LeftOut.Add(typeof(InteriorVolume), "Tells the game that someone is in a building. In 0.8.3.22 only a developer's text asks for it.");
        LeftOut.Add(typeof(CrimeDetectionVolume), "Watches for stolen goods, not for the player.");
        LeftOut.Add(typeof(DialogLock), Interaction);
        LeftOut.Add(typeof(BalanceTestVolumeV2), "Asks a developer which enemies to create in a test area.");
        LeftOut.Add(typeof(TowerShooter), Fight);
    }
}

internal sealed partial class EntryAreaReading
{
    private static readonly HiddenField<TeleportPit, bool> ShowsMessage = new("enableMessage");
    private static readonly HiddenField<TeleportPit, string> Message = new("message");
    private static readonly HiddenField<TeleportPit, bool> SparesFlying = new("ignoreIfLevitating");
    private static readonly HiddenField<TeleportPit, UnityEvent> PitMessage = new("onMessageAppear");
    private static readonly HiddenField<TeleportPit, UnityEvent> PitTeleport = new("onTeleport");
    private static readonly HiddenField<WaterVolume, LeveledStatusEffect?> WaterEffect = new("statusEffect");

    private static StatusEffectData? EffectOf(WaterVolume water) => WaterEffect.Of(water)?.StatusEffect;

    partial void ReadOwn()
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
    }
}
