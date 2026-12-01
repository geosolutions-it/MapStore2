# Layer Selection

The **Layer Selection** tool allows users to select features from one or more layers by drawing a geometry on the map. The selected features are highlighted on the map and can be further explored, analyzed or exported.

<img src="../img/layer-selection/layer-selection-tool.jpg" class="ms-docimage"/>

!!! note
    The *Layer Selection* plugin is not enabled by default. However, it can be configured within [application contexts](application-context.md#configure-plugins) if needed.

By clicking the *Layer Selection* <img src="../img/button/layer-selection-button.jpg" class="ms-docbutton"/> button available in the [Side Toolbar](mapstore-toolbars.md#side-toolbar), users can view the *Selection* panel with the list of all layers present on the map.

## Selecting features

The *Layer Selection* tool provides different geometry types to perform a spatial selection. The users can select features by drawing a `Point`, `Line`, `Rectangle`, `Circle` or `Polygon` on the map.

<img src="../img/layer-selection/selection-tools.jpg" class="ms-docimage"/>

Once the desired geometry type has been selected and the layers to be included in the selection have been enabled or disabled in the list, the user can draw the geometry on the map. Features intersecting the drawn geometry are then selected and highlighted, as shown below.

<video class="ms-docimage" controls><source src="../img/layer-selection/selecting-features.mp4"/></video>

## Managing selected features

Once a selection has been performed, additional operations are available through the <img src="../img/button/three-dots-button.jpg" class="ms-docbutton"/> button located to the right of each layer containing selected features.

<img src="../img/layer-selection/selection-options.jpg" class="ms-docimage"/>

In particular, the user can:

- **Zoom to**: zoom the map to the extent of the selected features.
- **Statistics**: calculate statistics based on the attributes of the selected features.
- **Create layers**: create temporary GeoJSON layers containing the selected features.
- **Export**: download the selected features in  GeoJSON, JSON and CSV format.
- **Clear selection**: remove the current selection.

### Viewing statistics

Through the **Statistics** option, the user can select an attribute from the available fields to calculate statistics for the selected features, as shown below.

<video class="ms-docimage" controls><source src="../img/layer-selection/selection-statistics.mp4"/></video>

The available statistics include the *Number of Values*, *Sum*, *Minimum*, *Maximum*, *Average* and *Standard deviation*.
