/*
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
*/

import * as Rx from 'rxjs';
import axios from 'axios';
import xpathlib from 'xpath';
import {head, get, find, isArray, isString, isObject, keys, toPairs, merge, castArray, truncate} from 'lodash';

import {
    ADD_SERVICE,
    ADD_LAYERS_FROM_CATALOGS,
    CHANGE_TEXT,
    DELETE_SERVICE,
    GET_METADATA_RECORD_BY_ID,
    TEXT_SEARCH,
    CATALOG_CLOSE,
    addCatalogService,
    setLoading,
    deleteCatalogService,
    recordsNotFound,
    recordsLoaded,
    recordsLoadError,
    savingService,
    changeCatalogMode,
    resetCatalog,
    textSearch,
    changeSelectedService,
    ADD_LAYER_AND_DESCRIBE,
    describeError,
    addLayer,
    setNewServiceStatus
} from '../actions/catalog';
import {showLayerMetadata, SELECT_NODE, changeLayerProperties, addLayer as addNewLayer} from '../actions/layers';
import { error, success, warning } from '../actions/notifications';
import {SET_CONTROL_PROPERTY, setControlProperties, setControlProperty, TOGGLE_CONTROL} from '../actions/controls';
import { purgeMapInfoResults, hideMapinfoMarker } from '../actions/mapInfo';
import { allowBackgroundsDeletion } from '../actions/backgroundselector';
import {
    authkeyParamNameSelector,
    delayAutoSearchSelector,
    newServiceSelector,
    pageSizeSelector,
    selectedServiceSelector,
    servicesSelector,
    selectedCatalogSelector,
    searchOptionsSelector,
    catalogSearchInfoSelector,
    isActiveSelector, servicesSelectorWithBackgrounds
} from '../selectors/catalog';
import { metadataSourceSelector, stashedServiceSelector } from '../selectors/backgroundselector';
import { currentMessagesSelector } from "../selectors/locale";
import { getSelectedLayer, selectedNodesSelector } from '../selectors/layers';

import {
    buildServiceUrl,
    buildSRSMap,
    extractOGCServicesReferences,
    getCatalogSearchErrorMessage,
    normalizeCatalogSearchError,
    updateServiceData
} from '../utils/CatalogUtils';
import { getCapabilities, describeLayers, flatLayers } from '../api/WMS';
import {generateGeoServerWMTSUrl} from '../utils/WMTSUtils';
import CoordinatesUtils from '../utils/CoordinatesUtils';
import ConfigUtils from '../utils/ConfigUtils';
import {getCapabilitiesUrl, getLayerId, getLayerUrl, removeWorkspace, DEFAULT_GROUP_ID, getWFSVersion} from '../utils/LayersUtils';

import {zoomToExtent} from "../actions/map";
import CSW from '../api/CSW';
import { projectionSelector, mapSelector } from '../selectors/map';
import { getResolutions, METERS_PER_UNIT } from "../utils/MapUtils";
import { describeFeatureType, detectWFSVersion } from '../api/WFS';
import { extractGeometryType } from '../utils/WFSLayerUtils';
import { createDefaultStyle, simplifyGeometryType } from '../utils/StyleUtils';
import { logError } from '../utils/DebugUtils';
import { getCustomTileGridProperties } from '../utils/WMSUtils';
import {getLayerTileMatrixSetsInfo} from '../api/WMTS';
import { getLayerMetadata } from '../api/ArcGIS';
import { flatGeobufExtractGeometryType } from '../utils/FlatGeobufLayerUtils';
import { sniffFlatGeobufFirstGeometryType } from '../api/FlatGeobuf';
import { getRequestConfigurationByUrl } from '../utils/SecurityUtils';
import { updateUrlParams } from '../utils/URLUtils';

const onErrorRecordSearch = (isNewService, errObj) => {
    logError({message: errObj});
    const normalizedError = normalizeCatalogSearchError(errObj);
    const { message, values } = getCatalogSearchErrorMessage(normalizedError);
    const notification = error({
        title: "notification.warning",
        message: truncate(message, { length: 400 }),
        values,
        autoDismiss: 6,
        position: "tc"
    });
    if (isNewService) {
        return Rx.Observable.of(
            notification,
            savingService(false)
        );
    }
    return Rx.Observable.of(
        recordsLoadError(normalizedError),
        notification
    );
};
/**
    * Epics for CATALOG
    * @name epics.catalog
    * @type {Object}
    */

