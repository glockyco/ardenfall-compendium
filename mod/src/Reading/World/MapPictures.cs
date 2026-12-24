using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Ardenfall;
using ArdenfallCompendium.Contract;
using UnityEngine;

namespace ArdenfallCompendium.Reading;

/// <summary>The pictures of a map that the game's makers rendered and ship with it.</summary>
/// <remarks>
/// `WorldMapUI.Init` draws the parts in the order of their list, below the fog and the icons. The object behind
/// them that takes `edgeMapChunkColor` is switched off in the game's map screen, so that colour isn't read.
/// </remarks>
public static class MapPictures
{
    private static readonly HiddenField<MeshSerializer, Vector2[]> PicturePoints = new("uv");
    private static readonly HiddenField<MeshSerializer, Vector3[]> GroundPoints = new("verticies");

    public static int Parts(MapData map) =>
        map.GeneratedAssetReferences is { } assets && assets != null ? assets.stitchedMapTextureParts.Length : 0;

    public static MapPicture? Part(ReadingRun run, MapData map, int part, Ref owner)
    {
        return run.Row(owner, "GeneratedMapReferencesAsset.stitchedMapTextureParts", () =>
        {
            var assets = map.GeneratedAssetReferences;
            return PartOver(
                Grid(map),
                assets.stitchedMapTextureNormalSize,
                assets.stitchedMapTexturePartPositions[part],
                assets.stitchedMapTexturePartScales[part],
                run.ImageSha256(assets.stitchedMapTextureParts[part]));
        });
    }

    /// <summary>
    /// The texture on the meshes that stand for the ground of cells out of reach. Each mesh says which point of
    /// the texture lies on which point of the ground.
    /// </summary>
    public static MapPicture? Distant(ReadingRun run, MapData map, Ref owner)
    {
        return run.Row(owner, "GeneratedMapReferencesAsset.distantCellPrefabs", () =>
        {
            if (map.GeneratedAssetReferences is not { } assets || assets == null) return null;
            var grid = Grid(map);
            Texture2D? picture = null;
            foreach (var cell in assets.distantCellPrefabs.Where(cell => cell != null))
            {
                foreach (var mesh in cell.GetComponentsInChildren<MeshSerializer>(true).Where(mesh => !IsThing(mesh.transform)))
                {
                    var texture = (Texture2D)mesh.GetComponent<MeshRenderer>().sharedMaterial.mainTexture;
                    if (picture == null) picture = texture;
                    if (texture != picture)
                        throw new InvalidDataException($"'{texture.name}' and '{picture.name}' both lie over the distant ground.");
                    var ground = GroundPoints.Of(mesh).Select(mesh.transform.TransformPoint).ToArray();
                    if (!CoversGrid(grid, PicturePoints.Of(mesh), ground))
                        throw new InvalidDataException($"'{cell.name}' lays another part of the picture over its ground.");
                }
            }

            return picture == null ? null : Over(grid, run.ImageSha256(picture));
        });
    }

    /// <summary>A building or rock that is seen from afar. `DistantTerrainAdder.BuildPrefab` names it so.</summary>
    private static bool IsThing(Transform mesh)
    {
        for (var at = mesh; at != null; at = at.parent)
        {
            if (at.name.StartsWith("Distant Object: ", StringComparison.Ordinal)) return true;
        }

        return false;
    }

    /// <summary>The area of a map's grid in the world.</summary>
    public static Rect Grid(MapData map) => new(
        map.gridOffset.x * map.mapSettings.cellSize, map.gridOffset.y * map.mapSettings.cellSize,
        map.gridSize.x * map.mapSettings.cellSize, map.gridSize.y * map.mapSettings.cellSize);

    /// <summary>
    /// The area of one part. The makers cut one picture of the whole grid into parts, and `position` and `size`
    /// are pixels of that picture. The texture of a part can have another size, because Unity stores its sides
    /// as powers of two. `WorldMapUI` takes the size of the texture and so draws the parts at the upper and the
    /// right edge of the grid too large or too small.
    /// </summary>
    public static MapPicture PartOver(Rect grid, Vector2Int whole, Vector2Int position, Vector2Int size, string image)
    {
        return new MapPicture
        {
            ImageSha256 = image,
            MinX = X(position.x),
            MinZ = Z(position.y),
            MaxX = X(position.x + size.x),
            MaxZ = Z(position.y + size.y),
        };

        double X(int pixels) => grid.x + (double)pixels * grid.width / whole.x;
        double Z(int pixels) => grid.y + (double)pixels * grid.height / whole.y;
    }

    /// <summary>
    /// True when a texture that covers exactly the grid has each of its points over the matching point of the
    /// ground, to a hundredth of a unit.
    /// </summary>
    public static bool CoversGrid(Rect grid, IReadOnlyList<Vector2> picture, IReadOnlyList<Vector3> ground)
    {
        return picture.Count == ground.Count && !picture.Where((point, index) =>
            Math.Abs(grid.x + point.x * grid.width - ground[index].x) > 0.01
            || Math.Abs(grid.y + point.y * grid.height - ground[index].z) > 0.01).Any();
    }

    private static MapPicture Over(Rect grid, string image) => new()
    {
        ImageSha256 = image,
        MinX = grid.xMin,
        MinZ = grid.yMin,
        MaxX = grid.xMax,
        MaxZ = grid.yMax,
    };
}
