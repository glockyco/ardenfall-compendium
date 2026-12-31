using System;
using Ardenfall;
using Ardenfall.Shop;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

internal static class ShopDisplays
{
    private static readonly HiddenField<ShopContainer, ShopDataAsset> Shop = new("shop");
    private static readonly HiddenField<ShopContainer, ShopContainer.ShopContainerValue> ShopValue = new("shopValue");
    private static readonly HiddenField<ShopContainer, int> ShopItemCount = new("itemCount");

    /// <summary>What a container shows of a shop's stock, or null.</summary>
    public static ShopDisplay? Of(ReadingRun run, StaticContainer container, Ref owner)
    {
        var display = container.GetComponent<ShopContainer>();
        if (display == null || run.Ref(Shop.Of(display), owner, "ShopContainer.shop") is not { } shop) return null;
        return new ShopDisplay
        {
            Shop = shop,
            ItemCount = ShopItemCount.Of(display),
            // The rule of the private `ShopContainer.GetMaxValue`.
            MaxValue = ShopValue.Of(display) switch
            {
                ShopContainer.ShopContainerValue.Low => RPGBalance.Instance.shopContainerLowValue,
                ShopContainer.ShopContainerValue.Medium => RPGBalance.Instance.shopContainerMediumValue,
                ShopContainer.ShopContainerValue.High => RPGBalance.Instance.shopContainerHighValue,
                var other => throw new InvalidOperationException($"Unknown shop container value {other}."),
            },
        };
    }
}
