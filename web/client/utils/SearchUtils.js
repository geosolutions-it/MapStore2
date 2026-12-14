/*
 * Copyright 2019, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import iconUrl from '../product/assets/img/marker-icon-red.png';
import shadowUrl from '../product/assets/img/marker-shadow.png';
import { getAvailableCRS, reprojectGeoJson } from './CoordinatesUtils';
import pointOnSurface from '@turf/point-on-surface';

/** Resolve WFS request options without changing the saved service configuration. */
export const wfsSearchUsesMapCrs = (service) => service?.type === 'wfs'
    && (service.options?.useCurrentMapCRS === true || service.options?.srsName === 'map');

export const getSearchServiceOptions = (service, mapCrs = 'EPSG:4326', useMapCrs = true) => {
    if (service.type !== 'wfs' || (!service.options?.srsName && service.options?.useCurrentMapCRS === undefined)) {
        return service.options;
    }
    const options = { ...service.options };
    delete options.useCurrentMapCRS;
    const configuredCrs = options.srsName === 'map' ? 'EPSG:4326' : options.srsName;
    const srsName = useMapCrs && wfsSearchUsesMapCrs(service) ? mapCrs : configuredCrs || 'EPSG:4326';
    if (!getAvailableCRS()[srsName]) {
        throw new Error(`Unsupported search CRS: ${srsName}`);
    }
    return { ...options, srsName };
};

export const getSearchResultCrs = (item) => item?.featuresCrs || item?.__CRS__
    || (item?.__SERVICE__?.options?.srsName !== 'map' && item?.__SERVICE__?.options?.srsName)
    || 'EPSG:4326';

export const searchServiceUsesMapCrs = (service) => !!service && (
    wfsSearchUsesMapCrs(service)
    || searchServiceUsesMapCrs(service.options?.item?.__SERVICE__)
    || searchServiceUsesMapCrs(service.geomService)
    || (service.then || []).some(searchServiceUsesMapCrs)
);

/** Feature info expects longitude/latitude even when the search geometry is projected. */
export const getSearchResultLatLng = (item) => {
    const crs = getSearchResultCrs(item);
    const geographic = crs === 'EPSG:4326' ? item : reprojectGeoJson(item, crs, 'EPSG:4326');
    const coordinates = pointOnSurface(geographic)?.geometry?.coordinates;
    if (!coordinates || coordinates.length < 2) return null;
    return { lng: coordinates[0], lat: coordinates[1] };
};

export const defaultIconStyle = {
    iconUrl,
    shadowUrl,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
};

export const showGFIForService = (service) => service?.launchInfoPanel === 'single_layer' && !!service?.openFeatureInfoButtonEnabled;

export const layerIsVisibleForGFI = (searchLayerObj, service) => !!searchLayerObj && (service?.forceSearchLayerVisibility || !!searchLayerObj.visibility);
