# Time Series

*******************

The **Time Series** tool allows users to query and visualize temporal data at a clicked location on the map for time-enabled WMS coverage layers via the GeoServer ncWMS `GetTimeSeries` vendor operation. The results are rendered in an interactive chart with options to export the data.

!!! note
    The **Time Series** plugin (`TimeSeries`) is not included by default in standard maps but can be enabled in the application configuration or added through an [application context](application-context.md#configure-plugins).
    The tool operates on 2D maps and is disabled when 3D navigation (Cesium) is active.
    The queried WMS layer must have a time dimension and be served by a WMS server supporting the ncWMS `GetTimeSeries` extension (such as GeoServer with the NetCDF / ncWMS plugin).

## Using the Time Series Tool

To use the tool:

1. Ensure at least one visible WMS layer with a time dimension that supports ncWMS is present in the map.
2. Open the **Time Series** tool from the [Side Toolbar](mapstore-toolbars.md#side-toolbar) or Options menu.
3. Click any point on the map. A marker will be placed at the clicked coordinate and the query will be dispatched to the selected layer.
4. The dock panel displays the results for the queried time layer coordinate.

## Time Series Panel

The Time Series panel provides the following controls and information:

* **Layer selector**: when multiple active time-enabled WMS layers are present in the map, a dropdown menu allows the user to select which layer to query.
* **Metadata information**:
  * **Coordinates**: shows the clicked point coordinates in Latitude / Longitude (EPSG:4326).
  * **Observations**: displays the count of valid data points and nodata records returned for the query.
  * **Time**: displays the active timestamp (or **Start time** and **End time** when a Timeline range is enabled).
* **Interactive chart**: an interactive line and marker chart (powered by Plotly) displaying observed values over time (UTC), with vertical orange dashed lines marking the currently selected time instant or range. Hovering over the chart displays the exact date/time and value.
* **Export options**:
  * **Download CSV**: click the **Download** button to save the raw observation data as a `.csv` file.
  * **Download PNG**: use the chart toolbar (modebar) in the upper right corner of the chart to export the graph as a PNG image.

## Integration with Timeline

The Time Series tool automatically synchronizes with the [Timeline](timeline.md) tool:

* **Single instant mode**: when the Timeline is in single-instant mode, the Time Series tool queries the layer's full temporal range to display the entire series, and displays a vertical cursor line on the chart marking the currently selected Timeline instant.
* **Time range mode**: when a time range is enabled in the Timeline (`offsetTime`), the Time Series query is scoped to that specific interval. Adjusting or playing the Timeline range automatically updates the queried interval and chart.

## Layer Configuration

The ncWMS support mode for an individual WMS layer can be adjusted in the layer's [Display settings](layer-settings.md#display) in the TOC under the **Time series** option:

* **Auto-detect** (default): checks whether the WMS server supports the ncWMS `GetTimeSeries` operation via a probe request.
* **Enabled**: forces ncWMS `GetTimeSeries` queries for the layer.
* **Disabled**: excludes the layer from ncWMS `GetTimeSeries` extraction.
