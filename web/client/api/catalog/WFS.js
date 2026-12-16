/*
 * Copyright 2020, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { cleanAuthParamsFromURL } from '../../utils/SecurityUtils';
import { getRecordLinks, extractOGCServicesReferences } from '../../utils/CatalogUtils';

import { detectWFSVersion, getCapabilities, getCapabilitiesURL } from '../WFS';
import {
    validate as commonValidate,
    testService as commonTestService,
    preprocess as commonPreprocess,
    getRecordIdentifier
} from './common';
import { get, castArray, isEmpty } from 'lodash';

const searchAndPaginate = (json = {}, startPosition, maxRecords, text, detectedWfsVersion) => {

    const layers = castArray(get(json, '["wfs:WFS_Capabilities"].FeatureTypeList.FeatureType', []));

    const filteredLayers = layers
        .map((featureType) => {
            const {
                Name: name,
                Title: title,
                Abstract: description,
                DefaultSRS: srs,
                OtherSRS: OtherSRS = []
            } = featureType;
            // TODO: get operations to identify real URLs from capabilities.
            const boundingBox = featureType["ows:WGS84BoundingBox"];
            const sw = boundingBox["ows:LowerCorner"].split(" ");
            const ne = boundingBox["ows:UpperCorner"].split(" ");
            const bounds = {
                minx: parseFloat(sw[0]),
                miny: parseFloat(sw[1]),
                maxx: parseFloat(ne[0]),
                maxy: parseFloat(ne[1])
            };
            return {
                featureType,
                type: "wfs",
                url: cleanAuthParamsFromURL(json.url), // Service URL
                detectedWfsVersion,
                name,
                title,
                description,
                SRS: [srs, ...OtherSRS],
                defaultSRS: srs,
                boundingBox: {
                    bounds,
                    crs: "EPSG:4326"
                }
            };
        })
        .filter(({ title = "", name = "", description } = {}) => !text
            || title.toLowerCase().indexOf(text.toLowerCase()) !== -1
            || name.toLowerCase().indexOf(text.toLowerCase()) !== -1
            || description.toLowerCase().indexOf(text.toLowerCase()) !== -1
        );
    const records = filteredLayers
        .filter((layer, index) => index >= startPosition - 1 && index < startPosition - 1 + maxRecords);
    return {
        numberOfRecordsMatched: filteredLayers.length,
        numberOfRecordsReturned: Math.min(maxRecords, records.length),
        nextRecord: startPosition + Math.min(maxRecords, filteredLayers.length) + 1,
        records
    };
};

const recordToLayer = (record, {
    service
}) => {
    const {
        layerOptions,
        wfsVersion: serviceWfsVersion
    } = service || {};
    const { search: recordSearchOptions, ...recordLayerOptions } = record.layerOptions || {};
    const { search: serviceSearchOptions, ...serviceLayerOptions } = layerOptions || {};
    // the version configured in the service wins over the detected one
    const wfsVersion = serviceWfsVersion || record.detectedWfsVersion;
    let security;
    if (service?.protectedId) {
        security = {sourceId: service?.protectedId, type: "basic"};
    }
    return {
        type: record.type || "wfs",
        search: {
            url: record.url,
            type: "wfs",
            ...(wfsVersion && { wfsVersion }),
            ...recordSearchOptions,
            ...serviceSearchOptions
        },
        security,
        url: record.url,
        queryable: record.queryable,
        visibility: true,
        name: record.name,
        title: record.title || record.name,
        description: record.description || "",
        bbox: record.boundingBox,
        links: getRecordLinks(record),
        ...recordLayerOptions,
        ...serviceLayerOptions
    };
};

export const getRecords = (url, startPosition, maxRecords, text, info) => {
    return Promise.all([
        getCapabilities(url, info),
        info?.options?.service?.wfsVersion
            ? undefined
            : detectWFSVersion(url, { protectedId: info?.options?.service?.protectedId })
    ]).then(([data, detectedWfsVersion]) => {
        return searchAndPaginate(data, startPosition, maxRecords, text, detectedWfsVersion);
    });
};

export const preprocess = commonPreprocess;
export const validate = commonValidate;
export const testService = commonTestService({ parseUrl: getCapabilitiesURL });
export const textSearch = (url, startPosition, maxRecords, text, info) => getRecords(url, startPosition, maxRecords, text, info);
export const getCatalogRecords = ({records} = {}) => {
    if (records) {
        return records.map(record => {
            const references = [{
                type: "OGC:WFS-1.1.0-http-get-capabilities",
                url: record.url
            },
            {
                type: "OGC:WFS-1.1.0-http-get-feature",
                url: record.url
            }];
            const { wfs: ogcReferences } = extractOGCServicesReferences({ references });
            return {
                ...record,
                serviceType: 'wfs',
                isValid: !!ogcReferences,
                references,
                ogcReferences,
                identifier: record.name ? record.name : getRecordIdentifier({ url: record.url, title: record.title })
            };
        });
    }
    return null;
};

/**
 * Formulate WFS layer data from record
 * and fetch capabilities if needed to add capibilities specific data
 * @param {Object} record data obtained from catalog service
 * @param {Object} options props specific to wfs
 * @returns {Promise} promise that resolves to formulated layer data
 */
const getLayerData = (record, options) => {
    const layer = recordToLayer(record, options);
    return getRecords(record.url, 1, 1, record.name).then((result)=> {
        const [newRecord] = result?.records ?? [];
        return isEmpty(newRecord) ? layer : recordToLayer(newRecord, options);
    }).catch(() => layer);
};

export const getLayerFromRecord = (record, options, asPromise) => {
    if (options.fetchCapabilities && asPromise) {
        return getLayerData(record, options);
    }
    const layer = recordToLayer(record, options);
    return asPromise ? Promise.resolve(layer) : layer;
};
