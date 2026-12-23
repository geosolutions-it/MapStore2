/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import isNil from 'lodash/isNil';
import omit from 'lodash/omit';

export const DEFAULT_TABS = [
    {
        "type": "tab",
        "id": "info",
        "labelId": "resourcesCatalog.info",
        "items": [
            {
                "id": "name",
                "type": "text",
                "labelId": "resourcesCatalog.columnName",
                "editable": true,
                "path": "name"
            },
            {
                "id": "description",
                "type": "text",
                "labelId": "resourcesCatalog.columnDescription",
                "editable": true,
                "path": "description"
            },
            {
                "id": "creator",
                "type": "text",
                "labelId": "resourcesCatalog.columnCreatedBy",
                "path": "creator",
                "disableIf": "{!state('userrole')}"
            },
            {
                "id": "creation",
                "type": "date",
                "labelId": "resourcesCatalog.columnCreated",
                "path": "creation"
            },
            {
                "id": "editor",
                "type": "text",
                "labelId": "resourcesCatalog.columnLastModifiedBy",
                "path": "editor",
                "disableIf": "{!state('userrole')}"
            },
            {
                "id": "lastUpdate",
                "type": "date",
                "labelId": "resourcesCatalog.columnLastModified",
                "path": "lastUpdate"
            },
            {
                "id": "contactDetails",
                "type": "text",
                "labelId": "resourcesCatalog.contactDetails",
                "path": "attributes.contactDetails",
                "editable": true
            },
            {
                "id": "tags",
                "type": "tag",
                "labelId": "resourcesCatalog.columnTags",
                "path": "tags",
                "editable": true,
                "facet": "tag",
                "itemColor": "color",
                "disableIf": "{!state('userrole')}",
                "filter": "filter{tag.in}",
                "itemValue": "name",
                "itemLabel": "name"
            },
            {
                "id": "advertised",
                "type": "boolean",
                "labelId": "resourcesCatalog.columnAdvertised",
                "path": "advertised",
                "disableIf": "{!state('resourceCanEdit')}",
                "editable": true
            },
            {
                "id": "featured",
                "type": "boolean",
                "labelId": "resourcesCatalog.columnFeatured",
                "path": "attributes.featured",
                "disableIf": "{state('userrole') !== 'ADMIN'}",
                "editable": true
            }
        ]
    },
    {
        "type": "permissions",
        "id": "permissions",
        "labelId": "resourcesCatalog.permissions",
        "disableIf": "{!state('userrole') || !state('resourceCanEdit')}",
        "items": [true]
    },
    {
        "type": "about",
        "id": "about",
        "labelId": "resourcesCatalog.about",
        "disableIf": "{!state('resourceCanEdit') && (!state('resourceDetails') || state('resourceDetails') === 'NODATA')}",
        "items": [true]
    }
];

const skipHide = (entry) => ('hide' in entry ? omit(entry, 'hide') : entry);
const isValidPosition = (entry) => typeof entry?.position === 'number' && Number.isFinite(entry.position);

const sortByPosition = (entries, overridePositionedIds) => {
    const isMoving = (entry) =>
        isValidPosition(entry) && (!overridePositionedIds || overridePositionedIds.has(entry.id));
    const result = [];
    const positioned = [];
    entries.forEach((entry) => (isMoving(entry) ? positioned : result).push(entry));

    const base = overridePositionedIds && result.some(isValidPosition)
        ? sortByPosition(result)
        : result;
    if (!positioned.length) return base;

    let prevPosition;
    let tieOffset = 0;
    positioned
        .sort((a, b) => a.position - b.position)
        .forEach((entry) => {
            tieOffset = entry.position === prevPosition ? tieOffset + 1 : 0;
            prevPosition = entry.position;
            const index = Math.min(Math.max(0, entry.position) + tieOffset, base.length);
            base.splice(index, 0, entry);
        });
    return base;
};

/**
 * Recursively merges tab/field configuration overrides onto defaults matched by `id`.
 * Entries with `hide: true` are omitted; unmatched override entries with an `id` are appended.
 * Inside `items` arrays, entries with a finite numeric `position` are sorted ascending and inserted at their clamped index (preserving relative order on ties).
 * @param {object[]} [defaults=[]] default configuration entries
 * @param {object[]} [overrides=[]] partial override entries matched by `id`
 * @returns {object[]} merged configuration array
 */
export const mergeConfig = (defaults = [], overrides = []) => {
    if (!Array.isArray(defaults)) return Array.isArray(overrides) ? overrides : [];
    if (!Array.isArray(overrides) || !overrides.length) return defaults;

    const overrideMap = new Map();
    for (const item of overrides) {
        if (!isNil(item?.id)) overrideMap.set(item.id, item);
    }

    const result = [];
    const seenIds = new Set();

    for (const item of defaults) {
        const override = !isNil(item?.id) ? overrideMap.get(item.id) : null;
        if (!override) {
            result.push(item);
            continue;
        }

        seenIds.add(item.id);
        if (override.hide) continue;

        result.push({
            ...item,
            ...skipHide(override),
            ...(Array.isArray(item.items) && Array.isArray(override.items) && {
                items: override.items.length
                    ? sortByPosition(
                        mergeConfig(item.items, override.items),
                        new Set(override.items.filter((e) => !isNil(e?.id) && isValidPosition(e)).map((e) => e.id))
                    )
                    : []
            })
        });
    }

    for (const [id, item] of overrideMap) {
        if (!seenIds.has(id) && !item.hide) result.push(skipHide(item));
    }

    return result;
};

