/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { omit } from 'lodash';
import { toCQLFilter, toOGCFilterParts } from '../../FilterUtils';

const bodyOf = (filter) => omit(filter, ['id', 'format', 'version']);

/**
 * Converts a `mapstore-query-panel` filter to CQL
 * @param {object} filter the filter, with the fields of a query panel filter object
 * @returns {string|array} CQL filter, an empty array when there is nothing to filter
 */
export const cql = (filter) => toCQLFilter(bodyOf(filter)) ?? [];

/**
 * Converts a `mapstore-query-panel` filter to OGC
 * @param {object} filter the filter, with the fields of a query panel filter object
 * @param {object} [options] `filterNS` and `wfsVersion` of the request
 * @returns {string|array} OGC filter without the container tag, an empty array when there is nothing to filter
 */
export const ogc = (filter, options) => {
    const ns = options?.filterNS ?? 'ogc';
    const parts = toOGCFilterParts(bodyOf(filter), options?.wfsVersion, ns);
    if (!parts.length) {
        return [];
    }
    return parts.length === 1 ? parts[0] : `<${ns}:And>${parts.join('')}</${ns}:And>`;
};

export default {
    cql,
    ogc
};
