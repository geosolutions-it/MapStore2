/**
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { nominatimToGeoJson } from '../utils/GeoCodeUtils';
import { generateTemplateString } from '../utils/TemplateUtils';
import { parseURN } from '../utils/CoordinatesUtils';
import * as WFS from './WFS';

const defaultFromTextToFilter = ({searchText, staticFilter, blacklist, item, queriableAttributes, predicate} ) => {
    // split into words and remove blacklisted words
    const staticFilterParsed = generateTemplateString(staticFilter || "")(item);
    let searchWords = searchText.split(" ").filter(w => w).filter( w => blacklist.indexOf(w.toLowerCase()) < 0 );

    // if the array searchWords is empty, then use the full searchText
    if (searchWords.length === 0 ) {
        searchWords = !!searchText ? [searchText] : [];
    }
    let filter;
    if (searchWords.length > 0 ) {
        filter = "(".concat( searchWords.map( (w) => queriableAttributes.map( attr => `${attr} ${predicate} '%${w.replace(/'/g, "''")}%'`).join(" OR ")).join(') AND (')).concat(")");
    }

    filter = filter ? filter.concat(staticFilterParsed) : staticFilterParsed || null;
    return filter;
};
/*
 * The API returns a promise for each search service.
 * These search services have a particular option that specify how the response is returned.
 * 'returnFullData' is a boolean option that if true a the full data is returned, otherwise an array o fearures.
*/
let Services = {
    nominatim: (searchText, options = {
        returnFullData: false
    }) =>
        require('./Nominatim').default
            .geocode(searchText, options)
            .then( res => {return options.returnFullData ? res : nominatimToGeoJson(res.data); }),
    wfs: (searchText, {url, typeName, queriableAttributes = [], outputFormat = "application/json", predicate = "ILIKE", staticFilter = "", blacklist = [], item, fromTextToFilter = defaultFromTextToFilter, returnFullData = false, ...params }) => {
        const filter = fromTextToFilter({searchText, staticFilter, blacklist, item, queriableAttributes, predicate});
        return WFS
            .getFeatureSimple(url, Object.assign({
                maxFeatures: 10,
                typeName,
                outputFormat,
                // create a filter like : `(ATTR ilike '%word1%') AND (ATTR ilike '%word2%')`
                cql_filter: filter
            }, params))
            .then(response => {
                if (returnFullData) return response;
                if (!Array.isArray(response?.features)) {
                    throw new Error('Invalid WFS search response');
                }
                const featuresCrs = response.crs ? parseURN(response.crs) : params.srsName || 'EPSG:4326';
                return response.features.map(feature => ({ ...feature, featuresCrs }));
            });
    }
};

const Utils = {
    setService: (type, fun) => {
        Services[type] = fun;
    },
    getService: (type) => {
        return !!Services[type] ? Services[type] : null;
    }
};
export const API = {Services, Utils};

export default {API};
