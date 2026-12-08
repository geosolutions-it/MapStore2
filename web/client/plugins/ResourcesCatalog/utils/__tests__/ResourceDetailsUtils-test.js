/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import { DEFAULT_TABS, mergeConfig } from '../ResourceDetailsUtils';

describe('ResourceDetailsUtils', () => {
    describe('DEFAULT_TABS', () => {
        it('should define info, permissions, and about tabs with unique item ids in info', () => {
            expect(DEFAULT_TABS.map(tab => tab.id)).toEqual(['info', 'permissions', 'about']);
            const infoItemIds = DEFAULT_TABS[0].items.map(item => item.id);
            expect(infoItemIds.every(Boolean)).toBe(true);
            expect(new Set(infoItemIds).size).toBe(infoItemIds.length);
        });
    });

    describe('mergeConfig', () => {
        const baseTabs = [
            {
                id: 'info',
                type: 'tab',
                labelId: 'resourcesCatalog.info',
                items: [
                    { id: 'name', type: 'text', labelId: 'resourcesCatalog.columnName', editable: true, path: 'name' },
                    { id: 'creator', type: 'text', labelId: 'resourcesCatalog.columnCreatedBy', path: 'creator' }
                ]
            },
            {
                id: 'about',
                type: 'about',
                labelId: 'resourcesCatalog.about',
                items: [true]
            }
        ];

        it('should handle empty or non-array inputs', () => {
            expect(mergeConfig()).toEqual([]);
            expect(mergeConfig(baseTabs)).toBe(baseTabs);
            expect(mergeConfig(baseTabs, [])).toBe(baseTabs);
            expect(mergeConfig(baseTabs, null)).toBe(baseTabs);
            expect(mergeConfig(baseTabs, 'invalid')).toBe(baseTabs);

            const overrides = [{ id: 'custom' }];
            expect(mergeConfig(null, overrides)).toBe(overrides);
            expect(mergeConfig(null, 'invalid')).toEqual([]);
            expect(mergeConfig('invalid', null)).toEqual([]);
        });

        it('should merge matching entries recursively and append new overrides without mutating inputs', () => {
            const snapshot = JSON.parse(JSON.stringify(baseTabs));
            const overrides = [
                {
                    id: 'info',
                    labelId: 'custom.info',
                    items: [
                        { id: 'name', editable: false, customProp: true },
                        { id: 'extra', type: 'text', path: 'attributes.extra' }
                    ]
                },
                {
                    id: 'customTab',
                    type: 'tab',
                    labelId: 'custom.tab',
                    items: [{ id: 'field', type: 'text', path: 'attributes.field' }]
                }
            ];

            const merged = mergeConfig(baseTabs, overrides);

            expect(baseTabs).toEqual(snapshot);
            expect(merged).toEqual([
                {
                    id: 'info',
                    type: 'tab',
                    labelId: 'custom.info',
                    items: [
                        { id: 'name', type: 'text', labelId: 'resourcesCatalog.columnName', editable: false, path: 'name', customProp: true },
                        { id: 'creator', type: 'text', labelId: 'resourcesCatalog.columnCreatedBy', path: 'creator' },
                        { id: 'extra', type: 'text', path: 'attributes.extra' }
                    ]
                },
                {
                    id: 'about',
                    type: 'about',
                    labelId: 'resourcesCatalog.about',
                    items: [true]
                },
                {
                    id: 'customTab',
                    type: 'tab',
                    labelId: 'custom.tab',
                    items: [{ id: 'field', type: 'text', path: 'attributes.field' }]
                }
            ]);
        });

        it('should hide entries with hide: true and strip hide from output', () => {
            const merged = mergeConfig(baseTabs, [
                {
                    id: 'info',
                    hide: false,
                    items: [
                        { id: 'creator', hide: true },
                        { id: 'name', hide: false, labelId: 'custom.name' },
                        { id: 'ignoredHiddenItem', hide: true },
                        { id: 'extra', hide: false, type: 'text', path: 'attributes.extra' }
                    ]
                },
                { id: 'about', hide: true },
                { id: 'ignoredHiddenTab', hide: true }
            ]);

            expect(merged).toEqual([
                {
                    id: 'info',
                    type: 'tab',
                    labelId: 'resourcesCatalog.info',
                    items: [
                        { id: 'name', type: 'text', labelId: 'custom.name', editable: true, path: 'name' },
                        { id: 'extra', type: 'text', path: 'attributes.extra' }
                    ]
                }
            ]);
        });

        it('should clear items when override.items is empty and override DEFAULT_TABS fields by id', () => {
            const merged = mergeConfig(DEFAULT_TABS, [
                {
                    id: 'info',
                    items: [
                        { id: 'featured', hide: true },
                        { id: 'tags', editable: false }
                    ]
                },
                {
                    id: 'about',
                    items: []
                }
            ]);

            const infoItems = merged.find(tab => tab.id === 'info').items;
            expect(infoItems.find(item => item.id === 'featured')).toBe(undefined);
            expect(infoItems.find(item => item.id === 'tags').editable).toBe(false);
            expect(merged.find(tab => tab.id === 'about').items).toEqual([]);
        });

        it('should replace non-array items such as expression strings', () => {
            const defaults = [
                { id: 'locations', type: 'locations', items: '{getExtent()}' }
            ];
            const merged = mergeConfig(defaults, [
                { id: 'locations', items: '{customExtent()}' }
            ]);
            expect(merged[0].items).toBe('{customExtent()}');
        });

        it('should keep lastItem: true entries at the end in relative order unless hidden or disabled', () => {
            const defaults = [
                { id: 'name', type: 'text' },
                { id: 'viewFullMetadata', type: 'link', lastItem: true },
                { id: 'creator', type: 'text' }
            ];

            const withNewFields = mergeConfig(defaults, [
                { id: 'viewFullMetadata', label: 'Metadata' },
                { id: 'doi', type: 'text' },
                { id: 'extraEnd', type: 'link', lastItem: true }
            ]);
            expect(withNewFields.map(item => item.id)).toEqual([
                'name',
                'creator',
                'doi',
                'viewFullMetadata',
                'extraEnd'
            ]);
            expect(withNewFields[3].label).toBe('Metadata');

            const withHiddenEnd = mergeConfig(defaults, [
                { id: 'viewFullMetadata', hide: true },
                { id: 'doi', type: 'text' }
            ]);
            expect(withHiddenEnd.map(item => item.id)).toEqual(['name', 'creator', 'doi']);

            const withRepositioned = mergeConfig(defaults, [
                { id: 'viewFullMetadata', lastItem: false },
                { id: 'doi', type: 'text' }
            ]);
            expect(withRepositioned.map(item => item.id)).toEqual([
                'name',
                'viewFullMetadata',
                'creator',
                'doi'
            ]);
        });

        it('should handle id 0, duplicate override ids, and id-less items', () => {
            const defaults = [
                null,
                { id: 0, value: 'zero-default' },
                { label: 'no-id-default' },
                { id: 'a', value: 1 }
            ];
            const overrides = [
                null,
                undefined,
                'primitive',
                { label: 'missing-id' },
                { id: null, label: 'null-id' },
                { id: 0, value: 'zero-updated' },
                { id: 'a', value: 2 },
                { id: 'a', value: 3 },
                { id: 'b', value: 1 },
                { id: 'b', value: 2 }
            ];

            expect(mergeConfig(defaults, overrides)).toEqual([
                null,
                { id: 0, value: 'zero-updated' },
                { label: 'no-id-default' },
                { id: 'a', value: 3 },
                { id: 'b', value: 2 }
            ]);
        });
    });
});
