/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { createSelector } from 'reselect';

/**
 * Select the resource's saved AutoRefresh activation without runtime status.
 * @param {object} state Redux state.
 * @returns {object|undefined} Activation configuration, when the plugin is available.
 */
export const autoRefreshConfigSelector = createSelector(
    state => state.autorefresh?.enabled,
    enabled => enabled === undefined ? undefined : { enabled: enabled === true }
);
