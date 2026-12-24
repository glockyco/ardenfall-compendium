using System.Collections;
using System.Collections.Generic;
using Ardenfall;
using Ardenfall.UI;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

public sealed partial class BalanceReader
{
    private static CharacterCreation Own(ReadingRun run, CharacterCreateUILayer layer, Ref owner, CharacterCreation creation) =>
        creation with
        {
            StartingItems = Reading.Values.Counted(
                run, CreationScreen.Creator().StartingGear, owner, "CharacterCreator.startingGear"),
            DemoRewardsEnabled = BuildProfiles.GetBuildProfile().enableDemoRewards,
            DemoRewards = DemoRewards(run, layer, owner),
        };

    private static IReadOnlyList<DemoReward> DemoRewards(ReadingRun run, CharacterCreateUILayer layer, Ref owner)
    {
        var rewards = new List<DemoReward>();
        // The class of the entries is private.
        foreach (var entry in CharacterRows.Private<IEnumerable>(layer, "demoRewards"))
        {
            var reward = CharacterRows.Private<Ardenfall.Item.CountedItemData>(entry, "reward");
            if (run.Ref(reward.item, owner, "CharacterCreateUILayer.demoRewards") is { } item)
            {
                rewards.Add(new DemoReward
                {
                    Mark = CharacterRows.Private<string>(entry, "cloudKey"),
                    Item = new CountedRef { Ref = item, Count = reward.count },
                });
            }
        }

        return rewards;
    }
}