export default (API) => ({
    /**
     * search a layer given catalog service url, format, startPosition, maxRecords and text
     * text is the name of the layer to search
     * it also start with a loading action used to trigger loading state in catalog ui
     */
    recordSearchEpic: (action$, store) =>
        action$.ofType(TEXT_SEARCH)
            .switchMap(({ format, url, startPosition, maxRecords, text, options }) => {
                const isNewService = get(options, 'isNewService', false);
                return Rx.Observable.defer(() =>
                    API[format].textSearch(url, startPosition, maxRecords, text, { options, ...catalogSearchInfoSelector(store.getState()) })
                )
                    .switchMap((result) => {
                        if (result.error) {
                            return onErrorRecordSearch(isNewService, result);
                        }
                        let $observable = Rx.Observable.empty();
                        if (isNewService) {
                            $observable = Rx.Observable.from([
                                // The records are saved to catalog state on successful saving of the service.
                                // The flag is used to show/hide records on load in Catalog
                                setNewServiceStatus(true),
                                addCatalogService(updateServiceData(options, result)),
                                success({
                                    title: "notification.success",
                                    message: "catalog.notification.addCatalogService",
                                    autoDismiss: 6,
                                    position: "tc"
                                }),
                                savingService(false)
                            ]);
                        }
                        return $observable.concat([recordsLoaded({
                            url,
                            startPosition,
                            maxRecords,
                            text,
                            filters: options?.filters,
                            sort: options?.sort
                        }, result)]);
                    })
                    .startWith(isNewService ? savingService(true) : setLoading(true))
                    .catch((e) => onErrorRecordSearch(isNewService, e));
            }),

    /**
     * layers specified in the mapviewer query params are added
     * it will perform the getRecords requests to fetch records that are transformed into layer
     * and added to the map
    */
    addLayersFromCatalogsEpic: (action$, store) =>
        action$.ofType(ADD_LAYERS_FROM_CATALOGS)
            .filter(({ layers, sources }) => isArray(layers) && isArray(sources) && layers.length && layers.length === sources.length)
            // maxRecords is 4 (by default), but there can be a possibility that the record desired is not among
            // the results. In that case a more detailed search with full record name can be helpful
            .mergeMap(({ layers, sources, options, startPosition = 1, maxRecords = 4 }) => {
                const state = store.getState();
                const services = servicesSelectorWithBackgrounds(state);
                const actions = layers
                    .filter((l, i) => !!services?.[sources[i]] || typeof sources[i] === 'object') // check for catalog name or object definition
                    .map((l, i) => {
                        const source = sources[i];
                        const service = typeof source === 'object' ? source : services[source];
                        const format = service.type.toLowerCase();
                        const url = service.url;
                        const text = layers[i];
                        const layerOptionsParam = get(options, i, searchOptionsSelector(state));
                        // use the selected layer text as title for 3d tiles
                        // because currently we get only a single record for this service type
                        const layerOptions = format === '3dtiles' || format === 'geojson' || format === 'cog'
                            ? {
                                ...layerOptionsParam,
                                title: isObject(layerOptionsParam?.title)
                                    ? {
                                        ...layerOptionsParam?.title,
                                        "default": layerOptionsParam?.title?.default || text
                                    }
                                    : layerOptionsParam?.title || text
                            }
                            : layerOptionsParam;
                        return Rx.Observable.defer(() =>
                            API[format]
                                .textSearch(url, startPosition, maxRecords, text, { ...layerOptions, ...service, options: { service } })
                                .catch(() => ({ records: [] }))
                        ).map(r => ({ ...r, format, url, text, layerOptions, service }));
                    });
                return Rx.Observable.forkJoin(actions)
                    .switchMap((results) => {
                        if (isArray(results) && results.length) {
                            return Rx.Observable.of(results.map(r => {
                                const { format, url, text, layerOptions, service, ...result } = r;
                                const locales = currentMessagesSelector(state);
                                const records = API[format].getCatalogRecords(result, { layerOptions, url: service?.url, service }, locales) || [];
                                const record = head(records.filter(rec => rec.identifier || rec.name === text)); // exact match of text and record identifier
                                const { wms, wmts } = extractOGCServicesReferences(record);
                                const servicesReferences = wms || wmts;
                                if (servicesReferences) {
                                    const allowedSRS = buildSRSMap(servicesReferences.SRS);
                                    if (servicesReferences.SRS.length > 0 && !CoordinatesUtils.isAllowedSRS("EPSG:3857", allowedSRS)) {
                                        return Rx.Observable.empty(); // TODO CHANGE THIS
                                        // onError('catalog.srs_not_allowed');
                                    }
                                }
                                const layerBaseConfig = {}; // DO WE NEED TO FETCH IT FROM STATE???
                                const authkeyParamName = authkeyParamNameSelector(state);
                                const layer = API[format].getLayerFromRecord(record, {
                                    service,
                                    removeParams: authkeyParamName,
                                    catalogURL: format === 'csw' && url
                                        ? url + "?request=GetRecordById&service=CSW&version=2.0.2&elementSetName=full&id=" + record.identifier
                                        : url,
                                    layerBaseConfig,
                                    map: {
                                        projection: projectionSelector(state),
                                        resolutions: getResolutions()
                                    }
                                });
                                if (!record) {
                                    return [text];
                                }
                                return [layer, layerOptions];
                            }));
                        }
                        return Rx.Observable.empty();
                    });
            })
            .mergeMap(results => {
                if (results) {
                    const allRecordsNotFound = results.filter(r => isString(r[0])).join(" ");
                    let actions = [];
                    if (allRecordsNotFound) {
                        // return one notification for all records that have not been found
                        actions = [recordsNotFound(allRecordsNotFound)];
                    }

                    const layers = results
                        .filter(r => isObject(r[0]))
                        .map(r => merge({}, r[0], r[1]));

                    // add all layers found to the map
                    actions = [
                        ...actions,
                        ...layers.map(layer => addLayer(layer))
                    ];
                    return Rx.Observable.from(actions);
                }
                return Rx.Observable.empty();
            })
            .catch(() => {
                return Rx.Observable.empty();
            }),
    addLayerAndDescribeEpic: (action$, store) =>
        action$.ofType(ADD_LAYER_AND_DESCRIBE)
            .mergeMap((value) => {
                const { layer, zoomToLayer } = value;
                const actions = [];
                const state = store.getState();
                const id = getLayerId(layer);
                actions.push(addNewLayer({...layer, id}));
                if (zoomToLayer && layer.bbox) {
                    actions.push(zoomToExtent(layer.bbox.bounds, layer.bbox.crs));
                }
                if (layer.type === 'wms') {
                    // * fetch the api of cashe option if layer has 'remoteTileGrids' property with true value
                    return Rx.Observable.forkJoin(
                        Rx.Observable.defer(() => describeLayers(getLayerUrl(layer), layer.name, layer.security)),
                        (!layer?.remoteTileGrids) ?
                            Rx.Observable.of(null) :
                            Rx.Observable.defer(() => getLayerTileMatrixSetsInfo(generateGeoServerWMTSUrl(layer), layer.name, layer))
                                .catch(() => Rx.Observable.of(null))
                    )
                        .switchMap(([results, tileGridData]) => {
                            const tileGridProperties = tileGridData ? getCustomTileGridProperties(tileGridData) : {};
                            if (results) {
                                let description = find(results, (desc) => desc.name === layer.name );
                                if (description && description.owsType === 'WFS') {
                                    const filteredUrl = ConfigUtils.filterUrlParams(ConfigUtils.cleanDuplicatedQuestionMarks(description.owsURL), authkeyParamNameSelector(state));
                                    // the version is resolved once, when the layer is added, and saved with the layer
                                    const wfsVersion$ = getWFSVersion(layer)
                                        ? Rx.Observable.of(getWFSVersion(layer))
                                        : Rx.Observable.defer(() => detectWFSVersion(filteredUrl, { protectedId: layer.security?.sourceId }));
                                    return wfsVersion$.map((wfsVersion) => changeLayerProperties(id, {
                                        search: {
                                            url: filteredUrl,
                                            type: 'wfs',
                                            ...(description.query?.typeName && { typeName: description.query.typeName }),
                                            ...(wfsVersion && { wfsVersion }),
                                            ...(layer.search || {})
                                        }, ...tileGridProperties
                                    }));
                                }
                                return Rx.Observable.of(changeLayerProperties(id, {
                                    ...tileGridProperties
                                }));
                            }
                            return Rx.Observable.empty();
                        })
                        .merge(Rx.Observable.from(actions))
                        .catch((e) => Rx.Observable.of(describeError(layer, e)));
                }
                if (layer.type === 'wfs') {
                    return Rx.Observable.defer(() => describeFeatureType(layer.url, layer.name, getWFSVersion(layer)))
                        .switchMap((result) => {
                            const geometryType = simplifyGeometryType(extractGeometryType(result));
                            return Rx.Observable.of(changeLayerProperties(id, {
                                style: createDefaultStyle({ geometryType })
                            }));
                        })
                        .merge(Rx.Observable.from(actions))
                        .catch((e) => Rx.Observable.of(describeError(layer, e)));
                }
                if (layer.type === 'flatgeobuf') {
                    // Resolve geometry type at catalog-add time so the layer
                    // gets a default style stamped before reaching the runtime
                    // plugin. Prefer the FGB header (already in layer.metadata
                    // from getCapabilities); when the header declares Unknown
                    // (heterogeneous datasets), sniff the first feature.
                    return Rx.Observable.defer(() => {
                        const fromMetadata = flatGeobufExtractGeometryType(layer.metadata);
                        if (fromMetadata && fromMetadata !== 'Unknown') {
                            return Promise.resolve(fromMetadata);
                        }
                        const { headers, params } = getRequestConfigurationByUrl(layer.url, layer?.security?.sourceId);
                        return sniffFlatGeobufFirstGeometryType(updateUrlParams(layer.url, params), headers);
                    })
                        .switchMap((rawType) => {
                            const geometryType = simplifyGeometryType(rawType);
                            return Rx.Observable.of(changeLayerProperties(id, {
                                style: createDefaultStyle({ geometryType })
                            }));
                        })
                        .merge(Rx.Observable.from(actions))
                        .catch((e) => Rx.Observable.of(describeError(layer, e)));
                }
                if (layer.type === 'arcgis-feature') {
                    const geometryType = layer.geometryType || 'GeometryCollection';
                    return Rx.Observable.concat(
                        Rx.Observable.from(actions),
                        Rx.Observable.of(changeLayerProperties(id, {
                            style: createDefaultStyle({ geometryType })
                        }))
                    );
                }
                if (layer.type === 'model') {
                    const properties = layer?.features?.[0]?.properties || {};
                    if (properties?.projectedCrsNotSupported || !properties?.projectedCrs) {
                        const { center: mapCenter } = mapSelector(state) || {};
                        const center = CoordinatesUtils.reproject(mapCenter, mapCenter.crs, 'EPSG:4326');
                        const longitude = center.x;
                        const latitude = center.y;
                        const size = properties.size || [2, 2];
                        const newLayer = {
                            ...layer,
                            bbox: {
                                bounds: {
                                    minx: (longitude || 0) - ((size[0] / 2) / METERS_PER_UNIT.degrees),
                                    miny: (latitude || 0) - ((size[1] / 2) / METERS_PER_UNIT.degrees),
                                    maxx: (longitude || 0) + ((size[0] / 2) / METERS_PER_UNIT.degrees),
                                    maxy: (latitude || 0) + ((size[1] / 2) / METERS_PER_UNIT.degrees)
                                },
                                crs: 'EPSG:4326'
                            },
                            features: [
                                {
                                    ...layer?.features?.[0],
                                    geometry: {
                                        type: 'Point',
                                        coordinates: [longitude, latitude, 0]
                                    }
                                }
                            ]
                        };
                        return Rx.Observable.from(
                            // add notification warning,
                            [addNewLayer({...newLayer, id}), warning({
                                title: "notification.warning",
                                message: properties?.projectedCrsNotSupported ? "layerProperties.modelLayer.warnings.projectedCrsNotSupported" : "layerProperties.modelLayer.warnings.projectedCrsNotProvided",
                                autoDismiss: 15,
                                values: {
                                    modelProjection: properties?.projectedCrsNotSupported ? `(${properties?.projectedCrs})` : ""
                                },
                                position: "tc"
                            })]
                        );
                    }
                }
                if (layer.type === 'arcgis' && (layer.name !== undefined || !layer?.options?.layers)) {
                    return Rx.Observable.defer(() => getLayerMetadata(layer.url, layer.name))
                        .switchMap(({ data, ...layerOptions }) => {
                            const newLayer = {
                                ...layer,
                                ...layerOptions
                            };
                            return Rx.Observable.from([
                                addNewLayer({...newLayer, id}),
                                ...(newLayer.bbox ? [zoomToExtent(newLayer.bbox.bounds, newLayer.bbox.crs)] : [])
                            ]);
                        })
                        .catch((e) => Rx.Observable.of(describeError(layer, e)));
                }
                return Rx.Observable.from(actions);
            })
            .catch(() => {
                return Rx.Observable.empty();
            }),
    /**
     * Gets every `ADD_SERVICE` event.
     * It performs a head request in order to check if the server is up. (a better validation should be handled when research is performed).
     * If it is adding a new service and the title is a duplicate, it triggers a notification. Other notification are triggered if the title is empty or the head request fails.
     * It dispatches an action that actually add or update a service for the catalog.
     * @param {Observable} action$ the actions triggered
     * @memberof epics.catalog
     * @return {external:Observable}
    */
    newCatalogServiceAdded: (action$, store) =>
        action$.ofType(ADD_SERVICE)
            .switchMap(({options} = {}) => {
                const state = store.getState();
                const newService = newServiceSelector(state);
                const maxRecords = pageSizeSelector(state);
                const currentSearchOptions = searchOptionsSelector(state) || {};
                return Rx.Observable.of(newService)
                    // validate
                    .switchMap((service) => API[service.type]?.preprocess?.(service) ?? ( Rx.Observable.of(service)))
                    .switchMap((service) => API[service.type]?.validate?.(service) ?? ( Rx.Observable.of(service)))
                    .switchMap((service) => {
                        const preserveCurrentRequest = !!service.oldService;
                        const preservedSearchOptions = preserveCurrentRequest
                            ? {
                                ...(currentSearchOptions.filters !== undefined && { filters: currentSearchOptions.filters }),
                                ...(currentSearchOptions.sort !== undefined && { sort: currentSearchOptions.sort })
                            }
                            : {};
                        // Dispatch action to test service and add records to catalog after successful saving of the service,
                        // this prevents duplicate calls being fired for all the services
                        return Rx.Observable.of(
                            textSearch({
                                format: service.type,
                                url: service.url,
                                startPosition: 1,
                                maxRecords,
                                text: preserveCurrentRequest ? currentSearchOptions.text || "" : "",
                                options: {service, isNewService: true, ...preservedSearchOptions, ...options}
                            })
                        );
                    })
                    .catch((e) => {
                        return Rx.Observable.of(error({
                            exception: e,
                            title: "notification.warning",
                            message: e.notification || "catalog.notification.warningAddCatalogService",
                            autoDismiss: 6,
                            position: "tc"
                        }));
                    });
            }),
    deleteCatalogServiceEpic: (action$, store) =>
        action$.ofType(DELETE_SERVICE)
            .switchMap(() => {
                const state = store.getState();
                let selectedService = selectedServiceSelector(state);
                const services = servicesSelector(state);
                let notification = services[selectedService] ? success({
                    title: "notification.warning",
                    message: "catalog.notification.serviceDeletedCorrectly",
                    autoDismiss: 6,
                    position: "tc"
                }) : error({
                    title: "notification.warning",
                    message: "catalog.notification.impossibleDeleteService",
                    autoDismiss: 6,
                    position: "tc"
                });
                let deleteServiceAction = deleteCatalogService(selectedService);
                return services[selectedService] ? Rx.Observable.of(notification, deleteServiceAction) : Rx.Observable.of(notification);
            }),
    /**
            catalog opening must close other panels like:
            - GFI
            - FeatureGrid
            */
    openCatalogEpic: (action$, store) =>
        action$.ofType(SET_CONTROL_PROPERTY, TOGGLE_CONTROL)
            .filter((action) => {
                return action.control === "metadataexplorer" && isActiveSelector(store.getState());
            })
            .switchMap(() => {
                return Rx.Observable.of(purgeMapInfoResults(), hideMapinfoMarker());
            }),
    getMetadataRecordById: (action$, store) =>
        action$.ofType(GET_METADATA_RECORD_BY_ID)
            .switchMap(({metadataOptions = {}}) => {
                const state = store.getState();
                const layer = getSelectedLayer(state);

                return Rx.Observable.defer(() => getCapabilities(getCapabilitiesUrl(layer)))
                    .switchMap((caps) => {
                        const layersXml = flatLayers(caps?.Capability);
                        const metadataUrls = castArray((layersXml.length === 1
                            ? layersXml[0].MetadataURL
                            : find(layersXml, l => removeWorkspace(l.Name) === removeWorkspace(layer.name))?.MetadataURL)
                            || [])
                            .map((capMetadataUrl) => ({
                                ...capMetadataUrl?.$,
                                format: capMetadataUrl?.Format,
                                onlineResource: {
                                    type: capMetadataUrl?.OnlineResource?.$?.['xlink:type'],
                                    href: capMetadataUrl?.OnlineResource?.$?.['xlink:href'],
                                    xlink: capMetadataUrl?.OnlineResource?.$?.['xmlns:xlink']
                                }
                            }));
                        const metadataUrl = get(find(metadataUrls, mUrl => isString(mUrl.type) &&
                            (mUrl.type.toLowerCase() === 'iso19115:2003' || mUrl.type.toLowerCase() === 'tc211') &&
                            (mUrl.format === 'application/xml' || mUrl.format === 'text/xml')), 'onlineResource.href');
                        const metadataUrlHTML = get(find(metadataUrls, mUrl => isString(mUrl.type) &&
                            (mUrl.type.toLowerCase() === 'iso19115:2003' || mUrl.type.toLowerCase() === 'tc211') &&
                            mUrl.format === 'text/html'), 'onlineResource.href');
                        const extractor = find(get(metadataOptions, 'extractors', []),
                            ({properties, layersRegex}) => {
                                const rxp = layersRegex ? new RegExp(layersRegex) : null;
                                return isObject(properties) && (layersRegex ? rxp.test(layer.name) : true);
                            }
                        );
                        const defaultMetadata = metadataUrlHTML ? {metadataUrl: metadataUrlHTML} : {};

                        const cswDCFlow = Rx.Observable.defer(() => CSW.getRecordById(layer.catalogURL))
                            .switchMap((action) => {
                                if (action && action.error) {
                                    return Rx.Observable.of(error({
                                        title: "notification.warning",
                                        message: "toc.layerMetadata.notification.warnigGetMetadataRecordById",
                                        autoDismiss: 6,
                                        position: "tc"
                                    }), showLayerMetadata(defaultMetadata, false));
                                }
                                if (action && action.dc) {
                                    return Rx.Observable.of(
                                        showLayerMetadata({...defaultMetadata, ...action.dc}, false)
                                    );
                                }
                                return Rx.Observable.empty();
                            });

                        const metadataFlow = Rx.Observable.defer(() => axios.get(metadataUrl, {headers: {'Accept': 'application/xml'}}))
                            .pluck('data')
                            .map(metadataXml => {
                                return (new DOMParser()).parseFromString(metadataXml, "text/xml");
                            })
                            .map(metadataDoc => {
                                const selectXpath = xpathlib.useNamespaces(metadataOptions.xmlNamespaces || {});

                                const processProperties = (properties = {}, doc) => toPairs(properties).reduce((result, [propName, xpath]) => {
                                    let finalProp;

                                    if (isObject(xpath) &&
                                        isString(xpath.xpath) &&
                                        isObject(xpath.properties) &&
                                        keys(xpath.properties).length > 0
                                    ) {
                                        const newDocs = selectXpath(xpath.xpath, doc);
                                        finalProp = newDocs.map(newDoc => processProperties(xpath.properties, newDoc));

                                        if (finalProp.length === 0) {
                                            finalProp = null;
                                        }
                                    } else {
                                        const selectedNodes = selectXpath(xpath, doc);

                                        if (selectedNodes.length === 1) {
                                            finalProp =  get(selectedNodes[0], 'nodeValue') ?? get(selectedNodes[0], 'childNodes[0].nodeValue');
                                        } else if (selectedNodes.length > 1) {
                                            finalProp = selectedNodes.map(selectedNode => get(selectedNode, 'childNodes[0].nodeValue'))
                                                .filter(selectedNode => !!selectedNode);
                                        }
                                    }

                                    return {
                                        ...result,
                                        ...(finalProp ? {[propName]: finalProp} : {})
                                    };
                                }, {});

                                return processProperties(extractor.properties, metadataDoc);
                            })
                            .switchMap((result) => {
                                return Rx.Observable.of(showLayerMetadata({...defaultMetadata, ...result}, false));
                            });

                        return metadataUrl && extractor ? metadataFlow :
                            layer.catalogURL ? cswDCFlow : Rx.Observable.of(showLayerMetadata(defaultMetadata, false));
                    })
                    .startWith(
                        showLayerMetadata({}, true)
                    )
                    .catch(() => {
                        return Rx.Observable.of(error({
                            title: "notification.warning",
                            message: "toc.layerMetadata.notification.warnigGetMetadataRecordById",
                            autoDismiss: 6,
                            position: "tc"
                        }), showLayerMetadata({}, false));
                    });
            }),
    /**
             * it trigger search automatically after a delay, default is 1s
             * it uses layersSearch in favor of
             */
    autoSearchEpic: (action$, { getState = () => { } } = {}) =>
        action$.ofType(CHANGE_TEXT)
            .filter(({ skipAutoSearch }) => !skipAutoSearch)
            .debounce(() => {
                const state = getState();
                const delay = delayAutoSearchSelector(state);
                return Rx.Observable.timer(delay);
            })
            .switchMap(({ text }) => {
                const state = getState();
                const pageSize = pageSizeSelector(state);
                const service = selectedCatalogSelector(state);
                const { filters, sort } = searchOptionsSelector(state) || {};
                return Rx.Observable.of(textSearch({ format: service.type, url: buildServiceUrl(service), startPosition: 1, maxRecords: pageSize, text, options: { service, ...(filters !== undefined && { filters }), ...(sort !== undefined && { sort }) } }));
            }),

    catalogCloseEpic: (action$, store) =>
        action$.ofType(CATALOG_CLOSE)
            .switchMap(() => {
                const state = store.getState();
                const metadataSource = metadataSourceSelector(state);
                const stashedService = stashedServiceSelector(state);
                return Rx.Observable.of(...([
                    setControlProperties('metadataexplorer', "enabled", false, "group", null),
                    changeCatalogMode("view"),
                    resetCatalog()
                ].concat(metadataSource === 'backgroundSelector' ?
                    [changeSelectedService(stashedService), allowBackgroundsDeletion(true)] : [])));
            }),

    /**
    * Sets control property to currently selected group when catalogue is open
    * Sets the currently selected group as the destination of new layers in catalogue
    * if a layer instead of a group is selected it resets the groupId to Default
    *  Action performed: setControlProperty (only if catalogue is open)
    * @memberof epics.layers
    * @param {external:Observable} action$ manages `SELECT_NODE`
    * @return {external:Observable}
    */
    updateGroupSelectedMetadataExplorerEpic: (action$, store) => action$.ofType(SELECT_NODE)
        .filter(() => isActiveSelector(store.getState()))
        .switchMap(({ nodeType, id }) => {
            const state = store.getState();
            const selectedNodes = selectedNodesSelector(state);
            const groupId = (selectedNodes.length === 0 || nodeType !== 'group')
                ? DEFAULT_GROUP_ID
                : id;
            return Rx.Observable.of(setControlProperty('metadataexplorer', "group", groupId));
        })
});
