/*
 * Copyright 2025, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import BackgroundSelector from '../BackgroundSelector';
import { Simulate } from 'react-dom/test-utils';

describe("test the BackgroundSelector", () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('test BackgroundSelector default props', () => {
        ReactDOM.render(<BackgroundSelector backgrounds={[{}]}/>, document.getElementById("container"));
        const container = document.getElementById('container');
        const el = container.querySelector('.ms-background-selector');
        expect(el).toExist();
    });

    it('test BackgroundSelector tool buttons', () => {
        const layers = [
            {
                id: 'layer_0',
                title: 'title_0',
                visibility: true,
                group: 'background'
            },
            {
                id: 'layer_1',
                title: 'title_1',
                group: 'background',
                visibility: true,
                type: 'wms'
            },
            {
                id: 'layer_2',
                title: 'title_2',
                type: 'wms',
                visibility: true,
                group: 'background'
            }
        ];

        ReactDOM.render(<BackgroundSelector alwaysVisible enabled backgrounds={layers} canEdit/>, document.getElementById("container"));
        const container = document.getElementById('container');
        const el = container.querySelector('.ms-background-selector');
        expect(el).toExist();

        const editButtons = container.getElementsByClassName('glyphicon-wrench');
        const deleteButtons = container.getElementsByClassName('glyphicon-trash');
        expect(editButtons.length).toBe(2);
        expect(deleteButtons.length).toBe(3);
    });
    it('confirmDeleteBackgroundModal shows dialog', () => {
        const layers = [
            {
                id: 'layer_0',
                title: 'title_0',
                visibility: true,
                group: 'background'
            },
            {
                id: 'layer_1',
                title: 'title_1',
                group: 'background'
            },
            {
                id: 'layer_2',
                title: 'title_2',
                type: 'wms',
                group: 'background'
            }
        ];

        ReactDOM.render(<BackgroundSelector alwaysVisible backgrounds={layers} canEdit confirmDeleteBackgroundModal={{
            show: true,
            layerId: 'layer_0',
            layerTitle: 'title_0'
        }} />, document.getElementById("container"));
        // check confirm dialog
        const dialog = document.querySelector('[role=dialog]');
        expect(dialog).toExist();
        // check content
        const dialogContent = document.querySelector('.modal-content');
        expect(dialogContent).toExist();
        // verify buttons
        const buttons = document.querySelectorAll('.modal-content .btn');
        expect(buttons.length).toBe(2);
    });

    it('confirmDeleteBackgroundModal handles cancel action', (done) => {
        const onRemoveBackground = (show) => {
            expect(show).toBe(false);
            done();
        };

        ReactDOM.render(
            <BackgroundSelector
                alwaysVisible
                enabled
                backgrounds={[{ id: 'layer_0', title: 'title_0' }]}
                confirmDeleteBackgroundModal={{
                    show: true,
                    layerId: 'layer_0',
                    layerTitle: 'title_0'
                }}
                onRemoveBackground={onRemoveBackground}
            />,
            document.getElementById("container")
        );

        const buttons = document.querySelectorAll('.modal-content .btn');
        const cancelButton = buttons[0];
        Simulate.click(cancelButton);
    });

    it('confirmDeleteBackgroundModal handles confirm action', (done) => {
        let removedLayerId;
        const removeBackground = (layerId) => {
            removedLayerId = layerId;
        };
        const onRemoveBackground = (show) => {
            expect(removedLayerId).toBe('layer_0');
            expect(show).toBe(false);
            done();
        };

        ReactDOM.render(
            <BackgroundSelector
                alwaysVisible
                enabled
                backgrounds={[{ id: 'layer_0', title: 'title_0' }]}
                confirmDeleteBackgroundModal={{
                    show: true,
                    layerId: 'layer_0',
                    layerTitle: 'title_0'
                }}
                removeBackground={removeBackground}
                onRemoveBackground={onRemoveBackground}
            />,
            document.getElementById("container")
        );

        const buttons = document.querySelectorAll('.modal-content .btn');
        const confirmButton = buttons[1];
        Simulate.click(confirmButton);
    });

    it('test BackgroundSelector tool buttons when canEdit is false', () => {
        const layers = [
            {
                id: 'layer_0',
                title: 'title_0',
                visibility: true,
                group: 'background'
            },
            {
                id: 'layer_1',
                title: 'title_1',
                group: 'background'
            },
            {
                id: 'layer_2',
                title: 'title_2',
                type: 'wms',
                group: 'background'
            }
        ];

        ReactDOM.render(<BackgroundSelector alwaysVisible enabled backgrounds={layers} canEdit={false}/>, document.getElementById("container"));
        const container = document.getElementById('container');
        const el = container.querySelector('.ms-background-selector');
        expect(el).toExist();

        const editButtons = container.getElementsByClassName('glyphicon-wrench');
        const deleteButtons = container.getElementsByClassName('glyphicon-trash');
        expect(editButtons.length).toBe(0);
        expect(deleteButtons.length).toBe(0);
    });

    it('test BackgroundSelector tool buttons when on mobile', () => {
        const layers = [
            {
                id: 'layer_0',
                title: 'title_0',
                visibility: true,
                group: 'background'
            },
            {
                id: 'layer_1',
                title: 'title_1',
                group: 'background'
            },
            {
                id: 'layer_2',
                title: 'title_2',
                type: 'wms',
                group: 'background'
            }
        ];

        ReactDOM.render(<BackgroundSelector mode="mobile" alwaysVisible enabled backgrounds={layers} canEdit={false}/>, document.getElementById("container"));
        const container = document.getElementById('container');
        const el = container.querySelector('.ms-background-selector');
        expect(el).toExist();
        const editButtons = container.getElementsByClassName('glyphicon-wrench');
        const deleteButtons = container.getElementsByClassName('glyphicon-trash');
        expect(editButtons.length).toBe(0);
        expect(deleteButtons.length).toBe(0);
    });

    it('test BackgroundSelector displays regular background thumbnail when terrain layer is visible first', () => {
        const layers = [
            {
                id: 'terrain_layer',
                title: 'Terrain Layer',
                type: 'terrain',
                visibility: true,
                group: 'background',
                provider: 'ellipsoid'
            },
            {
                id: 'regular_background',
                title: 'Regular Background',
                type: 'wms',
                visibility: true,
                group: 'background',
                source: 'osm',
                name: 'osm',
                thumbURL: 'http://example.com/thumbnail.jpg'
            }
        ];

        ReactDOM.render(<BackgroundSelector alwaysVisible enabled backgrounds={layers} />, document.getElementById("container"));
        const container = document.getElementById('container');
        const previewButton = container.querySelector('.ms-background-selector-preview');
        expect(previewButton).toExist();

        // Verify that the thumbnail displayed is from the regular background, not the terrain
        const thumbnailImg = previewButton.querySelector('img');
        expect(thumbnailImg).toExist();
        // The thumbnail should be from the regular background (which has thumbURL)
        // or from the default thumbs, not from terrain (which doesn't have thumbnails)
        expect(thumbnailImg.src).toContain('thumbnail.jpg');
    });

    it('test BackgroundSelector excludes terrain layers from current background selection', () => {
        const layers = [
            {
                id: 'terrain_layer',
                title: 'Terrain Layer',
                type: 'terrain',
                visibility: true,
                group: 'background',
                provider: 'ellipsoid'
            },
            {
                id: 'regular_background',
                title: 'Regular Background',
                type: 'wms',
                visibility: false,
                group: 'background',
                source: 'osm',
                name: 'osm'
            },
            {
                id: 'another_background',
                title: 'Another Background',
                type: 'wms',
                visibility: true,
                group: 'background',
                source: 'mapbox',
                name: 'streets'
            }
        ];

        ReactDOM.render(<BackgroundSelector alwaysVisible enabled backgrounds={layers} />, document.getElementById("container"));
        const container = document.getElementById('container');
        const previewButton = container.querySelector('.ms-background-selector-preview');
        expect(previewButton).toExist();

        const thumbnailImg = previewButton.querySelector('img');
        expect(thumbnailImg).toExist();
        // Should display the visible regular background (another_background), not the terrain
        // Even though terrain appears first in the list and is visible
        expect(thumbnailImg.alt).toBe('Another Background');
    });

    it('does not add Ellipsoid terrain when terrain list is disabled', (done) => {
        const addLayer = expect.createSpy();
        const onPropertiesChange = expect.createSpy();
        const layers = [
            {
                id: 'regular_background',
                title: 'Regular Background',
                type: 'wms',
                visibility: true,
                group: 'background'
            }
        ];

        ReactDOM.render(
            <BackgroundSelector
                alwaysVisible
                enabled
                backgrounds={layers}
                addLayer={addLayer}
                onPropertiesChange={onPropertiesChange}
            />,
            document.getElementById("container")
        );

        setTimeout(() => {
            expect(addLayer).toNotHaveBeenCalled();
            expect(onPropertiesChange).toNotHaveBeenCalled();
            done();
        });
    });

    it('adds Ellipsoid terrain when terrain list is enabled', (done) => {
        const addLayer = expect.createSpy();
        const onPropertiesChange = expect.createSpy();
        const layers = [
            {
                id: 'regular_background',
                title: 'Regular Background',
                type: 'wms',
                visibility: true,
                group: 'background'
            }
        ];

        ReactDOM.render(
            <BackgroundSelector
                alwaysVisible
                enabled
                enableTerrainList
                backgrounds={layers}
                addLayer={addLayer}
                onPropertiesChange={onPropertiesChange}
            />,
            document.getElementById("container")
        );

        setTimeout(() => {
            expect(addLayer).toHaveBeenCalled();
            const ellipsoidLayer = addLayer.calls[0].arguments[0];
            expect(ellipsoidLayer.id).toBe('ellipsoid');
            expect(ellipsoidLayer.provider).toBe('ellipsoid');
            expect(ellipsoidLayer.visibility).toBe(true);
            expect(onPropertiesChange).toHaveBeenCalledWith('ellipsoid', {visibility: true});
            done();
        });
    });

    it('does not auto-select Ellipsoid terrain when another terrain is already active', (done) => {
        const addLayer = expect.createSpy();
        const onPropertiesChange = expect.createSpy();
        const layers = [
            {
                id: 'regular_background',
                title: 'Regular Background',
                type: 'wms',
                visibility: true,
                group: 'background'
            },
            {
                id: 'terrain_layer',
                title: 'Terrain Layer',
                type: 'terrain',
                visibility: true,
                group: 'background',
                provider: 'cesium'
            }
        ];

        ReactDOM.render(
            <BackgroundSelector
                alwaysVisible
                enabled
                enableTerrainList
                backgrounds={layers}
                addLayer={addLayer}
                onPropertiesChange={onPropertiesChange}
            />,
            document.getElementById("container")
        );

        setTimeout(() => {
            expect(addLayer).toHaveBeenCalled();
            const ellipsoidLayer = addLayer.calls[0].arguments[0];
            expect(ellipsoidLayer.id).toBe('ellipsoid');
            expect(ellipsoidLayer.visibility).toBe(false);
            expect(onPropertiesChange).toNotHaveBeenCalled();
            done();
        });
    });
});
