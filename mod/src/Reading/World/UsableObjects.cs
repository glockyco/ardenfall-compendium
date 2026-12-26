using System.Collections.Generic;
using System.Linq;
using Ardenfall;
using Ardenfall.AI;
using ArdenfallCompendium.Contract;

namespace ArdenfallCompendium.Reading;

/// <summary>Reads what people use in their routines, which `ObjectInteractionPackage` finds by its tags.</summary>
public sealed class UsableObjectReader : ISceneReader
{
    private static readonly HiddenField<AIObjectComponent, List<AIObjectTag?>?> Tags = new("tags");

    public void Read(ReadingRun run, CellScene cell, SceneRows rows) =>
        cell.Each(
            run,
            Kind.UsableObject,
            rows.UsableObjects,
            cell.All<AIObjectComponent>(),
            (component, owner, placed) => new UsableObject
            {
                Id = owner.Id,
                HasSavedId = placed.HasSavedId,
                Position = placed.Position,
                PresentAtStart = placed.PresentAtStart,
                ObjectName = component.gameObject.name,
                Uses = TagsOf(component).Select(tag => tag.name).ToList(),
                Prompt = component.GetComponent<SimpleUtilityInteractable>() is { } used && used != null
                    ? Values.Text(used.sitText)
                    : null,
            });

    /// <summary>`AIObjectComponent.MatchesAnyTags` never finds a tag whose asset is gone.</summary>
    public static IEnumerable<AIObjectTag> TagsOf(AIObjectComponent component) =>
        (Tags.Of(component) ?? new List<AIObjectTag?>()).Where(tag => tag != null).Select(tag => tag!);
}
