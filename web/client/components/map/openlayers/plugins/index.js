/**
 * Copyright 2015, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

export default {
    GoogleTileLayer: require('./GoogleTileLayer').default,
    GraticuleLayer: require('./GraticuleLayer').default,
    MapQuest: require('./MapQuest').default,
    OSMLayer: require('./OSMLayer').default,
    OverlayLayer: require('./OverlayLayer').default,
    TMSLayer: require('./TMSLayer').default,
    TileProviderLayer: require('./TileProviderLayer').default,
    VectorLayer: require('./VectorLayer').default,
    WFSLayer: require('./WFSLayer').default,
    WMSLayer: require('./WMSLayer').default,
    WMTSLayer: require('./WMTSLayer').default,
    COGLayer: require('./COGLayer').default,
    ElevationLayer: require('./ElevationLayer').default,
    ArcGISLayer: require('./ArcGISLayer').default,
    ArcGISFeatureLayer: require('./ArcGISFeatureLayer').default,
    FlatGeobufLayer: require('./FlatGeobufLayer').default
};
